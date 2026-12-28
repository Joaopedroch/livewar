-- One attempt per issued challenge. Codes and their proofs live only in email_challenges.
-- Only the newest unfinished request may carry a recoverable, encrypted mailbox.
CREATE TABLE signup_attempts (
  id TEXT PRIMARY KEY,
  identity_key TEXT,
  mailbox TEXT,
  requested INTEGER NOT NULL,
  expires INTEGER NOT NULL,
  purge_at INTEGER NOT NULL,
  state TEXT NOT NULL CHECK(state IN ('requesting','pending','confirmed','expired','locked','replaced','failed')),
  tries INTEGER NOT NULL DEFAULT 0,
  accepted_at INTEGER,
  verified_at INTEGER,
  error_code TEXT,
  provider_id TEXT,
  CHECK ((mailbox IS NULL) = (identity_key IS NULL))
);
CREATE UNIQUE INDEX signup_by_identity ON signup_attempts(identity_key) WHERE identity_key IS NOT NULL;
CREATE INDEX signup_purge ON signup_attempts(purge_at);
CREATE INDEX signup_activity ON signup_attempts(state, requested);
-- Do not extend the retention of signups made before the new notice went live.
CREATE TRIGGER signup_verified_or_exhausted AFTER UPDATE OF tries ON email_challenges
BEGIN
  UPDATE signup_attempts SET tries=NEW.tries,
    state=CASE WHEN NEW.completion IS NOT NULL THEN 'confirmed' WHEN NEW.tries>=5 THEN 'locked' ELSE state END,
    verified_at=CASE WHEN NEW.completion IS NOT NULL THEN unixepoch('now')*1000 ELSE verified_at END,
    identity_key=CASE WHEN NEW.completion IS NOT NULL THEN NULL ELSE identity_key END,
    mailbox=CASE WHEN NEW.completion IS NOT NULL THEN NULL ELSE mailbox END,
    provider_id=CASE WHEN NEW.completion IS NOT NULL THEN NULL ELSE provider_id END
  WHERE id=NEW.id;
END;
CREATE TRIGGER signup_expired AFTER DELETE ON email_challenges
BEGIN
  UPDATE signup_attempts SET state='expired'
  WHERE id=OLD.id AND state IN ('requesting','pending');
END;
CREATE VIEW signup_diagnostics AS
  SELECT date(requested / 1000, 'unixepoch') AS utc_day,
    CASE WHEN state IN ('requesting','pending') AND expires<=unixepoch('now')*1000 THEN 'expired' ELSE state END AS status,
    error_code, count(*) AS requests, sum(accepted_at IS NOT NULL) AS accepted,
    sum(tries) AS verification_attempts
  FROM signup_attempts WHERE purge_at>unixepoch('now')*1000 GROUP BY 1,2,3;
