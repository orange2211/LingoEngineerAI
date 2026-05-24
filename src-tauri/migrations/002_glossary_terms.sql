CREATE TABLE IF NOT EXISTS glossary_terms (
  zh TEXT NOT NULL,
  en TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (zh, en)
);

CREATE INDEX IF NOT EXISTS idx_glossary_terms_en ON glossary_terms(en);
CREATE INDEX IF NOT EXISTS idx_glossary_terms_zh ON glossary_terms(zh);
