# LiveWar email alerts

[Set up an alert](https://livewar.org/alerts). Choose major developments in one or more monitored conflicts, reports near major cities, or both. Search by conflict, city or country. Opening the form from an active conflict preselects it. Leave the city list empty only if you want to monitor every covered city. Every new subscription and change of preferences requires a fresh confirmation. The six-digit code verifies access to that mailbox. There is no password or account.

**Delivery.** The Worker sends through its Cloudflare Email Service binding from `alerts@livewar.org`. A successful send means the provider accepted the message. Inbox placement is a separate step. The app allows up to 200 send reservations per UTC day across codes and alerts combined. A refused attempt can use a reservation. The [Cloudflare account quota](https://developers.cloudflare.com/email-service/platform/limits/) is shared with other senders and may be lower. Never rely on this feed for emergency warnings.

**Privacy.** Unconfirmed addresses are encrypted in D1 for troubleshooting for up to seven days. The Worker removes the temporary record on its scheduled sweep. Only the latest attempt for an address retains contact information. Codes expire in ten minutes or after five incorrect attempts. A replacement immediately invalidates the previous code. The challenge contains a keyed proof of the code. Codes are absent from diagnostic records. Confirming moves the encrypted contact and approved preferences to the active list and clears the diagnostic contact. The application excludes email from feed ingestion, model input and analytics. Every alert includes unsubscribe links.

**Which reports qualify?** Conflict alerts cover corroborated territorial changes, advances, retreats and ceasefires only in the conflicts selected. City alerts require a matching city name and a sufficiently precise location. Events in the same category in one update are grouped into a single email. The Worker rechecks eligibility before reserving a send.

## Operations

Keep `ALERT_SECRET` as a separate Worker secret. Generate at least 32 random bytes for each environment. Changing the secret without a data migration invalidates existing contacts and tokens. Configure the [Cloudflare sender](https://developers.cloudflare.com/email-service/get-started/send-emails/) and verify its DNS records before enabling `EMAIL_DELIVERY=cloudflare`. Local development uses a separate secret and a simulated inbox.

Run the following inside the private D1 console to compare accepted codes, timeouts, failures, retries and signups. This view has no addresses, tokens, challenge IDs or message content.

```sql
SELECT * FROM signup_diagnostics ORDER BY utc_day DESC, status;
SELECT date(day_utc / 1000,'unixepoch') AS utc_day,
       reserved, confirmations, reserved - confirmations AS alerts
FROM mail_budget ORDER BY day_utc DESC LIMIT 7;
SELECT state, category, count(*) FROM deliveries GROUP BY state, category;
```

Check Cloudflare Email Sending activity for delivery and bounce outcomes. An expired code cannot be used to subscribe. A pending email is never an audience for marketing or reminders. Historical replays, the simulation, disputed reports and forecasts are excluded from alerts.
