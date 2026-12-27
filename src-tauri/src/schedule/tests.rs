use super::*;
use serde_json::{from_value, json, Value};

const DAY: &str = "2027-01-01";
const WEEK: &str = "week:2026-12-28";
fn setup() -> (tempfile::TempDir, Database) {
    let dir = tempfile::tempdir().unwrap();
    let db = Database::new(dir.path().join("book.db"));
    (dir, db)
}
fn id(n: u128) -> Uuid {
    Uuid::from_u128(n)
}
fn edit(db: &Database, rev: u32, change: Value) -> Result<Schedule> {
    db.edit_schedule(2027, true, rev, from_value(change).unwrap())
}
fn add(n: u128, at: &str) -> Value {
    json!({"kind":"save","id":id(n),"at":at,"text":{"title":" 复习 ","note":"错题集","category":"数学"}})
}
fn changes(edits: Value) -> Value {
    json!({"kind":"tasks","edits":edits})
}

#[test]
fn weekly_entries_keep_their_identity_and_never_become_mondays() {
    let (_dir, db) = setup();
    db.origin(DAY).unwrap();
    let view = edit(&db, 0, changes(json!([add(1, "inbox"), add(2, WEEK)]))).unwrap();
    assert_eq!(view.entries.len(), 2);
    assert!(db.year(2026).unwrap().is_empty());
    assert!(db.read("2026-12-28").unwrap().plans.is_empty());
    let action = changes(
        json!([{"kind":"move","id":id(1),"from":"inbox","at":WEEK},{"kind":"move","id":id(2),"from":WEEK,"at":DAY}]),
    );
    let next = edit(&db, view.revision, action.clone()).unwrap();
    assert!(matches!(
        edit(&db, view.revision, action),
        Err(PlanError::Stale)
    ));
    let day = db.read(DAY).unwrap();
    assert_eq!(day.plans.len(), 1);
    assert_eq!(day.plans[0].id, id(2).to_string());
    assert_eq!(day.plans[0].note, "错题集");
    assert_eq!(day.plans[0].category.as_deref(), Some("数学"));
    assert_eq!(db.schedule(2026, false).unwrap().entries.len(), 2);
    let undo = edit(&db, next.revision, json!({"kind":"undo"})).unwrap();
    assert_eq!(undo.entries[0].at, "inbox");
    assert!(db.read(DAY).unwrap().plans.is_empty());
    assert_eq!(db.read(DAY).unwrap().revision, day.revision + 1);
}

#[test]
fn rescheduling_either_end_of_a_continuation_allows_a_new_tomorrow_and_undo_restores_the_link() {
    let next = "2027-01-02";
    let later = "2027-01-08";
    for (moved, from, source, tomorrow) in [(2, next, DAY, next), (1, DAY, later, "2027-01-09")] {
        let (_dir, db) = setup();
        db.origin(DAY).unwrap();
        edit(&db, 0, changes(json!([add(1, DAY)]))).unwrap();
        let carry = |day: &str, target: &str, n| {
            db.continue_plan(crate::plans::Change {
                day: day.into(),
                revision: db.read(day).unwrap().revision,
                id: id(1),
                value: crate::continuity::Continuation {
                    next_revision: db.read(target).unwrap().revision,
                    next_id: id(n),
                    note: "接着做".into(),
                },
            })
        };
        carry(DAY, next, 2).unwrap();
        let revision = db.schedule(2027, false).unwrap().revision;
        // Distinct titles ensure the duplicate check really uses provenance.
        let renamed = edit(
            &db,
            revision,
            changes(json!([{
                "kind":"save","id":id(2),"from":next,"at":next,"text":{"title":"次日复盘","note":""}
            }])),
        )
        .unwrap();
        let action = changes(json!([{"kind":"move","id":id(moved),"from":from,"at":later}]));
        let moved_view = edit(&db, renamed.revision, action.clone()).unwrap();
        let restored = edit(&db, moved_view.revision, json!({"kind":"undo"})).unwrap();
        assert!(matches!(
            carry(DAY, next, 3),
            Err(PlanError::AlreadyScheduled)
        ));
        edit(&db, restored.revision, action).unwrap();
        assert_eq!(carry(source, tomorrow, 3).unwrap().day, tomorrow);
        assert_eq!(db.read(later).unwrap().plans[0].id, id(moved).to_string());
    }
}

#[test]
fn duplicate_ids_bad_buckets_and_mid_batch_failures_are_atomic() {
    let (_dir, db) = setup();
    for at in [
        "week:2027-01-01",
        "2027-02-29",
        "2027-01",
        "week:2099-05-10?",
        "1899-01-01",
    ] {
        assert!(edit(&db, 0, changes(json!([add(1, at)]))).is_err());
    }
    let mut invalid = add(2, WEEK);
    invalid["text"]["title"] = json!("   ");
    assert!(matches!(
        edit(&db, 0, changes(json!([add(1, DAY), invalid]))),
        Err(PlanError::InvalidTitle)
    ));
    assert!(edit(&db, 0, changes(json!([add(1, DAY), add(1, WEEK)]))).is_err());
    assert_eq!(db.read(DAY).unwrap().revision, 0);
    let empty = db.schedule(2027, true).unwrap();
    assert_eq!(empty.revision, 0);
    assert!(empty.entries.is_empty());
}

#[test]
fn a_move_clears_only_its_own_pin_and_undo_obeys_other_writers() {
    use crate::plans::{Action, Change as Daily};
    let (_dir, db) = setup();
    let later = "2027-01-02";
    edit(&db, 0, changes(json!([add(1, DAY), add(2, later)]))).unwrap();
    for (n, date) in [(1, DAY), (2, later)] {
        db.apply(Daily {
            day: date.into(),
            revision: 1,
            id: id(n),
            value: Action::Priority(true),
        })
        .unwrap();
    }
    let before = db.schedule(2027, false).unwrap();
    let movement = changes(json!([{"kind":"move","id":id(1),"from":DAY,"at":later}]));
    let moved = edit(&db, before.revision, movement.clone()).unwrap();
    let target = db.read(later).unwrap();
    assert_eq!(target.plans.len(), 2);
    assert!(target.plans[0].priority && !target.plans[1].priority);
    assert_eq!(target.plans[0].id, id(2).to_string());
    let back = edit(&db, moved.revision, json!({"kind":"undo"})).unwrap();
    assert!(db.read(DAY).unwrap().plans[0].priority);
    let moved = edit(&db, back.revision, movement).unwrap();
    db.apply(Daily {
        day: later.into(),
        revision: db.read(later).unwrap().revision,
        id: id(2),
        value: Action::Complete(true),
    })
    .unwrap();
    assert!(matches!(
        edit(&db, moved.revision, json!({"kind":"undo"})),
        Err(PlanError::Stale)
    ));
    assert!(db.read(DAY).unwrap().plans.is_empty());
    assert_eq!(db.read(later).unwrap().plans.len(), 2);
}

#[test]
fn editing_a_group_never_orphans_an_active_timer_or_a_draft() {
    let (_dir, db) = setup();
    let initial = edit(&db, 0, changes(json!([add(1, DAY)]))).unwrap();
    let start = json!({"kind":"focus","records":[],"active":{"label":"复习","remainingMs":60000,
        "source":{"id":id(1),"day":DAY}},"minutes":25,"sound":false});
    db.save_page(0, from_value(start.clone()).unwrap()).unwrap();
    let remove = changes(json!([{"kind":"remove","from":DAY,"id":id(1)}]));
    assert!(matches!(
        edit(&db, initial.revision, remove.clone()),
        Err(PlanError::InFocus)
    ));
    let mut end = start;
    end["active"] = Value::Null;
    db.save_page(1, from_value(end).unwrap()).unwrap();
    let draft = json!({"kind":"draft","day":DAY,"draft":{"existing":true,"id":id(1),"title":"修改中","note":"","original":{"title":"复习","note":"错题集"}}});
    db.save_page(0, from_value(draft).unwrap()).unwrap();
    assert!(matches!(
        edit(&db, initial.revision, remove),
        Err(PlanError::PendingDraft)
    ));
    assert_eq!(db.read(DAY).unwrap().plans.len(), 1);
}

#[test]
fn targets_are_optional_and_deletion_undo_restores_links_not_task_copies() {
    let (_dir, db) = setup();
    let annual = json!({"id":id(10),"period":"2027","title":"读研","note":"收到录取通知书","done":false,"art":8});
    let monthly = json!({"id":id(11),"period":"2027-01","title":"高数一轮","done":false,"due":"2027-01-30","parent":id(10)});
    let save = |rev, goal| edit(&db, rev, json!({"kind":"goal","goal":goal}));
    assert!(save(0, monthly.clone()).is_err());
    let one = save(0, annual).unwrap();
    let mut wrong = monthly.clone();
    wrong["due"] = json!("2027-02-01");
    assert!(save(one.revision, wrong).is_err());
    let two = save(one.revision, monthly).unwrap();
    let mut plan = add(1, "2028-06-01");
    plan["goal"] = json!(id(10));
    assert!(edit(&db, two.revision, changes(json!([plan]))).is_err());
    plan["goal"] = json!(id(11));
    let linked = edit(&db, two.revision, changes(json!([plan]))).unwrap();
    assert_eq!(linked.entries.len(), 1);
    let deleted = edit(
        &db,
        linked.revision,
        json!({"kind":"removeGoal","id":id(11)}),
    )
    .unwrap();
    assert!(db.read("2028-06-01").unwrap().plans[0].goal.is_none());
    let restored = edit(&db, deleted.revision, json!({"kind":"undo"})).unwrap();
    assert_eq!(restored.entries[0].plan.goal, Some(id(11).to_string()));
    let unlinked = edit(
        &db,
        restored.revision,
        json!({"kind":"removeGoal","id":id(10)}),
    )
    .unwrap();
    assert!(unlinked.goals[0].parent.is_none());
    let back = edit(&db, unlinked.revision, json!({"kind":"undo"})).unwrap();
    assert_eq!(back.goals[1].parent, Some(id(10)));
    assert_eq!(back.goals[0].note, "收到录取通知书");
}

#[test]
fn v6_migration_preserves_rows_and_rolls_back_a_failed_schema_change() {
    for conflict in [true, false] {
        let (dir, db) = setup();
        let path = dir.path().join("book.db");
        let old = Connection::open(&path).unwrap();
        for migration in [
            include_str!("../../migrations/001_plans.sql"),
            include_str!("../../migrations/002_pages.sql"),
            include_str!("../../migrations/003_priorities.sql"),
            include_str!("../../migrations/004_continuations.sql"),
            include_str!("../../migrations/005_plan_categories.sql"),
            include_str!("../../migrations/006_notebook_choices.sql"),
        ] {
            old.execute_batch(migration).unwrap();
        }
        old.execute("INSERT INTO days VALUES(?1,7)", [DAY]).unwrap();
        old.execute("INSERT INTO plans(day,id,title,note,category,priority) VALUES(?1,?2,'旧标题','旧便签','数学',1)",params![DAY,id(1).to_string()]).unwrap();
        if conflict {
            old.execute_batch("CREATE TABLE schedule_clock(id INTEGER);")
                .unwrap();
        }
        drop(old);
        if conflict {
            assert!(db.open().is_err());
            let c = Connection::open(&path).unwrap();
            assert_eq!(
                c.pragma_query_value(None, "user_version", |r| r.get::<_, u32>(0))
                    .unwrap(),
                6
            );
            assert!(c.prepare("SELECT goal FROM plans").is_err());
            c.execute_batch("DROP TABLE schedule_clock;").unwrap();
        }
        let day = db.read(DAY).unwrap();
        assert_eq!(day.revision, 7);
        assert!(day.plans[0].priority);
        assert_eq!(day.plans[0].category.as_deref(), Some("数学"));
        assert_eq!(day.plans[0].note, "旧便签");
        assert!(db.schedule(2027, false).unwrap().goals.is_empty());
        assert_eq!(Database::new(path).read(DAY).unwrap(), day);
    }
}

#[test]
fn daily_delete_can_be_reversed_and_dates_respect_the_first_page() {
    use crate::plans::{Action, Change as Daily};
    let (_dir, db) = setup();
    db.origin(DAY).unwrap();
    for key in ["2026-12-31", "week:2026-12-21"] {
        assert!(matches!(
            edit(&db, 0, changes(json!([add(2, key)]))),
            Err(PlanError::InvalidDay)
        ));
    }
    edit(&db, 0, changes(json!([add(1, DAY), add(2, DAY)]))).unwrap();
    let deleted = db
        .apply(Daily {
            day: DAY.into(),
            revision: 1,
            id: id(1),
            value: Action::Remove,
        })
        .unwrap();
    assert_eq!(deleted.plans.len(), 1);
    edit(&db, deleted.undo_revision.unwrap(), json!({"kind":"undo"})).unwrap();
    let day = db.read(DAY).unwrap();
    assert_eq!(day.plans.len(), 2);
    assert_eq!(day.plans[0].id, id(1).to_string());
    assert_eq!(day.undo_revision, None);
    let read = db.read_current(DAY).unwrap();
    assert_eq!(
        read.schedule_revision,
        db.schedule(2027, false).unwrap().revision
    );
    assert!(read.schedule_revision > deleted.undo_revision.unwrap());
    let message = serde_json::to_value(read).unwrap();
    assert_eq!(message["day"], DAY);
    assert!(message["scheduleRevision"].is_number());
    assert!(serde_json::to_value(day)
        .unwrap()
        .get("scheduleRevision")
        .is_none());
}
