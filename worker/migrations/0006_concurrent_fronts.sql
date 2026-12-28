-- A war may have several maps dated on the same day. Existing observations
-- keep their frame numbers and become whole-theater ('all') snapshots.
CREATE TABLE territory_by_front (
  conflict_id TEXT NOT NULL REFERENCES conflicts(id), at_utc INTEGER NOT NULL,
  object_key TEXT NOT NULL, frame_index INTEGER NOT NULL, label TEXT NOT NULL,
  source TEXT NOT NULL, status TEXT NOT NULL,
  theater TEXT NOT NULL DEFAULT 'all', valid_until INTEGER CHECK(valid_until IS NULL OR valid_until>at_utc),
  PRIMARY KEY (conflict_id,at_utc,theater)
);
INSERT INTO territory_by_front (conflict_id,at_utc,object_key,frame_index,label,source,status)
  SELECT conflict_id,at_utc,object_key,frame_index,label,source,status FROM territory_snapshots;
DROP TABLE territory_snapshots;
ALTER TABLE territory_by_front RENAME TO territory_snapshots;
