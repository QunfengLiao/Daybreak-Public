use crate::plans::{check_day, Action, Change, Day, Plan, PlanError, Result};
use rusqlite::{params, Connection, OptionalExtension, TransactionBehavior};
use std::{path::PathBuf, time::Duration};

// The schedule clock belongs to a read, not to the day's content. Never write
// it into a backup or change the identity of a day when another date is edited.
#[derive(serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CurrentDay {
    #[serde(flatten)]
    pub value: Day,
    pub schedule_revision: u32,
}

#[derive(Clone)]
pub struct Database {
    path: PathBuf,
    pub(crate) last_schedule: std::sync::Arc<std::sync::Mutex<Option<crate::schedule::Undo>>>,
    pub(crate) access: std::sync::Arc<std::sync::Mutex<crate::privacy::Access>>,
}

impl From<rusqlite::Error> for PlanError {
    fn from(_: rusqlite::Error) -> Self {
        Self::Unavailable
    }
}

impl Database {
    pub fn new(path: PathBuf) -> Self {
        Self {
            path,
            last_schedule: Default::default(),
            access: Default::default(),
        }
    }

    // The OS releases the file lock when this handle closes, including after a
    // crash. The local lock file contains no data and never touches the backup disk.
    #[cfg(any(target_os = "windows", target_os = "macos", test))]
    pub(crate) fn backup_lock(&self) -> Result<std::fs::File> {
        let file = std::fs::OpenOptions::new()
            .read(true)
            .write(true)
            .create(true)
            .truncate(false)
            .open(self.path.with_extension("backup.lock"))
            .map_err(|_| PlanError::Unavailable)?;
        file.lock().map_err(|_| PlanError::Unavailable)?;
        Ok(file)
    }

    // Short-lived connections also allow another window to read a consistent snapshot.
    pub(crate) fn open(&self) -> Result<Connection> {
        if let Some(dir) = self.path.parent() {
            std::fs::create_dir_all(dir).map_err(|_| PlanError::Unavailable)?;
        }
        let mut conn = Connection::open(&self.path)?;
        conn.busy_timeout(Duration::from_secs(3))?;
        conn.pragma_update(None, "foreign_keys", true)?;
        if version(&conn)? < 7 {
            let tx = conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
            if version(&tx)? == 0 {
                tx.execute_batch(include_str!("../migrations/001_plans.sql"))?;
            }
            if version(&tx)? == 1 {
                tx.execute_batch(include_str!("../migrations/002_pages.sql"))?;
            }
            if version(&tx)? == 2 {
                tx.execute_batch(include_str!("../migrations/003_priorities.sql"))?;
            }
            if version(&tx)? == 3 {
                tx.execute_batch(include_str!("../migrations/004_continuations.sql"))?;
            }
            if version(&tx)? == 4 {
                tx.execute_batch(include_str!("../migrations/005_plan_categories.sql"))?;
            }
            if version(&tx)? == 5 {
                tx.execute_batch(include_str!("../migrations/006_notebook_choices.sql"))?;
            }
            if version(&tx)? == 6 {
                tx.execute_batch(include_str!("../migrations/007_schedule.sql"))?;
            }
            tx.commit()?;
        }
        Ok(conn)
    }

    #[cfg(test)]
    pub fn read(&self, day: &str) -> Result<Day> {
        Ok(self.read_current(day)?.value)
    }

    pub fn read_current(&self, day: &str) -> Result<CurrentDay> {
        check_day(day)?;
        let mut conn = self.open()?;
        let tx = conn.transaction()?;
        let result = CurrentDay {
            value: snapshot(&tx, day)?,
            schedule_revision: crate::schedule::revision(&tx)?,
        };
        tx.commit()?;
        Ok(result)
    }

    pub fn apply(&self, input: Change<Action>) -> Result<Day> {
        self.apply_editor(input, None)
    }

    pub fn apply_editor(&self, input: Change<Action>, draft_revision: Option<u32>) -> Result<Day> {
        let Change {
            day,
            revision,
            id,
            value,
        } = input;
        check_day(&day)?;
        let id = id.to_string();
        let mut undo_slot = if matches!(value, Action::Remove) {
            Some(
                self.last_schedule
                    .lock()
                    .map_err(|_| PlanError::Unavailable)?,
            )
        } else {
            None
        };
        let mut recovery = None;
        let mut conn = self.open()?;
        let tx = conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
        tx.execute(
            "INSERT INTO days(day, revision) VALUES(?1, 0) ON CONFLICT(day) DO NOTHING",
            [&day],
        )?;
        // Claim this exact revision. Any later error rolls back the claim as well.
        if tx.execute(
            "UPDATE days SET revision=revision+1 WHERE day=?1 AND revision=?2",
            params![day, revision],
        )? != 1
        {
            return Err(PlanError::Stale);
        }
        let affected = match value {
            Action::Save(text) => {
                let (title, note) = text.validate()?;
                tx.execute(
                    "INSERT INTO plans(id, day, title, note, category) VALUES (?1,?2,?3,?4,?5)
                     ON CONFLICT(id) DO UPDATE SET title=excluded.title, note=excluded.note, category=excluded.category, updated_at=unixepoch()
                     WHERE plans.day=excluded.day",
                    params![id,day,title,note,text.category],
                )?
            }
            Action::Remove => {
                recovery = Some(crate::schedule::before_delete(&tx, &id, &day)?);
                tx.execute("DELETE FROM plans WHERE day=?1 AND id=?2", params![day, id])?
            }
            Action::Priority(active) => {
                // Explicitly choosing or clearing a star supersedes any past choice.
                tx.execute("DELETE FROM completed_priority WHERE day=?1", [&day])?;
                if active {
                    tx.execute("UPDATE plans SET priority=0, updated_at=unixepoch() WHERE day=?1 AND priority=1", [&day])?;
                }
                tx.execute(
                    "UPDATE plans SET priority=?3, updated_at=unixepoch()
                            WHERE day=?1 AND id=?2 AND completed_at IS NULL",
                    params![day, id, active],
                )?
            }
            Action::Complete(done) => complete(&tx, &day, &id, done)?,
        };
        if affected != 1 {
            return Err(PlanError::Missing);
        }
        // Consume only the writer's exact draft, in the same commit as the plan.
        // A simultaneous edit in another window must never be discarded.
        if let Some(version) = draft_revision {
            if tx.execute(
                "UPDATE notebook_pages SET revision=revision+1, content=json_set(content,'$.draft',NULL)
                 WHERE key=?1 AND revision=?2 AND json_extract(content,'$.draft.id')=?3",
                params![format!("draft:{day}"),version,id],
            )? != 1 {
                return Err(PlanError::Stale);
            }
        }
        let mut result = snapshot(&tx, &day)?;
        tx.commit()?;
        if let Some(slot) = undo_slot.as_deref_mut() {
            result.undo_revision = recovery.as_ref().map(|u| u.revision);
            *slot = recovery;
        }
        Ok(result)
    }
}

pub(crate) fn complete(conn: &Connection, day: &str, id: &str, done: bool) -> Result<usize> {
    if done {
        conn.execute(
            "INSERT INTO completed_priority(day,plan_id)
                         SELECT day,id FROM plans WHERE day=?1 AND id=?2 AND priority=1
                         ON CONFLICT(day) DO UPDATE SET plan_id=excluded.plan_id",
            params![day, id],
        )?;
    }
    let changed = conn.execute(
                    "UPDATE plans SET
                       completed_at=CASE WHEN ?3 THEN coalesce(completed_at, unixepoch()) END,
                       priority=CASE WHEN ?3 THEN 0 WHEN completed_at IS NULL THEN priority
                         ELSE EXISTS(SELECT 1 FROM completed_priority WHERE day=?1 AND plan_id=?2) END,
                       updated_at=unixepoch()
                     WHERE day=?1 AND id=?2",
                    params![day, id, done],
                )?;
    if !done {
        conn.execute(
            "DELETE FROM completed_priority WHERE day=?1 AND plan_id=?2",
            params![day, id],
        )?;
    }
    Ok(changed)
}

fn version(conn: &Connection) -> Result<u32> {
    let value: u32 = conn.pragma_query_value(None, "user_version", |row| row.get(0))?;
    if value > 7 {
        return Err(PlanError::NewerDatabase);
    }
    Ok(value)
}

pub(crate) fn plan_row(row: &rusqlite::Row<'_>) -> rusqlite::Result<Plan> {
    Ok(Plan {
        id: row.get(0)?,
        title: row.get(1)?,
        note: row.get(2)?,
        priority: row.get(3)?,
        completed: row.get(4)?,
        category: row.get(5)?,
        goal: row.get(6)?,
    })
}

pub(crate) fn snapshot(conn: &Connection, day: &str) -> Result<Day> {
    let revision = conn
        .query_row("SELECT revision FROM days WHERE day=?1", [day], |r| {
            r.get(0)
        })
        .optional()?
        .unwrap_or(0);
    let mut query = conn.prepare(
        "SELECT id, title, note, priority, completed_at IS NOT NULL, category, goal FROM plans
         WHERE day=?1 ORDER BY priority DESC, completed_at IS NOT NULL, position",
    )?;
    let plans = query
        .query_map([day], plan_row)?
        .collect::<rusqlite::Result<Vec<_>>>()?;
    Ok(Day {
        day: day.to_owned(),
        undo_revision: None,
        revision,
        plans,
    })
}
