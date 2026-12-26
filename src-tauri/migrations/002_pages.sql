CREATE TABLE notebook_pages (
  key TEXT PRIMARY KEY NOT NULL,
  revision INTEGER NOT NULL CHECK(revision > 0),
  content TEXT NOT NULL CHECK(json_valid(content))
) STRICT;
PRAGMA user_version = 2;
