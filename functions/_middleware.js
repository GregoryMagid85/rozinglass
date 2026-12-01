// Runs in front of every page of the site.
// 1. rozinglass.com (without www) goes to https://www.rozinglass.com, the one address Google should know.
// 2. The editor lives at rozinglass.pages.dev/admin (behind the email-code login); /admin on the real
//    domain sends you there.
// 3. Any address other than the real domain (the test address, previews) asks search engines not to list it,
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
  const res = await ctx.next();
  if (host === 'www.rozinglass.com') return res;
  const out = new Response(res.body, res);
  out.headers.set('X-Robots-Tag', 'noindex, nofollow');
  return out;
}
