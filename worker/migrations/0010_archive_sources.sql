-- Research index only. The public catalog, live event stream, escalation
-- calculations and alert jobs deliberately do not read this table.
CREATE TABLE IF NOT EXISTS archive_sources (
  object_key TEXT NOT NULL,
  source_key TEXT NOT NULL,
  source_name TEXT NOT NULL,
  first_year INTEGER NOT NULL,
  last_year INTEGER NOT NULL CHECK (last_year >= first_year),
  existing_candidate TEXT,
  monitored_match TEXT,
  record_count INTEGER NOT NULL CHECK (record_count >= 0),
  exact_day_place_count INTEGER NOT NULL CHECK (exact_day_place_count BETWEEN 0 AND record_count),
  PRIMARY KEY (object_key, source_key)
);
