# Published review fixes

This release fixes optimistic save concurrency (HTTP 409 without overwrite/retry), cart removal by product ID, and build/editor hero video warning parity. Warned local videos stay hidden until the warning is cleared; HTTP sources remain visible. Existing notification and voice behavior is retained.

Messages and alerts: the site sends visitors' messages to `/api/message`, which keeps them and passes an alert to Telegram. The Telegram settings (`TELEGRAM_BOT`, `TELEGRAM_CHAT`) are server settings in Cloudflare; without them messages are still kept and emailed. The contact form and the call-back say "sent" only after the server or the email service confirmed it, and otherwise keep what was typed and show other ways to write.

Editor saves: a save that meets a newer version (409) loads it, combines both sets of changes (`editor/merge.js`) and saves again. If the same place was changed twice, the editor shows both and asks. The server still never overwrites a newer version. Public daily voice quota is not implemented; anonymous VPN/incognito identity cannot be guaranteed.

Validation: `python build.py`, `node --test tools/test_*.cjs`, `node tools/check_site.js`, and Wrangler Pages Functions packaging. The editor Publish button dispatches deploy.yml on GitHub main; local-only code is not included.
