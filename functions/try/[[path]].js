// The tester door: rozinglass.pages.dev/try/?k=<pass>. A pass is made in the editor (Settings → Testers) for a set time.
// It shows the real editor, view only: it reads the same content, but can never save, publish, or see private things
// (messages, visitors, chats). When the time is up the pass stops working by itself.
import { guestCheck, guestApi } from '../api/[[path]].js';

const page = (title, text) => new Response(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${title}</title>
<body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#15181c;color:#e9ecef;font:16px/1.5 system-ui,sans-serif;padding:24px"><div style="max-width:420px;text-align:center"><h1 style="font-size:22px">${title}</h1><p>${text}</p></div></body>`,
  { status: 403, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' } });
const cookieOf = req => (/(?:^|;\s*)rgk=([^;]+)/.exec(req.headers.get('cookie') || '') || [])[1];

export async function onRequest({ request, env, params }) {
  const u = new URL(request.url), sub = '/' + [].concat(params.path || []).join('/');
  // 1. arriving with the link: keep the pass in a cookie (only for /try) and drop it from the address bar
  const k = u.searchParams.get('k');
  if (k) {
    const g = await guestCheck(env, k);
    if (!g) return page('This tester link has ended', 'The time for this link is over, or it was removed. Ask Gregory for a new one.');
    return new Response(null, { status: 302, headers: { location: '/try/', 'set-cookie': `rgk=${k}; Path=/try; HttpOnly; Secure; SameSite=Lax; Max-Age=${Math.max(60, Math.round((g.exp - Date.now()) / 1000))}`, 'cache-control': 'no-store' } });
  }
  const g = await guestCheck(env, cookieOf(request));
  if (!g) return page('This tester link has ended', 'The time for this link is over, or it was removed. Ask Gregory for a new one.');
  // 2. the editor's reading door
  if (sub.startsWith('/api/')) return guestApi(request, env, sub.slice(4), g);
  // 3. the editor's own files
  if (sub.startsWith('/a/')) { const r = await env.ASSETS.fetch(new URL('/admin/' + sub.slice(3), u.origin)); const o = new Response(r.body, r); o.headers.set('cache-control', 'no-store'); return o; }
  // 4. the editor itself, in tester mode
  const r = await env.ASSETS.fetch(new URL('/admin/', u.origin));
  let html = await r.text();
  html = html.replace(/(<script id="data" type="application\/json">\{)/, '$1"guest":' + JSON.stringify({ email: g.email, until: g.exp, focus: g.focus || '', owner: g.by || '', voice: g.voice ?? 60, voiceUsed: g.voiceUsed || 0 }).replace(/</g, '\\u003c') + ',')
             .replace(/(["'(])\/admin\//g, '$1/try/a/');
  // the cookie follows the link's time (it may have been extended by the owners)
  const ck = `rgk=${cookieOf(request)}; Path=/try; HttpOnly; Secure; SameSite=Lax; Max-Age=${Math.max(60, Math.round((g.exp - Date.now()) / 1000))}`;
  return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex, nofollow', 'referrer-policy': 'no-referrer', 'set-cookie': ck } });
}
