/* Quick check of the finished site before it goes live (runs inside "Publish site", about 30 seconds).
   It opens the built site in a headless browser, on a computer and on a phone, in every language, and the
   Rozin Glass Editor with its preview. If something is broken, Publish stops and the live site stays as it was.
   Run by hand:  python3 build.py && node tools/check_site.js            */
const fs = require('fs'), path = require('path'), http = require('http'), cp = require('child_process');
let pw; try { pw = require('playwright-core'); } catch (e) { pw = require('playwright'); }

const ROOT = path.resolve(__dirname, '..'), SITE = path.join(ROOT, '_site'), PORT = 8799, BASE = 'http://localhost:' + PORT;
const problems = [], notes = [];
const bad = (what) => { problems.push(what); console.log('  ✗ ' + what); };
const ok = (what) => console.log('  ✓ ' + what);

/* 1. every script parses */
function syntax() {
  console.log('Scripts');
  const files = [];
  (function walk(d) { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) { if (!/^(images|cv)$/.test(f)) walk(p); } else if (f.endsWith('.js')) files.push(p); } })(SITE);
  const admin = path.join(SITE, 'admin/index.html');
  if (fs.existsSync(admin)) {
    const html = fs.readFileSync(admin, 'utf8'), re = /<script>([\s\S]*?)<\/script>/g; let m, i = 0;
    while ((m = re.exec(html))) { const f = path.join(require('os').tmpdir(), 'rg-editor-' + (i++) + '.js'); fs.writeFileSync(f, m[1]); files.push(f); }
  }
  for (const f of files) {
    try { cp.execFileSync(process.execPath, ['--check', f], { stdio: 'pipe' }); }
    catch (e) { bad('script does not load: ' + path.basename(f) + ' — ' + String(e.stderr || e.message).split('\n').slice(0, 4).join(' ')); }
  }
  ok(files.length + ' scripts read');
  /* a banner video is set: the built page must have a video, and the file must be there */
  try {
    const tb = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/sections/top_banner.json'), 'utf8'));
    if (String(tb.video || '').trim()) {
      const m = /<video [^>]*(?:><source src="|data-main=")([^"]+)"/.exec(fs.readFileSync(path.join(SITE, 'index.html'), 'utf8'));   // a list of videos: the site picks one (data-main is the last fallback)
      if (!m) bad('banner: a video is set (' + tb.video + ') but the page shows only the photo');
      else if (!/^https?:/.test(m[1]) && !fs.existsSync(path.join(SITE, m[1]))) bad('banner: the video file is missing on the site: ' + m[1]);
      else ok('banner video is on the page');
    }
  } catch (e) { bad('banner check: ' + e.message); }
}

/* the editor's server, answered from the content folder (as /api/content would) */
function contentApi() {
  const out = {};
  (function walk(d) { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) walk(p); else if (f.endsWith('.json')) { try { out[path.relative(ROOT, p).split(path.sep).join('/')] = JSON.parse(fs.readFileSync(p, 'utf8')); } catch (e) { bad('content file is not valid: ' + path.relative(ROOT, p)); } } } })(path.join(ROOT, 'content'));
  const pal = path.join(ROOT, 'images/media/swatches/palette');
  const palette = fs.existsSync(pal) ? fs.readdirSync(pal).filter(n => n.endsWith('.png')).map(n => n.slice(0, -4)) : [];
  return JSON.stringify({ head: 'main', content: out, palette });
}

function serve() {
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.mp4': 'video/mp4' };
  return http.createServer((q, r) => {
    let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
    const f = path.join(SITE, p);
    if (!f.startsWith(SITE) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
  }).listen(PORT);
}

async function main() {
  syntax();
  const api = contentApi();
  const server = serve();
  const browser = await pw.chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const ctxOpts = (phone) => phone ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36' } : { viewport: { width: 1366, height: 860 } };
  async function open(url, phone, routes) {
    const c = await browser.newContext(ctxOpts(phone));
    await c.addInitScript(() => Object.defineProperty(navigator, 'webdriver', { get: () => false }));   /* behave like a visitor, not a robot */
    const errs = [];
    const p = await c.newPage();
    p.on('pageerror', e => errs.push(e.message.split('\n')[0]));
    /* only this site: fonts, analytics, the chat server and photos on GitHub are left out to keep it fast */
    await c.route(u => !String(u).startsWith(BASE) || /\/api\//.test(String(u)), r => (routes && routes(r)) || r.fulfill({ status: 204, body: '' }));
    await p.goto(BASE + url, { waitUntil: 'load', timeout: 20000 }).catch(e => errs.push('did not open: ' + e.message.split('\n')[0]));
    await p.waitForTimeout(900);
    return { c, p, errs };
  }

  /* 2. every page, every language, computer and phone: opens with no script errors and shows the gallery */
  console.log('Pages');
  const pages = [];
  (function walk(d, rel) { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) { if (!/^(admin|images|cv|cv-print)$/.test(f)) walk(p, rel + f + '/'); } else if (f === 'index.html') pages.push('/' + rel); } })(SITE, '');
  for (const url of pages) for (const phone of [false, true]) {
    const { c, p, errs } = await open(url, phone);
    errs.forEach(e => bad((phone ? 'phone ' : 'computer ') + url + ': ' + e));
    if (url === '/' || /^\/(he|ru)\/$/.test(url)) {
      const n = await p.locator('#grid figure, #grid .item, #grid > *').count().catch(() => 0);
      if (!n) bad((phone ? 'phone ' : 'computer ') + url + ': the gallery is empty');
    }
    await c.close();
  }
  ok(pages.length + ' pages × computer and phone');

  /* 3. phone: Back shows "before you go" */
  {
    const { c, p, errs } = await open('/', true);
    await p.tap('h1').catch(() => p.tap('body'));
    await p.waitForTimeout(250);
    await p.goBack({ waitUntil: 'commit' }).catch(() => {});
    await p.waitForTimeout(500);
    const shown = await p.evaluate(() => { const x = document.getElementById('rg-exit'); return !!(x && x.classList.contains('open')); }).catch(() => false);
    if (!shown) bad('phone: pressing Back does not show "before you go"'); else ok('phone: Back shows "before you go"');
    errs.forEach(e => bad('phone, before you go: ' + e));
    await c.close();
  }

  /* 4. the editor opens, shows the site in its preview, and a switch changes the preview at once (no Publish) */
  console.log('Editor');
  if (fs.existsSync(path.join(SITE, 'admin/index.html'))) {
    const { c, p, errs } = await open('/admin/', false, r => {
      const u = r.request().url();
      if (u.endsWith('/api/content')) { r.fulfill({ contentType: 'application/json', body: api }); return true; }
      if (/\/api\/(messages|status|usage|files)/.test(u)) { r.fulfill({ contentType: 'application/json', body: /messages|files/.test(u) ? '[]' : '{}' }); return true; }
      return false;
    });
    await p.waitForTimeout(1800);
    const frame = () => p.evaluate(() => { const f = document.querySelector('.pvbox iframe.on'); if (!f || !f.contentDocument) return null; const d = f.contentDocument; return { len: f.srcdoc.length, badges: d.querySelectorAll('.new-badge').length, grid: d.querySelectorAll('#grid > *').length }; }).catch(() => null);
    const a = await frame();
    if (!a) bad('editor: the preview of the site does not appear');
    else {
      ok('editor: preview shows the site');
      if (!a.grid) bad('editor: the gallery is empty in the preview');
      /* flip two switches the way the editor does, and watch the preview change */
      await p.evaluate(() => { const s = C['content/settings.json']; s.design = s.design || {}; s.design.heading_line = s.design.heading_line === false ? true : false; saved(); });
      await p.waitForTimeout(1200);
      const b = await frame();
      if (!b || b.len === a.len) bad('editor: turning a line on or off does not change the preview'); else ok('editor: a switch changes the preview at once');
      if (a.badges) {
        await p.evaluate(() => { const g = C['content/sections/gallery.json']; g.new_badges = g.new_badges === false ? undefined : false; saved(); });
        await p.waitForTimeout(1200);
        const d = await frame();
        if (!d || d.badges) bad('editor: the New badge switch does not change the preview'); else ok('editor: the New badge switch works in the preview');
      }
    }
    /* Settings > Shabbat opens and its switch changes the saved setting */
    const sb = await p.evaluate(async () => { try { shabbatScreen(); await new Promise(r => setTimeout(r, 400)); const t = document.querySelector('#shon'); if (!t) return 'no switch'; const was = !!(C['content/settings.json'].shabbat || {}).on; t.click(); const now = !!C['content/settings.json'].shabbat.on; t.click(); return now !== was ? 'ok' : 'switch did nothing'; } catch (e) { return e.message; } });
    if (sb === 'ok') ok('editor: the Shabbat screen opens and its switch works'); else bad('editor: Shabbat screen: ' + sb);
    /* Settings > Visitor pages & emails opens, and switching the Shabbat picture to the drawn candles works */
    const vp = await p.evaluate(async () => { try { document.querySelectorAll('.mgr').forEach(m => m.remove()); visitorPagesScreen(); await new Promise(r => setTimeout(r, 400)); const b = document.querySelector('[data-lk=candles]'); if (!b) return 'no picture choice'; b.click(); return document.querySelector('[data-vm=dark]') ? 'ok' : 'no light / dark choice'; } catch (e) { return e.message; } });
    if (vp === 'ok') ok('editor: the Visitor pages & emails screen opens'); else bad('editor: Visitor pages screen: ' + vp);
    errs.forEach(e => bad('editor: ' + e));
    await c.close();
  }

  await browser.close(); server.close();
  console.log('');
  if (problems.length) {
    console.log('PUBLISH STOPPED: ' + problems.length + ' problem(s) found, so the live site was left as it was.\n- ' + problems.join('\n- '));
    process.exit(1);
  }
  console.log('All checks passed.' + (notes.length ? '\n' + notes.join('\n') : ''));
}
main().catch(e => { console.log('The check itself failed: ' + e.message); process.exit(1); });
