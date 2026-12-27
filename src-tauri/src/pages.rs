use crate::plans::{check_category, check_day, PlanError, Result, Text};
use crate::storage::Database;
use rusqlite::{params, OptionalExtension, TransactionBehavior};
use serde::{Deserialize, Serialize};
use uuid::Uuid;

pub mod categories;

#[derive(Debug, Serialize, Deserialize)]
#[serde(tag = "kind", rename_all = "camelCase", deny_unknown_fields)]
pub enum Page {
    Notebook {
        font: String,
        cover: Option<String>,
        #[serde(skip_serializing_if = "Option::is_none")]
        jacket: Option<String>,
    },
    Cycle {
        entries: Vec<Period>,
        reminder: Option<String>,
    },
    Draft {
        day: String,
        draft: Option<PlanDraft>,
    },
    Journal {
        day: String,
        body: String,
        #[serde(skip_serializing_if = "Option::is_none")]
        image: Option<String>,
    },
    Life {
        events: Vec<Event>,
        #[serde(skip_serializing_if = "Option::is_none")]
        important: Option<Uuid>,
    },
    Focus {
        active: Option<Timer>,
        records: Vec<Session>,
        minutes: u16,
        sound: bool,
        #[serde(default, skip_serializing_if = "Vec::is_empty")]
        categories: Vec<String>,
        // v5 stored only additions. A palette marks a complete ordered catalogue,
        // including the case where the user deleted every category.
        #[serde(skip_serializing_if = "Option::is_none")]
        palette: Option<Vec<u16>>,
        #[serde(default, skip_serializing_if = "Vec::is_empty")]
        goals: Vec<WeeklyGoal>,
    },
    Appearance {
        skin: String,
        photo: Option<Photo>,
    },
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct PlanDraft {
    id: Uuid,
    existing: bool,
    title: String,
    note: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    category: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    original: Option<Text>,
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Period {
    start: String,
    end: Option<String>,
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Photo {
    src: String,
    x: f64,
    y: f64,
    zoom: f64,
    opacity: u8,
    enabled: bool,
    // Missing in older notebooks. Keep their combined postcard/desktop behaviour.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub(crate) presentation: Option<Presentation>,
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(tag = "mode", rename_all = "camelCase", deny_unknown_fields)]
pub(crate) enum Presentation {
    Postcard {},
    Personal { cover: bool },
    Background { card: bool },
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Event {
    id: Uuid,
    title: String,
    date: String,
    mode: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    repeat: Option<Anniversary>,
    #[serde(skip_serializing_if = "Option::is_none")]
    remind: Option<i8>,
    #[serde(skip_serializing_if = "Option::is_none")]
    image: Option<String>,
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Anniversary {
    calendar: String,
    year: Option<i32>,
    month: u32,
    day: u32,
    leap: bool,
}

impl Event {
    fn validate(&self) -> Result<()> {
        require(
            valid_label(&self.title) && matches!(self.remind, None | Some(-1 | 0 | 1 | 3 | 7 | 14)),
        )?;
        if let Some(image) = &self.image {
            check_image(image, 800_000)?;
        }
        match (&*self.mode, &self.repeat) {
            // v0.2 annual records carry a Gregorian date including the year.
            ("since" | "together" | "until" | "annual", None) => check_day(&self.date),
            ("annual" | "birthday", Some(r)) => {
                require(self.date.is_empty() && (1..=12).contains(&r.month))?;
                let year = r.year.unwrap_or(2000);
                require((1900..=2100).contains(&year))?;
                match r.calendar.as_str() {
                    "solar" => require(
                        !r.leap
                            && check_day(&format!("{year}-{:02}-{:02}", r.month, r.day)).is_ok(),
                    ),
                    "lunar" => require((1..=30).contains(&r.day)),
                    _ => Err(PlanError::InvalidPage),
                }
            }
            _ => Err(PlanError::InvalidPage),
        }
    }
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Timer {
    label: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    category: Option<String>,
    remaining_ms: u64,
    resumed_at: Option<u64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    source: Option<PlanSource>,
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
struct PlanSource {
    day: String,
    id: Uuid,
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Session {
    label: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    category: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    plan_id: Option<Uuid>,
    ended_at: u64,
    elapsed_ms: u64,
}

// Each edit takes effect on a local Monday and remains in effect until
// superseded. A zero-minute edit ends that target without rewriting past weeks.
#[derive(Debug, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct WeeklyGoal {
    week: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    category: Option<String>,
    minutes: u16,
}

fn check_schedule(categories: &[String], goals: &[WeeklyGoal]) -> Result<()> {
    use std::collections::HashSet;
    use time::{macros::format_description, Date, Weekday};
    let mut names = HashSet::new();
    for name in categories {
        check_category(Some(name))?;
        require(names.insert(name))?;
    }
    let mut keys = HashSet::new();
    for goal in goals {
        check_category(goal.category.as_deref())?;
        let date = Date::parse(&goal.week, format_description!("[year]-[month]-[day]"))
            .map_err(|_| PlanError::InvalidPage)?;
        require(
            date.year() > 0
                && date.weekday() == Weekday::Monday
                && goal.minutes <= 7 * 24 * 60
                && keys.insert((&goal.week, &goal.category)),
        )?;
    }
    Ok(())
}

#[derive(Debug, Serialize, Default)]
pub struct Snapshot {
    pub revision: u32,
    pub page: Option<Page>,
}

fn require(valid: bool) -> Result<()> {
    valid.then_some(()).ok_or(PlanError::InvalidPage)
}

pub(crate) fn check_image(src: &str, max: usize) -> Result<()> {
    let image = src
        .strip_prefix("data:image/jpeg;base64,")
        .ok_or(PlanError::InvalidPage)?;
    require(
        (4..=max).contains(&image.len())
            && image.starts_with("/9j/")
            && image
                .bytes()
                .all(|b| b.is_ascii_alphanumeric() || matches!(b, b'+' | b'/' | b'=')),
    )
}

fn valid_label(text: &str) -> bool {
    !text.trim().is_empty() && text.chars().count() <= 120 && !text.contains(['\0', '\r', '\n'])
}

impl Page {
    pub(crate) fn needs_archive_v7(&self) -> bool {
        matches!(self, Self::Focus { records, .. } if records.iter().any(|r| r.plan_id.is_some()))
    }

    pub(crate) fn needs_archive_v6(&self) -> bool {
        matches!(
            self,
            Self::Life {
                important: Some(_),
                ..
            } | Self::Focus {
                palette: Some(_),
                ..
            }
        )
    }

    pub(crate) fn needs_archive_v5(&self) -> bool {
        match self {
            Self::Notebook { jacket, .. } => jacket.is_some(),
            Self::Focus {
                records,
                categories,
                goals,
                ..
            } => {
                !categories.is_empty()
                    || !goals.is_empty()
                    || records.iter().any(|r| r.category.is_some())
            }
            _ => false,
        }
    }

    // A write's address is derived from the validated content, never from a separate key.
    pub(crate) fn key(&self) -> Result<String> {
        match self {
            Self::Notebook {
                font,
                cover,
                jacket,
            } => {
                require(matches!(&**font, "serif" | "pen" | "sans"))?;
                if let Some(key) = jacket {
                    require(matches!(
                        key.as_str(),
                        "paper"
                            | "petal"
                            | "coast"
                            | "lilac"
                            | "editorial"
                            | "poster"
                            | "cinema"
                            | "forest"
                    ))?;
                }
                if let Some(src) = cover {
                    check_image(src, 4_000_000)?;
                }
                Ok("notebook".into())
            }
            Self::Cycle { entries, reminder } => {
                if let Some(date) = reminder {
                    check_day(date)?;
                }
                let mut next: Option<&String> = None;
                for entry in entries {
                    check_day(&entry.start)?;
                    if let Some(end) = &entry.end {
                        check_day(end)?;
                        require(end >= &entry.start)?;
                    }
                    if let Some(next) = next {
                        require(entry.end.as_ref().is_some_and(|end| end < next))?;
                    }
                    next = Some(&entry.start);
                }
                Ok("cycle".into())
            }
            Self::Draft { day, draft } => {
                check_day(day)?;
                if let Some(d) = draft {
                    check_category(d.category.as_deref())?;
                    // Keep invalid intermediate input recoverable, within a bounded scratch page.
                    require(
                        d.existing == d.original.is_some()
                            && d.title.len() + d.note.len() <= 100_000
                            && !d.title.contains('\0')
                            && !d.note.contains('\0'),
                    )?;
                    if let Some(original) = &d.original {
                        original.validate()?;
                    }
                }
                Ok(format!("draft:{day}"))
            }
            Self::Journal { day, body, image } => {
                check_day(day)?;
                if let Some(src) = image {
                    check_image(src, 800_000)?;
                }
                require(body.chars().count() <= 50_000 && !body.contains('\0'))?;
                Ok(format!("journal:{day}"))
            }
            Self::Life { events, important } => {
                let mut ids = std::collections::HashSet::new();
                for item in events {
                    item.validate()?;
                    require(ids.insert(item.id))?;
                }
                if let Some(id) = important {
                    require(ids.contains(id))?;
                }
                Ok("life".into())
            }
            Self::Focus {
                active,
                records,
                minutes,
                categories,
                palette,
                goals,
                ..
            } => {
                require((1..=180).contains(minutes))?;
                check_schedule(categories, goals)?;
                // 0..6 are theme tokens. 7..366 encode a hue, never arbitrary CSS.
                if let Some(inks) = palette {
                    require(
                        inks.len() == categories.len() && inks.iter().all(|color| *color <= 366),
                    )?;
                }
                if let Some(timer) = active {
                    check_category(timer.category.as_deref())?;
                    if let Some(plan) = &timer.source {
                        check_day(&plan.day)?;
                    }
                    require(
                        valid_label(&timer.label)
                            && (1..=u64::from(*minutes) * 60_000).contains(&timer.remaining_ms),
                    )?;
                }
                for session in records {
                    check_category(session.category.as_deref())?;
                    require(
                        valid_label(&session.label)
                            && (1..=180 * 60_000).contains(&session.elapsed_ms),
                    )?;
                }
                Ok("focus".into())
            }
            Self::Appearance { skin, photo } => {
                require(
                    !skin.is_empty()
                        && skin.len() <= 32
                        && skin.bytes().all(|b| b.is_ascii_lowercase()),
                )?;
                if let Some(p) = photo {
                    check_image(&p.src, 4_000_000)?;
                    require(
                        (0.0..=100.0).contains(&p.x)
                            && (0.0..=100.0).contains(&p.y)
                            && (1.0..=3.0).contains(&p.zoom)
                            && p.opacity <= if p.presentation.is_some() { 100 } else { 35 },
                    )?;
                }
                Ok("appearance".into())
            }
        }
    }
}

#[derive(Debug, Serialize)]
pub struct JournalEntry {
    pub day: String,
    pub excerpt: String,
    pub photo: bool,
}

impl Database {
    // Return short previews only, without image payloads or other kinds of records.
    pub fn journal_entries(&self, query: &str, before: Option<&str>) -> Result<Vec<JournalEntry>> {
        if let Some(day) = before {
            check_day(day)?;
        }
        require(query.chars().count() <= 120 && !query.contains('\0'))?;
        let conn = self.open()?;
        let mut statement = conn.prepare(
            "WITH entries AS (
               SELECT substr(key,9) AS day,trim(json_extract(content,'$.body')) AS body,
                    json_extract(content,'$.image') IS NOT NULL AS photo
               FROM notebook_pages WHERE key GLOB 'journal:*' AND (?1 IS NULL OR key < 'journal:'||?1)
             )
             SELECT day,substr(body,max(1,instr(lower(body),lower(?2))-12),60),photo
               FROM entries WHERE (length(body)>0 OR photo)
                 AND (instr(lower(body),lower(?2))>0 OR instr(day,?2)>0)
               ORDER BY day DESC LIMIT 40",
        )?;
        let entries = statement.query_map(params![before, query.trim()], |row| {
            Ok(JournalEntry {
                day: row.get(0)?,
                excerpt: row.get(1)?,
                photo: row.get(2)?,
            })
        })?;
        Ok(entries.collect::<rusqlite::Result<Vec<_>>>()?)
    }

    pub fn page(&self, key: &str) -> Result<Snapshot> {
        if let Some(day) = key
            .strip_prefix("journal:")
            .or_else(|| key.strip_prefix("draft:"))
        {
            check_day(day)?;
        } else {
            require(matches!(
                key,
                "life" | "focus" | "appearance" | "notebook" | "cycle"
            ))?;
        }
        let mut db = self.open()?;
        let tx = db.transaction()?;
        if key == "cycle" {
            self.require_private_access(&tx)?;
        }
        let row: Option<(u32, String)> = tx
            .query_row(
                "SELECT revision, content FROM notebook_pages WHERE key=?1",
                [key],
                |r| Ok((r.get(0)?, r.get(1)?)),
            )
            .optional()?;
        let Some((revision, json)) = row else {
            return Ok(Snapshot::default());
        };
        let page: Page = serde_json::from_str(&json).map_err(|_| PlanError::Unavailable)?;
        require(page.key()? == key)?;
        Ok(Snapshot {
            revision,
            page: Some(page),
        })
    }

    pub fn save_page(&self, revision: u32, page: Page) -> Result<u32> {
        let mut conn = self.open()?;
        let tx = conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
        let next = self.write_page(&tx, revision, &page)?;
        tx.commit()?;
        Ok(next)
    }

    fn write_page(
        &self,
        tx: &rusqlite::Transaction<'_>,
        revision: u32,
        page: &Page,
    ) -> Result<u32> {
        let key = page.key()?;
        let content = serde_json::to_string(page).map_err(|_| PlanError::InvalidPage)?;
        if key == "cycle" {
            self.require_private_access(tx)?;
        }
        let changed = if revision == 0 {
            tx.execute("INSERT INTO notebook_pages(key,revision,content) VALUES(?1,1,?2) ON CONFLICT(key) DO NOTHING",params![key,content])?
        } else {
            tx.execute("UPDATE notebook_pages SET content=?1, revision=revision+1 WHERE key=?2 AND revision=?3",params![content,key,revision])?
        };
        if changed != 1 {
            return Err(PlanError::Stale);
        }
        revision.checked_add(1).ok_or(PlanError::Unavailable)
    }
}
