//! A plan has exactly one home. The two non-date key types deliberately live
//! in the same relation as dated plans so moving never copies a record.
use crate::plans::{check_day, Plan, PlanError, Result};
use crate::storage::{plan_row, Database};
use rusqlite::{params, Connection, TransactionBehavior};
use serde::{Deserialize, Serialize};
use std::collections::BTreeSet;
use time::{macros::format_description, Date, Weekday};
use uuid::Uuid;

mod goals;
mod tasks;
pub(crate) use goals::check_link;
use goals::{Goal, Opening};

fn require(ok: bool) -> Result<()> {
    ok.then_some(()).ok_or(PlanError::InvalidPage)
}

pub(crate) fn check_bucket(key: &str) -> Result<()> {
    if key == "inbox" {
        return Ok(());
    }
    let day = key.strip_prefix("week:").unwrap_or(key);
    check_day(day)?;
    if !("1900-01-01"..="2100-12-31").contains(&day) {
        return Err(PlanError::InvalidDay);
    }
    if day != key {
        let date = Date::parse(day, format_description!("[year]-[month]-[day]"))
            .map_err(|_| PlanError::InvalidDay)?;
        require(date.weekday() == Weekday::Monday)?;
    }
    Ok(())
}

fn bump<'a>(db: &Connection, keys: impl Iterator<Item = &'a str>) -> Result<()> {
    for key in keys.collect::<BTreeSet<_>>() {
        db.execute("INSERT INTO days(day,revision) VALUES(?1,1) ON CONFLICT(day) DO UPDATE SET revision=revision+1",[key])?;
    }
    Ok(())
}

pub(crate) fn ensure_inactive(db: &Connection, id: &str) -> Result<()> {
    if db.query_row(
        "SELECT EXISTS(SELECT 1 FROM notebook_pages WHERE key='focus' AND json_extract(content,'$.active.source.id')=?1)",
        [id],|r|r.get::<_,bool>(0))? {
        return Err(PlanError::InFocus);
    }
    Ok(())
}

#[derive(Serialize)]
struct Entry {
    at: String,
    #[serde(flatten)]
    plan: Plan,
}

#[derive(Serialize)]
pub struct Schedule {
    revision: u32,
    year: u16,
    pictures: bool,
    entries: Vec<Entry>,
    goals: Vec<Goal>,
    opening: Option<Opening>,
}

#[derive(Deserialize)]
#[serde(tag = "kind", rename_all = "camelCase", deny_unknown_fields)]
pub enum Change {
    Tasks { edits: Vec<tasks::Edit> },
    Goal { goal: Goal },
    RemoveGoal { id: Uuid },
    Opening { opening: Opening },
    Undo,
}

enum Recovery {
    Tasks(tasks::Batch),
    Goal(goals::RemovedGoal),
}
pub(crate) struct Undo {
    pub(crate) revision: u32,
    recovery: Recovery,
}

pub(crate) fn before_delete(db: &Connection, id: &str, day: &str) -> Result<Undo> {
    Ok(Undo {
        revision: revision(db)?,
        recovery: Recovery::Tasks(tasks::Batch::before_delete(db, id, day)?),
    })
}

fn check_origin(db: &Connection, at: &str) -> Result<()> {
    if at == "inbox" {
        return Ok(());
    }
    let day = at.strip_prefix("week:").unwrap_or(at);
    let valid = db.query_row(
        "SELECT NOT EXISTS(SELECT 1 FROM notebook_pages WHERE key='origin'
       AND json_extract(content,'$')>date(?1,?2))",
        params![day, if at != day { "+6 days" } else { "+0 days" }],
        |r| r.get::<_, bool>(0),
    )?;
    if !valid {
        return Err(PlanError::InvalidDay);
    }
    Ok(())
}

pub(crate) fn revision(db: &Connection) -> Result<u32> {
    Ok(db.query_row("SELECT revision FROM schedule_clock", [], |r| r.get(0))?)
}
fn advance(db: &Connection) -> Result<()> {
    db.execute("UPDATE schedule_clock SET revision=revision+1", [])?;
    Ok(())
}

fn schedule(db: &Connection, year: u16, pictures: bool) -> Result<Schedule> {
    require((1900..=2100).contains(&year))?;
    // Include neighbouring weeks and tasks still attached to this year's goals
    // even if they were subsequently rescheduled across a year boundary.
    let start = format!("{}-12-11", year - 1);
    let end = format!("{}-01-21", year + 1);
    let mut query = db.prepare(
        "SELECT id,title,note,priority,completed_at IS NOT NULL,category,goal,day FROM plans
          WHERE day BETWEEN ?1 AND ?2 OR day BETWEEN 'week:'||?1 AND 'week:'||?2 OR day='inbox'
             OR goal IN (SELECT id FROM planner_goals WHERE period BETWEEN ?3 AND ?4)
          ORDER BY priority DESC,completed_at IS NOT NULL,position",
    )?;
    let entries = query
        .query_map(
            params![start, end, format!("{year}-01"), format!("{year}-12")],
            |row| {
                Ok(Entry {
                    at: row.get(7)?,
                    plan: plan_row(row)?,
                })
            },
        )?
        .collect::<rusqlite::Result<_>>()?;
    Ok(Schedule {
        revision: revision(db)?,
        year,
        pictures,
        entries,
        goals: goals::goals(db, Some(if pictures { year } else { 0 }))?,
        opening: if pictures {
            goals::openings(db, Some(year))?.pop()
        } else {
            None
        },
    })
}

impl Database {
    pub fn schedule(&self, year: u16, pictures: bool) -> Result<Schedule> {
        let mut db = self.open()?;
        let tx = db.transaction()?;
        let view = schedule(&tx, year, pictures)?;
        tx.commit()?;
        Ok(view)
    }

    pub fn edit_schedule(
        &self,
        year: u16,
        pictures: bool,
        expected: u32,
        change: Change,
    ) -> Result<Schedule> {
        let mut db = self.open()?;
        let mut previous = self
            .last_schedule
            .lock()
            .map_err(|_| PlanError::Unavailable)?;
        let tx = db.transaction_with_behavior(TransactionBehavior::Immediate)?;
        if revision(&tx)? != expected {
            return Err(PlanError::Stale);
        }
        let recovery = match change {
            Change::Tasks { edits } => Some(Recovery::Tasks(tasks::Batch::apply(&tx, edits)?)),
            Change::Goal { goal } => {
                // Never overwrite an omitted annual picture from the light query.
                require(goal.period.len() != 4 || (pictures && goal.period == year.to_string()))?;
                goal.save(&tx, false)?;
                None
            }
            Change::RemoveGoal { id } => Some(Recovery::Goal(goals::RemovedGoal::delete(&tx, id)?)),
            Change::Opening { opening } => {
                require(pictures && opening.year == year)?;
                opening.save(&tx, false)?;
                None
            }
            Change::Undo => {
                let entry = previous
                    .as_ref()
                    .filter(|item| item.revision == expected)
                    .ok_or(PlanError::Stale)?;
                match &entry.recovery {
                    Recovery::Tasks(batch) => batch.restore(&tx)?,
                    Recovery::Goal(goal) => goal.restore(&tx)?,
                }
                None
            }
        };
        advance(&tx)?;
        let view = schedule(&tx, year, pictures)?;
        tx.commit()?;
        *previous = recovery.map(|recovery| Undo {
            revision: view.revision,
            recovery,
        });
        Ok(view)
    }
}

#[cfg(any(target_os = "windows", target_os = "macos", test))]
#[derive(Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub(crate) struct Extras {
    goals: Vec<Goal>,
    openings: Vec<Opening>,
}

#[cfg(any(target_os = "windows", target_os = "macos", test))]
impl Extras {
    pub fn collect(db: &Connection) -> Result<Option<Self>> {
        let goals = goals::goals(db, None)?;
        let openings = goals::openings(db, None)?;
        Ok((!goals.is_empty() || !openings.is_empty()).then_some(Self { goals, openings }))
    }

    pub fn len(&self) -> usize {
        self.goals.len() + self.openings.len()
    }

    pub fn restore(mut self, db: &Connection) -> Result<usize> {
        let mut count = 0;
        let mut ids = BTreeSet::new();
        let mut years = BTreeSet::new();
        // Parent wishes must exist before monthly links are validated.
        self.goals.sort_by_key(|g| g.period.len());
        for goal in self.goals {
            require(ids.insert(goal.id))?;
            count += goal.save(db, true)?;
        }
        for opening in self.openings {
            require(years.insert(opening.year))?;
            count += opening.save(db, true)?;
        }
        if count > 0 {
            advance(db)?;
        }
        Ok(count)
    }
}

#[cfg(test)]
mod tests;
