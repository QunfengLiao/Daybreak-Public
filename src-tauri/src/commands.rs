use crate::pages::{Page, Snapshot};
use crate::plans::{Action, Change, Day, PlanError, Result, Text};
use crate::storage::Database;
use tauri::State;

async fn execute<R: Send + 'static>(
    db: State<'_, Database>,
    operation: impl FnOnce(Database) -> Result<R> + Send + 'static,
) -> Result<R> {
    let db = db.inner().clone();
    tauri::async_runtime::spawn_blocking(move || operation(db))
        .await
        .map_err(|_| PlanError::Unavailable)?
}

#[tauri::command]
pub async fn open_notebook(
    db: State<'_, Database>,
    today: String,
) -> Result<crate::archive::Origin> {
    execute(db, move |store| store.origin(&today)).await
}

#[tauri::command]
pub async fn year_activity(
    db: State<'_, Database>,
    year: u16,
) -> Result<Vec<crate::archive::Activity>> {
    execute(db, move |store| store.year(year)).await
}

#[tauri::command]
pub async fn manage_places(
    db: State<'_, Database>,
    action: String,
    id: i64,
) -> Result<Vec<crate::places::Place>> {
    execute(db, move |store| store.places(&action, id)).await
}

#[tauri::command]
pub async fn backup_settings(
    db: State<'_, Database>,
    today: String,
    action: String,
) -> Result<serde_json::Value> {
    #[cfg(any(target_os = "windows", target_os = "macos"))]
    {
        execute(db, move |store| {
            serde_json::to_value(store.backup_settings(&today, &action)?)
                .map_err(|_| PlanError::Unavailable)
        })
        .await
    }
    #[cfg(not(any(target_os = "windows", target_os = "macos")))]
    {
        let _ = (db, today, action);
        Err(PlanError::Unavailable)
    }
}

#[tauri::command]
pub async fn transfer_notebook(db: State<'_, Database>, restore: bool) -> Result<Option<usize>> {
    #[cfg(any(target_os = "windows", target_os = "macos"))]
    {
        execute(db, move |store| store.transfer(restore)).await
    }
    #[cfg(not(any(target_os = "windows", target_os = "macos")))]
    {
        let _ = (db, restore);
        Err(PlanError::Unavailable)
    }
}

#[tauri::command]
pub async fn get_day(db: State<'_, Database>, day: String) -> Result<crate::storage::CurrentDay> {
    execute(db, move |store| store.read_current(&day)).await
}

#[tauri::command]
pub async fn get_schedule(
    db: State<'_, Database>,
    year: u16,
    pictures: bool,
) -> Result<crate::schedule::Schedule> {
    execute(db, move |store| store.schedule(year, pictures)).await
}

#[tauri::command]
pub async fn edit_schedule(
    db: State<'_, Database>,
    year: u16,
    pictures: bool,
    revision: u32,
    change: crate::schedule::Change,
) -> Result<crate::schedule::Schedule> {
    execute(db, move |store| {
        store.edit_schedule(year, pictures, revision, change)
    })
    .await
}

#[tauri::command]
pub async fn journal_entries(
    db: State<'_, Database>,
    query: String,
    before: Option<String>,
) -> Result<Vec<crate::pages::JournalEntry>> {
    execute(db, move |store| {
        store.journal_entries(&query, before.as_deref())
    })
    .await
}

#[tauri::command]
pub async fn cycle_privacy(
    window: tauri::WebviewWindow,
    db: State<'_, Database>,
    today: String,
    action: crate::privacy::Action,
) -> Result<crate::privacy::Status> {
    if window.label() != "main" {
        return Err(PlanError::Unavailable);
    }
    execute(db, move |store| {
        store.privacy(action, &today, || crate::privacy::verify(&window))
    })
    .await
}

#[tauri::command]
pub async fn get_page(db: State<'_, Database>, key: String) -> Result<Snapshot> {
    execute(db, move |store| store.page(&key)).await
}

#[tauri::command]
pub async fn edit_category(
    db: State<'_, Database>,
    revision: u32,
    page: Page,
    change: crate::pages::categories::CategoryEdit,
) -> Result<crate::pages::categories::CategoryUpdate> {
    execute(db, move |store| store.edit_category(revision, page, change)).await
}

#[tauri::command]
pub async fn save_page(db: State<'_, Database>, revision: u32, page: Page) -> Result<u32> {
    execute(db, move |store| store.save_page(revision, page)).await
}

#[tauri::command]
pub async fn remove_plan(
    db: State<'_, Database>,
    input: Change<()>,
    draft_revision: Option<u32>,
) -> Result<Day> {
    execute(db, move |store| {
        store.apply_editor(input.map(|_| Action::Remove), draft_revision)
    })
    .await
}

#[tauri::command]
pub async fn save_plan(
    db: State<'_, Database>,
    input: Change<Text>,
    draft_revision: Option<u32>,
) -> Result<Day> {
    execute(db, move |store| {
        store.apply_editor(input.map(Action::Save), draft_revision)
    })
    .await
}

#[tauri::command]
pub async fn continue_plan(
    db: State<'_, Database>,
    input: Change<crate::continuity::Continuation>,
) -> Result<Day> {
    execute(db, move |store| store.continue_plan(input)).await
}

#[tauri::command]
pub async fn set_priority(db: State<'_, Database>, input: Change<bool>) -> Result<Day> {
    execute(db, move |store| store.apply(input.map(Action::Priority))).await
}

#[tauri::command]
pub async fn set_completed(db: State<'_, Database>, input: Change<bool>) -> Result<Day> {
    execute(db, move |store| store.apply(input.map(Action::Complete))).await
}
