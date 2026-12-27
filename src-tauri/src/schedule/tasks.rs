use super::{bump, check_bucket, ensure_inactive, goals, require};
use crate::plans::{Plan, PlanError, Result, Text};
use crate::storage::{complete, plan_row};
use rusqlite::{params, Connection, OptionalExtension};
use serde::Deserialize;
use std::collections::BTreeSet;
use uuid::Uuid;

#[derive(Debug, Deserialize)]
#[serde(tag = "kind", rename_all = "camelCase", deny_unknown_fields)]
pub enum Edit {
    Save {
        id: Uuid,
        from: Option<String>,
        at: String,
        text: Text,
        goal: Option<Uuid>,
    },
    Move {
        id: Uuid,
        from: String,
        at: String,
    },
    Remove {
        id: Uuid,
        from: String,
    },
    Check {
        id: Uuid,
        from: String,
        done: bool,
    },
}

struct Original {
    at: String,
    plan: Plan,
    position: i64,
    created: i64,
    updated: i64,
    completed: Option<i64>,
    pinned: bool,
}

// Kept only in the main process, until the next change. Even a delete can be
// reversed without losing order, completion time or tomorrow's provenance.
pub(super) struct Batch {
    rows: Vec<(String, Option<Original>)>,
    continuations: BTreeSet<(String, String)>,
    buckets: BTreeSet<String>,
}

fn original(db: &Connection, id: &str) -> Result<Option<Original>> {
    Ok(db.query_row(
        "SELECT id,title,note,priority,completed_at IS NOT NULL,category,goal,day,position,
         created_at,updated_at,completed_at,EXISTS(SELECT 1 FROM completed_priority WHERE plan_id=?1)
         FROM plans WHERE id=?1",[id],|r| Ok(Original{
            plan:plan_row(r)?,at:r.get(7)?,position:r.get(8)?,created:r.get(9)?,updated:r.get(10)?,
            completed:r.get(11)?,pinned:r.get(12)?,
        })).optional()?)
}

fn no_draft(db: &Connection, id: &str, at: &str) -> Result<()> {
    if db.query_row(
        "SELECT EXISTS(SELECT 1 FROM notebook_pages WHERE key=?1 AND json_extract(content,'$.draft.id')=?2)",
        params![format!("draft:{at}"),id],|r|r.get::<_,bool>(0))? {
        return Err(PlanError::PendingDraft);
    }
    Ok(())
}

fn edges(db: &Connection, id: &str) -> Result<BTreeSet<(String, String)>> {
    let mut q = db.prepare(
        "SELECT source,destination FROM continuations WHERE source=?1 OR destination=?1",
    )?;
    let links = q
        .query_map([id], |r| Ok((r.get(0)?, r.get(1)?)))?
        .collect::<rusqlite::Result<_>>()?;
    Ok(links)
}

impl Batch {
    pub(super) fn before_delete(db: &Connection, id: &str, day: &str) -> Result<Self> {
        let old = original(db, id)?
            .filter(|o| o.at == day)
            .ok_or(PlanError::Missing)?;
        ensure_inactive(db, id)?;
        Ok(Self {
            rows: vec![(id.to_owned(), Some(old))],
            buckets: BTreeSet::from([day.to_owned()]),
            continuations: edges(db, id)?,
        })
    }

    pub(super) fn apply(db: &Connection, edits: Vec<Edit>) -> Result<Self> {
        require((1..=1000).contains(&edits.len()))?;
        let mut batch = Batch {
            rows: Vec::new(),
            continuations: BTreeSet::new(),
            buckets: BTreeSet::new(),
        };
        let mut ids = BTreeSet::new();
        let multiple = edits.len() > 1;
        for edit in &edits {
            let (id, from, to) = match edit {
                Edit::Save { id, from, at, .. } => (id, from.as_deref(), Some(at)),
                Edit::Move { id, from, at } => (id, Some(from.as_str()), Some(at)),
                Edit::Remove { id, from } | Edit::Check { id, from, .. } => {
                    (id, Some(from.as_str()), None)
                }
            };
            require(ids.insert(*id))?;
            let id = id.to_string();
            let prior = original(db, &id)?;
            if prior.as_ref().map(|p| p.at.as_str()) != from {
                return Err(PlanError::Stale);
            }
            if let Some(from) = from {
                batch.buckets.insert(from.to_owned());
                if !matches!(edit, Edit::Check { .. }) {
                    no_draft(db, &id, from)?;
                    if multiple || to.map(String::as_str) != Some(from) {
                        ensure_inactive(db, &id)?;
                    }
                }
                batch.continuations.extend(edges(db, &id)?);
            }
            if let Some(at) = to {
                check_bucket(at)?;
                super::check_origin(db, at)?;
                batch.buckets.insert(at.clone());
            }
            batch.rows.push((id, prior));
        }
        bump(db, batch.buckets.iter().map(String::as_str))?;
        for (edit, (id, prior)) in edits.into_iter().zip(&batch.rows) {
            match edit {
                Edit::Save { at, text, goal, .. } => {
                    let (title, note) = text.validate()?;
                    let link = goal.map(|g| g.to_string());
                    if let Some(key) = &link {
                        goals::check_link(db, key)?
                    }
                    if let Some(old) = prior {
                        if at != old.at {
                            move_to(db, id, &at)?
                        }
                        db.execute("UPDATE plans SET title=?2,note=?3,category=?4,goal=?5,updated_at=unixepoch() WHERE id=?1",
                            params![id,title,note,text.category,link])?;
                    } else {
                        db.execute("INSERT INTO plans(id,day,title,note,category,goal) VALUES(?1,?2,?3,?4,?5,?6)",
                            params![id,at,title,note,text.category,link])?;
                    }
                }
                Edit::Move { at, from, .. } => {
                    require(at != from)?;
                    move_to(db, id, &at)?;
                }
                Edit::Remove { .. } => {
                    db.execute("DELETE FROM plans WHERE id=?1", [id])?;
                }
                Edit::Check { from, done, .. } => {
                    complete(db, &from, id, done)?;
                }
            }
        }
        Ok(batch)
    }

    pub(super) fn restore(&self, db: &Connection) -> Result<()> {
        bump(db, self.buckets.iter().map(String::as_str))?;
        for (id, old) in &self.rows {
            if let Some(current) = original(db, id)? {
                no_draft(db, id, &current.at)?;
                if old.as_ref().is_none_or(|prior| prior.at != current.at) {
                    ensure_inactive(db, id)?;
                }
                db.execute("DELETE FROM plans WHERE id=?1", [id])?;
            }
        }
        for (id, old) in &self.rows {
            let Some(old) = old else { continue };
            let p = &old.plan;
            db.execute("INSERT INTO plans(position,id,day,title,note,priority,created_at,updated_at,completed_at,category,goal)
                VALUES(?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11)",
                params![old.position,id,old.at,p.title,p.note,p.priority,old.created,old.updated,old.completed,p.category,p.goal])?;
            if old.pinned {
                db.execute(
                    "INSERT INTO completed_priority(day,plan_id) VALUES(?1,?2)",
                    params![old.at, id],
                )?;
            }
        }
        for (src, dest) in &self.continuations {
            db.execute(
                "INSERT INTO continuations(source,destination) VALUES(?1,?2)",
                params![src, dest],
            )?;
        }
        Ok(())
    }
}

fn move_to(db: &Connection, id: &str, at: &str) -> Result<()> {
    // “安排明天” guards the original pair of consecutive days. Rescheduling
    // either plan breaks that pair. Batch::restore also restores these edges.
    db.execute(
        "DELETE FROM continuations WHERE source=?1 OR destination=?1",
        [id],
    )?;
    db.execute("DELETE FROM completed_priority WHERE plan_id=?1", [id])?;
    db.execute(
        "UPDATE plans SET day=?1,priority=0,updated_at=unixepoch() WHERE id=?2",
        params![at, id],
    )?;
    Ok(())
}
