-- When a live URL changes without a new publisher timestamp, store the
-- time we observed the new headline separately. Never change published.
ALTER TABLE news_articles ADD COLUMN observed_update INTEGER;
UPDATE news_articles AS a SET observed_update=(
  SELECT r.observed
  FROM article_revisions r
  JOIN article_revisions prior ON prior.article_id=r.article_id AND prior.revision=r.revision-1
  WHERE r.article_id=a.id AND r.fingerprint=a.fingerprint AND r.fingerprint<>prior.fingerprint
  ORDER BY r.revision DESC LIMIT 1
) WHERE simulated=0 AND revision>1 AND revised IS NULL;
CREATE INDEX IF NOT EXISTS news_editions ON news_articles(conflict_id,coalesce(observed_update,revised,published) DESC,id DESC);
CREATE INDEX IF NOT EXISTS news_edition_window ON news_articles(coalesce(observed_update,revised,published) DESC) WHERE simulated=0;
