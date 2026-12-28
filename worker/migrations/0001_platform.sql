PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS conflicts (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, mode TEXT NOT NULL CHECK(mode IN ('monitored','simulation','archive')),
  start_utc INTEGER NOT NULL, end_utc INTEGER, metadata TEXT NOT NULL CHECK(json_valid(metadata))
);
CREATE TABLE IF NOT EXISTS history_packs (
  conflict_id TEXT NOT NULL REFERENCES conflicts(id), kind TEXT NOT NULL,
  through INTEGER NOT NULL, object_key TEXT NOT NULL, entry_count INTEGER NOT NULL,
  PRIMARY KEY (conflict_id,kind)
);
CREATE TABLE IF NOT EXISTS territory_snapshots (
  conflict_id TEXT NOT NULL REFERENCES conflicts(id), at_utc INTEGER NOT NULL,
  object_key TEXT NOT NULL, frame_index INTEGER NOT NULL, label TEXT NOT NULL, source TEXT NOT NULL,
  status TEXT NOT NULL, PRIMARY KEY (conflict_id,at_utc)
);
CREATE TABLE IF NOT EXISTS news_articles (
  id TEXT PRIMARY KEY, conflict_id TEXT NOT NULL REFERENCES conflicts(id), source_id TEXT NOT NULL,
  title TEXT NOT NULL, url TEXT NOT NULL, publisher TEXT NOT NULL, perspective TEXT NOT NULL,
  language TEXT NOT NULL, published INTEGER NOT NULL, fetched INTEGER NOT NULL, rhetoric INTEGER NOT NULL CHECK(rhetoric BETWEEN 0 AND 100),
  fingerprint TEXT NOT NULL, simulated INTEGER NOT NULL DEFAULT 0, raw_key TEXT
);
CREATE INDEX IF NOT EXISTS news_window ON news_articles(conflict_id,published DESC);
CREATE INDEX IF NOT EXISTS news_fetched ON news_articles(fetched);
CREATE TABLE IF NOT EXISTS events (
  id TEXT PRIMARY KEY, conflict_id TEXT NOT NULL REFERENCES conflicts(id),
  occurred INTEGER NOT NULL, published INTEGER, updated INTEGER NOT NULL, kind TEXT NOT NULL,
  actor TEXT NOT NULL, unit_type TEXT, latitude REAL, longitude REAL, precision_km REAL,
  confidence REAL CHECK(confidence BETWEEN 0 AND 1), status TEXT NOT NULL,
  source_urls TEXT NOT NULL CHECK(json_valid(source_urls)), details TEXT NOT NULL CHECK(json_valid(details)),
  corroborated_at INTEGER, CHECK((latitude IS NULL AND longitude IS NULL) OR (latitude BETWEEN -90 AND 90 AND longitude BETWEEN -180 AND 180))
);
CREATE INDEX IF NOT EXISTS events_timeline ON events(conflict_id,occurred DESC,id);
CREATE INDEX IF NOT EXISTS events_notices ON events(corroborated_at) WHERE corroborated_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS events_updated ON events(updated);
CREATE TABLE IF NOT EXISTS event_evidence (
  event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  article_id TEXT NOT NULL REFERENCES news_articles(id), independent_key TEXT NOT NULL,
  stance TEXT NOT NULL, PRIMARY KEY(event_id, article_id)
);
CREATE TABLE IF NOT EXISTS readings (
  conflict_id TEXT PRIMARY KEY REFERENCES conflicts(id), measured INTEGER NOT NULL,
  score INTEGER NOT NULL CHECK(score BETWEEN 0 AND 100), signals TEXT NOT NULL CHECK(json_valid(signals))
);
CREATE TABLE IF NOT EXISTS predictions (
  conflict_id TEXT NOT NULL REFERENCES conflicts(id), as_of INTEGER NOT NULL,
  model TEXT NOT NULL, horizon INTEGER NOT NULL, scenarios TEXT NOT NULL CHECK(json_valid(scenarios)),
  evidence_key TEXT NOT NULL, simulated INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY(conflict_id,as_of)
);
CREATE TABLE IF NOT EXISTS sources (
  id TEXT PRIMARY KEY, last_check INTEGER NOT NULL, last_success INTEGER, status TEXT NOT NULL,
  note TEXT, etag TEXT, modified TEXT, counts TEXT NOT NULL DEFAULT '{}', latest_key TEXT
);
CREATE TABLE IF NOT EXISTS ingest_runs (
  tick INTEGER PRIMARY KEY, scheduled INTEGER NOT NULL, expected INTEGER NOT NULL,
  enqueued INTEGER, finished INTEGER, errors INTEGER NOT NULL DEFAULT 0, rollup_started INTEGER
);
CREATE TABLE IF NOT EXISTS ingest_tasks (
  tick INTEGER NOT NULL REFERENCES ingest_runs(tick) ON DELETE CASCADE, feed_id TEXT NOT NULL,
  completed INTEGER NOT NULL, status TEXT NOT NULL, PRIMARY KEY(tick,feed_id)
);
CREATE TABLE IF NOT EXISTS system_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);

