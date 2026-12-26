use crate::plans::{check_day, Change, Day, PlanError, Result, Text};
use crate::storage::{snapshot, Database};
use rusqlite::{params, TransactionBehavior};
use serde::Deserialize;
use time::{macros::format_description, Date};
use uuid::Uuid;

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Continuation {
    pub next_revision: u32,
    pub next_id: Uuid,
    pub note: String,
}

impl Database {
    pub fn continue_plan(&self, input: Change<Continuation>) -> Result<Day> {
        let Change {
            day,
            revision,
            id,
            value,
        } = input;
        check_day(&day)?;
        if !("1900-01-01".."2100-12-31").contains(&day.as_str()) {
            return Err(PlanError::InvalidDay);
        }
        let next = Date::parse(&day, format_description!("[year]-[month]-[day]"))
            .ok()
            .and_then(Date::next_day)
            .ok_or(PlanError::InvalidDay)?
            .to_string();
        let mut conn = self.open()?;
        let tx = conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
        let source = snapshot(&tx, &day)?;
        let target = snapshot(&tx, &next)?;
        if source.revision != revision || target.revision != value.next_revision {
            return Err(PlanError::Stale);
        }
        let id = id.to_string();
        let task = source
            .plans
            .into_iter()
            .find(|p| p.id == id && !p.completed)
            .ok_or(PlanError::Missing)?;
        let duplicate: bool = tx.query_row(
            "SELECT EXISTS(SELECT 1 FROM continuations WHERE source=?1)",
            [&id],
            |r| r.get(0),
        )?;
        if duplicate || target.plans.iter().any(|p| p.title == task.title) {
            return Err(PlanError::AlreadyScheduled);
        }
        let text = Text {
            title: task.title,
            note: value.note,
            category: task.category,
        };
        let (title, note) = text.validate()?;
        let next_id = value.next_id.to_string();
        // Both snapshots were checked inside this write transaction. No partial
        // priority switch, stale copy, or second submission can get through.
        tx.execute(
            "INSERT INTO days(day,revision) VALUES(?1,1)
            ON CONFLICT(day) DO UPDATE SET revision=revision+1",
            [&next],
        )?;
        tx.execute("DELETE FROM completed_priority WHERE day=?1", [&next])?;
        tx.execute(
            "UPDATE plans SET priority=0,updated_at=unixepoch() WHERE day=?1 AND priority=1",
            [&next],
        )?;
        tx.execute(
            "INSERT INTO plans(id,day,title,note,priority,category) VALUES(?1,?2,?3,?4,1,?5)",
            params![next_id, next, title, note, text.category],
        )?;
        tx.execute(
            "INSERT INTO continuations(source,destination) VALUES(?1,?2)",
            params![id, next_id],
        )?;
        let result = snapshot(&tx, &next)?;
        tx.commit()?;
        Ok(result)
    }
}
