fn main() {
    // MinGW otherwise auto-exports every internal symbol from the mobile cdylib.
    if std::env::var("TARGET").is_ok_and(|target| target.ends_with("windows-gnu")) {
        println!("cargo:rustc-cdylib-link-arg=-Wl,--exclude-all-symbols");
    }
    let manifest = tauri_build::AppManifest::new().commands(&[
        "get_day",
        "get_schedule",
        "edit_schedule",
        "desktop_update",
        "fetch_postcard",
        "save_postcard",
        "save_poster",
        "cycle_privacy",
        "backup_settings",
        "focus_window",
        "open_capture",
        "set_capture_shortcut",
        "capture_plan",
        "mini_action",
        "journal_entries",
        "continue_plan",
        "open_notebook",
        "manage_places",
        "year_activity",
        "transfer_notebook",
        "get_page",
        "save_page",
        "edit_category",
        "save_plan",
        "remove_plan",
        "set_priority",
        "set_completed",
    ]);
    tauri_build::try_build(tauri_build::Attributes::new().app_manifest(manifest))
        .expect("failed to build Daybreak");
}
