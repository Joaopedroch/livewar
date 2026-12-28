-- Retire scheduled global summaries. Preserve every explicitly chosen alert and
-- its unsubscribe token. Never turn a summary into a new type of subscription.
UPDATE deliveries SET state='cancelled', updated=unixepoch('now')*1000
WHERE category='global' AND state='pending';

-- A summary-only code must not replace any existing, separately verified choices.
-- The expiry trigger leaves the usual short-lived signup diagnostics intact.
DELETE FROM email_challenges
WHERE json_extract(prefs,'$.global')=1 AND json_array_length(prefs,'$.conflicts')=0
  AND json_extract(prefs,'$.cityAlerts')=0;
DELETE FROM subscriptions
WHERE json_extract(prefs,'$.global')=1 AND json_array_length(prefs,'$.conflicts')=0
  AND json_extract(prefs,'$.cityAlerts')=0;

UPDATE email_challenges SET prefs=json_remove(prefs,'$.global') WHERE json_type(prefs,'$.global') IS NOT NULL;
UPDATE subscriptions SET prefs=json_remove(prefs,'$.global') WHERE json_type(prefs,'$.global') IS NOT NULL;
