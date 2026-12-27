use serde::{Deserialize, Serialize};
use time::{macros::format_description, Date};
use uuid::Uuid;

pub type Result<T> = std::result::Result<T, PlanError>;

// Errors cross IPC as stable codes, never as SQL, paths or personal text.
#[derive(Clone, Copy, Debug, Eq, PartialEq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum PlanError {
    InvalidDay,
    InvalidTitle,
    InvalidNote,
    InvalidPage,
    Stale,
    Missing,
    Unavailable,
    NewerDatabase,
    AlreadyScheduled,
    VerifierUnavailable,
    VerificationRequired,
    InFocus,
    PendingDraft,
}

#[derive(Debug, Serialize, Deserialize, Eq, PartialEq)]
#[serde(deny_unknown_fields)]
pub struct Plan {
    pub id: String,
    pub title: String,
    pub note: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub category: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub goal: Option<String>,
    pub priority: bool,
    pub completed: bool,
}

#[derive(Debug, Serialize, Deserialize, Eq, PartialEq)]
#[serde(deny_unknown_fields)]
pub struct Day {
    pub day: String,
    pub revision: u32,
    pub plans: Vec<Plan>,
    #[serde(
        rename = "undoRevision",
        skip_serializing_if = "Option::is_none",
        skip_deserializing
    )]
    pub undo_revision: Option<u32>,
}

#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Change<T> {
    pub day: String,
    pub revision: u32,
    pub id: Uuid,
    pub value: T,
}

impl<T> Change<T> {
    pub fn map(self, convert: impl FnOnce(T) -> Action) -> Change<Action> {
        Change {
            day: self.day,
            revision: self.revision,
            id: self.id,
            value: convert(self.value),
        }
    }
}

#[derive(Debug, Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
pub struct Text {
    pub title: String,
    pub note: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub category: Option<String>,
}

#[derive(Debug)]
pub enum Action {
    Save(Text),
    Remove,
    Priority(bool),
    Complete(bool),
}

pub fn check_day(day: &str) -> Result<()> {
    if day.len() != 10
        || day.starts_with("0000")
        || Date::parse(day, format_description!("[year]-[month]-[day]")).is_err()
    {
        return Err(PlanError::InvalidDay);
    }
    Ok(())
}

pub fn check_category(category: Option<&str>) -> Result<()> {
    if let Some(name) = category {
        if name.trim() != name
            || matches!(name, "" | "全部" | "未分类" | "总专注")
            || name.chars().count() > 20
            || name.chars().any(char::is_control)
        {
            return Err(PlanError::InvalidPage);
        }
    }
    Ok(())
}

impl Text {
    pub fn validate(&self) -> Result<(&str, &str)> {
        check_category(self.category.as_deref())?;
        let (title, note) = (self.title.trim(), self.note.trim());
        if title.is_empty() || title.chars().count() > 120 || title.contains(['\n', '\r', '\0']) {
            return Err(PlanError::InvalidTitle);
        }
        if note.chars().count() > 1000 || note.contains('\0') {
            return Err(PlanError::InvalidNote);
        }
        Ok((title, note))
    }
}
