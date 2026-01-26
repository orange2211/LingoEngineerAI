CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS vocabulary (
  word TEXT PRIMARY KEY,
  phonetic TEXT,
  definition TEXT,
  example TEXT,
  translation TEXT,
  complexity INTEGER NOT NULL,
  proficiency INTEGER NOT NULL,
  tags TEXT NOT NULL,
  saved_at INTEGER
);

CREATE TABLE IF NOT EXISTS schema_version (
  version INTEGER NOT NULL
);
