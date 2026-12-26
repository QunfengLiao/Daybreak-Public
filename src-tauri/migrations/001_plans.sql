CREATE TABLE days (
  day TEXT PRIMARY KEY NOT NULL,
  revision INTEGER NOT NULL CHECK(revision >= 0)
) STRICT;

CREATE TABLE plans (
  position INTEGER PRIMARY KEY,
  id TEXT NOT NULL UNIQUE,
  day TEXT NOT NULL REFERENCES days(day),
  title TEXT NOT NULL CHECK(length(title) BETWEEN 1 AND 120),
  note TEXT NOT NULL CHECK(length(note) <= 1000),
  priority INTEGER NOT NULL DEFAULT 0 CHECK(priority IN (0,1)),
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  updated_at INTEGER NOT NULL DEFAULT (unixepoch()),
  completed_at INTEGER,
  CHECK(priority = 0 OR completed_at IS NULL)
) STRICT;

CREATE INDEX plans_by_day ON plans(day, position);
CREATE UNIQUE INDEX one_priority ON plans(day) WHERE priority = 1;
PRAGMA user_version = 1;
