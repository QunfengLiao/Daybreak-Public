use crate::plans::{PlanError, Result};
use crate::storage::Database;
use rusqlite::{params, Connection, OptionalExtension};
use serde::Serialize;
use std::path::{Path, PathBuf};

#[derive(Serialize)]
pub struct Place {
    id: i64,
    name: String,
    kind: String,
    missing: bool,
}

const DOCUMENTS: &[&str] = &[
    "doc", "docx", "pdf", "xls", "xlsx", "csv", "ppt", "pptx", "txt", "md", "rtf", "odt", "jpg",
    "jpeg", "png", "webp", "gif", "mp3", "m4a", "wav", "mp4", "mov",
];

fn suitable(path: &Path, kind: &str) -> bool {
    if !path.is_absolute() || path.to_string_lossy().starts_with(r"\\") {
        return false;
    }
    let ext = path
        .extension()
        .and_then(|s| s.to_str())
        .unwrap_or("")
        .to_ascii_lowercase();
    match kind {
        "folder" => path.is_dir() && ext != "app",
        "file" => path.is_file() && DOCUMENTS.contains(&ext.as_str()),
        "app" if cfg!(target_os = "windows") => path.is_file() && ext == "exe",
        "app" if cfg!(target_os = "macos") => path.is_dir() && ext == "app",
        _ => false,
    }
}

#[cfg(any(target_os = "windows", target_os = "macos"))]
fn choose(kind: &str) -> Result<Option<PathBuf>> {
    let picker = rfd::FileDialog::new();
    Ok(match kind {
        "folder" => picker.set_title("选择常用文件夹").pick_folder(),
        "file" => picker
            .set_title("选择常用文件")
            .add_filter("文档、照片与影音", DOCUMENTS)
            .pick_file(),
        "app" => picker
            .set_title("选择要固定的应用")
            .add_filter(
                "应用",
                &[if cfg!(target_os = "macos") {
                    "app"
                } else {
                    "exe"
                }],
            )
            .pick_file(),
        _ => return Err(PlanError::InvalidPage),
    })
}

#[cfg(not(any(target_os = "windows", target_os = "macos")))]
fn choose(_: &str) -> Result<Option<PathBuf>> {
    Err(PlanError::Unavailable)
}

fn pin(conn: &Connection, path: &Path, kind: &str) -> Result<()> {
    if !suitable(path, kind) {
        return Err(PlanError::InvalidPage);
    }
    let text = path.to_str().ok_or(PlanError::InvalidPage)?;
    conn.execute(
        "INSERT OR IGNORE INTO local_places(path,kind) VALUES(?1,?2)",
        params![text, kind],
    )?;
    Ok(())
}

impl Database {
    // Only native picker output reaches this table. It is never part of a portable backup.
    pub fn places(&self, action: &str, id: i64) -> Result<Vec<Place>> {
        let conn = self.open()?;
        conn.execute_batch(
            "CREATE TABLE IF NOT EXISTS local_places (
           id INTEGER PRIMARY KEY AUTOINCREMENT, path TEXT UNIQUE NOT NULL, kind TEXT NOT NULL
        ) STRICT;",
        )?;
        match action {
            "list" => {}
            "remove" => {
                conn.execute("DELETE FROM local_places WHERE id=?1", [id])?;
            }
            "file" | "folder" | "app" => {
                if let Some(path) = choose(action)? {
                    pin(&conn, &path, action)?;
                }
            }
            "open" => {
                let (text, kind): (String, String) = conn
                    .query_row(
                        "SELECT path,kind FROM local_places WHERE id=?1",
                        [id],
                        |row| Ok((row.get(0)?, row.get(1)?)),
                    )
                    .optional()?
                    .ok_or(PlanError::Missing)?;
                let path = Path::new(&text);
                if !suitable(path, &kind) {
                    return Err(PlanError::Missing);
                }
                #[cfg(any(target_os = "windows", target_os = "macos"))]
                open::that_detached(path).map_err(|_| PlanError::Unavailable)?;
                #[cfg(not(any(target_os = "windows", target_os = "macos")))]
                return Err(PlanError::Unavailable);
            }
            _ => return Err(PlanError::InvalidPage),
        }
        let mut query = conn.prepare("SELECT id,path,kind FROM local_places ORDER BY id")?;
        let rows = query
            .query_map([], |row| {
                let path = PathBuf::from(row.get::<_, String>(1)?);
                let kind: String = row.get(2)?;
                let name = if kind == "app" {
                    path.file_stem()
                } else {
                    path.file_name()
                }
                .unwrap_or_else(|| path.as_os_str())
                .to_string_lossy()
                .into_owned();
                Ok(Place {
                    id: row.get(0)?,
                    name,
                    missing: !suitable(&path, &kind),
                    kind,
                })
            })?
            .collect::<rusqlite::Result<Vec<_>>>()?;
        Ok(rows)
    }
}

#[test]
fn pins_are_local_and_never_accept_an_arbitrary_launch_target() {
    let dir = tempfile::tempdir().unwrap();
    let db = Database::new(dir.path().join("test.db"));
    assert!(db.places("list", 0).unwrap().is_empty());
    let file = dir.path().join("notes.txt");
    std::fs::write(&file, "test").unwrap();
    let conn = db.open().unwrap();
    assert!(pin(&conn, &file, "app").is_err());
    assert!(db.places("open", 734).is_err());
    pin(&conn, &file, "file").unwrap();
    pin(&conn, &file, "file").unwrap();
    let items = db.places("list", 0).unwrap();
    assert_eq!(items.len(), 1);
    assert_eq!(items[0].name, "notes.txt");
    std::fs::remove_file(file).unwrap();
    assert!(db.places("list", 0).unwrap()[0].missing);
    assert!(db.places("remove", items[0].id).unwrap().is_empty());
}
