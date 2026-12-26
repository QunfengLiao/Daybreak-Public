use crate::plans::{check_day, PlanError, Result};
use crate::storage::Database;
use rusqlite::{params, Connection, OptionalExtension, TransactionBehavior};
use serde::{Deserialize, Serialize};
use std::{
    path::PathBuf,
    time::{SystemTime, UNIX_EPOCH},
};

// This configuration is local to the device. It is neither an editable page
// nor part of an exported notebook. The only source of a path is a native picker.
#[derive(Default, Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Settings {
    folder: Option<PathBuf>,
    last_at: Option<u64>,
    automatic_day: Option<String>,
}

fn now() -> Result<u64> {
    let time = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_err(|_| PlanError::Unavailable)?;
    u64::try_from(time.as_millis()).map_err(|_| PlanError::Unavailable)
}

fn load(conn: &Connection) -> Result<Settings> {
    let saved: Option<String> = conn
        .query_row(
            "SELECT content FROM notebook_pages WHERE key='backup-settings'",
            [],
            |r| r.get(0),
        )
        .optional()?;
    saved
        .map(|json| serde_json::from_str(&json).map_err(|_| PlanError::InvalidPage))
        .transpose()
        .map(Option::unwrap_or_default)
}

fn save(conn: &Connection, settings: &Settings) -> Result<()> {
    let value = serde_json::to_string(settings).map_err(|_| PlanError::InvalidPage)?;
    conn.execute(
        "INSERT INTO notebook_pages(key,revision,content) VALUES('backup-settings',1,?1)
         ON CONFLICT(key) DO UPDATE SET revision=revision+1,content=excluded.content",
        params![value],
    )?;
    Ok(())
}

impl Database {
    pub fn record_export(&self) -> Result<()> {
        let mut db = self.open()?;
        let tx = db.transaction_with_behavior(TransactionBehavior::Immediate)?;
        let mut settings = load(&tx)?;
        settings.last_at = Some(now()?);
        save(&tx, &settings)?;
        tx.commit()?;
        Ok(())
    }

    #[cfg(any(target_os = "windows", target_os = "macos"))]
    pub fn backup_settings(&self, today: &str, action: &str) -> Result<Settings> {
        check_day(today)?;
        match action {
            "status" => load(&self.open()?),
            "check" => self.daily_backup(today, None),
            "disable" => self.disable_backup(),
            "choose" => {
                let Some(folder) = rfd::FileDialog::new()
                    .set_title("选择每日备份文件夹，确认后立即保存一份")
                    .pick_folder()
                else {
                    return load(&self.open()?);
                };
                self.daily_backup(today, Some(folder))
            }
            _ => Err(PlanError::InvalidPage),
        }
    }

    fn disable_backup(&self) -> Result<Settings> {
        let mut conn = self.open()?;
        let _lock = self.backup_lock()?;
        let tx = conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
        let mut settings = load(&tx)?;
        settings.folder = None;
        settings.automatic_day = None;
        save(&tx, &settings)?;
        tx.commit()?;
        Ok(settings)
    }

    // Two app instances opening on the same day may not race one another.
    // An unavailable disk never advances the date or replaces a working preference.
    fn daily_backup(&self, today: &str, selected: Option<PathBuf>) -> Result<Settings> {
        check_day(today)?;
        let mut conn = self.open()?;
        if selected.is_none() {
            let current = load(&conn)?;
            if current.folder.is_none() || current.automatic_day.as_deref() == Some(today) {
                return Ok(current);
            }
        }
        // Serialize only backup jobs. Slow or disconnected storage must not hold
        // SQLite's writer lock while the user is trying to start their day.
        let _lock = self.backup_lock()?;
        let current = load(&conn)?;
        let folder = match selected {
            Some(folder) => folder,
            None if current.automatic_day.as_deref() == Some(today) => return Ok(current),
            None => match &current.folder {
                Some(path) => path.clone(),
                None => return Ok(current),
            },
        };
        if !folder.is_dir() || !folder.is_absolute() {
            return Err(PlanError::Unavailable);
        }
        let path = folder.join(format!("Daybreak-{today}-{}.daybreak", now()?));
        self.write_archive(&path)?;
        let tx = conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
        let mut settings = load(&tx)?;
        settings.folder = Some(folder);
        settings.last_at = Some(now()?);
        settings.automatic_day = Some(today.into());
        save(&tx, &settings)?;
        tx.commit()?;
        Ok(settings)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::pages::Page;
    use serde_json::json;
    use std::fs;
    #[test]
    fn a_slow_backup_does_not_lock_edits_and_two_instances_create_one_copy() {
        use crate::plans::{Action, Change, Text};
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("book.db");
        let db = Database::new(path.clone());
        let folder = dir.path().join("backup");
        fs::create_dir(&folder).unwrap();
        db.origin("2026-12-25").unwrap();
        db.daily_backup("2026-12-25", None).unwrap();
        assert!(!path.with_extension("backup.lock").exists());
        db.daily_backup("2026-12-25", Some(folder.clone())).unwrap();
        let guard = db.backup_lock().unwrap();
        std::thread::scope(|scope| {
            for _ in 0..3 {
                let other = Database::new(path.clone());
                scope.spawn(move || {
                    let settings = other.daily_backup("2026-12-26", None).unwrap();
                    assert_eq!(settings.automatic_day.as_deref(), Some("2026-12-26"));
                });
            }
            db.apply(Change {
                day: "2026-12-26".into(),
                revision: 0,
                id: uuid::Uuid::from_u128(1),
                value: Action::Save(Text {
                    category: None,
                    title: "照常写计划".into(),
                    note: String::new(),
                }),
            })
            .unwrap();
            drop(guard);
        });
        assert_eq!(fs::read_dir(&folder).unwrap().count(), 2);
        let file = fs::read_dir(&folder)
            .unwrap()
            .filter_map(|r| r.ok())
            .find(|entry| {
                entry
                    .file_name()
                    .to_string_lossy()
                    .starts_with("Daybreak-2026-12-26-")
            })
            .unwrap();
        assert!(fs::read_to_string(file.path())
            .unwrap()
            .contains("照常写计划"));
    }

    #[test]
    fn backup_is_opt_in_portable_once_a_day_and_never_overwrites() {
        let dir = tempfile::tempdir().unwrap();
        let db = Database::new(dir.path().join("book.db"));
        let folder = dir.path().join("my-notebooks");
        fs::create_dir(&folder).unwrap();
        db.origin("2026-12-26").unwrap();
        db.save_page(
            0,
            serde_json::from_value::<Page>(json!({
                "kind":"draft","day":"2026-12-26","draft":{
                    "id":"71e6cfe6-a00a-4ef1-b801-1553cb105169",
                    "existing":false,"title":"未公开的草稿","note":""
                }
            }))
            .unwrap(),
        )
        .unwrap();
        db.save_page(
            0,
            serde_json::from_value::<Page>(json!({
                "kind":"focus","minutes":25,"records":[],"sound":false,
                "active":{"label":"尚未结束的内容","remainingMs":5000,"resumedAt":null}
            }))
            .unwrap(),
        )
        .unwrap();
        let count = || fs::read_dir(&folder).unwrap().count();
        let initial = db.daily_backup("2026-12-26", None).unwrap();
        assert!(initial.last_at.is_none() && initial.folder.is_none());
        assert_eq!(count(), 0);
        let first = db.daily_backup("2026-12-26", Some(folder.clone())).unwrap();
        assert!(first.last_at.is_some());
        db.daily_backup("2026-12-26", None).unwrap();
        assert_eq!(count(), 1);
        let copy = fs::read_dir(&folder)
            .unwrap()
            .next()
            .unwrap()
            .unwrap()
            .path();
        let data = fs::read_to_string(&copy).unwrap();
        for word in [
            "my-notebooks",
            "backup-settings",
            "未公开的草稿",
            "尚未结束的内容",
        ] {
            assert!(!data.contains(word));
        }
        let next = Database::new(dir.path().join("book.db"));
        assert!(next
            .daily_backup("2026-12-27", Some(dir.path().join("offline")))
            .is_err());
        assert_eq!(
            load(&next.open().unwrap())
                .unwrap()
                .automatic_day
                .as_deref(),
            Some("2026-12-26")
        );
        next.daily_backup("2026-12-27", None).unwrap();
        assert_eq!(count(), 2);
        next.disable_backup().unwrap();
        next.daily_backup("2026-12-28", None).unwrap();
        assert_eq!(count(), 2);
        assert_eq!(fs::read_to_string(copy).unwrap(), data);
    }
}
