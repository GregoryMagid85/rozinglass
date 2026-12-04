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

## Plan change (2026-12-04): Brevo-first, no D1
Decision (owner): start small. Audience 300 to 2,000 subscribers, Olga sends herself, Brevo free plan (300 sends/day) and upgrade as the list grows.

Changed:
- No D1 database and no new Cloudflare resources. Batch 1 custom endpoints stay on the branch as a fallback, not wired to a live list.
- Brevo's hosted sign-up form replaces the custom subscribe flow on the site.
- Olga picks audiences by interest tag in Brevo; she sends from Brevo's editor.

Phases:
0. Owner: create Brevo account (owner enters personal details and passwords). Assistant: in Chrome, read Brevo settings and confirm on the free plan: sign-up form, double opt-in, automatic unsubscribe, sending limits. Record facts here.
1. Owner adds the sender-domain DNS records Brevo provides (SPF, DKIM, DMARC). Assistant checks them with DNS lookups. No blind DNS overwrite.
2. Site: sign-up block under "first pick" (footer and collection pages), with plain consent line and Privacy Policy link. Built on the branch; not published without owner approval.
3. Legal: Privacy Policy, consent wording and unsubscribe handling reviewed by an Israeli-qualified lawyer before the form goes live (Privacy Protection Law and Communications Law s.30A). Blocker.
4. Olga sends a test to her own address, then the first real announcement only after phase 3 is signed off.
5. Upgrade trigger: list near 250, or a campaign that needs more than 300 sends in a day. Check Brevo's current Starter price first.

Not allowed without owner approval: sending real email, publishing, DNS edits, paid plan.
