import * as SH from './lib/shabbat.js';

// Runs in front of every page of the site.
// 1. rozinglass.com (without www) goes to https://www.rozinglass.com, the one address Google should know.
// 2. The editor lives at rozinglass.pages.dev/admin (behind the email-code login); /admin on the real
//    domain sends you there.
// 3. Shabbat (editor > Settings > Shabbat): from before candle lighting on Friday until Shabbat ends, visitors opening
//    a page get a short Shabbat Shalom page instead (with the time the site opens again). The editor still works.
// 4. Any address other than the real domain (the test address, previews) asks search engines not to list it,
//    so Google only ever shows www.rozinglass.com.
export async function onRequest(ctx) {
  const u = new URL(ctx.request.url), host = u.hostname;
  if ((host === 'rozinglass.com' || host === 'www.rozinglass.com') && /^\/order\/fine-art-glass\/?$/.test(u.pathname)) {
    const gallery = new URL('https://www.rozinglass.com/#gallery');
    gallery.search = u.search;
    return Response.redirect(gallery, 301);
  }
  if (host === 'rozinglass.com') { u.hostname = 'www.rozinglass.com'; u.protocol = 'https:'; return Response.redirect(u.toString(), 301); }
  if (host === 'www.rozinglass.com' && /^\/admin(\/|$)/.test(u.pathname)) return Response.redirect('https://rozinglass.pages.dev' + u.pathname + u.search, 302);
  /* Shabbat: only page visits (not pictures, scripts or the editor) get the Shabbat page while it is on */
  if (u.pathname === '/shabbat-times' || u.pathname === '/shabbat-preview') {
    const cfg = SH.config(Object.assign({}, await shabbatCfg(ctx), { on: true }, pickNums(u.searchParams)));
    const w = SH.shabbatWindow(Date.now(), cfg);
    if (u.pathname === '/shabbat-preview') return new Response(SH.page(SH.pickLang(ctx.request), SH.hhmm(w.end), await shabbatCfg(ctx), { theme: u.searchParams.get('theme'), look: u.searchParams.get('look'), style: u.searchParams.get('style'), len: u.searchParams.get('len') }), { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' } });
    const live = SH.config(await shabbatCfg(ctx));
    const hand = await openByHand(ctx);
    return new Response(JSON.stringify({ on: live.on, openByHand: hand, closedNow: live.on && w.closed && !hand, start: w.start, end: w.end, closes: SH.hhmm(w.start), opens: SH.hhmm(w.end) }), { headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
  }
  if (ctx.request.method === 'GET' && !/^\/(admin|api|cdn-cgi|email)(\/|$)/.test(u.pathname) && /text\/html/.test(ctx.request.headers.get('accept') || '')) {
    const cfg = SH.config(await shabbatCfg(ctx));
    if (cfg.on) {
      const w = SH.shabbatWindow(Date.now(), cfg);
      if (w.closed && !(await openByHand(ctx))) return new Response(SH.page(SH.pickLang(ctx.request), SH.hhmm(w.end), await shabbatCfg(ctx)), { status: 503, headers: {
        'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'retry-after': String(Math.max(60, Math.ceil((w.end - Date.now()) / 1000))), 'x-robots-tag': 'noindex' } });
    }
  }
  const res = await ctx.next();
  if (host === 'www.rozinglass.com') return res;
  const out = new Response(res.body, res);
  out.headers.set('X-Robots-Tag', 'noindex, nofollow');
  return out;
}

/* the Shabbat settings, published with the site as /shabbat.json; read at most once a minute */
let SHC = null, SHT = 0;
async function shabbatCfg(ctx) {
  if (SHC && Date.now() - SHT < 60000) return SHC;
  try { const r = await ctx.env.ASSETS.fetch(new URL('/shabbat.json', ctx.request.url)); SHC = r.ok ? await r.json() : {}; } catch (e) { SHC = SHC || {}; }
  SHT = Date.now(); return SHC;
}
function pickNums(q) { const o = {}; ['before', 'after'].forEach(k => { if (q.has(k)) o[k] = q.get(k); }); return o; }

/* "open the site now" set by hand in the editor (kept in the MSGS store); read at most every 10 seconds */
let OBH = false, OBT = 0;
async function openByHand(ctx) {
  if (Date.now() - OBT < 10000) return OBH;
  try { OBH = !!(ctx.env.MSGS && await ctx.env.MSGS.get('shabbat:open')); } catch (e) {}
  OBT = Date.now(); return OBH;
}
