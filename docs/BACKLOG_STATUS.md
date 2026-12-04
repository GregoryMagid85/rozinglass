# Rozin Glass backlog: status

Read this file first when switching between Claude and Codex. Update it at each batch.

## Rules in force
- Work on branches. No push to main, no "Publish site" run, no real email, no paid service, no new Cloudflare resources without owner approval.
- Tests: `node --test tests/marketing.test.mjs` (synthetic data only).

## Batch 1: consent core (branch backlog/batch1-consent)

Completed (verified by tests, 8/8 passing):
- ACT-02 partial: consent evidence and subscription records in KV (`sub:`, `ce:`), hashed lookup keys, no raw IP stored.
- ACT-04 partial: double opt-in logic. Pending record, 24 h single-use token (hashed), 5 min cooldown, 3 mails/address/day, "not me" report, explicit confirm step. Opening a link does nothing by itself.
- ACT-05 partial: unsubscribe and suppression. Suppression overrides active consent.
- ACT-03 partial: provider adapter interface. Default is "held" (queued in KV `outbox:`). No real provider yet.
- ACT-07 partial: same-origin check on POST, per-IP rate limit (hashed IP, 1 min TTL).

Endpoints (POST only, public): /marketing/subscribe, /marketing/confirm, /marketing/unsubscribe, /marketing/report. Live only when MARKETING_ENABLED=1; otherwise nothing is sent.

Not done yet:
- Confirmation page (/confirm) that POSTs the token. Link in the email points there.
- Real email provider (Brevo or other): needs owner choice and free-tier check.
- Verification email wording: needs legal review. Reply address and privacy URL come from env and are unset.
- Single-use confirmation is best-effort on KV (no atomic compare-and-set). Migrating customer records to D1 needs owner approval.
- Preference to resubscribe after an unsubscribe: currently refused. Owner decision needed.

Owner actions:
1. Decide: D1 for the customer database (ACT-02), or stay on KV for now.
2. Choose the email provider (ACT-03) after checking its free tier.
3. Set env: MARKETING_REPLY_ADDRESS, MARKETING_PRIVACY_URL, MARKETING_SITE_URL. Keep MARKETING_ENABLED unset until approved.
4. Legal review of consent text and Privacy Policy (ACT-06).
