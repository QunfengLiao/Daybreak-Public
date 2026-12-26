-- Older builds reject new fields on tagged pages. Keep them from writing to
-- a notebook that can now contain an important occasion and hidden subjects.
-- Existing page JSON and revision numbers remain untouched.
PRAGMA user_version = 6;
