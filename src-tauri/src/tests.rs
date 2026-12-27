use super::{plans::*, storage::Database};
use rusqlite::Connection;
use tempfile::{tempdir, TempDir};
use uuid::Uuid;

const TODAY: &str = "2026-12-25";
const NEXT: &str = "2026-12-26";

#[test]
fn upgrading_v5_keeps_legacy_categories_and_never_assigns_an_important_day() {
    use serde_json::{json, to_value};
    let (dir, db) = setup();
    let path = dir.path().join("plans.db");
    let old = Connection::open(&path).unwrap();
    for migration in [
        include_str!("../migrations/001_plans.sql"),
        include_str!("../migrations/002_pages.sql"),
        include_str!("../migrations/003_priorities.sql"),
        include_str!("../migrations/004_continuations.sql"),
        include_str!("../migrations/005_plan_categories.sql"),
    ] {
        old.execute_batch(migration).unwrap();
    }
    let focus = json!({"kind":"focus","records":[],"active":null,"sound":false,
        "categories":["古文"],"minutes":45,"goals":[{"week":"2026-12-21","minutes":60,"category":"古文"}]});
    let life = json!({"kind":"life","events":[{"id":Uuid::from_u128(9),
        "title":"启程","date":TODAY,"mode":"until","remind":1}]});
    for (key, data) in [("focus", &focus), ("life", &life)] {
        old.execute(
            "INSERT INTO notebook_pages(key,revision,content) VALUES (?1,4,?2)",
            [key, &data.to_string()],
        )
        .unwrap();
    }
    drop(old);
    for (key, expected) in [("life", life), ("focus", focus)] {
        let page = db.page(key).unwrap();
        assert_eq!(page.revision, 4);
        assert_eq!(to_value(page.page).unwrap(), expected);
    }
    let conn = Database::new(path).open().unwrap();
    assert_eq!(
        conn.pragma_query_value(None, "user_version", |row| row.get::<_, u32>(0))
            .unwrap(),
        7
    );
}

#[test]
fn categories_survive_edits_and_continuations_but_are_optional_on_old_rows() {
    let (dir, db) = setup();
    let conn = Connection::open(dir.path().join("plans.db")).unwrap();
    for migration in [
        include_str!("../migrations/001_plans.sql"),
        include_str!("../migrations/002_pages.sql"),
        include_str!("../migrations/003_priorities.sql"),
        include_str!("../migrations/004_continuations.sql"),
    ] {
        conn.execute_batch(migration).unwrap();
    }
    conn.execute("INSERT INTO days(day,revision) VALUES(?1,1)", [TODAY])
        .unwrap();
    conn.execute(
        "INSERT INTO plans(id,day,title,note) VALUES(?1,?2,'复习','')",
        [Uuid::from_u128(1).to_string(), TODAY.into()],
    )
    .unwrap();
    drop(conn);
    assert_eq!(db.read(TODAY).unwrap().plans[0].category, None);
    let save = |name: &str| {
        Action::Save(Text {
            title: "复习".into(),
            note: String::new(),
            category: Some(name.into()),
        })
    };
    for bad in [" ", "语文 ", "未分类", "不\n行", "总专注"] {
        assert_eq!(
            db.apply(change(TODAY, 1, 1, save(bad))),
            Err(PlanError::InvalidPage)
        );
    }
    db.apply(change(TODAY, 1, 1, save("数学"))).unwrap();
    let next = db.continue_plan(carry(TODAY, 2, 0, 2)).unwrap();
    assert_eq!(next.plans[0].category.as_deref(), Some("数学"));
    db.apply(change(TODAY, 2, 1, text("复习"))).unwrap();
    assert_eq!(db.read(TODAY).unwrap().plans[0].category, None);
    assert_eq!(db.read(NEXT).unwrap(), next);
}

#[test]
fn invalid_categories_or_weekly_targets_do_not_replace_the_focus_page() {
    use crate::pages::Page;
    use serde_json::{from_value, json};
    let (_dir, db) = setup();
    let focus = json!({"kind":"focus","minutes":25,"sound":true,"records":[],
        "categories":["阅读"], "active":null,
        "goals":[{"week":"2026-12-21","minutes":60},{"week":"2026-12-21","minutes":30,"category":"阅读"}]});
    db.save_page(0, from_value::<Page>(focus.clone()).unwrap())
        .unwrap();
    for (field, value) in [
        ("categories", json!(["英语", "英语"])),
        ("categories", json!(["超".repeat(21)])),
        ("palette", json!([])),
        ("palette", json!([3, 4])),
        ("palette", json!([367])),
        ("goals", json!([{"week":"2026-12-22","minutes":25}])),
        ("goals", json!([{"week":"2026-12-21","minutes":10081}])),
        (
            "goals",
            json!([{"week":"2026-12-21","minutes":1},{"week":"2026-12-21","minutes":2}]),
        ),
        (
            "active",
            json!({"label":"练习","remainingMs":9000,"category":" 语文"}),
        ),
        (
            "records",
            json!([{"label":"练习","elapsedMs":9000,"endedAt":20000,"category":"全部"}]),
        ),
    ] {
        let mut invalid = focus.clone();
        invalid[field] = value;
        assert_eq!(
            db.save_page(1, from_value::<Page>(invalid).unwrap()),
            Err(PlanError::InvalidPage)
        );
    }
    assert_eq!(db.page("focus").unwrap().revision, 1);
}

#[test]
fn active_timer_keeps_only_a_valid_link_and_accepts_legacy_timers() {
    use crate::pages::Page;
    use serde_json::{from_value, json, to_value};
    let (_dir, db) = setup();
    let mut data = json!({"kind":"focus","minutes":25,"sound":false,"records":[],
        "active":{"label":"同名的计划","remainingMs":56000,"resumedAt":null}});
    assert_eq!(
        db.save_page(0, from_value::<Page>(data.clone()).unwrap()),
        Ok(1)
    );
    assert_eq!(to_value(db.page("focus").unwrap().page).unwrap(), data);
    data["active"]["source"] = json!({"day":TODAY,"id":"b14b4525-d805-457d-bf16-f03dccfb28af"});
    assert_eq!(
        db.save_page(1, from_value::<Page>(data.clone()).unwrap()),
        Ok(2)
    );
    assert_eq!(to_value(db.page("focus").unwrap().page).unwrap(), data);
    data["active"]["source"]["day"] = json!("2026-02-29");
    assert_eq!(
        db.save_page(2, from_value::<Page>(data).unwrap()),
        Err(PlanError::InvalidDay)
    );
    assert_eq!(db.page("focus").unwrap().revision, 2);
}

#[test]
fn committing_a_plan_consumes_only_the_matching_draft_atomically() {
    use crate::pages::Page;
    use serde_json::{from_value, json, to_value};
    let (_dir, db) = setup();
    let draft = |title| {
        from_value::<Page>(json!({"kind":"draft","day":TODAY,"draft":{
            "id":Uuid::from_u128(1),"title":title,"note":"待核对","existing":false
        }}))
        .unwrap()
    };
    let key = format!("draft:{TODAY}");
    assert_eq!(db.save_page(0, draft("原稿")), Ok(1));
    assert_eq!(db.save_page(1, draft("另一窗口")), Ok(2));
    assert_eq!(db.save_page(1, draft("抢写")), Err(PlanError::Stale));
    assert_eq!(
        db.apply_editor(change(TODAY, 0, 1, text("过时的计划")), Some(1)),
        Err(PlanError::Stale)
    );
    assert_eq!(db.read(TODAY).unwrap().revision, 0);
    assert_eq!(
        db.apply_editor(change(TODAY, 0, 1, text("")), Some(2)),
        Err(PlanError::InvalidTitle)
    );
    let saved = to_value(db.page(&key).unwrap().page).unwrap();
    assert_eq!(saved["draft"]["title"], "另一窗口");
    assert!(db.year(2026).unwrap().is_empty());
    db.apply_editor(change(TODAY, 0, 1, text("现在记下")), Some(2))
        .unwrap();
    let page = db.page(&key).unwrap();
    assert_eq!(page.revision, 3);
    assert!(to_value(page.page).unwrap()["draft"].is_null());
    assert_eq!(db.save_page(2, draft("迟来的写入")), Err(PlanError::Stale));
    assert_eq!(db.page(&format!("draft:{NEXT}")).unwrap().revision, 0);
}

#[test]
fn personal_pages_validate_and_keep_cycles_separate() {
    use crate::pages::Page;
    use serde_json::{from_value, json};
    let (_dir, db) = setup();
    let value = json!({"kind":"cycle","entries":[{"start":NEXT,"end":null},{"start":"2026-11-22","end":"2026-11-26"}],"reminder":"2027-01-24"});
    let mut bad = value.clone();
    bad["entries"][1]["end"] = json!(NEXT);
    assert_eq!(
        db.save_page(0, from_value::<Page>(bad).unwrap()),
        Err(PlanError::InvalidPage)
    );
    assert_eq!(db.save_page(0, from_value::<Page>(value).unwrap()), Ok(1));
    assert_eq!(db.page("life").unwrap().revision, 0);
    let settings = json!({"kind":"notebook","font":"pen","cover":null});
    assert_eq!(
        db.save_page(0, from_value::<Page>(settings).unwrap()),
        Ok(1)
    );
}

#[test]
fn life_preserves_existing_dates_and_validates_yearless_birthdays() {
    use crate::pages::Page;
    use serde_json::{from_value, json, to_value};
    let (_dir, db) = setup();
    let old = json!({"id":Uuid::from_u128(1),"title":"周年日","mode":"annual","date":"2024-02-29"});
    let birthday = json!({"id":Uuid::from_u128(2),"title":"生日","mode":"birthday","date":"","repeat":{
        "calendar":"lunar","month":6,"day":30,"leap":true
    },"remind":7});
    let mut data = json!({"kind":"life","events":[old,birthday]});
    let page = || from_value::<Page>(data.clone()).unwrap();
    assert_eq!(db.save_page(0, page()), Ok(1));
    let restored = to_value(db.page("life").unwrap().page).unwrap();
    assert_eq!(restored["events"][0], data["events"][0]);
    assert_eq!(restored["events"][1]["repeat"]["day"], 30);
    data["events"][1]["image"] = json!("https://example.org/private");
    assert_eq!(
        db.save_page(1, from_value(data.clone()).unwrap()),
        Err(PlanError::InvalidPage)
    );
    data["events"][1]["image"] = json!(null);
    data["events"][1]["repeat"] = json!({"calendar":"solar","month":2,"day":30,"leap":false});
    assert_eq!(
        db.save_page(1, from_value(data).unwrap()),
        Err(PlanError::InvalidPage)
    );
    assert_eq!(db.page("life").unwrap().revision, 1);
}

#[test]
fn adding_pages_preserves_v1_data_and_separates_dated_writes() {
    use crate::pages::Page;
    let (dir, db) = setup();
    let file = dir.path().join("plans.db");
    {
        let old = Connection::open(&file).unwrap();
        old.execute_batch(include_str!("../migrations/001_plans.sql"))
            .unwrap();
        old.execute_batch("INSERT INTO days VALUES('2026-12-25', 3);
            INSERT INTO plans(id,day,title,note,priority) VALUES('old','2026-12-25','复习','第三章',1)").unwrap();
    }
    let journal = || Page::Journal {
        day: TODAY.into(),
        body: "完成第三章。\n明天继续。".into(),
        image: None,
    };
    assert_eq!(db.save_page(0, journal()), Ok(1));
    assert_eq!(db.save_page(0, journal()), Err(PlanError::Stale));
    assert_eq!(db.save_page(1, journal()), Ok(2));
    let db = Database::new(file);
    let day = db.read(TODAY).unwrap();
    assert_eq!(day.revision, 3);
    assert!(day.plans[0].priority);
    assert_eq!(day.plans[0].note, "第三章");
    assert_eq!(db.page(&format!("journal:{NEXT}")).unwrap().revision, 0);
    let snap = db.page(&format!("journal:{TODAY}")).unwrap();
    assert_eq!(snap.revision, 2);
    assert_eq!(
        serde_json::to_value(snap.page).unwrap(),
        serde_json::to_value(journal()).unwrap()
    );
}

#[test]
fn journal_index_is_dated_searchable_and_does_not_return_images() {
    use crate::pages::Page;
    let (_dir, db) = setup();
    for (day, body, image) in [
        (TODAY, "早上海边散步 🎨\n天亮了", None),
        (NEXT, "", Some("data:image/jpeg;base64,/9j/".into())),
        ("2026-12-27", "  ", None),
    ] {
        db.save_page(
            0,
            Page::Journal {
                day: day.into(),
                body: body.into(),
                image,
            },
        )
        .unwrap();
    }
    let all = db.journal_entries("", None).unwrap();
    assert_eq!(all.len(), 2);
    assert_eq!(all[0].day, NEXT);
    assert!(all[0].photo);
    assert_eq!(all[0].excerpt, "");
    assert_eq!(db.journal_entries("海边", None).unwrap()[0].day, TODAY);
    assert_eq!(db.journal_entries("2026-12-26", None).unwrap().len(), 1);
    assert_eq!(db.journal_entries("", Some(NEXT)).unwrap().len(), 1);
    assert!(db.journal_entries("", Some("2026-02-30")).is_err());
    let remote = Page::Journal {
        day: TODAY.into(),
        body: "".into(),
        image: Some("http://example.com/photo.jpg".into()),
    };
    assert_eq!(db.save_page(1, remote), Err(PlanError::InvalidPage));
}

#[test]
fn pages_reject_bad_keys_untrusted_images_and_invalid_dates() {
    use crate::pages::Page;
    let (_dir, db) = setup();
    assert_eq!(db.page("plans").unwrap_err(), PlanError::InvalidPage);
    assert_eq!(
        db.page("journal:2026-02-29").unwrap_err(),
        PlanError::InvalidDay
    );
    for json in [
        r#"{"kind":"appearance","skin":"paper","photo":{"src":"https://example.org/1","enabled":true,"x":50,"y":50,"zoom":1,"opacity":15}}"#,
        r#"{"kind":"focus","minutes":25,"active":{"label":"专注","remainingMs":2000000,"resumedAt":null},"sound":false,"records":[]}"#,
        r#"{"kind":"life","events":[{"id":"0d9f8c60-7341-4c9a-a58d-ca34168317ec","mode":"unknown","title":"毕业","date":"2026-12-25"}]}"#,
    ] {
        let page = serde_json::from_str::<Page>(json).unwrap();
        assert_eq!(db.save_page(0, page), Err(PlanError::InvalidPage));
    }
    assert_eq!(db.page("appearance").unwrap().revision, 0);
}

fn setup() -> (TempDir, Database) {
    let dir = tempdir().unwrap();
    let db = Database::new(dir.path().join("plans.db"));
    (dir, db)
}

fn change(day: &str, revision: u32, id: u128, value: Action) -> Change<Action> {
    Change {
        day: day.into(),
        id: Uuid::from_u128(id),
        revision,
        value,
    }
}

fn text(title: &str) -> Action {
    Action::Save(Text {
        category: None,
        title: title.into(),
        note: "  从第 3 页接着写。\n下一行  ".into(),
    })
}

fn carry(
    day: &str,
    revision: u32,
    next_revision: u32,
    next_id: u128,
) -> Change<crate::continuity::Continuation> {
    Change {
        day: day.into(),
        revision,
        id: Uuid::from_u128(1),
        value: crate::continuity::Continuation {
            next_revision,
            next_id: Uuid::from_u128(next_id),
            note: " 从第 4 页开始 ".into(),
        },
    }
}

#[test]
fn continuation_is_atomic_across_both_pages_and_preserves_history() {
    let (_dir, db) = setup();
    let original = db.apply(change(TODAY, 0, 1, text("温习"))).unwrap();
    db.apply(change(NEXT, 0, 2, text("开会"))).unwrap();
    let other = db
        .apply(change(NEXT, 1, 2, Action::Priority(true)))
        .unwrap();
    assert_eq!(
        db.continue_plan(carry(TODAY, 0, 2, 3)),
        Err(PlanError::Stale)
    );
    assert_eq!(
        db.continue_plan(carry(TODAY, 1, 1, 3)),
        Err(PlanError::Stale)
    );
    assert!(db.continue_plan(carry(TODAY, 1, 2, 1)).is_err());
    assert_eq!(db.read(NEXT).unwrap(), other);
    let tomorrow = db.continue_plan(carry(TODAY, 1, 2, 3)).unwrap();
    assert_eq!(tomorrow.day, NEXT);
    assert_eq!(tomorrow.revision, 3);
    assert_eq!(tomorrow.plans.len(), 2);
    assert_eq!(tomorrow.plans[0].title, "温习");
    assert_eq!(tomorrow.plans[0].note, "从第 4 页开始");
    assert!(tomorrow.plans[0].priority && !tomorrow.plans[1].priority);
    assert_eq!(db.read(TODAY).unwrap(), original);
    db.apply(change(NEXT, 3, 3, text("已经改名"))).unwrap();
    assert_eq!(
        db.continue_plan(carry(TODAY, 1, 4, 4)),
        Err(PlanError::AlreadyScheduled)
    );
    db.apply(change(NEXT, 4, 3, Action::Remove)).unwrap();
    assert!(db.continue_plan(carry(TODAY, 1, 5, 4)).is_ok());
}

#[test]
fn continuation_validates_duplicates_completions_and_calendar_boundaries() {
    for (day, next) in [("2028-02-28", "2028-02-29"), ("2026-12-31", "2027-01-01")] {
        let (_dir, db) = setup();
        db.apply(change(day, 0, 1, text("预习"))).unwrap();
        db.apply(change(next, 0, 2, text("预习"))).unwrap();
        assert_eq!(
            db.continue_plan(carry(day, 1, 1, 3)),
            Err(PlanError::AlreadyScheduled)
        );
        db.apply(change(next, 1, 2, Action::Remove)).unwrap();
        db.apply(change(day, 1, 1, Action::Complete(true))).unwrap();
        assert_eq!(
            db.continue_plan(carry(day, 2, 2, 3)),
            Err(PlanError::Missing)
        );
        db.apply(change(day, 2, 1, Action::Complete(false)))
            .unwrap();
        assert_eq!(db.continue_plan(carry(day, 3, 2, 3)).unwrap().day, next);
        assert_eq!(
            db.continue_plan(carry("2100-12-31", 1, 0, 4)),
            Err(PlanError::InvalidDay)
        );
    }
}

#[test]
fn removal_is_scoped_to_the_day_and_revision() {
    let (_dir, db) = setup();
    db.apply(change(TODAY, 0, 7, text("复习"))).unwrap();
    assert_eq!(
        db.apply(change(NEXT, 0, 7, Action::Remove)),
        Err(PlanError::Missing)
    );
    assert_eq!(
        db.apply(change(TODAY, 0, 7, Action::Remove)),
        Err(PlanError::Stale)
    );
    let day = db.apply(change(TODAY, 1, 7, Action::Remove)).unwrap();
    assert_eq!(day.revision, 2);
    assert!(db.read(TODAY).unwrap().plans.is_empty());
    assert_eq!(db.read(NEXT).unwrap().revision, 0);
}

#[test]
fn restart_and_edit_preserve_identity_and_note() {
    let (dir, db) = setup();
    assert_eq!(db.read(TODAY).unwrap().revision, 0);
    let first = db.apply(change(TODAY, 0, 1, text("  写计划  "))).unwrap();
    assert_eq!(first.plans[0].title, "写计划");
    assert_eq!(first.plans[0].note, "从第 3 页接着写。\n下一行");
    drop(db);
    let reopened = Database::new(dir.path().join("plans.db"));
    assert_eq!(reopened.read(TODAY).unwrap(), first);
    assert!(reopened.read(NEXT).unwrap().plans.is_empty());
    let edited = reopened.apply(change(TODAY, 1, 1, text("去海边"))).unwrap();
    assert_eq!(edited.plans.len(), 1);
    assert_eq!(edited.plans[0].id, first.plans[0].id);
    assert_eq!(edited.plans[0].title, "去海边");
}

#[test]
fn exactly_one_user_selected_priority_per_day_and_no_implicit_promotion() {
    let (_dir, db) = setup();
    db.apply(change(TODAY, 0, 1, text("甲"))).unwrap();
    db.apply(change(TODAY, 1, 2, text("乙"))).unwrap();
    db.apply(change(NEXT, 0, 3, text("丙"))).unwrap();
    db.apply(change(NEXT, 1, 3, Action::Priority(true)))
        .unwrap();
    db.apply(change(TODAY, 2, 1, Action::Priority(true)))
        .unwrap();
    let day = db
        .apply(change(TODAY, 3, 2, Action::Priority(true)))
        .unwrap();
    assert_eq!(day.plans[0].title, "乙");
    assert!(day.plans[0].priority && !day.plans[1].priority);
    let rev = db
        .apply(change(TODAY, 4, 2, Action::Complete(true)))
        .unwrap();
    assert!(rev.plans[1].completed);
    assert!(rev.plans.iter().all(|p| !p.priority));
    assert!(db.read(NEXT).unwrap().plans[0].priority);
    let undone = db
        .apply(change(TODAY, 5, 2, Action::Complete(false)))
        .unwrap();
    assert!(undone.plans.iter().all(|p| !p.completed));
    assert!(undone.plans[0].priority && !undone.plans[1].priority);
    assert_eq!(undone.plans[0].title, "乙");
    db.apply(change(TODAY, 6, 2, Action::Complete(true)))
        .unwrap();
    db.apply(change(TODAY, 7, 1, Action::Priority(true)))
        .unwrap();
    let newer = db
        .apply(change(TODAY, 8, 2, Action::Complete(false)))
        .unwrap();
    assert!(newer.plans[0].priority && !newer.plans[1].priority);
    assert_eq!(newer.plans[0].title, "甲");
    db.apply(change(TODAY, 9, 1, Action::Complete(true)))
        .unwrap();
    db.apply(change(TODAY, 10, 1, Action::Remove)).unwrap();
    db.apply(change(TODAY, 11, 1, text("新任务"))).unwrap();
    let fresh = db
        .apply(change(TODAY, 12, 1, Action::Complete(false)))
        .unwrap();
    assert!(fresh.plans.iter().all(|p| !p.priority));
}

#[test]
fn failed_change_does_not_clear_priority_or_consume_revision() {
    let (_dir, db) = setup();
    db.apply(change(TODAY, 0, 1, text("任务"))).unwrap();
    let before = db
        .apply(change(TODAY, 1, 1, Action::Priority(true)))
        .unwrap();
    assert_eq!(
        db.apply(change(TODAY, 2, 4, Action::Priority(true))),
        Err(PlanError::Missing)
    );
    assert_eq!(
        db.apply(change(TODAY, 2, 2, text("   "))),
        Err(PlanError::InvalidTitle)
    );
    assert_eq!(
        db.apply(change(NEXT, 0, 1, text("跨天覆盖"))),
        Err(PlanError::Missing)
    );
    assert_eq!(db.read(TODAY).unwrap(), before);
    assert_eq!(db.read(NEXT).unwrap().revision, 0);
}

#[test]
fn concurrent_writers_with_same_revision_cannot_overwrite_each_other() {
    let (_dir, db) = setup();
    db.apply(change(TODAY, 0, 1, text("原文"))).unwrap();
    let other = db.clone();
    let worker = std::thread::spawn(move || other.apply(change(TODAY, 1, 1, text("窗口甲"))));
    let b = db.apply(change(TODAY, 1, 1, text("窗口乙")));
    let a = worker.join().unwrap();
    assert!(matches!(
        (&a, &b),
        (Ok(_), Err(PlanError::Stale)) | (Err(PlanError::Stale), Ok(_))
    ));
    assert_eq!(db.read(TODAY).unwrap(), a.or(b).unwrap());
    assert_eq!(
        db.apply(change(TODAY, 1, 1, text("过期重试"))),
        Err(PlanError::Stale)
    );
}

#[test]
fn newer_storage_is_left_intact() {
    let (dir, db) = setup();
    let path = dir.path().join("plans.db");
    Connection::open(&path)
        .unwrap()
        .pragma_update(None, "user_version", 42)
        .unwrap();
    assert_eq!(db.read(TODAY), Err(PlanError::NewerDatabase));
    let v: u32 = Connection::open(path)
        .unwrap()
        .pragma_query_value(None, "user_version", |row| row.get(0))
        .unwrap();
    assert_eq!(v, 42);
}

#[test]
fn validate_local_dates_text_and_ipc_contract() {
    assert!(check_day("2028-02-29").is_ok());
    for bad in [
        "2026-02-29",
        "2026-2-28",
        "0000-12-31",
        "2026-12-25T12:00:00Z",
    ] {
        assert_eq!(check_day(bad), Err(PlanError::InvalidDay));
    }
    let input: Change<Text> = serde_json::from_value(serde_json::json!({
        "day":TODAY,"revision":0,"id":"99999999-9999-4000-8000-111111111111",
        "value":{"title":"散步","note":""}
    }))
    .unwrap();
    let (_dir, db) = setup();
    let saved = db.apply(input.map(Action::Save)).unwrap();
    assert_eq!(
        serde_json::to_value(saved).unwrap()["plans"][0]["priority"],
        false
    );
    assert_eq!(
        serde_json::to_string(&PlanError::InvalidTitle).unwrap(),
        "\"invalid_title\""
    );
    assert_eq!(
        Text {
            category: None,
            title: "你".repeat(121),
            note: String::new()
        }
        .validate(),
        Err(PlanError::InvalidTitle)
    );
    assert_eq!(
        Text {
            category: None,
            title: "你".repeat(120),
            note: "好".repeat(1001)
        }
        .validate(),
        Err(PlanError::InvalidNote)
    );
}

#[test]
fn upgrade_v2_keeps_all_existing_rows_and_supports_reopen_and_continuation() {
    let (dir, db) = setup();
    let path = dir.path().join("plans.db");
    let pages = [
        ("origin", r#""2026-12-20""#),
        (
            "journal:2026-12-25",
            r#"{"kind":"journal","day":"2026-12-25","body":"旧日记"}"#,
        ),
        (
            "cycle",
            r#"{"kind":"cycle","entries":[],"reminder":"2026-12-30"}"#,
        ),
        (
            "focus",
            r#"{"kind":"focus","minutes":25,"sound":false,"records":[],"active":{"label":"旧计划","remainingMs":5000,"resumedAt":null}}"#,
        ),
        (
            "notebook",
            r#"{"kind":"notebook","font":"serif","cover":null}"#,
        ),
    ];
    {
        let old = Connection::open(&path).unwrap();
        old.execute_batch(include_str!("../migrations/001_plans.sql"))
            .unwrap();
        old.execute_batch(include_str!("../migrations/002_pages.sql"))
            .unwrap();
        old.execute("INSERT INTO days(day,revision) VALUES(?1,7)", [TODAY])
            .unwrap();
        old.execute(
            "INSERT INTO plans(id,day,title,note,priority) VALUES(?1,?2,'旧计划','旧便签',1)",
            [Uuid::from_u128(1).to_string(), TODAY.into()],
        )
        .unwrap();
        for (key, value) in pages {
            old.execute(
                "INSERT INTO notebook_pages(key,revision,content) VALUES(?1,3,?2)",
                [key, value],
            )
            .unwrap();
        }
    }
    let book = db.origin(NEXT).unwrap();
    assert_eq!(
        serde_json::to_value(book).unwrap()["firstDay"],
        "2026-12-20"
    );
    let original = db.read(TODAY).unwrap();
    assert_eq!(original.revision, 7);
    assert!(original.plans[0].priority);
    assert_eq!(original.plans[0].note, "旧便签");
    for (key, value) in pages {
        let preserved: (u32, String) = db
            .open()
            .unwrap()
            .query_row(
                "SELECT revision,content FROM notebook_pages WHERE key=?1",
                [key],
                |r| Ok((r.get(0)?, r.get(1)?)),
            )
            .unwrap();
        assert_eq!(preserved, (3, value.to_string()));
        if key != "origin" {
            assert!(db.page(key).unwrap().page.is_some());
        }
    }
    db.apply(change(TODAY, 7, 1, Action::Complete(true)))
        .unwrap();
    let reopened = Database::new(path);
    let undone = reopened
        .apply(change(TODAY, 8, 1, Action::Complete(false)))
        .unwrap();
    assert_eq!(undone.plans, original.plans);
    let tomorrow = reopened.continue_plan(carry(TODAY, 9, 0, 2)).unwrap();
    assert_eq!(tomorrow.plans[0].title, "旧计划");
    assert_eq!(reopened.read(TODAY).unwrap(), undone);
    let conn = reopened.open().unwrap();
    assert_eq!(
        conn.pragma_query_value(None, "user_version", |row| row.get::<_, u32>(0))
            .unwrap(),
        7
    );
    assert_eq!(
        conn.query_row("PRAGMA integrity_check", [], |r| r.get::<_, String>(0))
            .unwrap(),
        "ok"
    );
    assert!(!conn
        .prepare("PRAGMA foreign_key_check")
        .unwrap()
        .exists([])
        .unwrap());
}
