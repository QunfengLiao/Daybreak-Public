use crate::plans::{check_day, PlanError, Result};
use crate::storage::Database;
use rusqlite::{Connection, OptionalExtension, TransactionBehavior};
use serde::{Deserialize, Serialize};

// Sessions live only in this app instance. A revision change in another
// instance invalidates an outstanding authorization, even after off → on.
#[derive(Default)]
pub(crate) struct Access {
    serial: u64,
    permit: Option<u32>,
}

#[derive(Deserialize, Clone, Copy, PartialEq)]
#[serde(rename_all = "camelCase")]
pub enum Action {
    Status,
    Open,
    Close,
    Enable,
    Disable,
}

#[derive(Debug, Serialize)]
pub struct Status {
    enabled: bool,
    due: bool,
}

fn preference(conn: &Connection) -> Result<(u32, bool)> {
    let row: Option<(u32, String)> = conn
        .query_row(
            "SELECT revision,content FROM notebook_pages WHERE key='cycle-privacy'",
            [],
            |r| Ok((r.get(0)?, r.get(1)?)),
        )
        .optional()?;
    match row {
        None => Ok((0, false)),
        Some((rev, s)) => Ok((
            rev,
            serde_json::from_str(&s).map_err(|_| PlanError::Unavailable)?,
        )),
    }
}

// Only a dot is needed on the Life page. Never pre-load a closed calendar.
fn status(conn: &Connection, today: &str) -> Result<Status> {
    Ok(Status {
        enabled: preference(conn)?.1,
        due: conn.query_row(
            "SELECT EXISTS(SELECT 1 FROM notebook_pages
             WHERE key='cycle' AND json_extract(content,'$.reminder') <= ?1)",
            [today],
            |r| r.get(0),
        )?,
    })
}

impl Database {
    pub(crate) fn require_private_access(&self, conn: &Connection) -> Result<()> {
        let (revision, enabled) = preference(conn)?;
        if enabled
            && self
                .access
                .lock()
                .map_err(|_| PlanError::Unavailable)?
                .permit
                != Some(revision)
        {
            return Err(PlanError::VerificationRequired);
        }
        Ok(())
    }

    pub fn privacy(
        &self,
        action: Action,
        today: &str,
        verify: impl FnOnce() -> Result<()>,
    ) -> Result<Status> {
        check_day(today)?;
        if action == Action::Status {
            return status(&self.open()?, today);
        }
        let ticket = {
            let mut gate = self.access.lock().map_err(|_| PlanError::Unavailable)?;
            gate.serial = gate.serial.wrapping_add(1);
            if matches!(action, Action::Close | Action::Open) {
                gate.permit = None;
            }
            gate.serial
        };
        let mut db = self.open()?;
        if action == Action::Close {
            return status(&db, today);
        }
        let original = preference(&db)?;
        if original.1 || action != Action::Open {
            // Do not block the database, timer or page edits while the OS dialog is open.
            verify()?;
        }
        let tx = db.transaction_with_behavior(TransactionBehavior::Immediate)?;
        let mut gate = self.access.lock().map_err(|_| PlanError::Unavailable)?;
        if gate.serial != ticket || preference(&tx)? != original {
            return Err(PlanError::Stale);
        }
        if matches!(action, Action::Enable | Action::Disable) {
            let value = if action == Action::Enable {
                "true"
            } else {
                "false"
            };
            tx.execute(
                "INSERT INTO notebook_pages(key,revision,content) VALUES('cycle-privacy',1,?1)
                 ON CONFLICT(key) DO UPDATE SET revision=revision+1,content=excluded.content",
                [value],
            )?;
        }
        let (revision, enabled) = preference(&tx)?;
        let state = status(&tx, today)?;
        tx.commit()?;
        gate.permit = enabled.then_some(revision);
        Ok(state)
    }
}

#[cfg(target_os = "windows")]
pub fn verify(window: &tauri::WebviewWindow) -> Result<()> {
    use windows::{
        core::{factory, HSTRING},
        Security::Credentials::UI::{
            UserConsentVerificationResult as Outcome, UserConsentVerifier,
            UserConsentVerifierAvailability,
        },
        Win32::System::WinRT::{
            IUserConsentVerifierInterop, RoInitialize, RoUninitialize, RO_INIT_MULTITHREADED,
        },
    };
    use windows_future::IAsyncOperation;
    let parent = window.hwnd().map_err(|_| PlanError::Unavailable)?;
    // This command runs on a blocking worker. Pair every successful initialization
    // with a release on the same worker, including cancellation and early errors.
    struct Apartment;
    impl Drop for Apartment {
        fn drop(&mut self) {
            // SAFETY: Apartment is only constructed after a successful RoInitialize.
            unsafe { RoUninitialize() }
        }
    }
    // SAFETY: No COM objects are moved off this thread.
    unsafe { RoInitialize(RO_INIT_MULTITHREADED) }.map_err(|_| PlanError::VerifierUnavailable)?;
    let _apartment = Apartment;
    let available = UserConsentVerifier::CheckAvailabilityAsync()
        .and_then(|op| op.join())
        .map_err(|_| PlanError::VerifierUnavailable)?;
    if available != UserConsentVerifierAvailability::Available {
        return Err(PlanError::VerifierUnavailable);
    }
    let interop = factory::<UserConsentVerifier, IUserConsentVerifierInterop>()
        .map_err(|_| PlanError::VerifierUnavailable)?;
    // SAFETY: Tauri supplies the calling main window. The OS owns the UI and
    // credentials. Only the outcome returns to Daybreak.
    let request: IAsyncOperation<Outcome> = unsafe {
        interop.RequestVerificationForWindowAsync(parent, &HSTRING::from("Daybreak · 确认是你本人"))
    }
    .map_err(|_| PlanError::VerifierUnavailable)?;
    match request.join() {
        Ok(Outcome::Verified) => Ok(()),
        _ => Err(PlanError::VerificationRequired),
    }
}

#[cfg(not(target_os = "windows"))]
pub fn verify(_: &tauri::WebviewWindow) -> Result<()> {
    Err(PlanError::VerifierUnavailable)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::pages::Page;

    const TODAY: &str = "2026-12-26";

    fn sample() -> Page {
        Page::Cycle {
            entries: vec![],
            reminder: Some(TODAY.into()),
        }
    }

    #[test]
    fn private_calendar_requires_consent_for_changes_and_reopens() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("test.db");
        let db = Database::new(path.clone());
        let ok = || Ok(());
        let cancel = || Err(PlanError::VerificationRequired);
        let no_prompt = || panic!("should not prompt");
        let entry = db.privacy(Action::Open, TODAY, no_prompt).unwrap();
        assert!(!entry.enabled && !entry.due);
        db.save_page(0, sample()).unwrap();
        assert!(db.privacy(Action::Enable, TODAY, cancel).is_err());
        assert!(
            !db.privacy(Action::Status, TODAY, no_prompt)
                .unwrap()
                .enabled
        );
        assert!(db.privacy(Action::Enable, TODAY, ok).unwrap().enabled);
        db.save_page(1, sample()).unwrap();
        db.privacy(Action::Close, TODAY, no_prompt).unwrap();
        let locked = db.privacy(Action::Status, TODAY, no_prompt).unwrap();
        assert!(locked.due && locked.enabled);
        assert!(db.privacy(Action::Open, TODAY, cancel).is_err());
        assert!(matches!(
            db.page("cycle"),
            Err(PlanError::VerificationRequired)
        ));
        assert!(matches!(
            db.save_page(2, sample()),
            Err(PlanError::VerificationRequired)
        ));
        let other = Database::new(path);
        assert!(other.page("cycle").is_err());
        assert!(other.page("cycle-privacy").is_err());
        assert!(other.privacy(Action::Disable, TODAY, cancel).is_err());
        db.privacy(Action::Open, TODAY, ok).unwrap();
        assert_eq!(db.page("cycle").unwrap().revision, 2);
        other.privacy(Action::Disable, TODAY, ok).unwrap();
        other.privacy(Action::Enable, TODAY, ok).unwrap();
        assert!(db.page("cycle").is_err());
        other.privacy(Action::Disable, TODAY, ok).unwrap();
        assert_eq!(db.page("cycle").unwrap().revision, 2);
    }

    #[test]
    fn closing_during_verification_never_reopens_the_private_page() {
        let dir = tempfile::tempdir().unwrap();
        let db = Database::new(dir.path().join("test.db"));
        db.privacy(Action::Enable, TODAY, || Ok(())).unwrap();
        let result = db.privacy(Action::Open, TODAY, || {
            db.privacy(Action::Close, TODAY, || panic!("no prompt"))?;
            Ok(())
        });
        assert!(matches!(result, Err(PlanError::Stale)));
        assert!(db.page("cycle").is_err());
    }
}
