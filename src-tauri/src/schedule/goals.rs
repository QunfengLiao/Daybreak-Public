use crate::pages::check_image;
use crate::plans::{check_day, PlanError, Result};
use rusqlite::{params, Connection, OptionalExtension};
use serde::{Deserialize, Serialize};
use uuid::Uuid;

use super::{bump, require};

#[derive(Debug, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Goal {
    pub id: Uuid,
    pub period: String,
    pub title: String,
    #[serde(default)]
    pub note: String,
    pub done: bool,
    pub parent: Option<Uuid>,
    pub due: Option<String>,
    #[serde(default)]
    pub art: u8,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub picture: Option<String>,
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Opening {
    pub year: u16,
    pub motto: String,
    #[serde(default)]
    pub art: u8,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub picture: Option<String>,
}

fn check_art(art: u8, picture: Option<&str>) -> Result<()> {
    require(art <= 49)?;
    if let Some(image) = picture {
        require(art == 0)?;
        check_image(image, 800_000)?;
    }
    Ok(())
}

fn uuid(value: String) -> rusqlite::Result<Uuid> {
    Uuid::parse_str(&value).map_err(|_| rusqlite::Error::InvalidQuery)
}

fn goal_row(row: &rusqlite::Row<'_>) -> rusqlite::Result<Goal> {
    Ok(Goal {
        id: uuid(row.get(0)?)?,
        period: row.get(1)?,
        title: row.get(2)?,
        parent: row.get::<_, Option<String>>(3)?.map(uuid).transpose()?,
        due: row.get(4)?,
        done: row.get(5)?,
        art: row.get(6)?,
        picture: row.get(7)?,
        note: row.get(8)?,
    })
}

pub(super) fn goals(db: &Connection, pictures: Option<u16>) -> Result<Vec<Goal>> {
    // Only the annual spread needs photos. Export requests all years at once.
    let mut q = db.prepare(
        "SELECT id,period,title,parent,due,done,art,
        CASE WHEN ?1 IS NULL OR period=CAST(?1 AS TEXT) THEN picture END,note
        FROM planner_goals ORDER BY length(period),rowid",
    )?;
    let values = q
        .query_map([pictures], goal_row)?
        .collect::<rusqlite::Result<_>>()?;
    Ok(values)
}

pub(super) fn openings(db: &Connection, year: Option<u16>) -> Result<Vec<Opening>> {
    let mut q=db.prepare("SELECT year,motto,art,picture FROM year_openings WHERE ?1 IS NULL OR year=?1 ORDER BY year")?;
    let values = q
        .query_map([year], |r| {
            Ok(Opening {
                year: r.get(0)?,
                motto: r.get(1)?,
                art: r.get(2)?,
                picture: r.get(3)?,
            })
        })?
        .collect::<rusqlite::Result<_>>()?;
    Ok(values)
}

impl Opening {
    pub(super) fn save(&self, db: &Connection, restore: bool) -> Result<usize> {
        require(
            (1900..=2100).contains(&self.year)
                && self.motto.chars().count() <= 52
                && !self.motto.contains('\0'),
        )?;
        check_art(self.art, self.picture.as_deref())?;
        Ok(db.execute(
          "INSERT INTO year_openings(year,motto,art,picture) VALUES(?1,?2,?3,?4)
           ON CONFLICT(year) DO UPDATE SET motto=excluded.motto,art=excluded.art,picture=excluded.picture WHERE NOT ?5",
          params![self.year,self.motto.trim(),self.art,self.picture,restore])?)
    }
}

pub(crate) fn check_link(db: &Connection, id: &str) -> Result<()> {
    require(db.query_row(
        "SELECT EXISTS(SELECT 1 FROM planner_goals WHERE id=?1 AND length(period)=7)",
        [id],
        |r| r.get(0),
    )?)
}

impl Goal {
    pub(super) fn save(&self, db: &Connection, restore: bool) -> Result<usize> {
        require(self.period.is_ascii() && matches!(self.period.len(), 4 | 7))?;
        let annual = self.period.len() == 4;
        let year = &self.period[..4];
        require(("1900"..="2100").contains(&year))?;
        check_day(&format!(
            "{}-01",
            if annual {
                format!("{year}-01")
            } else {
                self.period.clone()
            }
        ))?;
        let title = self.title.trim();
        require(
            !title.is_empty()
                && title.chars().count() <= 120
                && !title.contains(['\0', '\r', '\n']),
        )?;
        require(self.note.chars().count() <= 320 && !self.note.contains('\0'))?;
        if let Some(day) = &self.due {
            check_day(day)?;
            require(day.starts_with(&self.period))?;
        }
        if let Some(parent) = self.parent {
            require(
                !annual
                    && db.query_row(
                        "SELECT EXISTS(SELECT 1 FROM planner_goals WHERE id=?1 AND period=?2)",
                        params![parent.to_string(), year],
                        |r| r.get(0),
                    )?,
            )?;
        }
        require(annual || (self.picture.is_none() && self.art == 0))?;
        check_art(self.art, self.picture.as_deref())?;
        let id = self.id.to_string();
        let old = db
            .query_row("SELECT period FROM planner_goals WHERE id=?1", [&id], |r| {
                r.get::<_, String>(0)
            })
            .optional()?;
        require(old.as_ref().is_none_or(|period| *period == self.period))?;
        Ok(db.execute(
           "INSERT INTO planner_goals(id,period,title,parent,due,done,art,picture,note) VALUES(?1,?2,?3,?4,?5,?6,?7,?8,?9)
            ON CONFLICT(id) DO UPDATE SET title=excluded.title,parent=excluded.parent,due=excluded.due,done=excluded.done,
              art=excluded.art,picture=excluded.picture,note=excluded.note WHERE NOT ?10",
           params![id,self.period,title,self.parent.map(|p|p.to_string()),self.due,self.done,self.art,self.picture,self.note.trim(),restore])?)
    }
}

pub(super) struct RemovedGoal {
    goal: Goal,
    tasks: Vec<(String, String)>,
    children: Vec<String>,
}

impl RemovedGoal {
    pub(super) fn delete(db: &Connection, id: Uuid) -> Result<Self> {
        let id = id.to_string();
        let goal = db
            .query_row(
                "SELECT id,period,title,parent,due,done,art,picture,note FROM planner_goals WHERE id=?1",
                [&id],
                goal_row,
            )
            .optional()?
            .ok_or(PlanError::Missing)?;
        let tasks = db
            .prepare("SELECT id,day FROM plans WHERE goal=?1")?
            .query_map([&id], |r| Ok((r.get(0)?, r.get(1)?)))?
            .collect::<rusqlite::Result<Vec<(String, String)>>>()?;
        let children = db
            .prepare("SELECT id FROM planner_goals WHERE parent=?1")?
            .query_map([&id], |r| r.get(0))?
            .collect::<rusqlite::Result<_>>()?;
        bump(db, tasks.iter().map(|(_, at)| at.as_str()))?;
        db.execute("DELETE FROM planner_goals WHERE id=?1", [id])?;
        Ok(Self {
            goal,
            tasks,
            children,
        })
    }

    pub(super) fn restore(&self, db: &Connection) -> Result<()> {
        self.goal.save(db, false)?;
        let goal = self.goal.id.to_string();
        for (id, _) in &self.tasks {
            db.execute("UPDATE plans SET goal=?1 WHERE id=?2", params![goal, id])?;
        }
        for id in &self.children {
            db.execute(
                "UPDATE planner_goals SET parent=?1 WHERE id=?2",
                params![goal, id],
            )?;
        }
        bump(db, self.tasks.iter().map(|(_, at)| at.as_str()))
    }
}
