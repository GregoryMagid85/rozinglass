# Published review fixes

This release fixes optimistic save concurrency (HTTP 409 without overwrite/retry), cart removal by product ID, and build/editor hero video warning parity. Warned local videos stay hidden until the warning is cleared; HTTP sources remain visible. Existing notification and voice behavior is retained.

The separate branch `fix/server-quotas-and-review` contains tested notification hardening, but requires Cloudflare service bindings, server secrets, ElevenLabs tool configuration and Telegram token rotation before deployment. It is not part of this release. The previously exposed bot credential remains unresolved in production until that rollout. Public daily voice quota is not implemented; anonymous VPN/incognito identity cannot be guaranteed.

Validation: `python build.py`, `node --test tools/test_review_fixes.cjs`, `node tools/check_site.js`, and Wrangler Pages Functions packaging. The editor Publish button dispatches deploy.yml on GitHub main; local-only code is not included.
