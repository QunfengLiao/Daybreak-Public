-- Leave historical plans unclassified. The category on a completed session
-- is a snapshot, independent of later edits to its source plan.
ALTER TABLE plans ADD COLUMN category TEXT
  CHECK (category IS NULL OR length(category) BETWEEN 1 AND 20);
PRAGMA user_version = 5;
