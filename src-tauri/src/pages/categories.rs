use super::{check_category, require, Database, Page, PlanError, Result};
use rusqlite::{params, TransactionBehavior};
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct CategoryEdit {
    from: String,
    to: Option<String>,
}

#[derive(Debug, Serialize)]
pub struct CategoryUpdate {
    revision: u32,
    days: BTreeMap<String, u32>,
    drafts: BTreeMap<String, u32>,
}

impl CategoryEdit {
    fn validate(&self, page: &Page) -> Result<()> {
        check_category(Some(&self.from))?;
        check_category(self.to.as_deref())?;
        let Page::Focus {
            palette: Some(_),
            categories,
            records,
            active,
            goals,
            ..
        } = page
        else {
            return Err(PlanError::InvalidPage);
        };
        let changed = |name: &Option<String>| name.as_ref() != Some(&self.from);
        require(
            !categories.contains(&self.from)
                && self
                    .to
                    .as_ref()
                    .is_none_or(|name| categories.contains(name))
                && records.iter().all(|r| changed(&r.category))
                && goals.iter().all(|g| changed(&g.category))
                && active.as_ref().is_none_or(|a| changed(&a.category)),
        )
    }

    fn replace(&self, category: &mut Option<String>) {
        if category.as_ref() == Some(&self.from) {
            category.clone_from(&self.to);
        }
    }
}

impl Database {
    // The focus snapshot, all affected days and both sides of a plan draft must
    // change together. A failed or stale write leaves every revision untouched.
    pub fn edit_category(
        &self,
        revision: u32,
        page: Page,
        change: CategoryEdit,
    ) -> Result<CategoryUpdate> {
        change.validate(&page)?;
        let mut conn = self.open()?;
        let tx = conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
        let revision = self.write_page(&tx, revision, &page)?;
        let mut affected = tx.prepare(
            "UPDATE days SET revision=revision+1
             WHERE day IN (SELECT day FROM plans WHERE category=?1)
             RETURNING day,revision",
        )?;
        let days = affected
            .query_map([&change.from], |row| Ok((row.get(0)?, row.get(1)?)))?
            .collect::<rusqlite::Result<_>>()?;
        drop(affected);
        tx.execute(
            "UPDATE plans SET category=?2,updated_at=unixepoch() WHERE category=?1",
            params![change.from, change.to],
        )?;

        let mut pending = tx.prepare(
            "SELECT key,revision,content FROM notebook_pages
             WHERE key GLOB 'draft:*' AND (json_extract(content,'$.draft.category')=?1
               OR json_extract(content,'$.draft.original.category')=?1)",
        )?;
        let matching = pending
            .query_map([&change.from], |row| {
                Ok((
                    row.get::<_, String>(0)?,
                    row.get::<_, u32>(1)?,
                    row.get::<_, String>(2)?,
                ))
            })?
            .collect::<rusqlite::Result<Vec<_>>>()?;
        drop(pending);
        let mut drafts = BTreeMap::new();
        for (key, prior, json) in matching {
            let mut page: Page = serde_json::from_str(&json).map_err(|_| PlanError::InvalidPage)?;
            require(page.key()? == key)?;
            let Page::Draft {
                day,
                draft: Some(draft),
            } = &mut page
            else {
                return Err(PlanError::InvalidPage);
            };
            change.replace(&mut draft.category);
            if let Some(original) = &mut draft.original {
                change.replace(&mut original.category);
            }
            drafts.insert(day.clone(), self.write_page(&tx, prior, &page)?);
        }
        tx.commit()?;
        Ok(CategoryUpdate {
            revision,
            days,
            drafts,
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::plans::{Action, Change, Text};
    use serde_json::{from_value, json, to_value};
    use uuid::Uuid;

    const FIRST: &str = "2026-12-24";
    const NEXT: &str = "2026-12-25";
    const LATER: &str = "2027-01-06";

    fn focus(names: &[&str]) -> Page {
        from_value(
            json!({"kind":"focus","palette":vec![1; names.len()],"categories":names,"minutes":45,
            "active":null,"records":[],"sound":false}),
        )
        .unwrap()
    }

    fn save(id: u128, day: &str, revision: u32, name: &str) -> Change<Action> {
        Change {
            id: Uuid::from_u128(id),
            day: day.into(),
            revision,
            value: Action::Save(Text {
                title: format!("计划 {id}"),
                note: "便签".into(),
                category: Some(name.into()),
            }),
        }
    }

    fn rename() -> CategoryEdit {
        CategoryEdit {
            from: "数学".into(),
            to: Some("数分".into()),
        }
    }

    fn arrange(db: &Database) {
        db.apply(save(1, FIRST, 0, "数学")).unwrap();
        db.apply(save(2, FIRST, 1, "数学")).unwrap();
        db.apply(save(3, NEXT, 0, "英语")).unwrap();
        db.apply(save(4, LATER, 0, "数学")).unwrap();
        db.save_page(0, focus(&["数学", "英语"])).unwrap();
        let draft = json!({"kind":"draft","day":FIRST,"draft":{
            "existing":true,"id":Uuid::from_u128(1),"title":"正在修改","note":"便签","category":"英语",
            "original":{"title":"计划 1","note":"便签","category":"数学"}
        }});
        db.save_page(0, from_value(draft).unwrap()).unwrap();
    }

    #[test]
    fn updates_each_day_once_and_preserves_an_independently_changed_draft() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("test.db");
        let db = Database::new(path.clone());
        arrange(&db);
        let saved = db
            .edit_category(1, focus(&["数分", "英语"]), rename())
            .unwrap();
        assert_eq!(saved.revision, 2);
        assert_eq!(
            saved.days,
            BTreeMap::from([(FIRST.into(), 3), (LATER.into(), 2)])
        );
        assert_eq!(saved.drafts, BTreeMap::from([(FIRST.into(), 2)]));
        let next = Database::new(path);
        let date = next.read(FIRST).unwrap();
        assert_eq!(date.plans.len(), 2);
        assert!(date
            .plans
            .iter()
            .all(|p| p.category.as_deref() == Some("数分")));
        assert_eq!(next.read(NEXT).unwrap().revision, 1);
        assert_eq!(
            next.read(LATER).unwrap().plans[0].category.as_deref(),
            Some("数分")
        );
        assert_eq!(next.apply(save(1, FIRST, 2, "数学")), Err(PlanError::Stale));
        let draft = to_value(next.page(&format!("draft:{FIRST}")).unwrap().page).unwrap();
        assert_eq!(draft["draft"]["original"]["category"], "数分");
        assert_eq!(draft["draft"]["category"], "英语");
        assert_eq!(draft["draft"]["title"], "正在修改");
        let remove = CategoryEdit {
            from: "数分".into(),
            to: None,
        };
        next.edit_category(2, focus(&["英语"]), remove).unwrap();
        let date = next.read(FIRST).unwrap();
        assert_eq!(date.revision, 4);
        assert_eq!(next.read(LATER).unwrap().plans[0].category, None);
        assert!(date.plans.iter().all(|p| p.category.is_none()));
        assert_eq!(date.plans[0].note, "便签");
        let draft = to_value(next.page(&format!("draft:{FIRST}")).unwrap().page).unwrap();
        assert!(draft["draft"]["original"].get("category").is_none());
        assert_eq!(draft["draft"]["category"], "英语");
    }

    #[test]
    fn failed_draft_write_rolls_back_focus_plans_and_all_revisions() {
        let dir = tempfile::tempdir().unwrap();
        let db = Database::new(dir.path().join("test.db"));
        arrange(&db);
        let before = db.read(FIRST).unwrap();
        db.open().unwrap().execute_batch(
            "CREATE TRIGGER fail_draft BEFORE UPDATE ON notebook_pages WHEN NEW.key GLOB 'draft:*'
             BEGIN SELECT RAISE(ABORT, 'test transaction rollback'); END;"
        ).unwrap();
        for (revision, expected) in [(0, PlanError::Stale), (1, PlanError::Unavailable)] {
            let result = db.edit_category(revision, focus(&["数分", "英语"]), rename());
            assert_eq!(result.unwrap_err(), expected);
            assert_eq!(db.read(FIRST).unwrap(), before);
            let snapshot = db.page("focus").unwrap();
            assert_eq!(snapshot.revision, 1);
            assert_eq!(to_value(snapshot.page).unwrap()["categories"][0], "数学");
            assert_eq!(db.page(&format!("draft:{FIRST}")).unwrap().revision, 1);
        }
        for name in ["未分类", "总专注", "", " 数学"] {
            let invalid = CategoryEdit {
                from: name.into(),
                to: None,
            };
            assert_eq!(
                db.edit_category(1, focus(&[]), invalid).unwrap_err(),
                PlanError::InvalidPage
            );
        }
        assert_eq!(
            db.edit_category(1, focus(&["数学"]), rename()).unwrap_err(),
            PlanError::InvalidPage
        );
    }
}
