ALTER TABLE news_articles ADD COLUMN first_seen INTEGER;
ALTER TABLE news_articles ADD COLUMN revised INTEGER;
ALTER TABLE news_articles ADD COLUMN origin TEXT;
ALTER TABLE news_articles ADD COLUMN publisher_group TEXT;
ALTER TABLE news_articles ADD COLUMN source_role TEXT;
ALTER TABLE news_articles ADD COLUMN revision INTEGER NOT NULL DEFAULT 0;
ALTER TABLE news_articles ADD COLUMN assessed INTEGER NOT NULL DEFAULT 0;
ALTER TABLE event_evidence ADD COLUMN claim_json TEXT;
ALTER TABLE event_evidence ADD COLUMN seen INTEGER;
ALTER TABLE sources ADD COLUMN last_published INTEGER;
ALTER TABLE sources ADD COLUMN checked_at INTEGER;
ALTER TABLE sources ADD COLUMN fetch_ms INTEGER;
CREATE INDEX IF NOT EXISTS evidence_article ON event_evidence(article_id);
CREATE INDEX IF NOT EXISTS news_recent ON news_articles(published DESC);
CREATE INDEX IF NOT EXISTS news_assessment ON news_articles(assessed,conflict_id,published DESC);
CREATE INDEX IF NOT EXISTS news_revisions ON news_articles(conflict_id,coalesce(revised,published) DESC);
CREATE TABLE IF NOT EXISTS article_revisions (
  article_id TEXT NOT NULL REFERENCES news_articles(id) ON DELETE CASCADE,
  revision INTEGER NOT NULL, observed INTEGER NOT NULL, fingerprint TEXT NOT NULL, object_key TEXT,
  PRIMARY KEY(article_id,revision)
);
CREATE INDEX IF NOT EXISTS evidence_changes ON event_evidence(event_id,seen);
UPDATE news_articles SET first_seen=fetched WHERE simulated=0;
-- Read the next full copy once so the byline and syndication fields are available.
UPDATE sources SET etag=NULL,modified=NULL WHERE id NOT IN ('gdelt','acled');
