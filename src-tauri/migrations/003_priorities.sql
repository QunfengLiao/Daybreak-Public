-- Only an explicitly starred item can regain its star when reopened.
CREATE TABLE completed_priority (
  day TEXT PRIMARY KEY NOT NULL REFERENCES days(day),
  plan_id TEXT NOT NULL UNIQUE REFERENCES plans(id) ON DELETE CASCADE
) STRICT;
PRAGMA user_version = 3;
