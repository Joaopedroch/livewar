CREATE TABLE IF NOT EXISTS email_challenges (
  id TEXT PRIMARY KEY, identity_key TEXT NOT NULL UNIQUE, mailbox TEXT NOT NULL, proof TEXT NOT NULL,
  prefs TEXT NOT NULL CHECK(json_valid(prefs)), consent TEXT NOT NULL,
  requested INTEGER NOT NULL, expires INTEGER NOT NULL, tries INTEGER NOT NULL DEFAULT 0,
  sent INTEGER NOT NULL DEFAULT 0, completion TEXT
);
CREATE INDEX IF NOT EXISTS challenges_expiry ON email_challenges(expires);
CREATE TABLE IF NOT EXISTS subscriptions (
  identity_key TEXT PRIMARY KEY, mailbox TEXT NOT NULL, prefs TEXT NOT NULL CHECK(json_valid(prefs)),
  verified INTEGER NOT NULL, consent TEXT NOT NULL, version TEXT UNIQUE NOT NULL, removal TEXT UNIQUE NOT NULL,
  checked INTEGER NOT NULL, digest_through INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS rate_limits (
  bucket TEXT PRIMARY KEY, attempts INTEGER NOT NULL, until_utc INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS rate_expiry ON rate_limits(until_utc);
CREATE TABLE IF NOT EXISTS deliveries (
  id TEXT PRIMARY KEY, version TEXT NOT NULL REFERENCES subscriptions(version) ON DELETE CASCADE,
  category TEXT NOT NULL, event_ids TEXT NOT NULL CHECK(json_valid(event_ids)),
  created INTEGER NOT NULL, state TEXT NOT NULL, attempts INTEGER NOT NULL DEFAULT 0, updated INTEGER NOT NULL, next_try INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS pending_delivery ON deliveries(state,next_try);
CREATE INDEX IF NOT EXISTS delivered_version ON deliveries(version,category,created);
CREATE TABLE IF NOT EXISTS mail_budget (
  day_utc INTEGER PRIMARY KEY, reserved INTEGER NOT NULL DEFAULT 0, confirmations INTEGER NOT NULL DEFAULT 0
);

