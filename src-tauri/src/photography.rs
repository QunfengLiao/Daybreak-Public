//! Optional, read-only photo delivery. The UI may request a curated id only.
//! The bytes, not just the domain, must match the image reviewed for this build.

use reqwest::{redirect::Policy, Client};
use serde::Deserialize;
use sha2::{Digest, Sha256};
use std::{sync::OnceLock, time::Duration};

const CATALOG: &str = include_str!("../../src/features/postcards/photography.json");
const LIMIT: usize = 2 * 1024 * 1024;
const UNAVAILABLE: &str = "暂时无法下载摄影明信片";
const CHANGED: &str = "照片与收录版本不一致";

#[derive(Deserialize)]
struct Picture {
    id: String,
    path: String,
    sha256: String,
}

fn lookup(id: &str) -> Option<&'static Picture> {
    static INDEX: OnceLock<Vec<Picture>> = OnceLock::new();
    INDEX
        .get_or_init(|| serde_json::from_str(CATALOG).unwrap_or_default())
        .iter()
        .find(|entry| entry.id == id)
}

fn verified(bytes: &[u8], picture: &Picture) -> bool {
    use std::fmt::Write;
    if !bytes.starts_with(&[0xff, 0xd8, 0xff]) || bytes.len() > LIMIT {
        return false;
    }
    let mut hex = String::with_capacity(64);
    for byte in Sha256::digest(bytes) {
        write!(hex, "{byte:02x}").expect("writing to a String");
    }
    hex == picture.sha256
}

async fn fetch(id: &str) -> Result<Vec<u8>, &'static str> {
    let picture = lookup(id).ok_or("明信片不在图库中")?;
    static CLIENT: OnceLock<Result<Client, reqwest::Error>> = OnceLock::new();
    let client = CLIENT
        .get_or_init(|| {
            Client::builder()
                .https_only(true)
                .redirect(Policy::none())
                .connect_timeout(Duration::from_secs(5))
                .timeout(Duration::from_secs(12))
                .user_agent("Daybreak/0.6 (desktop postcard viewer)")
                .build()
        })
        .as_ref()
        .map_err(|_| UNAVAILABLE)?;
    let mut response = client
        .get(format!("https://live.staticflickr.com/{}", picture.path))
        .send()
        .await
        .map_err(|_| UNAVAILABLE)?;
    if response.status() != 200
        || response
            .content_length()
            .is_some_and(|len| len > LIMIT as u64)
        || response
            .headers()
            .get("content-type")
            .and_then(|v| v.to_str().ok())
            .is_none_or(|mime| !mime.starts_with("image/jpeg"))
    {
        return Err(UNAVAILABLE);
    }

    let mut bytes = Vec::new();
    while let Some(chunk) = response.chunk().await.map_err(|_| UNAVAILABLE)? {
        if bytes.len() + chunk.len() > LIMIT {
            return Err(UNAVAILABLE);
        }
        bytes.extend_from_slice(&chunk);
    }
    if !verified(&bytes, picture) {
        return Err(CHANGED);
    }
    Ok(bytes)
}

#[tauri::command]
pub async fn fetch_postcard(id: String) -> Result<tauri::ipc::Response, &'static str> {
    fetch(&id).await.map(tauri::ipc::Response::new)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn accepts_only_known_photos_and_reviewed_pixels() {
        let pictures: Vec<Picture> = serde_json::from_str(CATALOG).unwrap();
        assert!(pictures.len() >= 7 && pictures.len().is_multiple_of(7));
        assert!(lookup("https://example.org/picture.jpg").is_none());
        assert!(lookup("../file.jpg").is_none());
        let mut seen = std::collections::HashSet::new();
        for picture in pictures {
            assert!(seen.insert(picture.id.clone()));
            assert_eq!(lookup(&picture.id).unwrap().sha256, picture.sha256);
            assert_eq!(picture.sha256.len(), 64);
            assert!(picture.path.ends_with("_b.jpg"));
            assert_eq!(picture.path.matches('/').count(), 1);
            assert!(picture
                .path
                .bytes()
                .all(|b| b.is_ascii_alphanumeric() || b"/_.".contains(&b)));
            assert!(!verified(&[0xff, 0xd8, 0xff, 0], &picture));
        }
    }

    #[test]
    #[ignore = "live CDN smoke check, run explicitly"]
    fn live_photo_matches_reviewed_bytes() {
        let first: Vec<Picture> = serde_json::from_str(CATALOG).unwrap();
        let bytes = tauri::async_runtime::block_on(fetch(&first[0].id)).unwrap();
        assert!(verified(&bytes, &first[0]));
    }
}
