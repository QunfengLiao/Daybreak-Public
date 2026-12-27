-- Existing dates, UUIDs, priorities, drafts and categories stay in place.
-- Non-calendar buckets use the reserved keys 'inbox' and 'week:YYYY-MM-DD'.
CREATE TABLE planner_goals (
  id TEXT PRIMARY KEY NOT NULL,
  period TEXT NOT NULL CHECK (length(period) IN (4,7)),
  title TEXT NOT NULL CHECK (length(title) BETWEEN 1 AND 120),
  note TEXT NOT NULL DEFAULT '' CHECK(length(note)<=320),
  parent TEXT REFERENCES planner_goals(id) ON DELETE SET NULL,
  due TEXT,
  done INTEGER NOT NULL CHECK (done IN (0,1)),
  art INTEGER NOT NULL DEFAULT 0,
  picture TEXT
) STRICT;
CREATE INDEX goals_by_period ON planner_goals(period);
CREATE INDEX goals_by_parent ON planner_goals(parent);
CREATE TABLE year_openings (
  year INTEGER PRIMARY KEY CHECK (year BETWEEN 1900 AND 2100),
  motto TEXT NOT NULL,
  art INTEGER NOT NULL DEFAULT 0,
  picture TEXT
) STRICT;
ALTER TABLE plans ADD COLUMN goal TEXT REFERENCES planner_goals(id) ON DELETE SET NULL;
CREATE INDEX plans_by_goal ON plans(goal) WHERE goal IS NOT NULL;

-- Include writes by quick capture, the daily editor, tomorrow and category edits
-- in the same optimistic lock as a multi-date edit. Date revisions still work.
CREATE TABLE schedule_clock (
  id INTEGER PRIMARY KEY CHECK (id=1),
  revision INTEGER NOT NULL
) STRICT;
INSERT INTO schedule_clock VALUES (1,0);
CREATE TRIGGER schedule_day_insert AFTER INSERT ON days BEGIN
  UPDATE schedule_clock SET revision=revision+1;
END;
CREATE TRIGGER schedule_day_update AFTER UPDATE OF revision ON days BEGIN
  UPDATE schedule_clock SET revision=revision+1;
END;
PRAGMA user_version = 7;
