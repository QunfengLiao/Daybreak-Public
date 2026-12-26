-- Device-local provenance, never copy a completed flag or rewrite the earlier page.
CREATE TABLE continuations (
  source TEXT PRIMARY KEY NOT NULL REFERENCES plans(id) ON DELETE CASCADE,
  destination TEXT NOT NULL UNIQUE REFERENCES plans(id) ON DELETE CASCADE
) STRICT;
PRAGMA user_version = 4;
