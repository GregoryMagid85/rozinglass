// Rozin Glass Editor: the small server behind /admin (a Cloudflare Pages Function).
// It reads and saves the site's content in GitHub, starts "Publish", lists earlier versions and keeps visitors' messages.
//
// Settings (Cloudflare → Pages project → Settings → Variables and secrets):
//   GITHUB_TOKEN   (secret)  fine-grained token for this repository only: Contents read/write, Actions read/write
//   ALLOWED_EMAILS           the editors' sign-in addresses, separated by commas
//   EDITOR_NAMES             optional, "address=Name" pairs separated by commas, used in the version list
//   ACCESS_TEAM              the Cloudflare Access team name (xxx in xxx.cloudflareaccess.com)
//   ACCESS_AUD               optional: the Access application's "Application Audience (AUD) tag" (extra check)
// Messages are kept in a KV namespace bound as MSGS (optional; without it /api/message only says ok).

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
const dec = b => new TextDecoder().decode(Uint8Array.from(atob(b.replace(/\n/g, '')), c => c.charCodeAt(0)));

async function readContent(G) {
  const ref = await G(`/git/ref/heads/${BRANCH}`), head = ref.object.sha;
  const tree = await G(`/git/trees/${head}?recursive=1`);
  const files = tree.tree.filter(t => t.type === 'blob' && t.path.startsWith('content/') && t.path.endsWith('.json'));
  const out = {};
  for (let i = 0; i < files.length; i += 12) {
    await Promise.all(files.slice(i, i + 12).map(async f => { const b = await G(`/git/blobs/${f.sha}`); try { out[f.path] = JSON.parse(dec(b.content)); } catch (e) {} }));
  }
  const palette = tree.tree.filter(t => t.path.startsWith('images/media/swatches/palette/') && t.path.endsWith('.png')).map(t => t.path.split('/').pop().replace(/\.png$/, ''));
  return { head, content: out, palette };
}

// one Save = one commit: changed content files, deleted files and uploaded photos/videos together
async function save(G, env, { files = {}, uploads = {}, message, base }, mail) {
  const ref = await G(`/git/ref/heads/${BRANCH}`), head = ref.object.sha;
  const commit = await G(`/git/commits/${head}`);
  const entries = [];
  for (const [path, data] of Object.entries(uploads)) {
    if (!/^images\/media\/[\w.\-]+$/.test(path)) throw new Error('bad file name ' + path);
    const blob = await G('/git/blobs', { method: 'POST', body: JSON.stringify({ content: data, encoding: 'base64' }) });
    entries.push({ path, mode: '100644', type: 'blob', sha: blob.sha });
  }
  for (const [path, data] of Object.entries(files)) {
    if (!/^content\/[\w.\-\/]+\.json$/.test(path) || path.includes('..')) throw new Error('bad file name ' + path);
    if (data === null) entries.push({ path, mode: '100644', type: 'blob', sha: null });
    else entries.push({ path, mode: '100644', type: 'blob', content: JSON.stringify(data, null, 2) + '\n' });
  }
  if (!entries.length) return { head, unchanged: true };
  const tree = await G('/git/trees', { method: 'POST', body: JSON.stringify({ base_tree: commit.tree.sha, tree: entries }) });
  const name = nameOf(env, mail);
  const c = await G('/git/commits', { method: 'POST', body: JSON.stringify({ message: String(message || 'Changes from the editor').slice(0, 200) + '\n\nSaved by ' + name + ' in the Rozin Glass Editor', tree: tree.sha, parents: [head], author: { name: name + ' (editor)', email: mail, date: new Date().toISOString() } }) });
  await G(`/git/refs/heads/${BRANCH}`, { method: 'PATCH', body: JSON.stringify({ sha: c.sha }) });
  return { head: c.sha, conflict: !!(base && base !== head) };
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
  const list = await G(`/commits?sha=${BRANCH}&path=content&per_page=40`);
  return list.filter(c => !/^Automatic translations/.test(c.commit.message)).map(c => ({ sha: c.sha, when: c.commit.author.date, what: c.commit.message.split('\n')[0], by: (c.commit.author.name || '').replace(' (editor)', '') }));
}

async function status(G) {
  let pending = 0;
  try { pending = (await G(`/compare/published...${BRANCH}`)).commits.filter(c => !/^Automatic translations/.test(c.commit.message)).length; } catch (e) { pending = -1; }
  const runs = await G('/actions/workflows/deploy.yml/runs?per_page=1');
  const r = runs.workflow_runs[0];
  return { pending, run: r ? { status: r.status, conclusion: r.conclusion, started: r.run_started_at, updated: r.updated_at } : null };
}

/* ---------- messages from visitors (call-back, contact form, chat, cart) ---------- */
async function addMessage(req, env) {
  const m = await req.json().catch(() => null);
  if (!m || !m.text) return json({ ok: false }, 400);
  const item = { kind: ['call', 'form', 'chat', 'cart'].includes(m.kind) ? m.kind : 'form', name: String(m.name || '').slice(0, 120), contact: String(m.contact || '').slice(0, 160), text: String(m.text).slice(0, 4000), page: String(m.page || '').slice(0, 200), when: new Date().toISOString(), read: false };
  if (env.MSGS) await env.MSGS.put('m:' + (9e15 - Date.now()).toString(36) + Math.random().toString(36).slice(2, 6), JSON.stringify(item), { expirationTtl: 60 * 60 * 24 * 400 });
  return json({ ok: true });
}
async function listMessages(env) {
  if (!env.MSGS) return [];
  const l = await env.MSGS.list({ prefix: 'm:', limit: 200 });
  return (await Promise.all(l.keys.map(async k => ({ id: k.name, ...JSON.parse(await env.MSGS.get(k.name) || '{}') })))).filter(m => m.text);
}

export async function onRequest({ request, env, params }) {
  const path = '/' + [].concat(params.path || []).join('/'), method = request.method;
  try {
    // the only door open to everyone: visitors leaving a message on the site
    if (path === '/message' && method === 'POST') return addMessage(request, env);

    const mail = await who(request, env);
    if (!mail) return json({ error: 'Please sign in to the editor.' }, 401);
    if (!env.GITHUB_TOKEN) return json({ error: 'The editor is not connected to GitHub yet (GITHUB_TOKEN is missing).' }, 503);
    const G = gh(env);

    if (path === '/me') return json({ email: mail, name: nameOf(env, mail) });
    if (path === '/content' && method === 'GET') return json(await readContent(G));
    if (path === '/save' && method === 'POST') return json(await save(G, env, await request.json(), mail));
    if (path === '/restore' && method === 'POST') return json(await restore(G, env, (await request.json()).sha, mail));
    if (path === '/history') return json(await history(G));
    if (path === '/status') return json(await status(G));
    if (path === '/publish' && method === 'POST') { await G('/actions/workflows/deploy.yml/dispatches', { method: 'POST', body: JSON.stringify({ ref: BRANCH }) }); return json({ ok: true }); }
    if (path === '/messages' && method === 'GET') return json(await listMessages(env));
    if (path === '/messages/read' && method === 'POST') {
      const { id, read } = await request.json(); const v = env.MSGS && /^m:[\w]+$/.test(id || '') && await env.MSGS.get(id);
      if (v) await env.MSGS.put(id, JSON.stringify({ ...JSON.parse(v), read: !!read }), { expirationTtl: 60 * 60 * 24 * 400 });
      return json({ ok: true });
    }
    return json({ error: 'not found' }, 404);
  } catch (e) {
    return json({ error: String(e.message || e) }, 500);
  }
}
