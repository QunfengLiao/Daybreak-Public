//! Only the main notebook may request an update. Endpoints, public key and
//! installer bytes never come from the webview.
use reqwest::{Client, Url};
use serde::{Deserialize, Serialize};
use std::time::{Duration, Instant};
use tauri::{async_runtime::Mutex, ipc::Channel, Manager, State, WebviewWindow};
use tauri_plugin_updater::{Update, UpdaterExt};

type Result<T> = std::result::Result<T, &'static str>;
const MANIFEST_LIMIT: usize = 128 * 1024;
const PACKAGE_LIMIT: usize = 192 * 1024 * 1024;

struct Pending {
    update: Update,
    verified: Option<Vec<u8>>,
}

#[derive(Default)]
pub struct Updates(Mutex<Option<Pending>>);

#[derive(Deserialize)]
#[serde(tag = "kind", rename_all = "camelCase", deny_unknown_fields)]
pub enum Action {
    Status,
    Check,
    Download { version: String },
    Install { version: String },
}

#[derive(Serialize)]
pub struct Status {
    current: String,
    channel: &'static str,
    release: Option<Release>,
}

#[derive(Serialize)]
struct Release {
    version: String,
    notes: String,
    ready: bool,
}

#[derive(Serialize)]
pub struct Progress {
    received: usize,
    total: Option<u64>,
}

fn channel(window: &WebviewWindow) -> (&'static str, Option<Url>) {
    if tauri::is_dev() {
        return ("development", None);
    }
    let endpoint = window
        .config()
        .plugins
        .0
        .get("updater")
        .and_then(|config| config["endpoints"][0].as_str())
        .and_then(|text| Url::parse(text).ok());
    if endpoint.is_none() {
        return ("trial", None);
    }
    // An NSIS update installs to the registered directory, never over a portable copy.
    #[cfg(windows)]
    if !matches!(
        tauri::utils::platform::bundle_type(),
        Some(tauri::utils::config::BundleType::Nsis)
    ) {
        return ("portable", None);
    }
    #[cfg(target_os = "macos")]
    if !std::env::current_exe().is_ok_and(|p| {
        p.ancestors()
            .any(|dir| dir.extension().is_some_and(|ext| ext == "app"))
    }) {
        return ("portable", None);
    }
    ("stable", endpoint)
}

// Keep both requests small and bounded. The only non-TLS fixture is a loopback
// server in a debug installer, with its own throwaway key and application id.
async fn fetch(url: Url, limit: usize, progress: Option<&Channel<Progress>>) -> Result<Vec<u8>> {
    let local = cfg!(debug_assertions) && url.host_str() == Some("127.0.0.1");
    let timeout = if progress.is_some() { 300 } else { 15 };
    let mut client = Client::builder()
        .https_only(!local)
        .user_agent("Daybreak desktop updater")
        .connect_timeout(Duration::from_secs(8))
        .timeout(Duration::from_secs(timeout));
    if local {
        client = client
            .no_proxy()
            .redirect(reqwest::redirect::Policy::none());
    }
    let mut response = client
        .build()
        .map_err(|_| "network")?
        .get(url)
        .send()
        .await
        .map_err(|_| "network")?;
    if response.status() == 404 && limit == MANIFEST_LIMIT {
        return Err("unpublished");
    }
    if response.status() != 200 {
        return Err("network");
    }
    let total = response.content_length();
    if total.is_some_and(|len| len > limit as u64) {
        return Err("oversize");
    }
    let mut bytes = Vec::new();
    let mut tick = Instant::now();
    while let Some(chunk) = response.chunk().await.map_err(|_| "network")? {
        if chunk.len() > limit - bytes.len() {
            return Err("oversize");
        }
        bytes.extend_from_slice(&chunk);
        if let Some(sink) = progress {
            if tick.elapsed() >= Duration::from_millis(120) || total == Some(bytes.len() as u64) {
                let _ = sink.send(Progress {
                    received: bytes.len(),
                    total,
                });
                tick = Instant::now();
            }
        }
    }
    Ok(bytes)
}

fn valid_asset(endpoint: &Url, asset: &Url, version: &str) -> bool {
    let Some(base) = endpoint.path().strip_suffix("/latest/download/latest.json") else {
        return false;
    };
    asset.origin() == endpoint.origin()
        && asset.username().is_empty()
        && asset.password().is_none()
        && asset.query().is_none()
        && asset.fragment().is_none()
        && asset
            .path()
            .strip_prefix(&format!("{base}/download/v{version}/"))
            .is_some_and(|file| !file.is_empty() && !file.contains('/'))
}

async fn check(window: &WebviewWindow, endpoint: Url) -> Result<Option<Pending>> {
    let manifest = fetch(endpoint.clone(), MANIFEST_LIMIT, None).await?;
    let json = serde_json::from_slice(&manifest).map_err(|_| "manifest")?;
    // Let Tauri select the current CPU/OS, enforce a newer stable version, and
    // bind the version to the package signature even if the feed is replaced.
    let updater = window
        .updater_builder()
        .version_comparator(|current, release| {
            release.version.pre.is_empty()
                && release.version.build.is_empty()
                && release.version > current
        })
        .build()
        .map_err(|_| "manifest")?;
    let Some(update) = updater.restore_update(json).map_err(|_| "manifest")? else {
        return Ok(None);
    };
    if !valid_asset(&endpoint, &update.download_url, &update.version) {
        return Err("manifest");
    }
    Ok(Some(Pending {
        update,
        verified: None,
    }))
}

fn selected<'a>(pending: &'a mut Option<Pending>, version: &str) -> Result<&'a mut Pending> {
    pending
        .as_mut()
        .filter(|p| p.update.version == version)
        .ok_or("stale")
}

#[tauri::command]
pub async fn desktop_update(
    window: WebviewWindow,
    state: State<'_, Updates>,
    action: Action,
    progress: Channel<Progress>,
) -> Result<Status> {
    if window.label() != "main" {
        return Err("unavailable");
    }
    let (channel, endpoint) = channel(&window);
    let mut pending = state.0.try_lock().map_err(|_| "busy")?;
    match action {
        Action::Status => {}
        Action::Check => {
            *pending = check(&window, endpoint.ok_or("unavailable")?).await?;
        }
        Action::Download { version } => {
            let item = selected(&mut pending, &version)?;
            let bytes = fetch(
                item.update.download_url.clone(),
                PACKAGE_LIMIT,
                Some(&progress),
            )
            .await?;
            item.update.verify(&bytes).map_err(|_| "signature")?;
            item.verified = Some(bytes);
        }
        Action::Install { version } => {
            let item = selected(&mut pending, &version)?;
            let bytes = item.verified.as_ref().ok_or("stale")?;
            if window.get_webview_window("quick-add").is_some() {
                return Err("capture");
            }
            // install rechecks the signature. NSIS exits and relaunches the app.
            item.update.install(bytes).map_err(|_| "install")?;
            #[cfg(target_os = "macos")]
            window.app_handle().restart();
        }
    }
    Ok(Status {
        current: window.package_info().version.to_string(),
        channel,
        release: pending.as_ref().map(|p| Release {
            version: p.update.version.clone(),
            notes: p
                .update
                .body
                .as_deref()
                .unwrap_or("")
                .chars()
                .take(3000)
                .collect(),
            ready: p.verified.is_some(),
        }),
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn assets_stay_in_the_same_repository_and_release() {
        let feed = Url::parse("https://github.com/owner/app/releases/latest/download/latest.json")
            .unwrap();
        let allowed = |url| valid_asset(&feed, &Url::parse(url).unwrap(), "1.2.3");
        assert!(allowed(
            "https://github.com/owner/app/releases/download/v1.2.3/app.exe"
        ));
        assert!(!allowed(
            "http://github.com/owner/app/releases/download/v1.2.3/app.exe"
        ));
        assert!(!allowed(
            "https://other.test/owner/app/releases/download/v1.2.3/app.exe"
        ));
        assert!(!allowed(
            "https://github.com/other/app/releases/download/v1.2.3/app.exe"
        ));
        assert!(!allowed(
            "https://github.com/owner/app/releases/download/v1.2.2/app.exe"
        ));
        assert!(!allowed(
            "https://github.com/owner/app/releases/download/v1.2.3/../file.exe"
        ));
        assert!(!allowed(
            "https://github.com/owner/app/releases/download/v1.2.3/app.exe?other"
        ));
    }
}
