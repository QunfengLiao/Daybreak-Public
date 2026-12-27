mod archive;
#[cfg(any(target_os = "windows", target_os = "macos", test))]
mod backup;
mod capture;
mod commands;
mod continuity;
mod mini;
mod pages;
mod photography;
mod places;
mod plans;
mod poster;
mod privacy;
mod schedule;
mod storage;
#[cfg(test)]
mod tests;
#[cfg(any(target_os = "windows", target_os = "macos"))]
mod updates;

use tauri::Manager;

// WebView2 windows sharing a profile need matching browser options. In a
// normal build there are no overrides. Only the isolated UI test supplies them.
#[cfg(desktop)]
fn notebook_popup<'a>(
    parent: &'a tauri::WebviewWindow,
    label: &str,
    page: &str,
) -> tauri::WebviewWindowBuilder<'a, tauri::Wry, tauri::AppHandle> {
    let app = parent.app_handle();
    let popup = tauri::WebviewWindowBuilder::new(app, label, tauri::WebviewUrl::App(page.into()));
    #[cfg(windows)]
    if let Some(args) = app
        .config()
        .app
        .windows
        .iter()
        .find(|window| window.label == parent.label())
        .and_then(|window| window.additional_browser_args.as_deref())
    {
        return popup.additional_browser_args(args);
    }
    popup
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            // The portable and trial builds can coexist. Identify the running
            // binary even when Windows still has an older icon in its cache.
            if let Some(main) = app.get_webview_window("main") {
                if let Ok(title) = main.title() {
                    let _ = main.set_title(&format!("{title} · v{}", app.package_info().version));
                }
            }
            let db = app.path().app_data_dir()?.join("daybreak.sqlite3");
            app.manage(storage::Database::new(db));
            #[cfg(any(target_os = "windows", target_os = "macos"))]
            {
                app.handle()
                    .plugin(tauri_plugin_global_shortcut::Builder::new().build())?;
                app.handle()
                    .plugin(tauri_plugin_updater::Builder::new().build())?;
                app.manage(updates::Updates::default());
            }
            Ok(())
        })
        .on_window_event(|window, event| {
            if window.label() == "main" && matches!(event, tauri::WindowEvent::Destroyed) {
                for name in ["focus-mini", "quick-add"] {
                    if let Some(popup) = window.get_webview_window(name) {
                        let _ = popup.destroy();
                    }
                }
            }
        })
        .invoke_handler(tauri::generate_handler![
            #[cfg(any(target_os = "windows", target_os = "macos"))]
            updates::desktop_update,
            capture::open_capture,
            capture::set_capture_shortcut,
            capture::capture_plan,
            mini::focus_window,
            mini::mini_action,
            photography::fetch_postcard,
            poster::save_postcard,
            poster::save_poster,
            commands::get_day,
            commands::get_schedule,
            commands::edit_schedule,
            commands::cycle_privacy,
            commands::backup_settings,
            commands::journal_entries,
            commands::continue_plan,
            commands::open_notebook,
            commands::year_activity,
            commands::manage_places,
            commands::transfer_notebook,
            commands::get_page,
            commands::save_page,
            commands::edit_category,
            commands::save_plan,
            commands::remove_plan,
            commands::set_priority,
            commands::set_completed,
        ])
        .run(tauri::generate_context!())
        .expect("Daybreak could not start");
}
