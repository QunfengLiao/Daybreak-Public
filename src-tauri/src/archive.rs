use crate::pages::Page;
use crate::plans::{check_day, Day, PlanError, Result, Text};
use crate::storage::{snapshot, Database};
use rusqlite::{params, TransactionBehavior};
use serde::{Deserialize, Serialize};
use std::collections::HashSet;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Origin {
    first_day: String,
    fresh: bool,
}

// A private metadata entry cannot be edited through save_page. Its value only
// moves earlier, e.g. when merging an older backup into an existing notebook.
fn remember_first(tx: &rusqlite::Transaction<'_>, day: &str) -> Result<usize> {
    check_day(day)?;
    Ok(tx.execute(
        "INSERT INTO notebook_pages(key,revision,content) VALUES('origin',1,json_quote(?1))
        ON CONFLICT(key) DO UPDATE SET content=excluded.content,revision=revision+1
        WHERE excluded.content < content",
        [day],
    )?)
}

impl Database {
    pub fn origin(&self, today: &str) -> Result<Origin> {
        check_day(today)?;
        let mut conn = self.open()?;
        let tx = conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
        let fresh: bool = tx.query_row(
            "SELECT NOT EXISTS(SELECT 1 FROM notebook_pages) AND NOT EXISTS(SELECT 1 FROM days)",
            [],
            |r| r.get(0),
        )?;
        // Older versions had no install date. Only actual notebook entries
        // count here. A birthday, cycle date or a calendar visit is not a page.
        let first_day: String = tx.query_row(
            "SELECT min(d) FROM (
                SELECT ?1 d
                UNION ALL SELECT json_extract(content,'$') FROM notebook_pages WHERE key='origin'
                UNION ALL SELECT min(day) FROM plans WHERE length(day)=10
                UNION ALL SELECT date(min(created_at),'unixepoch','localtime') FROM plans
                UNION ALL SELECT min(substr(key,9)) FROM notebook_pages
                    WHERE key LIKE 'journal:%' AND (length(trim(json_extract(content,'$.body')))>0 OR json_extract(content,'$.image') IS NOT NULL)
                UNION ALL SELECT date(json_extract(value,'$.endedAt')/1000,'unixepoch','localtime')
                    FROM notebook_pages n,json_each(n.content,'$.records') WHERE n.key='focus'
            ) WHERE d BETWEEN '1900-01-01' AND '2100-12-31'",
            [today],
            |r| r.get(0),
        )?;
        remember_first(&tx, &first_day)?;
        tx.commit()?;
        Ok(Origin { first_day, fresh })
    }
}

#[derive(Serialize)]
pub struct Activity {
    day: String,
    plans: u32,
    done: u32,
    words: u32,
    photo: bool,
}

impl Database {
    pub fn year(&self, year: u16) -> Result<Vec<Activity>> {
        if !(1900..=2100).contains(&year) {
            return Err(PlanError::InvalidDay);
        }
        let mut conn = self.open()?;
        let tx = conn.transaction()?;
        let mut query=tx.prepare(
          "SELECT day,sum(total),sum(done),sum(words),max(photo) FROM (
           SELECT day,count(*) AS total,count(completed_at) AS done,0 AS words,0 AS photo FROM plans WHERE day LIKE ?1 GROUP BY day
           UNION ALL
           SELECT substr(key,9),0,0,length(trim(json_extract(content,'$.body'))),json_extract(content,'$.image') IS NOT NULL FROM notebook_pages WHERE key LIKE 'journal:'||?1
           ) GROUP BY day ORDER BY day"
        )?;
        let rows = query
            .query_map([format!("{year}-%")], |r| {
                Ok(Activity {
                    day: r.get(0)?,
                    plans: r.get(1)?,
                    done: r.get(2)?,
                    words: r.get(3)?,
                    photo: r.get(4)?,
                })
            })?
            .collect::<rusqlite::Result<Vec<_>>>()?;
        Ok(rows)
    }
}

#[cfg(any(target_os = "windows", target_os = "macos", test))]
mod portable {
    use super::*;
    use std::io::{Read, Write};
    use std::path::Path;

    const MAX: u64 = 256 * 1024 * 1024;

    #[derive(Serialize, Deserialize)]
    #[serde(deny_unknown_fields)]
    struct Archive {
        version: u16,
        #[serde(default)]
        first_day: Option<String>,
        #[serde(default, skip_serializing_if = "Option::is_none")]
        schedule: Option<crate::schedule::Extras>,
        days: Vec<Day>,
        pages: Vec<Page>,
    }

    impl Database {
        // Read all records with one transaction. Never include paths, credentials or cycle data.
        fn collect_archive(&self) -> Result<Archive> {
            let mut conn = self.open()?;
            let tx = conn.transaction()?;
            let mut days = Vec::new();
            let mut query = tx.prepare("SELECT DISTINCT day FROM plans ORDER BY day")?;
            for day in query.query_map([], |r| r.get::<_, String>(0))? {
                days.push(snapshot(&tx, &day?)?);
            }
            let mut pages = Vec::new();
            let mut query=tx.prepare("SELECT key,content FROM notebook_pages WHERE key IN ('appearance','life','focus','notebook') OR key LIKE 'journal:%' ORDER BY key")?;
            let mut rows = query.query([])?;
            while let Some(row) = rows.next()? {
                let content: String = row.get(1)?;
                let mut page: Page =
                    serde_json::from_str(&content).map_err(|_| PlanError::InvalidPage)?;
                if page.key()? != row.get::<_, String>(0)? {
                    return Err(PlanError::InvalidPage);
                }
                // Omit the in-progress label, plan link and elapsed state as well.
                if let Page::Focus { active, .. } = &mut page {
                    *active = None;
                }
                pages.push(page);
            }
            let schedule = crate::schedule::Extras::collect(&tx)?;
            let has_schedule = schedule.is_some()
                || days
                    .iter()
                    .any(|day| day.day.len() != 10 || day.plans.iter().any(|p| p.goal.is_some()))
                || pages.iter().any(Page::needs_archive_v7);
            Ok(Archive {
                version: if has_schedule {
                    7
                } else if pages.iter().any(Page::needs_archive_v6) {
                    6
                } else if days.iter().any(|d| d.plans.iter().any(|p| p.category.is_some()))
                    || pages.iter().any(Page::needs_archive_v5) {
                    5
                } else if pages.iter().any(|page| {
                    matches!(page, Page::Appearance { photo: Some(p), .. } if p.presentation.is_some())
                }) {
                    4
                } else if pages
                    .iter()
                    .any(|p| matches!(p, Page::Journal { image: Some(_), .. }))
                {
                    3
                } else {
                    2
                },
                first_day: tx.query_row(
                    "SELECT min(json_extract(content,'$')) FROM notebook_pages WHERE key='origin'",
                    [],
                    |r| r.get(0),
                )?,
                schedule,
                days,
                pages,
            })
        }
        pub(crate) fn write_archive(&self, path: &Path) -> Result<usize> {
            let archive = self.collect_archive()?;
            let bytes = serde_json::to_vec(&archive).map_err(|_| PlanError::InvalidPage)?;
            if bytes.len() as u64 > MAX {
                return Err(PlanError::InvalidPage);
            }
            let mut file = std::fs::OpenOptions::new()
                .write(true)
                .create_new(true)
                .open(path)
                .map_err(|e| {
                    if e.kind() == std::io::ErrorKind::AlreadyExists {
                        PlanError::Stale
                    } else {
                        PlanError::Unavailable
                    }
                })?;
            if file
                .write_all(&bytes)
                .and_then(|_| file.sync_all())
                .is_err()
            {
                drop(file);
                // Only remove the incomplete file created above, never an older backup.
                let _ = std::fs::remove_file(path);
                return Err(PlanError::Unavailable);
            }
            Ok(archive.days.len()
                + archive.pages.len()
                + archive
                    .schedule
                    .as_ref()
                    .map_or(0, crate::schedule::Extras::len)
                + usize::from(archive.first_day.is_some()))
        }
        fn restore_archive(&self, path: &Path) -> Result<usize> {
            let file = std::fs::File::open(path).map_err(|_| PlanError::Unavailable)?;
            if file.metadata().map_err(|_| PlanError::Unavailable)?.len() > MAX {
                return Err(PlanError::InvalidPage);
            }
            let mut bytes = Vec::new();
            file.take(MAX + 1)
                .read_to_end(&mut bytes)
                .map_err(|_| PlanError::Unavailable)?;
            if bytes.len() as u64 > MAX {
                return Err(PlanError::InvalidPage);
            }
            let archive: Archive =
                serde_json::from_slice(&bytes).map_err(|_| PlanError::InvalidPage)?;
            if !matches!(archive.version, 1..=7)
                || (archive.version < 7
                    && (archive.schedule.is_some()
                        || archive.pages.iter().any(Page::needs_archive_v7)))
            {
                return Err(PlanError::InvalidPage);
            }
            let mut conn = self.open()?;
            let tx = conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
            let mut inserted = 0;
            if let Some(first) = archive.first_day {
                inserted += remember_first(&tx, &first)?;
            }
            let mut keys = HashSet::new();
            let mut plan_ids = HashSet::new();
            if let Some(extras) = archive.schedule {
                inserted += extras.restore(&tx)?;
            }
            for day in archive.days {
                crate::schedule::check_bucket(&day.day)?;
                let dated = day.day.len() == 10;
                if archive.version < 7 && (!dated || day.plans.iter().any(|p| p.goal.is_some())) {
                    return Err(PlanError::InvalidPage);
                }
                if !keys.insert(day.day.clone()) || day.plans.is_empty() {
                    return Err(PlanError::InvalidPage);
                }
                let occupied = dated
                    && tx.query_row(
                        "SELECT EXISTS(SELECT 1 FROM plans WHERE day=?1)",
                        [&day.day],
                        |r| r.get::<_, bool>(0),
                    )?;
                let mut added = false;
                for item in day.plans {
                    let id = uuid::Uuid::parse_str(&item.id).map_err(|_| PlanError::InvalidPage)?;
                    if !plan_ids.insert(id)
                        || (!dated && item.priority)
                        || (item.priority && item.completed)
                    {
                        return Err(PlanError::InvalidPage);
                    }
                    if let Some(goal) = &item.goal {
                        crate::schedule::check_link(&tx, goal)?;
                    }
                    let text = Text {
                        title: item.title,
                        note: item.note,
                        category: item.category,
                    };
                    let (title, note) = text.validate()?;
                    // An old copy may now live on a different day or in a pool.
                    // Never move it back or duplicate it during a merge.
                    if occupied
                        || tx.query_row(
                            "SELECT EXISTS(SELECT 1 FROM plans WHERE id=?1)",
                            [id.to_string()],
                            |r| r.get::<_, bool>(0),
                        )?
                    {
                        continue;
                    }
                    if !added {
                        tx.execute("INSERT INTO days(day,revision) VALUES(?1,1) ON CONFLICT(day) DO UPDATE SET revision=revision+1",[&day.day])?;
                        added = true;
                    }
                    tx.execute(
                        "INSERT INTO plans(day,id,title,note,priority,completed_at,category,goal)
                        VALUES(?1,?2,?3,?4,?5,CASE WHEN ?6 THEN unixepoch() END,?7,?8)",
                        params![
                            day.day,
                            id.to_string(),
                            title,
                            note,
                            item.priority,
                            item.completed,
                            text.category,
                            item.goal
                        ],
                    )?;
                }
                inserted += usize::from(added);
            }
            for mut page in archive.pages {
                let key = page.key()?;
                if !keys.insert(key.clone())
                    || (!matches!(&*key, "life" | "appearance" | "focus" | "notebook")
                        && !key.starts_with("journal:"))
                {
                    return Err(PlanError::InvalidPage);
                }
                // A restored snapshot must not start timers, sounds or applications.
                if let Page::Focus { active, .. } = &mut page {
                    *active = None;
                }
                let content = serde_json::to_string(&page).map_err(|_| PlanError::InvalidPage)?;
                inserted+=tx.execute("INSERT INTO notebook_pages(key,revision,content) VALUES(?1,1,?2) ON CONFLICT(key) DO NOTHING",params![key,content])?;
            }
            tx.commit()?;
            Ok(inserted)
        }
        #[cfg(any(target_os = "windows", target_os = "macos"))]
        pub fn transfer(&self, restore: bool) -> Result<Option<usize>> {
            let picker = rfd::FileDialog::new().add_filter("Daybreak 手帐备份", &["daybreak"]);
            if restore {
                picker
                    .set_title("从备份补回缺失的页面")
                    .pick_file()
                    .map(|path| self.restore_archive(&path))
                    .transpose()
            } else {
                picker
                    .set_title("保存一份新备份")
                    .set_file_name("Daybreak.daybreak")
                    .save_file()
                    .map(|path| {
                        let count = self.write_archive(&path)?;
                        // Bookkeeping failure cannot undo a successful file export.
                        let _ = self.record_export();
                        Ok(count)
                    })
                    .transpose()
            }
        }
    }

    #[test]
    fn portable_schedule_links_survive_moves_merges_and_invalid_photos() {
        use serde_json::{from_value, json, to_value, Value};
        use uuid::Uuid;
        let dir = tempfile::tempdir().unwrap();
        let source = Database::new(dir.path().join("source.db"));
        let date = "2027-01-04";
        let id = Uuid::from_u128;
        let photo = "data:image/jpeg;base64,/9j/";
        let mut revision = 0;
        for change in [
            json!({"kind":"opening","opening":{"year":2027,"motto":"写给春天","picture":photo}}),
            json!({"kind":"goal","goal":{"id":id(1),"period":"2027","title":"云游","done":false,"picture":photo}}),
            json!({"kind":"goal","goal":{"id":id(2),"period":"2027-01","title":"出发","done":false,"parent":id(1)}}),
            json!({"kind":"tasks","edits":[
                {"kind":"save","at":"week:2027-01-04","id":id(3),"text":{"title":"查车次","note":""},"goal":id(2)},
                {"kind":"save","at":"inbox","id":id(4),"text":{"title":"买雨伞","note":""}},
                {"kind":"save","at":date,"id":id(5),"text":{"title":"订车票","note":""},"goal":id(2)}
            ]}),
        ] {
            let view = source
                .edit_schedule(2027, true, revision, from_value(change).unwrap())
                .unwrap();
            revision = to_value(view).unwrap()["revision"].as_u64().unwrap() as u32;
        }
        let session = json!({"kind":"focus","active":null,"minutes":25,"sound":false,"records":[
            {"label":"订车票","planId":id(5),"elapsedMs":1000,"endedAt":1798012800000u64}]});
        source
            .save_page(0, from_value(session.clone()).unwrap())
            .unwrap();
        let path = dir.path().join("plans.daybreak");
        assert_eq!(source.write_archive(&path), Ok(7));
        let mut file: Value = serde_json::from_slice(&std::fs::read(&path).unwrap()).unwrap();
        assert_eq!(file["version"], 7);
        let target = Database::new(dir.path().join("target.db"));
        assert_eq!(target.restore_archive(&path), Ok(7));
        let full = to_value(target.schedule(2027, true).unwrap()).unwrap();
        let small = to_value(target.schedule(2027, false).unwrap()).unwrap();
        assert_eq!(full["opening"]["picture"], photo);
        assert_eq!(full["goals"][0]["picture"], photo);
        assert!(!small.to_string().contains(photo));
        assert_eq!(
            to_value(target.page("focus").unwrap().page).unwrap(),
            session
        );
        assert_eq!(full["entries"].as_array().unwrap().len(), 3);
        let change =
            json!({"kind":"tasks","edits":[{"kind":"move","id":id(5),"from":date,"at":"inbox"}]});
        target
            .edit_schedule(
                2027,
                false,
                full["revision"].as_u64().unwrap() as u32,
                from_value(change).unwrap(),
            )
            .unwrap();
        assert_eq!(target.restore_archive(&path), Ok(0));
        assert!(target.read(date).unwrap().plans.is_empty());
        let other = Database::new(dir.path().join("bad.db"));
        file["schedule"]["openings"][0]["picture"] = json!("https://example.invalid/import");
        std::fs::write(&path, file.to_string()).unwrap();
        assert_eq!(other.restore_archive(&path), Err(PlanError::InvalidPage));
        assert_eq!(
            to_value(other.schedule(2027, true).unwrap()).unwrap()["goals"],
            json!([])
        );
    }

    #[test]
    fn empty_managed_catalogue_survives_backup_and_restore() {
        use serde_json::{from_value, json, to_value};
        let dir = tempfile::tempdir().unwrap();
        let db = Database::new(dir.path().join("test.db"));
        let data = json!({"kind":"focus","palette":[],"active":null,"records":[],
            "minutes":45,"sound":false});
        let change = from_value(json!({"from":"英语"})).unwrap();
        db.edit_category(0, from_value(data.clone()).unwrap(), change)
            .unwrap();
        let path = dir.path().join("test.daybreak");
        assert_eq!(db.write_archive(&path), Ok(1));
        let bytes = std::fs::read(&path).unwrap();
        assert_eq!(
            serde_json::from_slice::<serde_json::Value>(&bytes).unwrap()["version"],
            6
        );
        let copy = Database::new(dir.path().join("restored.db"));
        assert_eq!(copy.restore_archive(&path), Ok(1));
        let saved = to_value(copy.page("focus").unwrap().page).unwrap();
        assert_eq!(saved, data);
    }

    #[test]
    fn only_an_existing_occasion_can_be_starred_and_restored() {
        use serde_json::{from_value, json, to_value};
        let temp = tempfile::tempdir().unwrap();
        let source = Database::new(temp.path().join("source.db"));
        let target = Database::new(temp.path().join("target.db"));
        let id = uuid::Uuid::from_u128(1);
        let other = uuid::Uuid::from_u128(2);
        let life = json!({"kind":"life","important":id,"events":[
            {"id":id,"title":"星空","mode":"since","date":"2026-12-25","remind":-1},
            {"id":other,"title":"见面","mode":"until","date":"2027-02-03","remind":3}
        ]});
        source
            .save_page(0, from_value(life.clone()).unwrap())
            .unwrap();
        let mut invalid = life.clone();
        invalid["important"] = json!([id, other]);
        assert!(from_value::<Page>(invalid.clone()).is_err());
        invalid["important"] = json!(uuid::Uuid::from_u128(3));
        assert_eq!(
            source.save_page(1, from_value(invalid).unwrap()),
            Err(PlanError::InvalidPage)
        );
        let path = temp.path().join("choice.daybreak");
        assert_eq!(source.write_archive(&path), Ok(1));
        let raw = std::fs::read(&path).unwrap();
        assert_eq!(
            serde_json::from_slice::<serde_json::Value>(&raw).unwrap()["version"],
            6
        );
        assert_eq!(target.restore_archive(&path), Ok(1));
        assert_eq!(to_value(target.page("life").unwrap().page).unwrap(), life);
    }

    #[test]
    fn categories_targets_and_jacket_round_trip_without_the_running_timer() {
        use crate::plans::{Action, Change};
        use serde_json::{from_value, json, to_value};
        let temp = tempfile::tempdir().unwrap();
        let source = Database::new(temp.path().join("a.db"));
        let target = Database::new(temp.path().join("b.db"));
        let day = "2026-12-21";
        let plan = source
            .apply(Change {
                day: day.into(),
                revision: 0,
                id: uuid::Uuid::from_u128(17),
                value: Action::Save(Text {
                    title: "错题整理".into(),
                    note: String::new(),
                    category: Some("数学".into()),
                }),
            })
            .unwrap();
        let mut focus = json!({"kind":"focus","minutes":25,"sound":false,
            "records":[{"label":"错题整理","endedAt":1798012800000u64,"elapsedMs":120000,"category":"数学"}],
            "goals":[{"week":day,"category":"数学","minutes":90},{"week":"2026-12-28","category":"数学","minutes":0}],
            "categories":["古诗词"],"active":{"label":"正在计时","remainingMs":70000,"category":"英语"}});
        let book = json!({"kind":"notebook","font":"pen","jacket":"petal","cover":null});
        source
            .save_page(0, from_value(focus.clone()).unwrap())
            .unwrap();
        source
            .save_page(0, from_value(book.clone()).unwrap())
            .unwrap();
        let path = temp.path().join("test.daybreak");
        assert_eq!(source.write_archive(&path), Ok(3));
        let exported = std::fs::read_to_string(&path).unwrap();
        assert!(!exported.contains("正在计时"));
        assert_eq!(
            serde_json::from_str::<serde_json::Value>(&exported).unwrap()["version"],
            5
        );
        assert_eq!(target.restore_archive(&path), Ok(3));
        focus["active"] = json!(null);
        assert_eq!(to_value(target.page("focus").unwrap().page).unwrap(), focus);
        assert_eq!(
            to_value(target.page("notebook").unwrap().page).unwrap(),
            book
        );
        assert_eq!(target.read(day).unwrap().plans, plan.plans);
    }

    #[test]
    fn photo_layouts_round_trip_without_changing_legacy_notebooks() {
        let tmp = tempfile::tempdir().unwrap();
        for (index, presentation) in [
            None,
            Some(serde_json::json!({"mode": "postcard"})),
            Some(serde_json::json!({"mode": "personal", "cover": true})),
            Some(serde_json::json!({"mode": "background", "card": false})),
        ]
        .into_iter()
        .enumerate()
        {
            let src = Database::new(tmp.path().join(format!("source-{index}.db")));
            let dst = Database::new(tmp.path().join(format!("restored-{index}.db")));
            let mut page = serde_json::json!({
                "kind":"appearance","skin":"forest","photo":{
                    "src":"data:image/jpeg;base64,/9j/","x":42.0,"y":79.0,"zoom":1.2,
                    "opacity":17,"enabled":true
                }
            });
            if let Some(layout) = presentation {
                page["photo"]["presentation"] = layout;
                page["photo"]["opacity"] = serde_json::json!(82);
            }
            let record: Page = serde_json::from_value(page.clone()).unwrap();
            src.save_page(0, record).unwrap();
            let file = tmp.path().join(format!("photos-{index}.daybreak"));
            src.write_archive(&file).unwrap();
            let value: serde_json::Value =
                serde_json::from_slice(&std::fs::read(&file).unwrap()).unwrap();
            assert_eq!(value["version"], if index == 0 { 2 } else { 4 });
            dst.restore_archive(&file).unwrap();
            let saved = dst.page("appearance").unwrap().page.unwrap();
            assert_eq!(serde_json::to_value(saved).unwrap(), page);
            page["photo"]["opacity"] = serde_json::json!(101);
            let invalid: Page = serde_json::from_value(page.clone()).unwrap();
            assert_eq!(invalid.key(), Err(PlanError::InvalidPage));
            page["photo"]["presentation"] = serde_json::json!({"mode": "postcard", "cover": true});
            assert!(serde_json::from_value::<Page>(page.clone()).is_err());
            page["photo"]["presentation"] = serde_json::json!({"mode": "unrecognized"});
            assert!(serde_json::from_value::<Page>(page).is_err());
        }
    }

    #[test]
    fn first_page_survives_empty_restarts_and_backup() {
        let tmp = tempfile::tempdir().unwrap();
        let db = Database::new(tmp.path().join("book.db"));
        let first = "2026-12-26";
        assert!(db.origin(first).unwrap().fresh);
        assert!(!db.origin(first).unwrap().fresh);
        db.read("1998-01-01").unwrap();
        assert_eq!(db.origin("2027-01-08").unwrap().first_day, first);
        assert!(db.year(2026).unwrap().is_empty());
        let path = tmp.path().join("origin.daybreak");
        assert_eq!(db.write_archive(&path), Ok(1));
        let other = Database::new(tmp.path().join("other.db"));
        other.origin("2027-12-26").unwrap();
        assert_eq!(other.restore_archive(&path), Ok(1));
        assert_eq!(other.restore_archive(&path), Ok(0));
        assert_eq!(other.origin("2027-12-26").unwrap().first_day, first);
    }

    #[test]
    fn legacy_journals_are_accessible_but_personal_dates_are_not_pages() {
        let tmp = tempfile::tempdir().unwrap();
        let db = Database::new(tmp.path().join("legacy.db"));
        db.save_page(
            0,
            Page::Cycle {
                entries: vec![],
                reminder: Some("1990-01-01".into()),
            },
        )
        .unwrap();
        for (day, body) in [("2001-05-17", " "), ("2026-12-25", "晨光")] {
            db.save_page(
                0,
                Page::Journal {
                    day: day.into(),
                    body: body.into(),
                    image: None,
                },
            )
            .unwrap();
        }
        let origin = db.origin("2027-01-01").unwrap();
        assert_eq!(origin.first_day, "2026-12-25");
        assert!(!origin.fresh);
        let old = tmp.path().join("v1.daybreak");
        std::fs::write(&old,r#"{"version":1,"days":[],"pages":[{"kind":"journal","day":"2025-01-06","body":"夜"}]}"#).unwrap();
        db.restore_archive(&old).unwrap();
        assert_eq!(db.origin("2027-01-02").unwrap().first_day, "2025-01-06");
    }

    #[test]
    fn reads_old_text_backups_and_rejects_future_versions_without_changes() {
        let tmp = tempfile::tempdir().unwrap();
        let db = Database::new(tmp.path().join("restored.db"));
        let old = tmp.path().join("old.daybreak");
        let archive = serde_json::json!({
            "version":2, "first_day":"2025-01-02","days":[],
            "pages":[{"kind":"journal","day":"2025-01-03","body":"原来的手帐"},
            {"kind":"focus","minutes":25,"sound":false,"records":[],
              "active":{"label":"过去的任务","remainingMs":5000,"resumedAt":null}}]
        });
        std::fs::write(&old, archive.to_string()).unwrap();
        assert_eq!(db.restore_archive(&old), Ok(3));
        let active = serde_json::to_value(db.page("focus").unwrap().page).unwrap();
        assert!(active["active"].is_null());
        let text = tmp.path().join("text.daybreak");
        db.write_archive(&text).unwrap();
        let value: serde_json::Value =
            serde_json::from_slice(&std::fs::read(text).unwrap()).unwrap();
        assert_eq!(value["version"], 2);
        assert!(!value.to_string().contains("过去的任务"));
        let mut future = archive;
        future["version"] = serde_json::json!(99);
        future["first_day"] = serde_json::json!("2020-01-01");
        std::fs::write(&old, future.to_string()).unwrap();
        assert_eq!(db.restore_archive(&old), Err(PlanError::InvalidPage));
        assert_eq!(db.origin("2026-01-01").unwrap().first_day, "2025-01-02");
        assert_eq!(
            db.journal_entries("", None).unwrap()[0].excerpt,
            "原来的手帐"
        );
    }

    #[test]
    fn portable_backup_does_not_overwrite_or_import_device_state() {
        use crate::plans::{Action, Change};
        let tmp = tempfile::tempdir().unwrap();
        let a = Database::new(tmp.path().join("original.db"));
        let b = Database::new(tmp.path().join("read.db"));
        let day = "2027-01-01";
        a.save_page(
            0,
            Page::Cycle {
                entries: vec![],
                reminder: Some("2027-04-23".into()),
            },
        )
        .unwrap();
        a.apply(Change {
            day: day.into(),
            revision: 0,
            id: uuid::Uuid::from_u128(5),
            value: Action::Save(Text {
                title: "画画".into(),
                category: None,
                note: "".into(),
            }),
        })
        .unwrap();
        a.save_page(
            0,
            Page::Journal {
                day: day.into(),
                body: "明天继续".into(),
                image: Some("data:image/jpeg;base64,/9j/".into()),
            },
        )
        .unwrap();
        assert!(a.places("list", 0).unwrap().is_empty());
        let path = tmp.path().join("copy.daybreak");
        assert_eq!(a.write_archive(&path), Ok(2));
        let value: serde_json::Value =
            serde_json::from_slice(&std::fs::read(&path).unwrap()).unwrap();
        assert_eq!(value["version"], 3);
        assert_eq!(a.write_archive(&path), Err(PlanError::Stale));
        assert_eq!(b.restore_archive(&path), Ok(2));
        assert_eq!(b.restore_archive(&path), Ok(0));
        assert_eq!(b.year(2027).unwrap()[0].words, 4);
        assert!(b.year(2027).unwrap()[0].photo);
        assert_eq!(b.read(day).unwrap().plans[0].title, "画画");
        let c = Database::new(tmp.path().join("rollback.db"));
        let bad = std::fs::read_to_string(&path)
            .unwrap()
            .replace("明天继续", "\\u0000");
        std::fs::write(&path, bad).unwrap();
        assert_eq!(c.restore_archive(&path), Err(PlanError::InvalidPage));
        assert!(c.read(day).unwrap().plans.is_empty());
    }
}
