-- Exact source text, not the article URL or the looser evidence fingerprint.
-- Revisions never inherit the wording of a different edition. A syndicated
-- headline can reuse the same result without merging the underlying accounts.
CREATE TABLE headline_translations (
  original TEXT PRIMARY KEY NOT NULL,
  language TEXT NOT NULL,
  english TEXT, method TEXT,
  attempts INTEGER NOT NULL DEFAULT 0,
  next_try INTEGER NOT NULL DEFAULT 0, updated INTEGER NOT NULL,
  failure TEXT
);
CREATE INDEX translation_due ON headline_translations(next_try) WHERE english IS NULL;
CREATE INDEX article_headline ON news_articles(title) WHERE simulated=0;
INSERT OR IGNORE INTO headline_translations(original,language,updated)
  SELECT title,language,fetched FROM news_articles WHERE simulated=0 AND language<>'en';

-- Legacy events often have no language field. Mixed-language feeds also need
-- a per-headline check, performed in bounded pages by the existing scheduler.
INSERT INTO system_meta(key,value) VALUES ('check_legacy_languages','0');
