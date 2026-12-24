# Rozin Glass site

Static site built by `build.py` from `content/*.json`, with its own editor (the "Rozin Glass Editor", in `editor/`, served at /admin) and Cloudflare Pages functions in `functions/`.

# Commands
- Build: `python3 build.py` (output in `_site/`, needs Pillow)
- Full site check, same as Publish runs: `python3 build.py && node tools/check_site.js` (needs playwright-core and Chrome)
- Tests: `node --test tools/test_dashboard_workflows.cjs tools/test_review_fixes.cjs`

# How publishing works
- The site goes live only when "Publish site" is pressed in the editor (`.github/workflows/deploy.yml`, manual trigger). Pushing to main does not publish.
- That workflow force-pushes the `live` and `published` branches. Don't push to them by hand.
- Publish writes the Hebrew and Russian texts (`translate.py`) and commits them, so `content/translations/` is usually left alone.

# Editor rules
- Made for non-technical people: plain words, and color coding where it helps.
- Every switch and change shows in the preview at once, before Publish. Save stays separate from Publish.
- Anything outsiders or testers see says "the admin", never a personal name or phone number.
- New pages and emails use the site's own fonts and design.

# Stories
- Files `content/stories/*.json` (editor screen "Stories"): shown on the site only when approved by Olga and switched on. Audio is made at Publish by `tools/story_tools.py` (needs the `ELEVENLABS_TTS_KEY` secret and the voice ID in Stories settings). `STORIES_PREVIEW=1 python3 build.py` builds drafts too. Test: `node --test tools/test_stories.cjs`

# Before you say it's done
A Stop hook runs the build. For anything visible, also run the full site check or take a screenshot of the changed page, and show the output.
