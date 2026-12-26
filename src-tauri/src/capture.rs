use crate::plans::{check_day, PlanError, Result, Text};
use crate::storage::Database;
use rusqlite::{params, TransactionBehavior};
use serde::Deserialize;
use tauri::{Emitter, Manager, State, WebviewWindow};
use uuid::Uuid;

const CAPTURE: &str = "quick-add";

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Capture {
    day: String,
    id: Uuid,
    text: Text,
}

impl Database {
    // An append-only command needs no access to plans already on the page.
    // In particular it may not update an existing ID or consume a pending draft.
    fn append_capture(&self, input: &Capture) -> Result<()> {
        let day = &input.day;
        check_day(day)?;
        if !("1900-01-01"..="2100-12-31").contains(&day.as_str()) {
            return Err(PlanError::InvalidDay);
        }
        let (title, note) = input.text.validate()?;
        let mut conn = self.open()?;
        let tx = conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
        tx.execute(
            "INSERT INTO days(day,revision) VALUES(?1,1)
            ON CONFLICT(day) DO UPDATE SET revision=revision+1",
            [day],
        )?;
        if tx.execute(
            "INSERT INTO plans(id,day,title,note,category) VALUES(?1,?2,?3,?4,?5)
                       ON CONFLICT(id) DO NOTHING",
            params![input.id.to_string(), day, title, note, input.text.category],
        )? != 1
        {
            return Err(PlanError::Stale);
        }
        tx.commit()?;
        Ok(())
    }
}

#[tauri::command]
pub async fn open_capture(window: WebviewWindow) -> Result<()> {
    if window.label() != "main" {
        return Err(PlanError::Unavailable);
    }
    #[cfg(desktop)]
    {
        use tauri::{WebviewUrl, WebviewWindowBuilder};
        let popup = match window.get_webview_window(CAPTURE) {
            Some(existing) => existing,
            None => WebviewWindowBuilder::new(
                window.app_handle(),
                CAPTURE,
                WebviewUrl::App("index.html?quick".into()),
            )
            .title("Daybreak · 快速记录")
            .inner_size(452.0, 294.0)
            .resizable(false)
            .center()
            .always_on_top(true)
            .decorations(false)
            .skip_taskbar(true)
            .visible(false)
            .build()
            .map_err(|_| PlanError::Unavailable)?,
        };
        if window.is_visible().unwrap_or(false) {
            popup.show().map_err(|_| PlanError::Unavailable)?;
            popup.set_focus().map_err(|_| PlanError::Unavailable)?;
        }
        Ok(())
    }
    #[cfg(not(desktop))]
    Err(PlanError::Unavailable)
}

#[tauri::command]
pub async fn set_capture_shortcut(window: WebviewWindow, enabled: bool) -> Result<()> {
    if window.label() != "main" {
        return Err(PlanError::Unavailable);
    }
    #[cfg(any(target_os = "windows", target_os = "macos"))]
    {
        use tauri_plugin_global_shortcut::{
            Code, GlobalShortcutExt, Modifiers, Shortcut, ShortcutState,
        };
        let key = Shortcut::new(Some(Modifiers::CONTROL | Modifiers::ALT), Code::KeyN);
        let manager = window.global_shortcut();
        if manager.is_registered(key) == enabled {
            return Ok(());
        }
        if !enabled {
            return manager.unregister(key).map_err(|_| PlanError::Unavailable);
        }
        manager
            .on_shortcut(key, |app, _, event| {
                if event.state() == ShortcutState::Pressed {
                    if let Some(main) = app.get_webview_window("main") {
                        tauri::async_runtime::spawn(open_capture(main));
                    }
                }
            })
            .map_err(|_| PlanError::Unavailable)
    }
    #[cfg(not(any(target_os = "windows", target_os = "macos")))]
    {
        let _ = enabled;
        Err(PlanError::Unavailable)
    }
}

#[tauri::command]
pub async fn capture_plan(
    window: WebviewWindow,
    db: State<'_, Database>,
    input: Option<Capture>,
) -> Result<()> {
    if window.label() != CAPTURE {
        return Err(PlanError::Unavailable);
    }
    if let Some(item) = input {
        let day = item.day.clone();
        let store = db.inner().clone();
        tauri::async_runtime::spawn_blocking(move || store.append_capture(&item))
            .await
            .map_err(|_| PlanError::Unavailable)??;
        let _ = window.emit_to("main", "daybreak-added", day);
    }
    window.destroy().map_err(|_| PlanError::Unavailable)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn capture_validates_and_only_appends_once() {
        let dir = tempfile::tempdir().unwrap();
        let db = Database::new(dir.path().join("capture.sqlite"));
        let mut record = Capture {
            day: "2026-12-26".into(),
            id: Uuid::from_u128(7),
            text: Text {
                title: "买花".into(),
                category: None,
                note: "下班路上".into(),
            },
        };
        db.append_capture(&record).unwrap();
        record.text.title = "新的文字".into();
        assert_eq!(db.append_capture(&record), Err(PlanError::Stale));
        let page = db.read(&record.day).unwrap();
        assert_eq!(page.revision, 1);
        assert_eq!(page.plans[0].title, "买花");
        assert_eq!(page.plans[0].note, "下班路上");
        record.text.title.clear();
        assert_eq!(db.append_capture(&record), Err(PlanError::InvalidTitle));
    }
}
