import * as SH from '../lib/shabbat.js';
// Rozin Glass Editor: the small server behind /admin (a Cloudflare Pages Function).
// It reads and saves the site's content in GitHub, starts "Publish", lists earlier versions and keeps visitors' messages.
//
// Settings (Cloudflare → Pages project → Settings → Variables and secrets):
//   GITHUB_TOKEN   (secret)  fine-grained token for this repository only: Contents read/write, Actions read/write
//   ALLOWED_EMAILS           the editors' sign-in addresses, separated by commas
//   EDITOR_NAMES             optional, "address=Name" pairs separated by commas, used in the version list
//   ACCESS_TEAM              the Cloudflare Access team name (xxx in xxx.cloudflareaccess.com)
//   ACCESS_AUD               optional: the Access application's "Application Audience (AUD) tag" (extra check)
//   TELEGRAM_BOT   (secret)  the Telegram bot's key; TELEGRAM_CHAT (secret) the chat the alerts go to. Only this server
//                            may hold them: never put them in site.js, chat.js or any other file of the site.
// Messages are kept in a KV namespace bound as MSGS. A visitor is told "sent" only when a message was really kept or delivered.

const REPO = 'GregoryMagid85/rozinglass', BRANCH = 'main';
const json = (d, s = 200) => new Response(JSON.stringify(d), { status: s, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });

/* ---------- who is it? Cloudflare Access signs every request with a token; we check it here too ---------- */
let KEYS = null, KEYS_AT = 0;
const b64u = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), c => c.charCodeAt(0));
async function who(req, env) {
  const tok = req.headers.get('cf-access-jwt-assertion');
  if (!tok || !env.ACCESS_TEAM) return null;
  const [h, p, sig] = tok.split('.');
  const head = JSON.parse(new TextDecoder().decode(b64u(h))), body = JSON.parse(new TextDecoder().decode(b64u(p)));
  if (!KEYS || Date.now() - KEYS_AT > 3600e3) { KEYS = (await (await fetch(`https://${env.ACCESS_TEAM}.cloudflareaccess.com/cdn-cgi/access/certs`)).json()).keys; KEYS_AT = Date.now(); }
  const jwk = KEYS.find(k => k.kid === head.kid); if (!jwk) return null;
  const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  const ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, b64u(sig), new TextEncoder().encode(h + '.' + p));
  const aud = [].concat(body.aud || []);
  if (!ok || (env.ACCESS_AUD && !aud.includes(env.ACCESS_AUD)) || body.exp * 1000 < Date.now()) return null;
  const allowed = (env.ALLOWED_EMAILS || '').toLowerCase().split(',').map(s => s.trim()).filter(Boolean);
  const mail = (body.email || '').toLowerCase();
  return allowed.includes(mail) ? mail : null;
}
function nameOf(env, mail) {
  for (const pair of (env.EDITOR_NAMES || '').split(',')) { const [a, n] = pair.split('='); if (a && n && a.trim().toLowerCase() === mail) return n.trim(); }
  return mail.split('@')[0];
}

/* ---------- GitHub ---------- */
function gh(env) {
  return async (path, opts = {}) => {
    const r = await fetch('https://api.github.com/repos/' + REPO + path, { ...opts, headers: { authorization: 'Bearer ' + env.GITHUB_TOKEN, accept: 'application/vnd.github+json', 'user-agent': 'rozin-glass-editor', 'content-type': 'application/json', ...(opts.headers || {}) } });
    if (!r.ok) throw new Error('GitHub ' + r.status + ' ' + path + ': ' + (await r.text()).slice(0, 300));
    return r.status === 204 ? null : r.json();
  };
}

/* GraphQL: one request instead of one per file (the free plan allows 50 requests per call) */
function gql(env) {
  return async (query, variables) => {
    const r = await fetch('https://api.github.com/graphql', { method: 'POST', headers: { authorization: 'Bearer ' + env.GITHUB_TOKEN, 'user-agent': 'rozin-glass-editor', 'content-type': 'application/json' }, body: JSON.stringify({ query, variables }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || j.errors) throw new Error('GitHub ' + r.status + ': ' + JSON.stringify(j.errors || j).slice(0, 300));
    return j.data;
  };
}
const [OWNER, NAME] = REPO.split('/');
const LEVEL = inner => `entries { name type object { ... on Blob { text } ${inner ? '... on Tree { ' + inner + ' }' : ''} } }`;
const TREE = LEVEL(LEVEL(LEVEL(LEVEL(''))));   // content/ is at most 4 folders deep

// every photo and video uploaded for the site (one request): images/media/, with sizes
async function listFiles(Q) {
  const L2 = inner => `entries { name type object { ... on Blob { byteSize } ${inner ? '... on Tree { ' + inner + ' }' : ''} } }`;
  const d = await Q(`query($o:String!,$n:String!){ repository(owner:$o,name:$n){
      images: object(expression:"${BRANCH}:images"){ ... on Tree { ${L2(L2(L2(''))) } } } } }`, { o: OWNER, n: NAME });
  const out = [];
  (function walk(tree, dir) {
    for (const e of (tree && tree.entries) || []) {
      const path = dir + '/' + e.name;
      if (e.type === 'tree') walk(e.object, path);
      else if (e.type === 'blob' && /\.(jpe?g|png|webp|gif|mp4|mov|webm|svg)$/i.test(e.name)) out.push({ path, size: (e.object && e.object.byteSize) || 0 });
    }
  })(d.repository.images, 'images');
  return out.filter(f => f.path.startsWith('images/media/') && !/^images\/media\/(previews|swatches)\//.test(f.path)).sort((a, b) => (a.path.startsWith('images/media/') ? 0 : 1) - (b.path.startsWith('images/media/') ? 0 : 1) || a.path.localeCompare(b.path));
}

// how much of the ElevenLabs plan (the chat's voice) is used this month; needs ELEVENLABS_API_KEY (a read-only key) in the site settings
async function voiceUsage(env) {
  if (!env.ELEVENLABS_API_KEY) return { connected: false };
  const key = String(env.ELEVENLABS_API_KEY).trim(), h = { headers: { 'xi-api-key': key } };
  let r = await fetch('https://api.elevenlabs.io/v1/user/subscription', h), s = null, why = '';
  if (r.ok) s = await r.json();
  else {   // some keys may read the account but not this endpoint: the account answer has the same numbers
    why = await r.text().catch(() => '');
    const u = await fetch('https://api.elevenlabs.io/v1/user', h);
    if (u.ok) s = ((await u.json()) || {}).subscription || null; else why = await u.text().catch(() => why);
  }
  if (!s) { let d = why; try { const j = JSON.parse(why); d = (j.detail && (j.detail.message || j.detail.status)) || why; } catch (e) {} return { connected: false, error: 'ElevenLabs answered ' + r.status + (d ? ': ' + String(d).slice(0, 200) : '') }; }
  return { connected: true, used: s.character_count || 0, limit: s.character_limit || 0, reset: s.next_character_count_reset_unix ? s.next_character_count_reset_unix * 1000 : null, tier: s.tier || '', status: s.status || '' };
}

async function readContent(Q) {
  const d = await Q(`query($o:String!,$n:String!){ repository(owner:$o,name:$n){
      ref(qualifiedName:"refs/heads/${BRANCH}"){ target{ oid } }
      content: object(expression:"${BRANCH}:content"){ ... on Tree { ${TREE} } }
      palette: object(expression:"${BRANCH}:images/media/swatches/palette"){ ... on Tree { entries { name } } } } }`, { o: OWNER, n: NAME });
  const repo = d.repository, out = {};
  (function walk(tree, dir) {
    for (const e of (tree && tree.entries) || []) {
      const path = dir + '/' + e.name;
      if (e.type === 'tree') walk(e.object, path);
      else if (e.type === 'blob' && e.name.endsWith('.json') && e.object && typeof e.object.text === 'string') { try { out[path] = JSON.parse(e.object.text); } catch (x) {} }
    }
  })(repo.content, 'content');
  const palette = ((repo.palette && repo.palette.entries) || []).map(e => e.name).filter(n => n.endsWith('.png')).map(n => n.replace(/\.png$/, ''));
  return { head: repo.ref.target.oid, content: out, palette };
}

// one Save = one commit, made in a single GitHub request (createCommitOnBranch)
async function save(G, Q, env, { files = {}, uploads = {}, remove = [], message, base }, mail) {
  const additions = [], deletions = [];
  for (const path of remove) {   // photos and videos deleted in Files
    if (!/^images\/media\/[^\/]+$/.test(path) || path.includes('..')) throw new Error('bad file name ' + path);
    deletions.push({ path });
  }
  for (const [path, data] of Object.entries(uploads)) {
    if (!/^images\/media\/[\w.\-]+$/.test(path)) throw new Error('bad file name ' + path);
    additions.push({ path, contents: data });
  }
  const b64 = t => { const u = new TextEncoder().encode(t); let o = ''; for (let i = 0; i < u.length; i += 0x8000) o += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(o); };
  for (const [path, data] of Object.entries(files)) {
    if (!/^content\/[\w.\-\/]+\.json$/.test(path) || path.includes('..')) throw new Error('bad file name ' + path);
    if (data === null) deletions.push({ path });
    else additions.push({ path, contents: b64(JSON.stringify(data, null, 2) + '\n') });
  }
  /* a file that is already gone (deleted on another device, or just now with the answer lost) must not stop the whole save */
  if (deletions.length && /^[0-9a-f]{40}$/.test(base || '')) {
    const d = await Q(`query($o:String!,$n:String!${deletions.map((_, i) => ',$p' + i + ':String!').join('')}){ repository(owner:$o,name:$n){ ${deletions.map((_, i) => `f${i}: object(expression:$p${i}){ __typename }`).join(' ')} } }`,
      Object.assign({ o: OWNER, n: NAME }, ...deletions.map((x, i) => ({ ['p' + i]: base + ':' + x.path }))));
    deletions.splice(0, deletions.length, ...deletions.filter((x, i) => d.repository['f' + i]));
  }
  if (!additions.length && !deletions.length) return { head: base, unchanged: true };
  const name = nameOf(env, mail);
  const headline = String(message || 'Changes from the editor').slice(0, 200);
  // The editor's snapshot is the lease. Never replace it with the current head.
  if (!/^[0-9a-f]{40}$/.test(base || '')) throw Object.assign(new Error('Reload the editor before saving; the base version is missing.'), { status: 409 });
  try {
    const r = await Q(`mutation($i:CreateCommitOnBranchInput!){ createCommitOnBranch(input:$i){ commit{ oid } } }`, { i: {
      branch: { repositoryNameWithOwner: REPO, branchName: BRANCH }, expectedHeadOid: base,
      message: { headline, body: 'Saved by ' + name + ' in the Rozin Glass Editor' },
      fileChanges: { additions, deletions } } });
    return { head: r.createCommitOnBranch.commit.oid };
  } catch (e) {
    if (/expected|head|stale/i.test(e.message)) throw Object.assign(new Error('Another change was saved. Your edits remain on this screen. Compare them with the latest version before saving.'), { status: 409 });
    throw e;
  }
}

// bring back the content of an earlier version (photos stay; it becomes a new save, so it can be undone too)
async function restore(G, env, sha, mail) {
  if (!/^[0-9a-f]{40}$/.test(sha || '')) throw new Error('bad version');
  const old = await G(`/git/commits/${sha}`), oldTree = await G(`/git/trees/${old.tree.sha}`);
  const oldContent = oldTree.tree.find(t => t.path === 'content'); if (!oldContent) throw new Error('no content in that version');
  const ref = await G(`/git/ref/heads/${BRANCH}`), head = ref.object.sha, cur = await G(`/git/commits/${head}`);
  const tree = await G('/git/trees', { method: 'POST', body: JSON.stringify({ base_tree: cur.tree.sha, tree: [{ path: 'content', mode: '040000', type: 'tree', sha: oldContent.sha }] }) });
  const when = new Date(old.author.date).toLocaleString('en-GB', { timeZone: 'Asia/Jerusalem', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const name = nameOf(env, mail);
  const c = await G('/git/commits', { method: 'POST', body: JSON.stringify({ message: 'Brought back the version of ' + when + ' (' + old.message.split('\n')[0].slice(0, 120) + ')', tree: tree.sha, parents: [head], author: { name: name + ' (editor)', email: mail, date: new Date().toISOString() } }) });
  await G(`/git/refs/heads/${BRANCH}`, { method: 'PATCH', body: JSON.stringify({ sha: c.sha }) });
  return { head: c.sha };
}

async function history(G) {
  /* every change, newest first: editor saves (can be brought back) and site updates (code), with where each Publish happened */
  const [all, content, runs, pub] = await Promise.all([
    G(`/commits?sha=${BRANCH}&per_page=80`),
    G(`/commits?sha=${BRANCH}&path=content&per_page=100`),
    G('/actions/workflows/deploy.yml/runs?per_page=30').catch(() => ({ workflow_runs: [] })),
    G(`/git/ref/heads/published`).catch(() => null)]);
  const isContent = new Set(content.map(c => c.sha));
  const published = new Map();
  for (const r of runs.workflow_runs || []) if (r.conclusion === 'success' && !published.has(r.head_sha)) published.set(r.head_sha, r.updated_at);
  const liveSha = pub && pub.object && pub.object.sha;
  let live = false;
  return all.filter(c => !/^Automatic translations/.test(c.commit.message)).map(c => {
    if (c.sha === liveSha) live = true;
    const m = /Saved by (.+?) in the Rozin Glass Editor/.exec(c.commit.message), name = (c.commit.author && c.commit.author.name) || '';
    const lines = c.commit.message.split('\n'), more = lines.slice(1).filter(x => x.trim() && !/^(Co-Authored-By|Claude-Session|Saved by)/i.test(x)).join('\n').slice(0, 600);
    return { sha: c.sha, when: c.commit.author.date, what: lines[0], more, by: m ? m[1] : (/Pages CMS/.test(c.commit.message) ? 'old panel' : (/claude/i.test(name) ? 'Site update' : name)),
      kind: isContent.has(c.sha) ? 'content' : 'site', live: live || c.sha === liveSha, publishedAt: published.get(c.sha) || null };
  });
}

async function status(G) {
  let pending = 0, changes = [];
  try {
    const cs = (await G(`/compare/published...${BRANCH}`)).commits.filter(c => !/^Automatic translations/.test(c.commit.message));
    pending = cs.length;
    /* what the next Publish will put live, newest first (like a list of commits) */
    changes = cs.slice(-80).reverse().map(c => ({ what: c.commit.message.split('\n')[0].slice(0, 200), by: (c.commit.author && c.commit.author.name) || '', when: c.commit.author && c.commit.author.date }));
  } catch (e) { pending = -1; }
  const runs = await G('/actions/workflows/deploy.yml/runs?per_page=1');
  const r = runs.workflow_runs[0];
  let head = null, chead = null; try { head = (await G(`/git/ref/heads/${BRANCH}`)).object.sha; } catch (e) {}
  try { chead = ((await G(`/commits?sha=${BRANCH}&path=content&per_page=1`))[0] || {}).sha || null; } catch (e) {}   /* the newest change to the site's content (not to its code) */
  return { pending, changes, head, chead, run: r ? { id: r.id, status: r.status, conclusion: r.conclusion, started: r.run_started_at, updated: r.updated_at } : null };
}

/* ---------- messages from visitors (call-back, contact form, chat, cart) ----------
   Kept in Messages, and an alert goes to Telegram. The answer is "ok" only when at least one of the two really happened,
   so the site can tell the visitor the truth. Pages that were opened before an update still send the shorter, older form. */
const fromSite = req => { const o = req.headers.get('origin'); if (!o) return true; try { return /(^|\.)rozinglass\.(com|pages\.dev)$/.test(new URL(o).hostname); } catch (e) { return false; } };
/* true = Telegram took it, false = it did not, null = Telegram is not set up */
async function telegram(env, text, tries = 1) {
  if (!env.TELEGRAM_BOT || !env.TELEGRAM_CHAT) return null;
  for (let i = 0; i < tries; i++) {
    if (i) await new Promise(r => setTimeout(r, 2000 * i));
    try {
      const r = await fetch('https://api.telegram.org/bot' + String(env.TELEGRAM_BOT).trim().replace(/^bot/, '') + '/sendMessage', { method: 'POST', signal: AbortSignal.timeout(8000), headers: { 'content-type': 'application/json' }, body: JSON.stringify({ chat_id: String(env.TELEGRAM_CHAT).trim(), text: String(text).slice(0, 3900) }) });
      if (r.ok) return true;
    } catch (e) {}
  }
  return false;
}
/* at most 10 in 10 minutes from one place (the IP is only kept as a short fingerprint). If the counter itself does not
   work, the message goes through: a lost customer is worse than one message too many. */
async function tooMany(req, env, what) {
  if (!env.MSGS) return false;
  try {
    const ip = await sha(req.headers.get('cf-connecting-ip') || 'x'), k = 'ml:' + what + ':' + ip.slice(0, 20) + ':' + Math.floor(Date.now() / 600e3), n = +(await env.MSGS.get(k) || 0);
    if (n >= 10) return true;
    await env.MSGS.put(k, String(n + 1), { expirationTtl: 1200 });
  } catch (e) {}
  return false;
}
function alertText(item, info) {
  const more = info ? '\n' + info : '';
  if (item.kind === 'form') return '✉️ Rozin Glass: contact form\nName: ' + item.name + '\nEmail: ' + item.contact + '\nMessage: ' + item.text + more;
  if (item.kind === 'call') return item.contact ? '📞 Rozin Glass: please call back ' + item.contact + '\n' + item.text + more : '📞 Rozin Glass: ' + item.text + more;
  if (item.kind === 'chat') return '🟠 Rozin Glass: ' + item.text + more;
  return '';   // the cart: only in Messages
}
async function addMessage(req, env, ctx) {
  if (!fromSite(req)) return json({ ok: false }, 403);
  if (+(req.headers.get('content-length') || 0) > 60000) return json({ ok: false }, 413);
  const m = await req.json().catch(() => null);
  if (!m || typeof m !== 'object') return json({ ok: false }, 400);
  const info = String(m.info || '').slice(0, 1200), later = p => { if (ctx && ctx.waitUntil) { ctx.waitUntil(p.catch(() => {})); return null; } return p.catch(() => {}); };
  const tgProblem = r => r ? null : report(env, 'delivery', r === null ? 'Telegram alerts are off: TELEGRAM_BOT and TELEGRAM_CHAT are not set in Cloudflare. Messages are still kept here.' : 'Telegram did not take an alert. If this repeats, check the bot key in Cloudflare (TELEGRAM_BOT). Messages are still kept here.', 'Alerts');
  if (m.kind === 'visit') {   // "a visitor has been here for 2 minutes": an alert only, nothing is kept
    if (await tooMany(req, env, 'v')) return json({ ok: false }, 429);
    await later(telegram(env, '🟢 Rozin Glass: a visitor has been on the site for 2+ minutes\n' + info).then(tgProblem));
    return json({ ok: true });
  }
  if (!String(m.text || '').trim()) return json({ ok: false }, 400);
  if (await tooMany(req, env, 'm')) return json({ ok: false, error: 'Too many messages. Please wait a few minutes.' }, 429);
  const item = { kind: ['call', 'form', 'chat', 'cart'].includes(m.kind) ? m.kind : 'form', name: String(m.name || '').slice(0, 120), contact: String(m.contact || '').slice(0, 160), text: String(m.text).slice(0, 4000), page: String(m.page || '').slice(0, 200), when: new Date().toISOString(), read: false };
  let kept = false;
  if (env.MSGS) for (let i = 0; i < 2 && !kept; i++) { try { await env.MSGS.put('m:' + (9e15 - Date.now()).toString(36) + Math.random().toString(36).slice(2, 6), JSON.stringify(item), { expirationTtl: 60 * 60 * 24 * 400 }); kept = true; } catch (e) {} }
  const alert = alertText(item, info);
  if (kept) { if (alert) await later(telegram(env, alert, 3).then(tgProblem)); return json({ ok: true, kept: true }); }
  /* it could not be kept: it counts as sent only if Telegram took it, so wait for that answer */
  const tg = alert ? await telegram(env, alert, 2) : false;
  return tg ? json({ ok: true, kept: false }) : json({ ok: false, error: 'The message could not be kept or sent.' }, 503);
}
/* ---------- problems: anything that went wrong, shown in the editor (Problems & chats) ----------
   The same problem on the same day is one line with a count, so a repeating error can't flood the list. */
async function report(env, kind, text, page) {
  if (!env.MSGS) return;
  text = String(text || '').replace(/\s+/g, ' ').trim().slice(0, 300); if (!text) return;
  const day = new Date().toISOString().slice(0, 10);
  let h = 0; for (const c of kind + text) h = (h * 31 + c.charCodeAt(0)) | 0;
  const key = 'p:' + day + ':' + (h >>> 0).toString(36);
  try {
    const old = await env.MSGS.getWithMetadata(key);
    const md = (old && old.metadata) || { kind: String(kind).slice(0, 20), text, page: String(page || '').slice(0, 120), first: new Date().toISOString(), n: 0 };
    md.n = (md.n || 0) + 1; md.last = new Date().toISOString();
    await env.MSGS.put(key, '', { metadata: md, expirationTtl: 60 * 60 * 24 * 60 });
  } catch (e) {}
}
async function listProblems(env) {
  if (!env.MSGS) return [];
  const l = await env.MSGS.list({ prefix: 'p:', limit: 300 });
  return l.keys.map(k => ({ id: k.name, ...(k.metadata || {}) })).sort((a, b) => (b.last || '').localeCompare(a.last || ''));
}
/* a problem seen by a visitor's browser (a script error, a video that would not play, the chat failing to connect) */
async function siteProblem(req, env) {
  const o = req.headers.get('origin') || '';
  try { if (o && !/rozinglass\.(com|pages\.dev)$/.test(new URL(o).hostname)) return json({ ok: false }, 403); } catch (e) { return json({ ok: false }, 403); }
  const m = await req.json().catch(() => null) || {};
  await report(env, ['site', 'chat', 'video', 'delivery'].includes(m.kind) ? m.kind : 'site', m.text, m.page);
  return json({ ok: true });
}

/* A message the chat assistant takes from a visitor (an ElevenLabs tool calls this).
   1. It is kept first, on our own server: it always shows in the editor (Messages), whatever else fails.
   2. Then, in the background, it goes out by email to Gregory and to Olga (FormSubmit), and by Telegram
      when the TELEGRAM_BOT and TELEGRAM_CHAT secrets are set in Cloudflare; each is tried up to three times.
   3. Anything that still fails is written to Problems, so it is seen in the editor.
   The visitor never hears "technical error" because an outside service is slow. */
const MAIL_TO = [['grigorimagid', 'gmail.com'], ['rozinolga', 'gmail.com']].map(a => a.join('@'));
async function tryHard(fn) {
  for (let i = 0; i < 3; i++) {
    try { const r = await fn(); if (r && r.ok) return true; } catch (e) {}
    if (i < 2) await new Promise(r => setTimeout(r, 3000 * (i + 1)));
  }
  return false;
}
async function chatMessage(req, env, ctx) {
  const m = await req.json().catch(() => null) || {};
  if (m.copy) return json({ ok: true, status: 'sent' });   // the old second tool: the first call already reaches everyone
  const v = k => String(m[k] || '').replace(/^not given$/i, '').trim().slice(0, 400);
  if (!v('phone') && !v('email') && !v('request')) return json({ ok: false, error: 'no details' }, 400);
  const who = v('name') || 'a visitor';
  const item = { kind: 'chat', name: v('name'), contact: [v('phone'), v('email')].filter(Boolean).join(' · '), text: String(m.request || '').slice(0, 4000) + (v('language') ? '\n(Language: ' + v('language') + ')' : ''), page: 'Chat assistant', when: new Date().toISOString(), read: false };
  let kept = false;
  if (env.MSGS) { for (let i = 0; i < 2 && !kept; i++) { try { await env.MSGS.put('m:' + (9e15 - Date.now()).toString(36) + Math.random().toString(36).slice(2, 6), JSON.stringify(item), { expirationTtl: 60 * 60 * 24 * 400 }); kept = true; } catch (e) {} } }
  const body = JSON.stringify({ _subject: 'New message from rozinglass.com visitor', _template: 'table', _captcha: 'false', name: v('name') || 'not given', phone: v('phone') || 'not given', email: v('email') || 'not given', request: String(m.request || ''), language: v('language') });
  const mail = to => tryHard(() => fetch('https://formsubmit.co/ajax/' + to, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json', origin: 'https://www.rozinglass.com', referer: 'https://www.rozinglass.com/' }, body }));
  const tgText = 'New message (chat)\nName: ' + (v('name') || 'not given') + '\nPhone: ' + (v('phone') || 'not given') + '\nEmail: ' + (v('email') || 'not given') + '\nWants: ' + String(m.request || '').slice(0, 600) + '\nLanguage: ' + (v('language') || '?') + (kept ? '\n(Also in the editor > Messages)' : '');
  const tgOn = !!(env.TELEGRAM_BOT && env.TELEGRAM_CHAT);
  const tg = () => tgOn ? tryHard(() => fetch('https://api.telegram.org/bot' + String(env.TELEGRAM_BOT).trim().replace(/^bot/, '') + '/sendMessage', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ chat_id: String(env.TELEGRAM_CHAT).trim(), text: tgText }) })) : Promise.resolve(null);
  const out = (async () => {
    const [g, o, t] = await Promise.all([mail(MAIL_TO[0]), mail(MAIL_TO[1]), tg()]);
    const failed = [g ? '' : 'email to Gregory', o ? '' : 'email to Olga', t === false ? 'Telegram' : ''].filter(Boolean);
    if (failed.length) await report(env, 'delivery', 'Message from ' + who + ': ' + failed.join(', ') + ' did not go out' + (kept ? ' (the message is in Messages)' : '') + '.', 'Chat assistant');
    if (!kept) await report(env, 'delivery', 'A chat message from ' + who + ' could not be kept in Messages' + (g || o || t ? '; it went out by ' + [g && 'email to Gregory', o && 'email to Olga', t && 'Telegram'].filter(Boolean).join(', ') : ' and did not go out at all: ' + (v('phone') || v('email'))) + '.', 'Chat assistant');
  })();
  if (ctx && ctx.waitUntil) ctx.waitUntil(out); else await out.catch(() => {});
  return json({ ok: true, status: kept ? 'saved; Olga will see it' : 'sent to Olga' });
}

/* the chat assistant's recent conversations, read from ElevenLabs (needs ELEVENLABS_API_KEY in Cloudflare) */
const AGENT_ID = 'agent_4701m8ecy9vvef6ajvhg18gvmvgx';
async function chats(env, id) {
  if (!env.ELEVENLABS_API_KEY) return { connected: false };
  const h = { headers: { 'xi-api-key': String(env.ELEVENLABS_API_KEY).trim() } }, E = 'https://api.elevenlabs.io/v1/convai/conversations';
  const detail = async cid => { const r = await fetch(E + '/' + encodeURIComponent(cid), h); if (!r.ok) throw new Error('ElevenLabs answered ' + r.status); return r.json(); };
  const sum = d => {
    const tr = d.transcript || [], calls = [], errs = [];
    tr.forEach(t => { (t.tool_calls || []).forEach(c => calls.push(c.tool_name)); (t.tool_results || []).forEach(x => { if (x.is_error) errs.push(x.tool_name + ': ' + String(x.result_value || '').slice(0, 80)); }); });
    return { calls, errs, msg: calls.some(c => /send_message|telegram/.test(c)) };
  };
  if (id) {
    const d = await detail(id), s = sum(d);
    return { id, when: ((d.metadata || {}).start_time_unix_secs || 0) * 1000, title: (d.analysis || {}).call_summary_title || '', summary: (d.analysis || {}).transcript_summary || '', errs: s.errs,
      lines: (d.transcript || []).filter(t => (t.message || '').trim()).map(t => ({ who: t.role === 'user' ? 'visitor' : 'assistant', text: String(t.message).replace(/\s*\[[a-z][a-z' -]{1,30}\]\s*/gi, ' ').trim() })) };
  }
  const r = await fetch(E + '?agent_id=' + AGENT_ID + '&page_size=25', h);
  if (!r.ok) return { connected: false, error: 'ElevenLabs answered ' + r.status };
  const list = ((await r.json()).conversations || []).filter(c => (c.message_count || 0) > 0);
  // the newest ones are opened, so problems and messages left show without clicking
  const det = await Promise.all(list.slice(0, 12).map(c => detail(c.conversation_id).then(sum).catch(() => null)));
  for (let i = 0; i < det.length; i++) if (det[i] && det[i].errs.length) await report(env, 'chat', 'The chat assistant could not use ' + [...new Set(det[i].errs.map(e => e.split(':')[0]))].join(', ') + ' (conversation "' + (list[i].call_summary_title || list[i].conversation_id) + '")', 'Chat assistant');
  return { connected: true, items: list.map((c, i) => ({ id: c.conversation_id, when: c.start_time_unix_secs * 1000, secs: c.call_duration_secs, n: c.message_count, title: c.call_summary_title || '', lang: c.main_language || '', errs: det[i] ? det[i].errs.length : null, msg: det[i] ? det[i].msg : null })) };
}
/* Messages the chat assistant took before they were kept here (or when only Telegram got them):
   read back from ElevenLabs' conversation history and added to Messages once. A few per visit to the
   editor (Cloudflare allows only so many requests at a time); each conversation is checked once. */
async function syncChatMessages(env) {
  if (!env.ELEVENLABS_API_KEY) throw new Error('Chat history sync is not connected to ElevenLabs.');
  if (!env.MSGS) throw new Error('The message store is not connected.');
  const h = { headers: { 'xi-api-key': String(env.ELEVENLABS_API_KEY).trim() } }, E = 'https://api.elevenlabs.io/v1/convai/conversations';
  let added = 0, opened = 0, cursor = '';
  for (let page = 0; page < 4 && opened < 35; page++) {
    const r = await fetch(E + '?agent_id=' + AGENT_ID + '&page_size=100' + (cursor ? '&cursor=' + encodeURIComponent(cursor) : ''), h);
    if (!r.ok) throw new Error('ElevenLabs could not load the chat history (HTTP ' + r.status + ').');
    const j = await r.json(), list = (j.conversations || []).filter(c => (c.user_message_count || c.message_count || 0) > 0);
    for (const c of list) {
      if (opened >= 35) break;
      const mark = 'es:' + c.conversation_id;
      if (await env.MSGS.get(mark) !== null) continue;
      opened++;
      let d; try { const x = await fetch(E + '/' + encodeURIComponent(c.conversation_id), h); if (!x.ok) continue; d = await x.json(); } catch (e) { continue; }
      if (d.status && d.status !== 'done' && d.status !== 'failed') continue;   // still going: look again next time
      let msg = null, keptHere = false;
      for (const t of d.transcript || []) {
        for (const tc of t.tool_calls || []) {
          let a = {}; try { a = JSON.parse(tc.params_as_json || '{}'); } catch (e) {}
          if (tc.tool_name === 'send_message_to_olga' && (a.phone || a.email || a.request)) msg = { name: a.name, contact: [a.phone, a.email].filter(v => v && !/^not given$/i.test(v)).join(' · '), text: (a.request || '') + (a.language ? '\n(Language: ' + a.language + ')' : '') };
          else if (tc.tool_name === 'telegram_alert' && !msg && a.text) msg = { name: '', contact: '', text: String(a.text) };
        }
        for (const tr of t.tool_results || []) if (tr.tool_name === 'send_message_to_olga' && !tr.is_error && /saved/.test(String(tr.result_value || ''))) keptHere = true;
      }
      if (msg && !keptHere) {
        const when = ((d.metadata || {}).start_time_unix_secs || c.start_time_unix_secs || Date.now() / 1000) * 1000;
        const item = { kind: 'chat', name: String(msg.name || '').replace(/^not given$/i, '').slice(0, 120), contact: msg.contact.slice(0, 160), text: msg.text.slice(0, 4000), page: 'Chat assistant (from the chat history)', when: new Date(when).toISOString(), read: false };
        await env.MSGS.put('m:' + (9e15 - when).toString(36) + 'e' + c.conversation_id.slice(-6), JSON.stringify(item), { expirationTtl: 60 * 60 * 24 * 400 });
        added++;
      }
      await env.MSGS.put(mark, '1', { expirationTtl: 60 * 60 * 24 * 400 });
    }
    if (!j.has_more || !j.next_cursor) break; cursor = j.next_cursor;
  }
  return added;
}
/* free music for the video editor: Openverse (Creative Commons and public-domain audio), searched from here so the
   browser is not blocked; returns playable links. nc=1: only music that needs no credit (CC0 / public domain). */
async function music(q, nc) {
  const u = 'https://api.openverse.org/v1/audio/?page_size=20&q=' + encodeURIComponent(String(q || 'piano').slice(0, 80)) + '&license=' + (nc ? 'cc0,pdm' : 'cc0,pdm,by') + '&mature=false';
  const r = await fetch(u, { headers: { 'user-agent': 'rozinglass.com editor (music for videos)', accept: 'application/json' } });
  if (!r.ok) return { items: [], error: 'The music library answered ' + r.status + '. Try again in a minute.' };
  const j = await r.json();
  return { items: (j.results || []).filter(x => x.url && !/\.(mid|midi)$/i.test(x.url)).map(x => ({ title: x.title || 'Untitled', creator: x.creator || '', license: x.license || '', url: x.url, page: x.foreign_landing_url || '', dur: x.duration ? x.duration / 1000 : 0, attribution: x.attribution || '' })) };
}
async function listMessages(env, cursor) {
  if (!env.MSGS) throw new Error('The message store is not connected.');
  const page = await env.MSGS.list({ prefix: 'm:', limit: 200, cursor });
  const messages = (await Promise.all(page.keys.map(async k => ({ id: k.name, ...JSON.parse(await env.MSGS.get(k.name) || '{}') })))).filter(m => m.text);
  return { messages, next: page.list_complete ? null : page.cursor || null };
}
async function removeMessages(env, request) {
  if (!env.MSGS) throw new Error('The message store is not connected.');
  const { ids } = await request.json();
  if (!Array.isArray(ids) || !ids.length || ids.length > 100 || ids.some(id => typeof id !== 'string' || !/^m:\w+$/.test(id))) {
    return json({ error: 'Choose up to 100 saved messages at a time.' }, 400);
  }
  const results = await Promise.allSettled([...new Set(ids)].map(async id => { await env.MSGS.delete(id); return id; }));
  return json({ removed: results.filter(r => r.status === 'fulfilled').map(r => r.value), failed: results.some(r => r.status === 'rejected') });
}

/* ---------- visitor counts (no cookies, nothing personal) ----------
   Each page view is one KV key whose metadata holds a short summary; the editor adds them up. */
const VISIT_DAYS = 120;
async function addVisit(req, env) {
  if (!env.MSGS) return new Response(null, { status: 204 });
  const v = await req.json().catch(() => null); if (!v || typeof v !== 'object') return new Response(null, { status: 204 });
  const str = (x, n) => String(x || '').replace(/[^\w֐-׿Ѐ-ӿ .#'&-]/g, '').slice(0, n);
  const x = {}; Object.keys(v.x || {}).slice(0, 12).forEach(k => { const n = Math.round(Number(v.x[k]) || 0); if (/^[\w-]{1,24}$/.test(k)) x[k] = Math.max(0, Math.min(n, 3600)); });
  const meta = { d: new Date().toISOString().slice(0, 10), s: str(v.s, 30) || 'direct', a: str(v.a, 40), u: str(v.u, 20), p: str(v.p, 40) || 'home', l: ['en', 'he', 'ru'].includes(v.l) ? v.l : 'en', m: v.m ? 1 : 0,
    t: Math.max(0, Math.min(Math.round(Number(v.t) || 0), 3600)), x, g: (Array.isArray(v.g) ? v.g : []).slice(0, 6).map(n => str(n, 40)).filter(Boolean), c: v.c ? 1 : 0, n: v.n ? 1 : 0,
    k: str((req.cf && req.cf.country) || '', 2) };
  let j = JSON.stringify(meta); while (j.length > 1000 && meta.g.length) { meta.g.pop(); j = JSON.stringify(meta); }
  await env.MSGS.put('v:' + (9e15 - Date.now()).toString(36) + Math.random().toString(36).slice(2, 5), '', { metadata: meta, expirationTtl: 60 * 60 * 24 * VISIT_DAYS });
  return new Response(null, { status: 204 });
}
async function listVisits(env, days) {
  const out = []; if (!env.MSGS) return { connected: false, visits: out };
  const since = new Date(Date.now() - days * 864e5).toISOString().slice(0, 10); let cursor, n = 0;
  do {
    const l = await env.MSGS.list({ prefix: 'v:', limit: 1000, cursor });
    let old = false; for (const k of l.keys) { const m = k.metadata; if (!m) continue; if (m.d < since) { old = true; break; } out.push(m); }
    if (old || l.list_complete) break; cursor = l.cursor;
  } while (++n < 30);
  return { connected: true, visits: out };
}

/* ---------- kind words (testimonials) sent by clients from /review/, waiting for Olga ----------
   Stars, notes and contact details are private: they live here (KV), never in the public content. */
async function addReview(req, env) {
  const r = await req.json().catch(() => null);
  if (!r || !String(r.name || '').trim() || String(r.quote || '').trim().length < 3) return json({ ok: false }, 400);
  const photo = /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(r.photo || '') && r.photo.length < 1.6e6 ? r.photo : '';
  const item = { name: String(r.name).slice(0, 80), about: String(r.about || '').slice(0, 80), place: String(r.place || '').slice(0, 60), quote: String(r.quote).slice(0, 2000),
    contact: String(r.contact || '').slice(0, 120), consent: !!r.consent, lang: ['en', 'he', 'ru'].includes(r.lang) ? r.lang : 'en', photo, when: new Date().toISOString() };
  if (!env.MSGS) return json({ ok: true });
  const id = 'rq:' + (9e15 - Date.now()).toString(36) + Math.random().toString(36).slice(2, 6);
  await env.MSGS.put(id, JSON.stringify(item), { expirationTtl: 60 * 60 * 24 * 365 });
  const msg = { kind: 'form', name: item.name, contact: item.contact, text: 'Kind words for the website (see Settings → Kind words): "' + item.quote.slice(0, 600) + '"' + (item.consent ? '' : ' (did not agree to be shown)'), page: '/review/', when: item.when, read: false };
  await env.MSGS.put('m:' + (9e15 - Date.now()).toString(36) + Math.random().toString(36).slice(2, 6), JSON.stringify(msg), { expirationTtl: 60 * 60 * 24 * 400 });
  return json({ ok: true });
}
async function pendingReviews(env) {
  if (!env.MSGS) return [];
  const l = await env.MSGS.list({ prefix: 'rq:', limit: 100 });
  return (await Promise.all(l.keys.map(async k => ({ id: k.name, ...JSON.parse(await env.MSGS.get(k.name) || '{}') })))).filter(r => r.quote);
}
async function reviewMeta(env) {
  const out = {}; if (!env.MSGS) return out;
  const l = await env.MSGS.list({ prefix: 'rvm:', limit: 1000 });
  for (const k of l.keys) out[k.name.slice(4)] = k.metadata || {};
  return out;
}

/* ---------- testers: view-only passes for a set time (Settings → Testers). The pass is a secret link; only its
   fingerprint is stored, and it disappears by itself when the time is up. Testers can look, never save or publish. ---------- */
const cookieTok = req => (/(?:^|;\s*)rgk=([^;]+)/.exec(req.headers.get('cookie') || '') || [])[1] || '';
/* KV keeps at most ~1 KB of metadata: the list needs only the short facts */
const gmeta = g => ({ email: g.email, exp: g.exp, by: g.by, made: g.made, focus: String(g.focus || '').slice(0, 100), voice: g.voice ?? 60, voiceUsed: g.voiceUsed || 0 });
const sha = async t => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))].map(b => b.toString(16).padStart(2, '0')).join('');
export async function guestCheck(env, token) {
  if (!env.MSGS || !token || !/^[A-Za-z0-9_-]{30,80}$/.test(token)) return null;
  const v = await env.MSGS.get('gt:' + await sha(token)); if (!v) return null;
  const g = JSON.parse(v); return g.exp > Date.now() ? g : null;
}
async function guests(env) {
  if (!env.MSGS) return [];
  const l = await env.MSGS.list({ prefix: 'gt:', limit: 200 });
  const asks = {}; try { for (const k of (await env.MSGS.list({ prefix: 'gx:', limit: 200 })).keys) asks[k.name.slice(3)] = JSON.parse(await env.MSGS.get(k.name) || 'null'); } catch (e) {}
  const pres = {}; try { (await env.MSGS.list({ prefix: 'gs:', limit: 200 })).keys.forEach(k => pres[k.name.slice(3)] = k.metadata || {}); } catch (e) {}
  return l.keys.map(k => ({ id: k.name.slice(3), ...(k.metadata || {}) })).filter(g => g.exp > Date.now()).map(g => ({ ...g, ask: asks[(g.email || '').toLowerCase()] || null, seen: (pres[(g.email || '').toLowerCase()] || {}).seen || 0, where: (pres[(g.email || '').toLowerCase()] || {}).where || '', device: (pres[(g.email || '').toLowerCase()] || {}).device || '' })).sort((a, b) => b.seen - a.seen || a.exp - b.exp);
}
async function guestAdd(env, req, mail, origin) {
  if (!env.MSGS) throw new Error('Tester passes need the MSGS storage.');
  const b = await req.json().catch(() => ({}));
  const email = String(b.email || '').trim().slice(0, 160), minutes = Math.max(10, Math.min(60 * 24 * 30, Math.round(+b.minutes || 60)));
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error('Please write the tester’s email.');
  const raw = crypto.getRandomValues(new Uint8Array(32)), token = btoa(String.fromCharCode(...raw)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const g = { email, exp: Date.now() + minutes * 60e3, by: mail, made: Date.now(), focus: String(b.focus || '').slice(0, 600), voice: Math.max(0, Math.min(3600, Math.round(b.voice === undefined ? 60 : +b.voice || 0))), voiceUsed: 0 };
  await env.MSGS.put('gt:' + await sha(token), JSON.stringify(g), { expirationTtl: Math.max(60, minutes * 60), metadata: gmeta(g) });
  return { link: origin + '/try/?k=' + token, ...g };
}
/* QA notes from testers: a checklist answer or a free note (bug, idea, liked, did not like), with where they were */
const qaEmail = email => String(email || '').trim().toLowerCase();
const qaTaskKey = id => 'qat:' + id;
async function qaTaskFor(env, id, who) {
  if (!env.MSGS || !/^[a-f0-9-]{36}$/.test(id)) return null;
  const task = await env.MSGS.get(qaTaskKey(id), 'json');
  return task && task.recipients.includes(qaEmail(who)) ? task : null;
}
async function qaAssign(env, request) {
  if (!env.MSGS) throw new Error('QA requests need the MSGS storage.');
  const body = await request.json();
  const title = String(body.title || '').trim().slice(0, 120);
  const details = String(body.details || '').trim().slice(0, 2000);
  if (!title) throw new Error('Write a task title.');
  const page = await env.MSGS.list({ prefix: 'gt:', limit: 200 });
  const active = new Set(page.keys.filter(k => k.metadata?.exp > Date.now()).map(k => qaEmail(k.metadata.email)).filter(Boolean));
  const selected = body.all === true ? [...active] : (Array.isArray(body.recipients) ? body.recipients.slice(0, 200).map(qaEmail) : []);
  const recipients = [...new Set(selected.filter(email => active.has(email)))];
  if (!recipients.length) throw new Error('Choose at least one tester with an active link.');
  const task = { id: crypto.randomUUID(), title, details, recipients, when: Date.now() };
  await env.MSGS.put(qaTaskKey(task.id), JSON.stringify(task), { expirationTtl: 90 * 86400 });
  return task;
}
async function qaTasks(env, who) {
  if (!env.MSGS) return [];
  const tasks = [];
  let cursor;
  do {
    const page = await env.MSGS.list({ prefix: 'qat:', cursor, limit: 100 });
    const entries = await Promise.all(page.keys.map(k => env.MSGS.get(k.name, 'json')));
    for (const task of entries) {
      if (!task) continue;
      if (!who) tasks.push(task);
      else if (task.recipients.includes(qaEmail(who))) {
        const { id, title, details, when } = task;
        tasks.push({ id, title, details, when });
      }
    }
    cursor = page.list_complete ? undefined : page.cursor;
  } while (cursor);
  return tasks.sort((a, b) => b.when - a.when);
}
async function qaAdd(env, req, who) {
  if (!env.MSGS) throw new Error('No storage.');
  const b = await req.json().catch(() => ({}));
  const n = { who, kind: ['bug', 'idea', 'like', 'dislike', 'check'].includes(b.kind) ? b.kind : 'idea', item: String(b.item || '').slice(0, 40), ok: b.ok === true ? true : b.ok === false ? false : null,
    text: String(b.text || '').slice(0, 2000), where: String(b.where || '').slice(0, 120), device: String(b.device || '').slice(0, 40), when: Date.now() };
  if (b.task) {
    const task = await qaTaskFor(env, String(b.task), who);
    if (!task) throw new Error('That QA request is unavailable for your tester link.');
    n.task = task.id;
    n.taskTitle = task.title;
  }
  const files = (Array.isArray(b.files) ? b.files : []).slice(0, 5);
  if (!n.text && n.ok === null && !files.length) throw new Error('Write a few words or add a file first.');
  const key = 'qa:' + (9e15 - n.when).toString(36) + Math.random().toString(36).slice(2, 6);
  /* files the tester attached (screenshots, their own document): up to 5, each up to 8 MB, kept apart from the note */
  n.files = [];
  for (const [i, f] of files.entries()) {
    const data = String(f.data || ''); if (!data || data.length > 11e6) continue;
    const fk = 'qaf:' + key.slice(3) + ':' + i, name = String(f.name || 'file').replace(/[^\w.\- ()]/g, '_').slice(0, 80), type = /^[\w.+-]+\/[\w.+-]+$/.test(f.type || '') ? f.type : 'application/octet-stream';
    await env.MSGS.put(fk, data, { expirationTtl: 60 * 60 * 24 * 365, metadata: { name, type } });
    n.files.push({ k: fk, name, type, size: Math.round(data.length * 3 / 4) });
  }
  await env.MSGS.put(key, JSON.stringify(n), { expirationTtl: 60 * 60 * 24 * 365 });
  /* tell Gregory on Telegram (when it is set up) */
  if (env.TELEGRAM_BOT && env.TELEGRAM_CHAT) {
    const t = `🧪 QA note from ${who}${n.kind === 'check' ? (n.ok ? ' ✓' : ' ✗') : ' (' + n.kind + ')'}${n.where ? ' – ' + n.where : ''}:\n${n.text || ''}${n.files.length ? '\n📎 ' + n.files.length + ' file(s)' : ''}\nOpen: Settings → QA in the editor`;
    try { await fetch('https://api.telegram.org/bot' + String(env.TELEGRAM_BOT).trim().replace(/^bot/, '') + '/sendMessage', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ chat_id: String(env.TELEGRAM_CHAT).trim(), text: t.slice(0, 3500) }) }); } catch (e) {}
  }
  return { ok: true };
}
/* a tester's proposal: their sandbox changes as small 'commits', for the owners to accept all, some, or none */
async function propAdd(env, req, g) {
  if (!env.MSGS) throw new Error('No storage.');
  const b = await req.json().catch(() => ({}));
  const commits = (Array.isArray(b.commits) ? b.commits : []).slice(0, 60).map(c => ({ msg: String(c.msg || 'Change').slice(0, 200),
    changes: (Array.isArray(c.changes) ? c.changes : []).slice(0, 200).map(x => ({ path: String(x.path || '').slice(0, 200), key: String(x.key || '').slice(0, 300), from: x.from === undefined ? null : x.from, to: x.to === undefined ? null : x.to })).filter(x => /^content\//.test(x.path)) })).filter(c => c.changes.length);
  if (!commits.length) throw new Error('There are no changes to send yet – change something and press Save first.');
  const raw = JSON.stringify(commits); if (raw.length > 2e6) throw new Error('This proposal is too big – send fewer changes at a time.');
  const pr = { who: g.email, owner: g.by || '', title: String(b.title || 'Proposal').slice(0, 160), why: String(b.why || '').slice(0, 2000), critical: !!b.critical, commits, when: Date.now(), state: 'waiting' };
  const key = 'pr:' + (9e15 - pr.when).toString(36) + Math.random().toString(36).slice(2, 6);
  await env.MSGS.put(key, JSON.stringify(pr), { expirationTtl: 60 * 60 * 24 * 180 });
  if (env.TELEGRAM_BOT && env.TELEGRAM_CHAT) {
    const t = `${pr.critical ? '🚨 CRITICAL ' : '🧪 '}Proposal from ${g.email}: ${pr.title}\n${commits.length} change(s)${pr.why ? '\n' + pr.why : ''}\nReview it: editor → Settings → QA → Proposals`;
    try { await fetch('https://api.telegram.org/bot' + String(env.TELEGRAM_BOT).trim().replace(/^bot/, '') + '/sendMessage', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ chat_id: String(env.TELEGRAM_CHAT).trim(), text: t.slice(0, 3500) }) }); } catch (e) {}
  }
  return { ok: true, id: key };
}
async function propList(env) {
  if (!env.MSGS) return [];
  const l = await env.MSGS.list({ prefix: 'pr:', limit: 200 });
  return (await Promise.all(l.keys.map(async k => ({ id: k.name, ...JSON.parse(await env.MSGS.get(k.name) || '{}') })))).filter(p => p.when);
}
async function propState(env, req, mail) {
  const { id, state, picked } = await req.json().catch(() => ({}));
  if (!env.MSGS || !/^pr:\w+$/.test(id || '') || !['applied', 'declined', 'waiting'].includes(state)) throw new Error('Unknown proposal.');
  const pr = JSON.parse(await env.MSGS.get(id) || 'null'); if (!pr) throw new Error('This proposal is no longer kept.');
  Object.assign(pr, { state, picked: Array.isArray(picked) ? picked.slice(0, 60) : null, decidedBy: mail, decided: Date.now() });
  await env.MSGS.put(id, JSON.stringify(pr), { expirationTtl: 60 * 60 * 24 * 180 });
  return { ok: true };
}
async function qaList(env) {
  if (!env.MSGS) return [];
  const l = await env.MSGS.list({ prefix: 'qa:', limit: 500 });
  return (await Promise.all(l.keys.map(async k => ({ id: k.name, ...JSON.parse(await env.MSGS.get(k.name) || '{}') })))).filter(n => n.when);
}
/* what a tester may read: the same content and lists the editor shows, nothing private (no messages, visitors, chats) */
export async function guestApi(request, env, path, g) {
  if (path === '/qa/ping' && request.method === 'POST') {   /* the tester is here: shown to the owners as "online now" */
    const b = await request.json().catch(() => ({}));
    if (env.MSGS) await env.MSGS.put('gs:' + g.email.toLowerCase(), '', { expirationTtl: 60 * 60 * 24 * 7, metadata: { seen: Date.now(), where: String(b.where || '').slice(0, 80), device: String(b.device || '').slice(0, 40) } });
    return json({ ok: true });
  }
  if (path === '/qa/voice-used' && request.method === 'POST') {   /* the tester used some voice-chat seconds (counted against the admin's limit) */
    const b = await request.json().catch(() => ({})), add = Math.max(0, Math.min(120, Math.round(+b.sec || 0)));
    const id = await sha(cookieTok(request)), v = env.MSGS && await env.MSGS.get('gt:' + id);
    if (v && add) { const gg = JSON.parse(v); gg.voiceUsed = Math.min(36000, (gg.voiceUsed || 0) + add);
      await env.MSGS.put('gt:' + id, JSON.stringify(gg), { expirationTtl: Math.max(60, Math.round((gg.exp - Date.now()) / 1000)), metadata: gmeta(gg) });
      return json({ ok: true, left: Math.max(0, (gg.voice ?? 60) - gg.voiceUsed) }); }
    return json({ ok: true });
  }
  if (path === '/qa/more-time' && request.method === 'POST') {   /* the tester asks for more time; the owners decide */
    const b = await request.json().catch(() => ({}));
    const days = Math.max(1, Math.min(30, Math.round(+b.days || 1)));
    if (env.MSGS) await env.MSGS.put('gx:' + g.email.toLowerCase(), JSON.stringify({ email: g.email, days, why: String(b.why || '').slice(0, 600), when: Date.now() }), { expirationTtl: 60 * 60 * 24 * 14 });
    if (env.TELEGRAM_BOT && env.TELEGRAM_CHAT) { try { await fetch('https://api.telegram.org/bot' + String(env.TELEGRAM_BOT).trim().replace(/^bot/, '') + '/sendMessage', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ chat_id: String(env.TELEGRAM_CHAT).trim(), text: `⏳ ${g.email} asks for ${days} more day(s) as a tester.${b.why ? '\n' + String(b.why).slice(0, 600) : ''}\nDecide in the editor: Settings → QA` }) }); } catch (e) {} }
    return json({ ok: true });
  }
  if (path === '/qa/note' && request.method === 'POST') return json(await qaAdd(env, request, g.email));
  if (path === '/qa/tasks' && request.method === 'GET') return json(await qaTasks(env, g.email));
  if (path === '/qa/proposal' && request.method === 'POST') return json(await propAdd(env, request, g));
  if (path === '/qa/proposals/mine') return json((await propList(env)).filter(p => p.who === g.email).map(p => ({ id: p.id, title: p.title, when: p.when, state: p.state, n: p.commits.length, picked: p.picked })));
  if (request.method !== 'GET') return json({ error: 'This is a view-only tester pass: nothing can be saved or published.' }, 403);
  if (!env.GITHUB_TOKEN) return json({ error: 'Not connected.' }, 503);
  const G = gh(env), Q = gql(env);
  if (path === '/me') return json({ email: g.email, name: 'Tester', guest: true, until: g.exp });
  if (path === '/content') return json(await readContent(Q));
  if (path === '/files') return json(await listFiles(Q));
  if (path === '/history') return json(await history(G));
  if (path === '/status') { const st = await status(G); return json(st); }
  if (path === '/reviews/meta') return json({});
  if (path === '/visits') return json(await listVisits(env, Math.max(1, Math.min(VISIT_DAYS, +(new URL(request.url).searchParams.get('days')) || 30))));
  if (path === '/qa/mine') return json((await qaList(env)).filter(n => qaEmail(n.who) === qaEmail(g.email)));
  return json({ error: 'Not part of the tester view.' }, 403);
}

/* ---------- newsletter (first pick of new pieces): a sign-up from the site goes to Brevo, which sends the visitor a
   confirmation email (double opt-in) in their language; Brevo adds them to the list only after they confirm.
   Secret: BREVO_API_KEY (Cloudflare). List and email numbers: content/sections/newsletter.json (published as /newsletter.json). */
async function newsletter(request, env) {
  let countSent = null;
  const fail = (m, s = 400) => json({ ok: false, error: m }, s);
  const origin = request.headers.get('origin') || '', self = new URL(request.url).origin;
  if (origin && origin !== self && !/^https:\/\/(www\.)?rozinglass\.com$/.test(origin)) return fail('Request refused.', 403);
  if (!env.BREVO_API_KEY) return fail('The newsletter is not connected yet.', 503);
  const b = await request.json().catch(() => ({}));
  if (b.website) return json({ ok: true });                       // a bot filled the hidden field: pretend all is well
  const email = String(b.email || '').trim().toLowerCase();
  if (b.consent !== true || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return fail('Please write a valid email and tick the box.');
  /* a few tries per minute from one place, and per address per day (the IP is only kept as a short fingerprint) */
  if (env.MSGS) {
    const ip = await sha(request.headers.get('cf-connecting-ip') || 'x'), m = Math.floor(Date.now() / 60000);
    const k1 = 'nlr:' + ip.slice(0, 20) + ':' + m, n1 = +(await env.MSGS.get(k1) || 0);
    if (n1 >= 5) return fail('Please wait a minute and try again.', 429);
    await env.MSGS.put(k1, String(n1 + 1), { expirationTtl: 120 });
    const k2 = 'nle:' + (await sha(email)).slice(0, 24) + ':' + new Date().toISOString().slice(0, 10), n2 = +(await env.MSGS.get(k2) || 0);
    if (n2 >= 3) return json({ ok: true });                     // already sent today: no more emails to that address
    countSent = () => env.MSGS.put(k2, String(n2 + 1), { expirationTtl: 60 * 60 * 26 });   // counted only when Brevo accepted it
  }
  let cfg = {};
  try { const r = await env.ASSETS.fetch(new URL('/newsletter.json', request.url)); if (r.ok) cfg = await r.json(); } catch (e) {}
  const lang = ['en', 'he', 'ru'].includes(b.lang) ? b.lang : 'en';
  const listId = +cfg.list_id || 0, templateId = +((cfg.templates || {})[lang] || (cfg.templates || {}).en) || 0;
  if (!listId || !templateId) return fail('The newsletter is not set up yet.', 503);
  const back = 'https://www.rozinglass.com/' + (lang === 'en' ? '' : lang + '/') + '?subscribed=1';
  const r = await fetch('https://api.brevo.com/v3/contacts/doubleOptinConfirmation', { method: 'POST',
    headers: { 'api-key': String(env.BREVO_API_KEY).trim(), 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({ email, includeListIds: [listId], templateId, redirectionUrl: back, attributes: { LANGUAGE: lang, SIGNUP_SOURCE: 'website' } }) });
  if (r.ok || r.status === 204) { if (countSent) await countSent(); return json({ ok: true }); }
  const t = await r.text().catch(() => '');
  if (/attribute/i.test(t)) {   // the two extra fields do not exist in Brevo yet: send without them
    const r2 = await fetch('https://api.brevo.com/v3/contacts/doubleOptinConfirmation', { method: 'POST',
      headers: { 'api-key': String(env.BREVO_API_KEY).trim(), 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ email, includeListIds: [listId], templateId, redirectionUrl: back }) });
    if (r2.ok || r2.status === 204) { if (countSent) await countSent(); return json({ ok: true }); }
  }
  /* Brevo said no: keep its reason (it never contains the key) so the editor's owner can see what to fix.
     Status 200, because Cloudflare replaces a 502 with its own error page and the reason would be lost. */
  let why = ''; try { const j = JSON.parse(t); why = (j.code ? j.code + ': ' : '') + (j.message || ''); } catch (e) { why = t.slice(0, 200); }
  console.error('newsletter: Brevo ' + r.status + ' ' + why);
  return json({ ok: false, error: 'The newsletter service refused the sign-up.', service: r.status, detail: why.slice(0, 300) });
}

export async function onRequest({ request, env, params, waitUntil }) {
  const path = '/' + [].concat(params.path || []).join('/'), method = request.method;
  try {
    // the only door open to everyone: visitors leaving a message on the site
    if (path === '/message' && method === 'POST') return await addMessage(request, env, waitUntil ? { waitUntil } : null);
    if (path === '/chat-message' && method === 'POST') return chatMessage(request, env, waitUntil ? { waitUntil } : null);
    if (path === '/chat-message' && method === 'GET') return json({ ready: true });
    if (path === '/problem' && method === 'POST') return siteProblem(request, env);
    if (path === '/visit' && method === 'POST') return addVisit(request, env);
    if (path === '/review' && method === 'POST') return addReview(request, env);
    if (path === '/newsletter' && method === 'POST') return newsletter(request, env);

    const mail = await who(request, env);
    if (!mail) return json({ error: 'Please sign in to the editor.' }, 401);
    if (!env.GITHUB_TOKEN) return json({ error: 'The editor is not connected to GitHub yet (GITHUB_TOKEN is missing).' }, 503);
    const G = gh(env), Q = gql(env);

    if (path === '/me') return json({ email: mail, name: nameOf(env, mail) });
    /* Shabbat: "open the site now" by hand (editor > Settings > Shabbat). Works at once, without Publish; it ends by
       itself when this Shabbat ends, so the next one is automatic again. */
    if (path === '/shabbat-override') {
      if (!env.MSGS) return json({ error: 'The message store is not connected.' }, 503);
      if (method === 'POST') {
        const b = await request.json().catch(() => ({}));
        if (b.open) { const w = SH.shabbatWindow(Date.now(), SH.config({ after: 120 }));
          await env.MSGS.put('shabbat:open', JSON.stringify({ by: mail, at: Date.now(), until: w.end }), { expirationTtl: Math.max(60, Math.ceil((w.end - Date.now()) / 1000)) });
        } else await env.MSGS.delete('shabbat:open');
      }
      const v = JSON.parse(await env.MSGS.get('shabbat:open') || 'null');
      return json({ open: !!v, until: v ? v.until : null, by: v ? v.by : null });
    }
    if (path === '/guests' && method === 'GET') return json(await guests(env));
    if (path === '/qa/notes' && method === 'GET') return json(await qaList(env));
    if (path === '/qa/tasks' && method === 'GET') return json(await qaTasks(env));
    if (path === '/qa/tasks' && method === 'POST') return json(await qaAssign(env, request));
    if (path === '/qa/proposals' && method === 'GET') return json(await propList(env));
    if (path === '/qa/proposal/state' && method === 'POST') return json(await propState(env, request, mail));
    if (path === '/qa/file' && method === 'GET') {
      const k = new URL(request.url).searchParams.get('k') || '';
      if (!env.MSGS || !/^qaf:\w+:\d$/.test(k)) return json({ error: 'No such file.' }, 404);
      const r = await env.MSGS.getWithMetadata(k); if (!r || !r.value) return json({ error: 'This file is no longer kept.' }, 404);
      const bin = Uint8Array.from(atob(r.value), c => c.charCodeAt(0)), md = r.metadata || {};
      return new Response(bin, { headers: { 'content-type': md.type || 'application/octet-stream', 'content-disposition': 'inline; filename="' + (md.name || 'file') + '"', 'cache-control': 'private, max-age=300', 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'; sandbox" } });
    }
    if (path === '/qa/notes/remove' && method === 'POST') { const { id } = await request.json().catch(() => ({})); if (env.MSGS && /^qa:\w+$/.test(id || '')) { await env.MSGS.delete(id); for (let i = 0; i < 5; i++) await env.MSGS.delete('qaf:' + id.slice(3) + ':' + i); } return json({ ok: true }); }
    if (path === '/guests' && method === 'POST') return json(await guestAdd(env, request, mail, new URL(request.url).origin));
    if (path === '/guests/extend' && method === 'POST') {   /* give a tester more time (from now, or from the current end if later) */
      const { id, minutes } = await request.json().catch(() => ({}));
      if (!env.MSGS || !/^[0-9a-f]{64}$/.test(id || '')) return json({ error: 'Unknown tester.' }, 400);
      const v = await env.MSGS.get('gt:' + id); if (!v) return json({ error: 'This tester link has already ended – make a new one.' }, 404);
      const g = JSON.parse(v), add = Math.max(10, Math.min(60 * 24 * 30, Math.round(+minutes || 1440)));
      g.exp = Math.max(g.exp, Date.now()) + add * 60e3;
      await env.MSGS.put('gt:' + id, JSON.stringify(g), { expirationTtl: Math.max(60, Math.round((g.exp - Date.now()) / 1000)), metadata: gmeta(g) });
      await env.MSGS.delete('gx:' + String(g.email || '').toLowerCase());
      return json({ ok: true, exp: g.exp });
    }
    if (path === '/guests/voice' && method === 'POST') {   /* the admin changes a tester's voice-chat time */
      const { id, seconds, reset } = await request.json().catch(() => ({}));
      if (!env.MSGS || !/^[0-9a-f]{64}$/.test(id || '')) return json({ error: 'Unknown tester.' }, 400);
      const v = await env.MSGS.get('gt:' + id); if (!v) return json({ error: 'This tester link has ended.' }, 404);
      const g = JSON.parse(v); g.voice = Math.max(0, Math.min(3600, Math.round(+seconds || 0))); if (reset) g.voiceUsed = 0;
      await env.MSGS.put('gt:' + id, JSON.stringify(g), { expirationTtl: Math.max(60, Math.round((g.exp - Date.now()) / 1000)), metadata: gmeta(g) });
      return json({ ok: true });
    }
    if (path === '/guests/remove' && method === 'POST') { const { id } = await request.json().catch(() => ({})); if (env.MSGS && /^[0-9a-f]{64}$/.test(id || '')) await env.MSGS.delete('gt:' + id); return json({ ok: true }); }
    if (path === '/content' && method === 'GET') return json(await readContent(Q));
    if (path === '/files' && method === 'GET') return json(await listFiles(Q));
    if (path === '/voice-usage' && method === 'GET') return json(await voiceUsage(env));
    if (path === '/save' && method === 'POST') return json(await save(G, Q, env, await request.json(), mail));
    if (path === '/restore' && method === 'POST') return json(await restore(G, env, (await request.json()).sha, mail));
    if (path === '/history') return json(await history(G));
    if (path === '/status') return json(await status(G));
    /* stop a Publish that is still running (the site stays as it was, unless it was already being put online) */
    if (path === '/publish/stop' && method === 'POST') {
      const runs = await G('/actions/workflows/deploy.yml/runs?per_page=3');
      const r = (runs.workflow_runs || []).find(x => x.status !== 'completed');
      if (!r) return json({ ok: false, why: 'done' });
      await G(`/actions/runs/${r.id}/cancel`, { method: 'POST' });
      return json({ ok: true });
    }
    if (path === '/publish' && method === 'POST') { await G('/actions/workflows/deploy.yml/dispatches', { method: 'POST', body: JSON.stringify({ ref: BRANCH }) }); return json({ ok: true }); }
    if (path === '/messages' && method === 'GET') {
      const query = new URL(request.url).searchParams;
      const page = await listMessages(env, query.get('cursor') || undefined);
      if (!query.get('sync')) return json(query.has('history') ? page : page.messages);
      await syncChatMessages(env);
      const updated = await listMessages(env);
      return json(query.has('history') ? updated : updated.messages);
    }
    if (path === '/messages/remove' && method === 'POST') return removeMessages(env, request);
    if (path === '/music' && method === 'GET') { const sp = new URL(request.url).searchParams; return json(await music(sp.get('q'), sp.get('nc'))); }
    if (path === '/problems' && method === 'GET') return json(await listProblems(env));
    if (path === '/problems/clear' && method === 'POST') { const { ids } = await request.json().catch(() => ({})); if (env.MSGS) await Promise.all((ids || []).filter(i => /^p:[\w:-]+$/.test(i)).map(i => env.MSGS.delete(i))); return json({ ok: true }); }
    if (path === '/chats' && method === 'GET') return json(await chats(env, new URL(request.url).searchParams.get('id')));
    if (path === '/reviews/pending' && method === 'GET') return json(await pendingReviews(env));
    if (path === '/reviews/pending/delete' && method === 'POST') { const { id } = await request.json(); if (env.MSGS && /^rq:\w+$/.test(id || '')) await env.MSGS.delete(id); return json({ ok: true }); }
    if (path === '/reviews/meta' && method === 'GET') return json(await reviewMeta(env));
    if (path === '/reviews/meta' && method === 'POST') {
      const { id, stars, note, contact } = await request.json();
      if (env.MSGS && /^[\w-]{1,40}$/.test(id || '')) {
        const m = { stars: Math.max(0, Math.min(5, Math.round(+stars || 0))), note: String(note || '').slice(0, 300), contact: String(contact || '').slice(0, 120) };
        await env.MSGS.put('rvm:' + id, '', { metadata: m });
      }
      return json({ ok: true });
    }
    if (path === '/visits' && method === 'GET') return json(await listVisits(env, Math.max(1, Math.min(VISIT_DAYS, +(new URL(request.url).searchParams.get('days')) || 30))));
    if (path === '/messages/read' && method === 'POST') {
      const { id, read } = await request.json(); const v = env.MSGS && /^m:[\w]+$/.test(id || '') && await env.MSGS.get(id);
      if (v) await env.MSGS.put(id, JSON.stringify({ ...JSON.parse(v), read: !!read }), { expirationTtl: 60 * 60 * 24 * 400 });
      return json({ ok: true });
    }
    return json({ error: 'not found' }, 404);
  } catch (e) {
    return json({ error: String(e.message || e) }, e.status || 500);
  }
}
