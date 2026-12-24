/* Problems a visitor's browser runs into (a script error, a video that won't play, the chat not connecting)
   are sent to the editor's "Problems & chats", so they are seen even when nobody reports them.
   Only on the live site; at most 5 per page; nothing personal is sent. */
window.rgProblem = (function () {
  var n = 0, seen = {};
  return function (kind, text) {
    try {
      if (!/(^|\.)rozinglass\.com$/.test(location.hostname) || window.RG_PREVIEW || n >= 5) return;
      text = String(text || '').slice(0, 280); if (!text || seen[text]) return; seen[text] = 1; n++;
      var body = JSON.stringify({ kind: kind, text: text, page: location.pathname + ' · ' + (navigator.userAgent.match(/(Android|iPhone|iPad|Windows|Mac OS X|Linux)/) || [''])[0] });
      if (navigator.sendBeacon) navigator.sendBeacon('/api/problem', new Blob([body], { type: 'application/json' }));
      else fetch('/api/problem', { method: 'POST', headers: { 'content-type': 'application/json' }, body: body, keepalive: true });
    } catch (e) {}
  };
})();
window.addEventListener('error', function (e) {
  if (!e || !e.filename || e.filename.indexOf(location.origin) !== 0) return;   // only our own scripts, not browser extensions
  window.rgProblem('site', (e.message || 'Script error') + ' (' + e.filename.replace(location.origin, '').split('?')[0] + ':' + (e.lineno || 0) + ')');
});
/* Which video to show from a list made in the editor (Videos): kind = 'hero' or 'chat'.
   Returns the videos to try, in order (holiday/date rules first, then the chosen or a random one,
   then the rest as fallbacks), or null when the list is not in use. */
window.rgPickVideo = function (kind, filesOnly, mainSrc) {
  var L = window.RG && window.RG.videos && window.RG.videos[kind];
  if (!L || L.m === 'main') return null;
  var ok = function (s) { return s && (!filesOnly || /\.(mp4|webm|mov|m4v)(\?|$)/i.test(s)); };
  var items = (L.items || []).filter(function (i) { return ok(i.s); });
  var main = ok(mainSrc) ? { n: '__main__', s: mainSrc, o: L.mo } : null;   // the main video is part of every list (unless left out)
  var all = (main ? [main] : []).concat(items);
  if (!all.length) return null;
  function by(n) { for (var i = 0; i < all.length; i++) if (all[i].n === n) return all[i]; return null; }
  var d = new Date(), today = d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  var act = []; try { act = window.RG_OCC ? window.RG_OCC.active().map(function (o) { return o.id; }) : []; } catch (e) {}
  var out = [];
  function put(it) { if (it && out.indexOf(it.s) < 0) out.push(it.s); }
  /* holiday and date videos come first, even ones left out of the shuffle */
  (L.rules || []).forEach(function (r) { var on = r.o ? (window.RG_OCC ? window.RG_OCC.on(r.o, r.b != null ? r.b : 0) : false) : (r.f && r.f <= today && today <= (r.t || r.f)); if (on) put(by(r.i)); });
  if (L.m === 'fixed') put(by(L.x));
  var pool = all.filter(function (i) { return !i.o; });
  if (L.m === 'order') {   // in order: each visit starts with the next one
    var k = 0; try { k = +localStorage.getItem('rg-vo-' + kind) || 0; localStorage.setItem('rg-vo-' + kind, String(k + 1)); } catch (e) {}
    if (pool.length) { k = k % pool.length; pool = pool.slice(k).concat(pool.slice(0, k)); }
  } else {
    for (var i = pool.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = pool[i]; pool[i] = pool[j]; pool[j] = t; }
  }
  pool.forEach(put);
  put(main);   // last of all, the main video
  return out;
};
(function () {
  'use strict';
  /* an old SITE123 service worker may still sit in this browser and serve stale pages: remove it */
  try { if (navigator.serviceWorker) navigator.serviceWorker.getRegistrations().then(function (rs) { rs.forEach(function (r) { if (!/\/sw\.js$/.test((r.active || {}).scriptURL || '')) return; r.unregister(); }); }); } catch (e) {}
  var C = window.RG, TX = window.RG_T, TITLES = window.RG_TITLES || {};
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  /* short texts may have bold, italic, underline and strikethrough; nothing else */
  var rich = function (s) { return esc(s).replace(/&lt;(\/?)(b|i|u|s)&gt;/g, '<$1$2>'); };
  var plain = function (s) { return String(s || '').replace(/<\/?(b|i|u|s)>/g, ''); };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var EMAIL = C.email.join('@');
  var LIVE = /(^|\.)rozinglass\.com$/.test(location.hostname);
  var REDUCED = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var root = document.documentElement;
  root.classList.add('js'); window.RG_READY = 1;
  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }

  /* ---------- language ---------- */
  function detectLang() {
    var langs = (navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || 'en']).map(function (x) { return String(x).slice(0, 2).toLowerCase(); });
    var p = langs[0] === 'iw' ? 'he' : langs[0];
    if (p === 'he' || p === 'ru') return p;
    var tz = ''; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) {}
    if (/^(Europe\/(Moscow|Minsk|Kaliningrad|Samara|Volgograd|Kirov|Ulyanovsk|Saratov|Astrakhan|Simferopol)|Asia\/(Yekaterinburg|Omsk|Novosibirsk|Barnaul|Tomsk|Novokuznetsk|Krasnoyarsk|Irkutsk|Chita|Yakutsk|Vladivostok|Magadan|Sakhalin|Kamchatka|Anadyr|Almaty|Bishkek|Tashkent|Dushanbe|Ashgabat))$/.test(tz)) return 'ru';
    return 'en';
  }
  /* On the real site every language has its own address (/, /he/, /ru/) so Google can list each one.
     In a single-file preview the text is swapped in place instead. */
  var PAGES = !!document.querySelector('meta[name="rg-pages"]');
  var ROOT = new URL('.', document.baseURI).href;
  var SLUG = (document.querySelector('meta[name="rg-slug"]') || {}).content || '';
  var STUB = document.getElementById('rg-stubs');
  var HAS = function (id) { var el = document.getElementById(id); return !!el && !(STUB && STUB.contains(el)); };
  function langURL(l) { return ROOT + (l === 'en' ? '' : l + '/') + (SLUG ? SLUG + '/' : ''); }
  var BOT = navigator.webdriver || /bot|crawl|spider|slurp|headless|lighthouse|preview/i.test(navigator.userAgent || '');
  var saved = ls('rg-lang');
  /* English is always the default; another language only when the visitor chose it */
  var PREVIEW = !!window.RG_PREVIEW;
  var L = PREVIEW ? (TX[window.RG_PREVIEW_LANG] ? window.RG_PREVIEW_LANG : 'en') : PAGES ? (TX[root.lang] ? root.lang : 'en') : (TX[saved] ? saved : 'en');
  /* the language a visitor chose is remembered: open the page in that language */
  if (PAGES && !BOT && TX[saved] && saved !== L) { location.replace(langURL(saved) + location.hash); return; }
  window.RG_LANG = L;
  function tr(k, vars) { var s = (TX[L] && TX[L][k]) || TX.en[k] || ''; if (vars) Object.keys(vars).forEach(function (v) { s = s.replace('{' + v + '}', vars[v]); }); return s; }
  function title(g) { var t = TITLES[g.title]; return L === 'he' && t ? t[0] : L === 'ru' && t ? t[1] : g.title; }
  function cat(c) { return tr(c); }

  /* split headline text into letters for the kinetic reveal */
  function kinetic(el) {
    var text = el.textContent, i = 0, chars = [];
    /* keep bold, italic, underline and strikethrough on each letter */
    (function walk(n, tags) { Array.prototype.forEach.call(n.childNodes, function (c) {
      if (c.nodeType === 3) Array.from(c.nodeValue).forEach(function (ch) { chars.push([ch, tags]); });
      else if (c.nodeType === 1) walk(c, /^(B|I|U|S)$/.test(c.tagName) ? tags.concat(c.tagName.toLowerCase()) : tags);
    }); })(el, []);
    el.setAttribute('aria-label', text);
    var words = [[]], gaps = [];
    chars.forEach(function (x) { if (x[0] === ' ') { words.push([]); gaps.push(x[1]); } else words[words.length - 1].push(x); });
    var wrap = function (h, tags) { tags.forEach(function (t) { h = '<' + t + '>' + h + '</' + t + '>'; }); return h; };
    el.innerHTML = words.map(function (w, k) {
      /* an underline or strikethrough also runs under the space before the next word */
      return '<span class="w" aria-hidden="true">' + w.map(function (x) { return wrap('<span class="ch" style="--i:' + (i++) + '">' + esc(x[0]) + '</span>', x[1]); }).join('') + '</span>' +
        (k < gaps.length ? wrap(' ', gaps[k].filter(function (t) { return t === 'u' || t === 's'; })) : '');
    }).join('');
  }

  /* Education & Experience: the lines and the PDF in the chosen language (the page switches language in place) */
  function cvLang() {
    var CV = window.RG_CV && window.RG_CV[L]; if (!CV) return;
    $$('#experience .acc-body').forEach(function (body, k) {
      var rows = CV[k] || [], lis = body.querySelectorAll('li');
      body.dir = L === 'he' ? 'rtl' : 'ltr';
      if (lis.length !== rows.length) return;
      lis.forEach(function (li, i) { var b = li.querySelector('b'), sp = li.querySelector('span'); if (b) b.textContent = rows[i][0]; if (sp) sp.textContent = rows[i][1]; });
    });
    var a = document.querySelector('.cv-dl a');
    if (a) { a.setAttribute('href', a.getAttribute('href').replace(/olga-rozin-cv-\w+\.pdf/, 'olga-rozin-cv-' + L + '.pdf')); a.setAttribute('download', 'Olga-Rozin-CV' + (L === 'en' ? '' : '-' + L.toUpperCase()) + '.pdf'); }
  }
  function applyLang(l, user) {
    L = TX[l] ? l : 'en'; window.RG_LANG = L;
    if (user) ls('rg-lang', L);
    root.lang = L; root.dir = L === 'he' ? 'rtl' : 'ltr';
    $$('[data-t]').forEach(function (el) { el.innerHTML = rich(tr(el.dataset.t)); });
    $$('[data-t-aria]').forEach(function (el) { el.setAttribute('aria-label', plain(tr(el.dataset.tAria))); });
    $$('[data-t-ph]').forEach(function (el) { el.setAttribute('placeholder', plain(tr(el.dataset.tPh))); });
    $$('[data-t-alt]').forEach(function (el) { var v = plain(tr(el.dataset.tAlt)); if (el.tagName === 'IMG') el.alt = v; else el.setAttribute('aria-label', v); });
    $$('.kin').forEach(kinetic);
    cvLang();
    $$('.langs-list button').forEach(function (b) { b.setAttribute('aria-current', b.dataset.l === L); });
    drawGallery(); drawCarousel(); drawProducts(); drawReviews(); drawCart();
    if (window.rgChatLang) window.rgChatLang(L);
  }
  window.rgSiteLang = function (l) {
    if (!TX[l]) return;
    if (PREVIEW && window.parent && window.parent.RGE) { window.parent.RGE.lang(l); return; }
    /* the main page switches in place, instantly, with the chat staying open;
       other pages (own texts) open in the chosen language */
    if (PAGES && SLUG) { ls('rg-lang', l); if (l !== L) { if (window.rgCarryChat) window.rgCarryChat(); location.href = langURL(l); } return; }
    applyLang(l, true); closeAll();
    if (PAGES) { var t = { en: 'Olga Rozin – Art In Glass', he: 'אולגה רוזין – אמנות בזכוכית', ru: 'Ольга Розин – Искусство в стекле' }; document.title = t[l]; }
  };
  window.rgSetSiteLang = window.rgSiteLang;

  /* ---------- toast ---------- */
  var toastT;
  function toast(msg) { var t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(function () { t.hidden = true; }, 2600); }

  /* ---------- overlays (menu, contact, phone, language) ---------- */
  var lastFocus = null;
  function lock(on) { document.body.style.overflow = on ? 'hidden' : ''; document.body.classList.toggle('ov-open', on); }
  function showOv(id) {
    closeAll();
    var o = $('#' + id); lastFocus = document.activeElement; o.hidden = false; lock(true);
    var f = o.querySelector('input, a, button:not(.x)') || o.querySelector('.x'); if (f) f.focus();
  }
  function closeAll() {
    if (typeof stopLbAuto === 'function') stopLbAuto();
    setTimeout(function () { if (typeof startAuto === 'function' && carVisible) startAuto(); }, 600);
    $$('.ov, .cart, .scrim, .lb').forEach(function (o) { o.hidden = true; });
    lock(false);
    if (lastFocus && lastFocus.focus) { try { lastFocus.focus({ preventScroll: true }); } catch (e) {} lastFocus = null; }
  }
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeAll(); });
  $$('[data-open]').forEach(function (b) { b.addEventListener('click', function (e) { e.preventDefault(); showOv(b.dataset.open); }); });
  $$('.ov .x, [data-close]').forEach(function (b) { b.addEventListener('click', closeAll); });
  $$('.ov').forEach(function (o) { o.addEventListener('click', function (e) { if (e.target === o) closeAll(); }); });
  $$('.langs-list button').forEach(function (b) { b.addEventListener('click', function () { window.rgSiteLang(b.dataset.l); }); });

  /* in-page links scroll smoothly without adding history entries
     (so the browser's Back button still means "leave", and only then the goodbye card shows) */
  function goTo(id) {
    var el = id === 'top' ? document.body : document.getElementById(id);
    if (!el) return;
    var y = id === 'top' ? 0 : el.getBoundingClientRect().top + window.scrollY - ($('.bar').offsetHeight || 56) + 1;
    window.scrollTo({ top: y, behavior: REDUCED ? 'auto' : 'smooth' });
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest('a[href^="#"]');
    if (!a || a.hasAttribute('data-video')) return;
    var id = a.getAttribute('href').slice(1);
    e.preventDefault();
    if (!id) return;
    closeAll();
    setTimeout(function () { goTo(id); }, 10);
  });

  /* fill contact details */
  $$('[data-email]').forEach(function (a) { a.href = 'mailto:' + EMAIL; if (!a.children.length) a.textContent = EMAIL; });
  $$('[data-email-text]').forEach(function (s) { s.textContent = EMAIL; });
  $$('[data-wa]').forEach(function (a) { a.href = 'https://wa.me/' + C.whatsapp; });

  /* share */
  $('#share').addEventListener('click', function () {
    var data = { title: document.title, url: location.origin + location.pathname };
    if (navigator.share) { navigator.share(data).catch(function () {}); return; }
    if (navigator.clipboard) navigator.clipboard.writeText(data.url).then(function () { toast(tr('copied')); }, function () { toast(data.url); });
    else toast(data.url);
  });

  /* buttons that open the chat with a question in the visitor's language */
  $$('[data-chat-key]').forEach(function (b) { b.addEventListener('click', function () { if (window.rgOpenChat) window.rgOpenChat(tr(b.dataset.chatKey)); }); });

  /* ---------- every message also lands in the editor's Messages (only where the editor's server runs) ---------- */
  window.rgInbox = function (kind, name, contact, text) {
    if (PREVIEW) return;
    if (!/(^|\.)rozinglass\.(com|pages\.dev)$/.test(location.hostname)) return;
    var b = JSON.stringify({ kind: kind, name: name || '', contact: contact || '', text: text, page: location.pathname });
    var go = function () { return fetch('/api/message', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: b }).then(function (r) { if (!r.ok) throw 0; }); };
    try { go().catch(function () { setTimeout(function () { go().catch(function () { window.rgProblem('delivery', 'A ' + kind + ' message from ' + (name || contact || 'a visitor') + ' could not be kept in Messages (it went out by email and Telegram).'); }); }, 3000); }); } catch (e) {}
  };
  /* ---------- contact form ---------- */
  var TG = 'https://api.telegram.org/bot9295597713:AAH2Q675Ls4xqDND6ujsndkf9gBr6jo_mv0/sendMessage', TG_CHAT = '5376910919';
  $('#contact-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var f = e.target, msg = $('.msg', f), btn = $('button[type=submit]', f);
    var name = f.name.value.trim(), mail = f.email.value.trim(), text = f.description.value.trim();
    if (!name || !/^\S+@\S+\.\S+$/.test(mail) || !text) { msg.textContent = tr('f_err'); return; }
    btn.disabled = true; msg.textContent = tr('f_sending');
    var body = 'Name: ' + name + '\nEmail: ' + mail + '\nMessage: ' + text + '\nSite language: ' + L;
    window.rgInbox('form', name, mail, text);
    if (!LIVE) { setTimeout(function () { msg.textContent = tr('f_prev'); btn.disabled = false; }, 400); return; }
    try { var fd = new FormData(); fd.append('chat_id', TG_CHAT); fd.append('text', '✉️ Rozin Glass: contact form\n' + body); navigator.sendBeacon(TG, fd); } catch (err) {}
    var payload = JSON.stringify({ name: name, email: mail, message: text, _subject: 'New message from rozinglass.com', _template: 'table', _captcha: 'false' });
    var send = function (to) { return fetch('https://formsubmit.co/ajax/' + to, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: payload }); };
    Promise.allSettled([send(EMAIL), send(['grigorimagid', 'gmail.com'].join('@'))]).then(function (rs) {
      var bad = rs.filter(function (r) { return r.status !== 'fulfilled' || !r.value.ok; }).length;
      if (bad) window.rgProblem('delivery', 'Contact form from ' + (name || 'a visitor') + ': ' + bad + ' of 2 emails did not go out (the message is in Messages).');
      msg.textContent = tr('f_ok'); f.reset(); btn.disabled = false;
    });
  });

  /* ---------- gallery: 8 pieces first, the rest on request ---------- */
  var grid = $('#grid'), moreBtn = $('#grid-more'), filter = 'all', expanded = false, FIRST = C.first_count || 8;
  grid.style.setProperty('--gallery-gap', (Number.isFinite(+C.gallery_gap) ? +C.gallery_gap : 20) + 'px');
  grid.style.setProperty('--gallery-inset', (Number.isFinite(+C.gallery_inset) ? +C.gallery_inset : 8) + 'px');
  grid.style.setProperty('--gallery-outline', C.gallery_outline ? '1px solid var(--line)' : 'none');
  grid.style.setProperty('--gallery-outline-dark', C.gallery_outline ? '1px solid ' + (C.gallery_outline_color || '#d9a441') : 'none');
  grid.style.setProperty('--gallery-zoom', C.gallery_zoom === false ? '1' : '1.04');
  grid.classList.toggle('gallery-no-zoom', C.gallery_zoom === false);
  function photos(g, cls, extra) {
    if (g.images.length < 2) return '<img' + extra + ' src="images/' + g.images[0] + '-sm.jpg">';
    return '<span class="ph-stack">' + g.images.map(function (n, j) { return '<img class="ph' + (j ? '' : ' first') + '"' + (j ? ' alt="" loading="lazy"' : extra) + ' src="images/' + n + '-sm.jpg" draggable="false">'; }).join('') + '</span>';
  }
  function tile(g, k, late) {
    var i = C.gallery.indexOf(g), n = g.images.length, t = title(g);
    return '<figure class="tile' + (late ? ' late' : '') + '" style="--k:' + k + '" tabindex="0" role="button" aria-label="' + esc(t) + '" data-i="' + i + '"' + (n > 1 ? ' data-multi="' + n + '"' : '') + '>' + photos(g, '', ' loading="lazy" alt="' + esc(t) + '"') +
      (n > 1 ? '<span class="count">' + esc(tr('photos', { n: n })) + '</span>' : '') + (g.new && C.new_badges !== false ? '<span class="new-badge">' + esc(tr('new_badge')) + '</span>' : '') + '<figcaption>' + esc(t) + '</figcaption></figure>';
  }
  function drawGallery(animateFrom) {
    if (!HAS('gallery')) return;
    var items = C.gallery.filter(function (g) { return filter === 'all' || (filter === 'new' ? g.new : g.cat === filter); });
    var shown = expanded ? items : items.slice(0, FIRST);
    grid.innerHTML = shown.map(function (g, k) { var late = animateFrom !== undefined && k >= animateFrom; return tile(g, late ? k - animateFrom : 0, late); }).join('');
    moreBtn.parentNode.hidden = items.length <= FIRST;
    moreBtn.textContent = expanded ? tr('less') : tr('more', { n: items.length });
    moreBtn.setAttribute('aria-expanded', expanded);
  }
  moreBtn.addEventListener('click', function () {
    expanded = !expanded;
    if (expanded) drawGallery(FIRST);
    else {
      /* keep the button exactly where the finger is: the rows above it simply fold away */
      var before = moreBtn.getBoundingClientRect().top;
      drawGallery();
      window.scrollBy({ top: moreBtn.getBoundingClientRect().top - before, behavior: 'instant' });
    }
  });
  if (!C.gallery.some(function (g) { return g.new; })) $$('.filters .f-new').forEach(function (b) { b.hidden = true; });
  $$('.filters button').forEach(function (b) {
    b.addEventListener('click', function () { $$('.filters button').forEach(function (x) { x.setAttribute('aria-pressed', x === b); }); filter = b.dataset.f; drawGallery(0); });
  });

  /* ---------- featured carousel: endless loop ---------- */
  var feat = C.gallery.filter(function (g) { return g.featured; });
  var N = feat.length, viewport = $('#viewport'), track = $('#track'), dots = $('#dots'), pos = N, busy = false;
  function slideHTML(g, k, clone) {
    return '<figure class="slide"' + (clone ? ' aria-hidden="true"' : ' tabindex="0" role="button"') + ' data-i="' + C.gallery.indexOf(g) + '" data-k="' + k + '"' + (g.images.length > 1 ? ' data-multi="' + g.images.length + '"' : '') + '>' + photos(g, '', ' alt="' + (clone ? '' : esc(title(g))) + '" draggable="false"' + (clone ? ' loading="lazy"' : '')) + '<figcaption>' + esc(title(g)) + '<small>' + esc(cat(g.cat)) + '</small></figcaption></figure>';
  }
  function drawCarousel() {
    if (!HAS('gallery')) return;
    var html = '';
    [true, false, true].forEach(function (clone) { feat.forEach(function (g, k) { html += slideHTML(g, k, clone); }); });
    track.innerHTML = html;
    dots.innerHTML = feat.map(function (g) { return '<button type="button" aria-label="' + esc(title(g)) + '"></button>'; }).join('');
    $$('button', dots).forEach(function (d, j) { d.addEventListener('click', function () { go(N + j); stopAuto(); }); });
    place(false);
  }
  function step() { var s = track.children[0]; return s ? s.getBoundingClientRect().width + 14 : 300; }
  function place(anim, extra) {
    track.classList.toggle('anim', !!anim && !REDUCED);
    track.style.transform = 'translate3d(' + (-pos * step() + (extra || 0)) + 'px,0,0)';
    var k = ((pos % N) + N) % N;
    $$('button', dots).forEach(function (d, j) { d.setAttribute('aria-current', j === k); });
    Array.prototype.forEach.call(track.children, function (s, j) { s.classList.toggle('on', j === pos); });
  }
  function settle() {
    busy = false;
    if (pos >= 2 * N || pos < N) { pos = ((pos - N) % N + N) % N + N; place(false); }
  }
  function go(p) { if (busy) return; busy = !REDUCED; pos = p; place(true); if (REDUCED) settle(); }
  track.addEventListener('transitionend', function (e) { if (e.target === track) settle(); });
  $('#car-prev').addEventListener('click', function () { go(pos - 1); stopAuto(); });
  $('#car-next').addEventListener('click', function () { go(pos + 1); stopAuto(); });
  window.addEventListener('resize', function () { place(false); });
  /* drag / swipe */
  var dx = 0, sx = null, sy = 0, moved = false;
  viewport.addEventListener('pointerdown', function (e) { if (busy) return; sx = e.clientX; sy = e.clientY; dx = 0; moved = false; });
  window.addEventListener('pointermove', function (e) {
    if (sx === null) return;
    dx = e.clientX - sx;
    if (!moved && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(e.clientY - sy)) { moved = true; viewport.classList.add('drag'); stopAuto(); }
    if (moved) place(false, dx);
  });
  window.addEventListener('pointerup', function () {
    if (sx === null) return; sx = null; viewport.classList.remove('drag');
    if (!moved) return;
    var n = Math.abs(dx) > step() * 0.18 ? Math.max(1, Math.round(Math.abs(dx) / step())) : 0;
    go(pos + (dx < 0 ? n : -n)); if (!n) busy = false;
    setTimeout(function () { moved = false; }, 0);
  });
  window.addEventListener('pointercancel', function () { if (sx !== null) { sx = null; viewport.classList.remove('drag'); place(true); } });
  track.addEventListener('click', function (e) { if (moved) { e.stopPropagation(); e.preventDefault(); } }, true);
  var autoT = null, carVisible = false;
  var resumeT = null;
  function stopAuto() { clearInterval(autoT); autoT = null; clearTimeout(resumeT); resumeT = setTimeout(function () { if (lb.hidden) startAuto(); }, 7000); }
  function startAuto() {
    if (autoT || REDUCED) return;
    autoT = setInterval(function () { if (document.hidden || !carVisible || viewport.matches(':hover') || track.querySelector(':focus-visible')) return; go(pos + 1); }, (C.carousel_seconds || 4.2) * 1000);
  }

  /* ---------- lightbox: only the chosen piece's own photos ---------- */
  var lb = $('#lb'), lbImg = $('#lb-img'), lbFrame = $('.lb-frame'), lbBg = $('#lb-bg'), li = 0, lk = 0, lbToken = 0, cache = {};
  var EASE_OUT = 'cubic-bezier(.4,0,.2,1)', EASE_IN = 'cubic-bezier(.22,.61,.36,1)';
  function big(name) { return 'images/' + name + '.jpg'; }
  function preload(name) { if (!cache[name]) { var im = new Image(); im.decoding = 'async'; im.src = big(name); cache[name] = im; } return cache[name]; }
  function count() { return C.gallery[li].images.length; }
  /* dir: 1 = next, -1 = previous, 0 = just opened. from: how far the finger already dragged the photo */
  function lbDraw(dir, from) {
    var g = C.gallery[li], n = g.images.length, name = g.images[lk], tok = ++lbToken, im = preload(name);
    $('#lb .prev').hidden = $('#lb .next').hidden = n < 2;
    lb.classList.toggle('single', n < 2);
    $('#lb-cap').textContent = title(g) + ' · ' + cat(g.cat) + (n > 1 ? ' · ' + tr('photo_of', { k: lk + 1, n: n }) : '');
    var anim = !REDUCED && lbImg.animate;
    if (anim && dir) {
      /* the old photo glides away while the new one glides in from the other side */
      var ghost = lbImg.cloneNode(); ghost.removeAttribute('id'); ghost.className = 'lb-ghost'; ghost.style.transform = ''; ghost.alt = '';
      lbFrame.appendChild(ghost);
      ghost.animate([{ transform: 'translateX(' + (from || 0) + 'px)', opacity: 1 }, { transform: 'translateX(' + (-dir * 45) + '%) scale(.9)', opacity: 0 }], { duration: 460, easing: EASE_OUT, fill: 'forwards' }).onfinish = function () { ghost.remove(); };
    }
    btnZoom = false; zb.classList.remove('on'); zb.setAttribute('aria-pressed', 'false'); lbImg.classList.remove('zooming'); lbImg.style.transformOrigin = '';
    lbImg.style.transform = '';
    lbImg.alt = title(g);
    if (im.complete && im.naturalWidth) { lbImg.src = im.src; lbImg.classList.remove('soft'); }
    else {
      /* show the small photo the visitor already has at once, then swap in the sharp one */
      lbImg.src = 'images/' + name + '-sm.jpg'; lbImg.classList.add('soft');
      im.onload = function () { if (tok === lbToken) { lbImg.src = im.src; lbImg.classList.remove('soft'); } };
    }
    lbBg.style.backgroundImage = 'url(images/' + name + '-sm.jpg)';
    if (anim) {
      if (dir) lbImg.animate([{ transform: 'translateX(' + (dir * 45) + '%) scale(.9)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 520, easing: EASE_IN });
      else lbImg.animate([{ transform: 'scale(.94)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 380, easing: EASE_IN });
      lbBg.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 600, easing: 'ease' });
    }
    g.images.forEach(preload);
  }
  /* zoom button: always there; it introduces itself the first few times */
  var zb = $('#lb-zoom'), btnZoom = false, talkT;
  function setZoomed(on, ox, oy) {
    lbImg.classList.add('zooming');
    if (ox !== undefined) lbImg.style.transformOrigin = ox + '% ' + oy + '%';
    lbImg.style.transform = on ? 'scale(2.3)' : '';
    zb.classList.toggle('on', on); zb.setAttribute('aria-pressed', on);
    if (!on) setTimeout(function () { if (!btnZoom && !(P && P.zoom)) { lbImg.classList.remove('zooming'); lbImg.style.transformOrigin = ''; } }, 450);
  }
  function introZoom() {
    var seen = +(ls('rg-zoom-hint') || 0);
    clearTimeout(talkT); zb.classList.remove('talk');
    if (seen >= 3) return;
    ls('rg-zoom-hint', String(seen + 1));
    setTimeout(function () { zb.classList.add('talk'); }, 500);
    talkT = setTimeout(function () { zb.classList.remove('talk'); }, 4200);
  }
  zb.addEventListener('click', function (e) { e.stopPropagation(); zb.classList.remove('talk'); btnZoom = !btnZoom; setZoomed(btnZoom, 50, 50); });
  function lbOpen(i, k) { try { if (window.rgT) rgT.piece(C.gallery[i].title); } catch (e) {} li = i; lk = k || 0; lastFocus = document.activeElement; lb.hidden = false; lock(true); lbDraw(0); introZoom(); $('#lb .x').focus({ preventScroll: true }); }
  function lbStep(d, from) { var n = count(); if (n < 2) return; lk = (lk + d + n) % n; lbDraw(d, from); }
  [grid, track].forEach(function (host) {
    host.addEventListener('click', function (e) { var t = e.target.closest('[data-i]'); if (t) { stopAuto(); t._due = Date.now() + 4000; lbOpen(+t.dataset.i, t._k || 0); startLbAuto(); } });
    host.addEventListener('keydown', function (e) { var t = e.target.closest('[data-i]'); if (t && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); lbOpen(+t.dataset.i); } });
    /* start loading the big photo as soon as a finger or mouse touches a piece */
    ['pointerdown', 'mouseover'].forEach(function (ev) { host.addEventListener(ev, function (e) { var t = e.target.closest('[data-i]'); if (t) preload(C.gallery[+t.dataset.i].images[0]); }, { passive: true }); });
  });
  $('#lb .prev').addEventListener('click', function () { lbStep(-1); });
  $('#lb .next').addEventListener('click', function () { lbStep(1); });
  $('#lb .x').addEventListener('click', closeAll);
  lb.addEventListener('click', function (e) { if (e.target === lb || e.target.tagName === 'FIGURE') closeAll(); });
  document.addEventListener('keydown', function (e) { if (lb.hidden) return; if (e.key === 'ArrowRight') lbStep(1); if (e.key === 'ArrowLeft') lbStep(-1); });

  /* touch and mouse on the photo:
     drag sideways = the photo follows the finger, then glides to the next one
     hold still for a moment = zoom in where the finger is, move to look around, let go to zoom out
     quick tap on a single photo = close */
  /* pieces with several photos show them one after another, on their own, always (also after the visitor has opened them) */
  function showPhoto(el, k) {
    el._k = k;
    Array.prototype.forEach.call(el.querySelectorAll('.ph'), function (im, j) { im.classList.toggle('on', j === k && j > 0); });
  }
  if (!REDUCED) setInterval(function () {
    if (document.hidden || !lb.hidden) return;
    var now = Date.now(), vh = window.innerHeight;
    $$('[data-multi]').forEach(function (el) {
      if (!el._due) { el._due = now + 1500 + Math.random() * 2500; return; }
      if (now < el._due) return;
      var r = el.getBoundingClientRect(); if (r.bottom < 0 || r.top > vh || !r.width) return;
      el._due = now + 3000 + Math.random() * 1200;
      showPhoto(el, ((el._k || 0) + 1) % +el.dataset.multi);
    });
  }, 400);
  /* in the photo viewer, a piece with several photos plays them until the visitor touches anything */
  var lbAutoT = null;
  function stopLbAuto() { clearInterval(lbAutoT); lbAutoT = null; }
  function startLbAuto() {
    stopLbAuto();
    if (REDUCED || count() < 2) return;
    lbAutoT = setInterval(function () { if (document.hidden || P || btnZoom) return; lbStep(1); }, 3200);
  }
  ['pointerdown', 'keydown', 'wheel'].forEach(function (ev) { lb.addEventListener(ev, stopLbAuto, { passive: true }); });
  document.addEventListener('keydown', function () { if (!lb.hidden) stopLbAuto(); });

  var P = null;
  function zoomTo(x, y) {
    var r = lbFrame.getBoundingClientRect(), ox = Math.min(100, Math.max(0, (x - r.left) / r.width * 100)), oy = Math.min(100, Math.max(0, (y - r.top) / r.height * 100));
    lbImg.style.transformOrigin = ox + '% ' + oy + '%';
  }
  function springBack() {
    var cur = lbImg.style.transform; lbImg.style.transform = '';
    if (cur && !REDUCED && lbImg.animate) lbImg.animate([{ transform: cur }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.34,1.56,.64,1)' });
  }
  lbFrame.addEventListener('pointerdown', function (e) {
    if (P || e.button > 0 || e.target.closest('.lb-zoom')) return;
    P = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, moved: false, zoom: false, t: Date.now() };
    try { lbFrame.setPointerCapture(e.pointerId); } catch (err) {}
    if (btnZoom) { P.pan = true; return; }
    if (!REDUCED) {
      /* Keep the image still during the hold, then make one smooth transition to the full zoom. */
      zoomTo(P.x, P.y); lbImg.classList.add('pressing'); lbImg.style.transform = 'scale(1)';
      P.timer = setTimeout(function () {
        if (!P || P.moved) return;
        P.zoom = true; zb.classList.remove('talk'); ls('rg-zoom-hint', '9'); lbImg.classList.remove('pressing'); zoomTo(P.x, P.y); setZoomed(true);
        if (navigator.vibrate) { try { navigator.vibrate(8); } catch (err) {} }
      }, 230);
    }
  });
  lbFrame.addEventListener('pointermove', function (e) {
    if (!P || e.pointerId !== P.id) return;
    if (P.pan && !P.moved && Math.hypot(e.clientX - P.x, e.clientY - P.y) > 10) P.moved = true;
    if (P.zoom || P.pan) { zoomTo(e.clientX, e.clientY); return; }
    P.dx = e.clientX - P.x;
    if (!P.moved && Math.hypot(P.dx, e.clientY - P.y) > 10) { P.moved = true; clearTimeout(P.timer); lbImg.classList.remove('pressing'); lbImg.style.transformOrigin = ''; }
    if (P.moved) lbImg.style.transform = 'translateX(' + (count() > 1 ? P.dx : P.dx * 0.25) + 'px)';
  });
  function endPointer(e) {
    if (!P || e.pointerId !== P.id) return;
    var p = P; P = null; clearTimeout(p.timer);
    if (lbImg.classList.contains('pressing')) { lbImg.style.transform = ''; setTimeout(function () { if (!P) { lbImg.classList.remove('pressing'); lbImg.style.transformOrigin = ''; } }, 260); }
    if (p.pan) { if (!p.moved) { btnZoom = false; setZoomed(false); } return; }
    if (p.zoom) { setZoomed(false); return; }
    if (p.moved) {
      if (e.type === 'pointerup' && count() > 1 && Math.abs(p.dx) > 50) lbStep(p.dx < 0 ? 1 : -1, p.dx);
      else springBack();
      return;
    }
    /* a quick tap on the photo (not a hold, not a swipe) closes the window, also for pieces with several photos */
    if (e.type === 'pointerup' && Date.now() - p.t < 380) { swallowClick = Date.now() + 600; closeAll(); }
  }
  /* the phone's own click after that tap must not land on the gallery behind and open the photo again */
  var swallowClick = 0;
  document.addEventListener('click', function (e) { if (Date.now() < swallowClick) { swallowClick = 0; e.preventDefault(); e.stopPropagation(); } }, true);
  lbFrame.addEventListener('pointerup', endPointer);
  lbFrame.addEventListener('pointercancel', endPointer);
  lbFrame.addEventListener('contextmenu', function (e) { e.preventDefault(); });

  /* when the browser is idle, quietly fetch the big photos of the first pieces */
  (window.requestIdleCallback || function (f) { setTimeout(f, 2500); })(function () { C.gallery.slice(0, 8).forEach(function (g) { preload(g.images[0]); }); });

  /* ---------- shop + cart ---------- */
  var cart = [];
  try { cart = JSON.parse(ls('rg-cart') || '[]') || []; } catch (e) { cart = []; }
  function saveCart() { ls('rg-cart', JSON.stringify(cart)); }
  function money(n) { return '₪' + Number(n).toLocaleString('en-US'); }
  /* ---------- kind words (testimonials): real quotes, photos and screenshots; stars are never shown ---------- */
  var rvOpen = false;
  function drawReviews() {
    var sec = $('#reviews'), list = $('#rv-list'); if (!sec || !list) return;
    var R = C.reviews || [];
    if (!R.length) { if (!PREVIEW) sec.hidden = true; list.innerHTML = PREVIEW ? '<p class="rv-empty">No kind words yet. Add them in the editor: Settings → Kind words. This part stays hidden on the site until there is at least one.</p>' : ''; return; }
    sec.hidden = false;
    var SRC = { whatsapp: 'WhatsApp', instagram: 'Instagram', facebook: 'Facebook', google: 'Google', email: { en: 'Email', he: 'מייל', ru: 'Email' }, person: { en: 'In person', he: 'בעל פה', ru: 'Лично' }, site: { en: 'This website', he: 'האתר', ru: 'Сайт' } };
    var MAX = 6, shown = rvOpen ? R : R.slice(0, MAX);
    list.innerHTML = shown.map(function (r, k) {
      var src = SRC[r.s] ? (typeof SRC[r.s] === 'string' ? SRC[r.s] : SRC[r.s][L] || SRC[r.s].en) : '';
      var when = ''; if (/^\d{4}-\d{2}/.test(r.d || '')) { try { when = new Date(r.d.slice(0, 7) + '-15').toLocaleDateString(L === 'he' ? 'he-IL' : L === 'ru' ? 'ru-RU' : 'en-GB', { month: 'short', year: 'numeric' }); } catch (e) {} }
      var meta = [r.a, r.p].filter(Boolean).map(esc).join(' · ');
      return '<figure class="rv-card rv">' + (r.ph ? '<img class="rv-ph" loading="lazy" src="images/' + r.ph + '-sm.jpg" alt="">' : '') +
        '<blockquote' + (r.lang ? ' lang="' + r.lang + '"' : '') + ' dir="auto"><p>' + esc(r.q).replace(/\n/g, '<br>') + '</p>' + (r.f ? '<p class="rv-full" hidden>' + esc(r.f).replace(/\n/g, '<br>') + '</p><button type="button" class="rv-x" data-full>' + esc(tr('te_more') || 'Read more') + '</button>' : '') + '</blockquote>' +
        '<figcaption><b dir="auto">' + esc(r.n || '') + '</b>' + (meta ? '<span dir="auto">' + meta + '</span>' : '') +
        '<small>' + [src, when].filter(Boolean).map(esc).join(' · ') + '</small>' +
        (r.sh ? '<button type="button" class="rv-shot" data-shot="images/' + r.sh + '.jpg"><img loading="lazy" src="images/' + r.sh + '-sm.jpg" alt=""><span>' + esc(tr('te_shot') || 'See the message') + '</span></button>' : '') + '</figcaption></figure>';
    }).join('');
    var more = $('#rv-more'); if (more) { more.hidden = R.length <= MAX; more.innerHTML = esc(tr(rvOpen ? 'te_less' : 'te_more') || (rvOpen ? 'Show less' : 'Read more')); }
    $$('.rv-card .rv', sec).forEach(function (el) { el.classList.add('in'); });
    $$('#rv-list .rv').forEach(function (el) { el.classList.add('in'); });
  }
  (function () {
    var sec = $('#reviews'); if (!sec) return;
    var more = $('#rv-more'); if (more) more.addEventListener('click', function () { rvOpen = !rvOpen; drawReviews(); });
    sec.addEventListener('click', function (e) {
      var f = e.target.closest('[data-full]'); if (f) { var p = f.parentNode.querySelector('.rv-full'); p.hidden = !p.hidden; f.hidden = true; return; }
      var b = e.target.closest('[data-shot]'); if (!b) return;
      var z = document.createElement('div'); z.className = 'rv-zoom'; z.innerHTML = '<img alt="" src="' + b.dataset.shot + '"><button type="button" aria-label="Close">×</button>';
      z.addEventListener('click', function () { z.remove(); lock(false); }); document.body.appendChild(z); lock(true);
    });
  })();
  function drawProducts() {
    if (!HAS('shop')) return;
    $('#products').innerHTML = C.products.map(function (p, k) {
      /* status: available (can be bought), sold, or soon (coming soon) */
      var st = p.status || (p.price ? 'available' : 'soon'), ok = st === 'available' && !!p.price, t = p.title ? title(p) : tr('new_piece');
      var line = ok ? '<div class="price">' + money(p.price) + '</div>' : st === 'sold' ? '<div class="soon sold">' + esc(tr('sold')) + '</div>' : '<div class="soon">' + esc(tr('soon_line')) + '</div>';
      var btn = ok ? tr('add') : st === 'sold' ? tr('sold') : tr('soon_btn');
      return '<article class="product rv" style="transition-delay:' + (k * 0.12) + 's"><div class="img">' + (p.image ? '<img loading="lazy" src="images/' + esc(p.image) + '-sm.jpg" alt="' + esc(t) + '">' : esc(tr('photo_soon'))) + '</div>' +
        '<h3>' + esc(t) + '</h3>' + (p.desc ? '<p class="desc">' + esc(L === 'he' ? p.desc[1] || p.desc[0] : L === 'ru' ? p.desc[2] || p.desc[0] : p.desc[0]) + '</p>' : '') + line +
        (ok ? '<button type="button" class="add" data-add="' + esc(p.id) + '">' + esc(btn) + '</button>' : st === 'sold' ? '<button type="button" class="add" disabled>' + esc(btn) + '</button>' : '<button type="button" class="add soon-ask" data-talk>' + esc(btn) + '</button>') + '</article>';
    }).join('');
    observe($$('#products .rv'));
    if (!C.products.length && !PREVIEW && $('#shop')) $('#shop').hidden = true;   // nothing to show: no empty shop
  }
  function drawCart() {
    var items = cart.map(function (id) { return C.products.filter(function (p) { return p.id === id && p.price && (p.status || 'available') === 'available'; })[0]; }).filter(Boolean);
    var badge = $('#cart-count'); badge.textContent = items.length; badge.hidden = !items.length;
    var box = $('#cart-items');
    if (!items.length) { box.innerHTML = '<p class="empty">' + esc(tr('cart_empty')) + '</p>'; $('#cart-foot').hidden = true; return; }
    box.innerHTML = items.map(function (p, k) { return '<div class="row">' + (p.image ? '<img src="images/' + esc(p.image) + '-sm.jpg" alt="">' : '<span></span>') + '<div><div>' + esc(title(p)) + '</div><small>' + money(p.price) + '</small></div><button type="button" aria-label="' + esc(tr('remove')) + ' ' + esc(p.title) + '" data-rm="' + esc(p.id) + '">×</button></div>'; }).join('');
    var total = items.reduce(function (s, p) { return s + p.price; }, 0);
    $('#cart-total').textContent = money(total); $('#cart-foot').hidden = false;
    var lines = items.map(function (p) { return '- ' + p.title + ' (' + money(p.price) + ')'; }).join('\n');
    $('#cart-wa').onclick = function () { window.rgInbox('cart', '', '', 'Order sent by WhatsApp:\n' + lines + '\nTotal: ' + money(total)); };
    $('#cart-wa').href = 'https://wa.me/' + C.whatsapp + '?text=' + encodeURIComponent('Hi Olga, I would like to order from rozinglass.com:\n' + lines + '\nTotal: ' + money(total));
    /* PayPal for the whole cart (editor > Store > settings), else a piece's own PayPal link when it is the only one */
    var pay = (C.shop_ui || {}).pay, b = $('#cart-paypal'); b.onclick = null;
    if (pay && pay.length && Array.isArray(pay)) {
      b.hidden = false; b.href = '#'; b.textContent = tr(items.length > 1 ? 'pay_all' : 'pay_pp') || (items.length > 1 ? 'Pay for everything with PayPal' : 'Pay with PayPal');
      b.onclick = function (e) {
        e.preventDefault(); ordering = true;
        var f = document.createElement('form'); f.method = 'POST'; f.action = 'https://www.paypal.com/cgi-bin/webscr'; f.target = '_blank';
        var add = function (k, v) { var i = document.createElement('input'); i.type = 'hidden'; i.name = k; i.value = v; f.appendChild(i); };
        add('cmd', '_cart'); add('upload', '1'); add('business', pay.join('@')); add('currency_code', 'ILS'); add('charset', 'utf-8');
        items.forEach(function (p, k) { add('item_name_' + (k + 1), title(p)); add('amount_' + (k + 1), String(p.price)); });
        window.rgInbox('cart', '', '', 'Started paying with PayPal:\n' + lines + '\nTotal: ' + money(total));
        document.body.appendChild(f); f.submit(); setTimeout(function () { f.remove(); }, 1000);
      };
    } else if (pay && typeof pay === 'string') {
      b.hidden = false; b.href = 'https://www.paypal.com/paypalme/' + encodeURIComponent(pay) + '/' + total + 'ILS'; b.textContent = tr(items.length > 1 ? 'pay_all' : 'pay_pp') || 'Pay with PayPal';
    } else { var pp = items.length === 1 && items[0].paypal; b.hidden = !pp; if (pp) b.href = pp; }
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest('[data-add]'); if (a && !a.disabled) { cart.push(a.dataset.add); saveCart(); drawCart(); toast(tr('added')); cling(); }
    var r = e.target.closest('[data-rm]'); if (r) { var index = cart.indexOf(r.dataset.rm); if (index >= 0) cart.splice(index, 1); saveCart(); drawCart(); }
  });
  /* closing the cart with pieces in it, without starting the order, offers help */
  var ordering = false;
  ['#cart-wa', '#cart-paypal'].forEach(function (q) { $(q).addEventListener('click', function () { ordering = true; }); });
  function cartClosed() { if (cart.length && !ordering && window.rgShowExit) setTimeout(function () { window.rgShowExit('cart'); }, 450); }
  $('#cart .x').addEventListener('click', cartClosed);
  $('#scrim').addEventListener('click', cartClosed);
  /* nothing can be bought yet (and the cart is empty): the cart opens "Talk to Olga" instead (editor > Store > settings) */
  function canBuy() { return C.products.some(function (p) { return p.price && (p.status || 'available') === 'available'; }); }
  function talk() { return (C.shop_ui || {}).popup !== false && window.rgShowExit && window.rgShowExit('talk'); }
  document.addEventListener('click', function (e) { if (e.target.closest('[data-talk]') && !talk() && window.rgOpenChat) window.rgOpenChat(); });
  $('#open-cart').addEventListener('click', function (e) { if (!cart.length && !canBuy() && talk()) e.stopImmediatePropagation(); }, true);
  $('#open-cart').addEventListener('click', function () { closeAll(); lastFocus = this; $('#cart').hidden = false; $('#scrim').hidden = false; lock(true); $('#cart .x').focus(); });
  $('#cart .x').addEventListener('click', closeAll);
  $('#scrim').addEventListener('click', closeAll);
  $('#keep-shopping').addEventListener('click', function () { closeAll(); goTo('shop'); });

  /* ---------- accordions open and close smoothly ---------- */
  $$('.acc').forEach(function (d) {
    var sum = $('summary', d), body = $('.acc-body', d);
    sum.addEventListener('click', function (e) {
      if (REDUCED || !body.animate) return;
      e.preventDefault();
      if (d.open) {
        var h = body.offsetHeight;
        body.animate([{ height: h + 'px', opacity: 1 }, { height: '0px', opacity: 0 }], { duration: 420, easing: 'cubic-bezier(.65,0,.35,1)' }).onfinish = function () { d.open = false; };
      } else {
        d.open = true;
        var h2 = body.offsetHeight;
        body.animate([{ height: '0px', opacity: 0 }, { height: h2 + 'px', opacity: 1 }], { duration: 520, easing: 'cubic-bezier(.22,.61,.36,1)' });
      }
    });
  });

  /* ---------- scroll reveal: ease in when a block enters, ease out when it leaves ---------- */
  var io = ('IntersectionObserver' in window && !REDUCED) ? new IntersectionObserver(function (es) {
    es.forEach(function (en) {
      if (en.isIntersecting) en.target.classList.add('in');
      else if (!en.target.closest('.hero') && (en.boundingClientRect.top > 0 || en.boundingClientRect.bottom < 0)) en.target.classList.remove('in');
      if (en.target.classList.contains('carousel')) { carVisible = en.isIntersecting; if (carVisible) startAuto(); }
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' }) : null;
  function observe(els) { els.forEach(function (el) { if (io) io.observe(el); else el.classList.add('in'); }); }

  /* the glass "cling" when a piece goes in the cart (the visitor just clicked, so the browser lets it play; it can be
     switched off in the editor: Settings > Sounds) */
  function cling() {
    if (!window.RG || window.RG.sfx === 0) return;
    try { var a = cling.a || (cling.a = new Audio((document.querySelector('base') ? '' : '/') + 'sfx/glass.mp3')); a.volume = Math.max(0, Math.min(1, Number(C.cling_volume == null ? .45 : C.cling_volume))); a.currentTime = 0; var p = a.play(); if (p && p.catch) p.catch(function () {}); } catch (e) {}
  }
  window.rgCling = cling;

  /* phone header: the ••• button slides WhatsApp, language and light/dark out to its left; they stay until the ✕, even after changing language or opening WhatsApp */
  (function () {
    var tog = document.getElementById('tray-tog'), bar = tog && tog.closest('.bar'), tray = document.getElementById('bar-tray');
    if (!tog || !bar || !tray) return;
    var open = function (on) { bar.classList.toggle('tray-open', on); tog.setAttribute('aria-expanded', on ? 'true' : 'false'); try { sessionStorage.setItem('rg-tray', on ? '1' : ''); } catch (e) {} };
    try { if (sessionStorage.getItem('rg-tray') && matchMedia('(max-width: 599px)').matches) { bar.classList.add('tray-now'); open(true); setTimeout(function () { bar.classList.remove('tray-now'); }, 50); } } catch (e) {}
    tog.addEventListener('click', function () { open(!bar.classList.contains('tray-open')); });
    /* the tray stays open until the ✕ (or Esc) – so WhatsApp, language and light/dark wait there for another go */
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && bar.classList.contains('tray-open') && !document.querySelector('.ov:not([hidden]),.cart:not([hidden])')) { open(false); tog.focus(); } });
    tray.addEventListener('click', function (e) { var b = e.target.closest('.wa,.lang-btn'); if (!b) return; b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); setTimeout(function () { b.classList.remove('pop'); }, 700); });
  })();

  /* light / dark: the button next to the cart. The site changes smoothly; the choice is kept on this device */
  (function () {
    var tb = document.getElementById('theme-btn'), H = document.documentElement, cfg = window.RG_THEME || { t: 1, d: 'light' };
    var cur = function () { return H.getAttribute('data-theme') === 'dark' ? 'dark' : 'light'; };
    var show = function () { if (tb) tb.setAttribute('aria-pressed', cur() === 'dark' ? 'true' : 'false'); };
    var clock = function () { var h = new Date().getHours(); return h >= 7 && h < 18 ? 'light' : 'dark'; };
    var set = function (m, anim) {
      var go = function () { H.setAttribute('data-theme', m); show(); };
      var still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (!anim || still) return go();
      if (document.startViewTransition) { document.startViewTransition(go); return; }
      H.classList.add('theme-anim'); go(); clearTimeout(set.t); set.t = setTimeout(function () { H.classList.remove('theme-anim'); }, 700);
    };
    show();
    if (tb) tb.addEventListener('click', function () { var m = cur() === 'dark' ? 'light' : 'dark'; try { localStorage.setItem('rg-theme', m); } catch (e) {} set(m, true); });
    /* "follow the device": when the phone or computer switches, the site follows (unless the visitor chose) */
    if (cfg.d === 'auto') { var own = null; try { own = cfg.t ? localStorage.getItem('rg-theme') : null; } catch (e) {}
      if (!own) { set(clock(), false); var last = clock(); setInterval(function () { var next = clock(); if (next !== last) { last = next; set(next, true); } }, 60000); } }
  })();

  /* newsletter (first pick of new pieces): the address goes to our server, which asks Brevo to send a confirmation email
     in the visitor's language; nobody is added until they confirm. Coming back from that email shows a thank-you. */
  (function () {
    var f = $('#nl-form'); if (!f) return;
    var em = $('#nl-email', f), ok = $('#nl-ok', f), msg = $('#nl-msg', f), btn = f.querySelector('button[type=submit]');
    function say(k, cls) { msg.className = 'nl-msg' + (cls ? ' ' + cls : ''); msg.textContent = plain(tr(k)); }
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var v = (em.value || '').trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) || !ok.checked) { say('nl_need', 'bad'); (ok.checked ? em : ok).focus(); return; }
      if (!LIVE) { say('nl_ok', 'ok'); return; }
      btn.disabled = true; say('nl_sending');
      fetch('/api/newsletter', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: v, consent: true, lang: L, website: f.website.value }) })
        .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return r.ok && j.ok; }); })
        .then(function (good) { if (good) { say('nl_ok', 'ok'); em.value = ''; ok.checked = false; } else say('nl_err', 'bad'); })
        .catch(function () { say('nl_err', 'bad'); })
        .then(function () { btn.disabled = false; });
    });
    /* back from the confirmation email: stay at the top of the page and show the thank-you as a note that fades away */
    if (/[?&]subscribed=1/.test(location.search)) {
      var n = document.createElement('div'); n.className = 'nl-note'; n.setAttribute('role', 'status'); n.textContent = plain(tr('nl_done'));
      document.body.appendChild(n);
      requestAnimationFrame(function () { n.classList.add('on'); });
      var bye = function () { n.classList.remove('on'); setTimeout(function () { n.remove(); }, 700); };
      var tm = setTimeout(bye, 6500); n.addEventListener('click', function () { clearTimeout(tm); bye(); });
      try { history.replaceState(null, '', location.pathname + location.hash); } catch (e) {} }
  })();
  /* liquid glass over the banner, drawn on the graphics card (WebGL): the video is bent as if seen through moving water-clear
     glass, with a faint rainbow edge and a highlight that follows the ripples. Glass (--hero-glass) = how strong, Liquid
     (--hero-liquid) = how fast it flows. It reads those values again when the editor's preview changes them.
     Without WebGL, or when the visitor asks for less motion, only the shine layer is shown. */
  (function () {
    var h = $('.hero'), v = h && h.querySelector('video'); if (!h) return;
    var cv = null, g = null, prog = null, tex = null, U = {}, raf = 0, t0 = performance.now(), G = 0, L = 0, seen = true;
    function num(n) { return parseFloat(getComputedStyle(h).getPropertyValue(n)) || 0; }
    function pct(n, d) { var x = parseFloat(h.style.getPropertyValue(n)); return isNaN(x) ? d : x / 100; }
    function setup() {
      if (g || !v || REDUCED) return !!g;
      cv = document.createElement('canvas'); cv.className = 'hero-gl'; cv.setAttribute('aria-hidden', 'true');
      try { g = cv.getContext('webgl', { alpha: false, antialias: false, premultipliedAlpha: false, preserveDrawingBuffer: false }); } catch (e) { g = null; }
      if (!g) { cv = null; return false; }
      var vs = 'attribute vec2 p;varying vec2 u;void main(){u=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}';
      var fs = 'precision mediump float;varying vec2 u;uniform sampler2D v;uniform vec2 res,vsz,foc;uniform float zoom,t,amp,lit;' +
        'void main(){float sc=max(res.x/vsz.x,res.y/vsz.y)*zoom;vec2 d=vsz*sc;vec2 o=(res-d)*foc;vec2 q=u*vec2(res.x/res.y,1.);' +
        'vec2 n=vec2(sin(q.y*5.3+t*1.3)+sin(q.x*3.1-t*.9+q.y*2.2)*.8,cos(q.x*4.4-t*1.1)+sin(q.y*3.7+t*.7-q.x*1.6)*.8);' +
        'vec2 off=n*amp/d;vec2 w=(u*res-o)/d;' +
        'float r=texture2D(v,clamp(w+off*1.06,0.,1.)).r,gg=texture2D(v,clamp(w+off,0.,1.)).g,b=texture2D(v,clamp(w+off*.94,0.,1.)).b;' +
        'vec3 nn=normalize(vec3(n*.35,1.));float sp=pow(max(dot(nn,normalize(vec3(-.45,-.6,1.))),0.),60.)*lit;' +
        'gl_FragColor=vec4(vec3(r,gg,b)+sp,1.);}';
      function sh(type, src) { var x = g.createShader(type); g.shaderSource(x, src); g.compileShader(x); return x; }
      prog = g.createProgram(); g.attachShader(prog, sh(g.VERTEX_SHADER, vs)); g.attachShader(prog, sh(g.FRAGMENT_SHADER, fs)); g.linkProgram(prog);
      if (!g.getProgramParameter(prog, g.LINK_STATUS)) { g = null; cv = null; return false; }
      g.useProgram(prog);
      var buf = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, buf); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), g.STATIC_DRAW);
      var loc = g.getAttribLocation(prog, 'p'); g.enableVertexAttribArray(loc); g.vertexAttribPointer(loc, 2, g.FLOAT, false, 0, 0);
      ['v', 'res', 'vsz', 'foc', 'zoom', 't', 'amp', 'lit'].forEach(function (k) { U[k] = g.getUniformLocation(prog, k); });
      tex = g.createTexture(); g.bindTexture(g.TEXTURE_2D, tex);
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.LINEAR);
      v.parentNode.insertBefore(cv, v.nextSibling);
      if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { seen = es[0].isIntersecting; if (seen) loop(); }).observe(h);
      return true;
    }
    function frame() {
      raf = 0; if (!g || !G || !seen || document.hidden) return;
      if (v.readyState >= 2 && v.videoWidth) {
        var dpr = Math.min(window.devicePixelRatio || 1, 1.5), W = Math.round(h.offsetWidth * dpr), H = Math.round(h.offsetHeight * dpr);
        if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; g.viewport(0, 0, W, H); }
        try { g.texImage2D(g.TEXTURE_2D, 0, g.RGB, g.RGB, g.UNSIGNED_BYTE, v); } catch (e) { stop(); return; }
        var t = (performance.now() - t0) / 1000;
        g.uniform1i(U.v, 0); g.uniform2f(U.res, W, H); g.uniform2f(U.vsz, v.videoWidth, v.videoHeight);
        g.uniform2f(U.foc, pct('--hx', .5), pct('--hy', .5)); g.uniform1f(U.zoom, num('--hz') || 1);
        g.uniform1f(U.t, t * (0.25 + L * 1.1)); g.uniform1f(U.amp, (4 + G * 22) * dpr * (L > 0 ? 1 : .6)); g.uniform1f(U.lit, .12 + G * .5);
        g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
        h.setAttribute('data-gl', '');
      }
      loop();
    }
    function loop() { if (!raf && g && G) raf = requestAnimationFrame(frame); }
    function stop() { if (raf) cancelAnimationFrame(raf); raf = 0; h.removeAttribute('data-gl'); }
    function apply() {
      G = num('--hero-glass'); L = h.hasAttribute('data-hero-liquid') ? num('--hero-liquid') : 0;
      if (!(G > 0)) { h.removeAttribute('data-hero-glass'); stop(); return; }
      h.setAttribute('data-hero-glass', '');
      if (setup()) loop(); else stop();
    }
    apply();
    document.addEventListener('visibilitychange', loop);
    if (window.MutationObserver) new MutationObserver(apply).observe(h, { attributes: true, attributeFilter: ['style', 'data-hero-liquid'] });
  })();
  /* the picture next to the statement (editor > Artist statement): several photos can take turns. Each visit shows a
     different one than last time; with "change every N seconds" they also cross-fade while the page is open.
     The effects (edge feather, the reveal) are on the frame, so every photo gets them. */
  (function () {
    var S = C.statement, fig = $('.statement figure'), im = fig && fig.querySelector('img');
    if (!S || !S.shuffle || !S.photos || S.photos.length < 2 || !im) return;
    var list = S.photos, k = Math.floor(Math.random() * list.length), last = parseInt(ls('rg-st'), 10);
    if (k === last) k = (k + 1) % list.length;
    ls('rg-st', String(k));
    if (im.getAttribute('src') !== list[k]) im.src = list[k];
    if (!(S.sec > 0) || REDUCED) return;
    /* a true cross-dissolve: the frame keeps one shape (the first photo's), both photos fill it the same way (with the same
       feathered edges), and the next photo fades in on top of the current one; nothing is swapped or resized midway */
    function shape() { if (im.naturalWidth) fig.style.setProperty('--st-ar', im.naturalWidth + ' / ' + im.naturalHeight); }
    if (im.complete) shape(); else im.addEventListener('load', shape, { once: true });
    fig.classList.add('st-cycle');
    var other = document.createElement('img'); other.alt = ''; other.setAttribute('aria-hidden', 'true'); other.draggable = false; other.style.opacity = '0'; fig.appendChild(other);
    var cur = im, busy = false;
    setInterval(function () {
      if (document.hidden || busy) return;
      var n = (k + 1) % list.length, nxt = cur === im ? other : im;
      busy = true;
      var go = function () {
        nxt.onload = null;
        nxt.style.zIndex = '2'; cur.style.zIndex = '1';
        requestAnimationFrame(function () {
          nxt.style.opacity = '1';
          /* the old photo starts going a moment later, so its edges never linger in the new photo's feathered edge */
          var was = cur; setTimeout(function () { was.style.opacity = '0'; }, 450);
          setTimeout(function () { cur = nxt; k = n; busy = false; }, 1900);
        });
      };
      if (nxt.getAttribute('src') === list[n] && nxt.complete) go(); else { nxt.onload = go; nxt.src = list[n]; }
    }, Math.max(4, S.sec) * 1000);
  })();
  /* hero video: fade in once it really plays, pause while it is off screen, never show a half-loaded or frozen frame */
  var hv = $('.hero video');
  /* a list of banner videos (editor > Videos): today's holiday video, the chosen one or a random one;
     a video that does not load is skipped for the next, and last of all the main banner video */
  var hmain = hv ? (hv.dataset.main || (hv.querySelector('source') || hv).getAttribute('src')) : '';
  var heroSec = hv && hv.closest('.hero'), h0 = {};
  if (heroSec) ['x', 'y', 'z'].forEach(function (k) { h0[k] = heroSec.style.getPropertyValue('--h' + k); });
  /* each banner video keeps its own point in view and zoom (editor > Videos > tap a video); the main video uses the banner's own */
  function heroFocus(src) { if (!heroSec) return; var it = (((window.RG.videos || {}).hero || {}).items || []).filter(function (i) { return i.s === src; })[0];
    ['x', 'y', 'z'].forEach(function (k) { var v = it && it[k] ? it[k] : (it ? '' : h0[k]); if (v) heroSec.style.setProperty('--h' + k, v); else heroSec.style.removeProperty('--h' + k); });
    var z = parseFloat(heroSec.style.getPropertyValue('--hz')) || 1; if (z < 1) heroSec.setAttribute('data-zo', ''); else heroSec.removeAttribute('data-zo'); }
  /* a banner video can have a wide version for wide screens (editor > Videos: "wide"), e.g. a tall phone video re-framed
     so the important part shows; phones and tall screens keep the video itself */
  function heroWide(src) { if (!heroSec || heroSec.offsetWidth <= heroSec.offsetHeight) return src;
    var it = (((window.RG.videos || {}).hero || {}).items || []).filter(function (i) { return i.s === src; })[0];
    return it && it.w ? it.w : src; }
  var hl = hv && window.rgPickVideo ? window.rgPickVideo('hero', true, hmain) : null;
  if (hl && hl.length) {
    var main = hmain;
    if (main && hl.indexOf(main) < 0) hl.push(main);
    /* one after another (editor > Videos): when a video ends the next one plays, round and round */
    var HL = (window.RG.videos || {}).hero || {};
    if (HL.pl && hl.length > 1) { hv.loop = false; hv.removeAttribute('loop'); hv.addEventListener('ended', function () { if (hi >= hl.length) hi = 0; tryV(); }); }
    var hi = 0, tryV = function () { if (hi >= hl.length) return; var ps = (window.RG.posters || {})[String(hl[hi]).replace(/^\//, '')]; if (ps) { hv.poster = ps; if (heroSec && heroSec.hasAttribute('data-pick')) heroSec.style.backgroundImage = 'url(' + ps + ')'; if (heroSec) heroSec.style.setProperty('--hero-image', 'url(' + ps + ')'); } heroFocus(hl[hi]); hv.src = heroWide(hl[hi++]); try { hv.load(); var p = hv.play(); if (p && p.catch) p.catch(function () {}); } catch (e) {} };
    $$('source', hv).forEach(function (x) { x.remove(); });
    hv.addEventListener('error', function () { hv.classList.remove('on'); window.rgProblem('video', 'Banner video did not play: ' + (hl[hi - 1] || '') + (hi < hl.length ? ' (the next one was shown)' : '')); tryV(); });
    tryV();
  } else if (hv && hv.dataset.main && !hv.getAttribute('src')) { hv.src = hv.dataset.main; }   // nothing to pick: the main video
  if (hv) {
    var showV = function () { hv.classList.add('on'); };
    /* some in-app browsers (e.g. opening the site from the link in an email inside the Gmail app) refuse to start a video
       on their own, even muted, and keep refusing on refresh: then show the still picture and start the video on the
       visitor's first touch, click, key or scroll */
    hv.muted = true; hv.setAttribute('muted', ''); hv.setAttribute('playsinline', ''); hv.playsInline = true;
    var kick = function () { ['pointerdown', 'touchstart', 'keydown', 'scroll'].forEach(function (e) { removeEventListener(e, kick, true); });
      var p = hv.play(); if (p && p.then) p.then(showV, function () {}); };
    var blocked = function () { if (hv.poster) hv.classList.add('on');
      ['pointerdown', 'touchstart', 'keydown', 'scroll'].forEach(function (e) { addEventListener(e, kick, { capture: true, passive: true }); }); };
    /* in-app browsers (WhatsApp, Facebook, Instagram, Gmail) sometimes start the video and then freeze or pause it on their
       own. A watchdog checks every 2 seconds while the banner is on screen: paused -> start again; frames not moving
       (stalled) -> reload it from the same point. It gives up after a few tries so a broken video never loops forever. */
    var wantV = true, lastT = -1, stuck = 0, tries = 0;
    setInterval(function () {
      if (!wantV || document.hidden || REDUCED || !hv.currentSrc || tries > 6) return;
      if (hv.paused && !hv.ended) { tries++; var p = hv.play(); if (p && p.catch) p.catch(blocked); return; }
      if (hv.currentTime === lastT && hv.readyState < 3) { if (++stuck >= 2) { stuck = 0; tries++; var at = hv.currentTime;
          hv.load(); try { hv.currentTime = at; } catch (e) {} var q = hv.play(); if (q && q.catch) q.catch(blocked); } }
      else { stuck = 0; if (hv.currentTime !== lastT) tries = 0; }
      lastT = hv.currentTime;
    }, 2000);
    setTimeout(function () { if (hv.paused && !REDUCED) { var p = hv.play(); if (p && p.catch) p.catch(blocked); else if (hv.paused) blocked(); } }, 1500);
    hv.addEventListener('playing', showV);
    if (!hv.paused && hv.readyState > 2) showV();
    if ('IntersectionObserver' in window) new IntersectionObserver(function (es) {
      es.forEach(function (en) { wantV = en.isIntersecting; if (en.isIntersecting) { var p = hv.play(); if (p && p.catch) p.catch(function () {}); } else hv.pause(); });
    }).observe($('.hero'));
    document.addEventListener('visibilitychange', function () { if (!document.hidden && window.scrollY < $('.hero').offsetHeight) { var p = hv.play(); if (p && p.catch) p.catch(function () {}); } });
  }
  /* hero text drifts and fades as the page scrolls (kinetic) */
  var hero = $('.hero'), heroT = $('.hero .t');
  if (!REDUCED) {
    var ticking = false;
    window.addEventListener('scroll', function () {
      if (ticking) return; ticking = true;
      requestAnimationFrame(function () {
        ticking = false;
        var h = hero.offsetHeight, y = Math.min(window.scrollY, h);
        heroT.style.transform = 'translate3d(0,' + (y * 0.35) + 'px,0)';
        heroT.style.opacity = String(Math.max(0, 1 - y / (h * 0.85)));
      });
    }, { passive: true });
  }

  /* ---------- lock the page while the chat is open ---------- */
  var panel = document.getElementById('rg-panel');
  if (panel && 'MutationObserver' in window) {
    var sync = function () { root.classList.toggle('chat-lock', panel.classList.contains('open')); };
    new MutationObserver(sync).observe(panel, { attributes: true, attributeFilter: ['class'] });
    document.addEventListener('touchmove', function (e) {
      if (!root.classList.contains('chat-lock')) return;
      if (!e.target.closest('#rg-msgs, #rg-in, .rg-vid')) e.preventDefault();
    }, { passive: false });
  }

  /* ---------- back to top + year ---------- */
  var tt = $('#totop');
  window.addEventListener('scroll', function () { tt.hidden = window.scrollY < 700; }, { passive: true });
  tt.addEventListener('click', function () { goTo('top'); });
  $('#year').textContent = new Date().getFullYear();

  /* ---------- motions from the Animate.css library, chosen in the editor (Animate → Motion library) ---------- */
  function motion(sec) {
    var name = sec.dataset.motion, sp = sec.dataset.motionSpeed;
    var els = $$('.rv, .rv-stagger > *', sec).filter(function (el) { return !el.closest('#rg-stubs'); }); if (!els.length) els = [sec.firstElementChild || sec];
    els.forEach(function (el, k) {
      el.classList.remove('animate__animated', 'animate__' + name, 'animate__slow', 'animate__fast'); el.classList.add('mo-wait');
      void el.offsetWidth;
      setTimeout(function () { el.style.animationDelay = (k * 0.12) + 's'; el.classList.remove('mo-wait'); el.classList.add('animate__animated', 'animate__' + name); if (sp === 'slow' || sp === 'fast') el.classList.add('animate__' + sp); }, 20);
    });
  }
  window.rgMotion = motion;
  $$('[data-motion]').forEach(function (sec) {
    if (REDUCED) return;
    $$('.rv, .rv-stagger > *', sec).forEach(function (el) { el.classList.add('mo-wait'); });
    if (!('IntersectionObserver' in window)) return motion(sec);
    var o = new IntersectionObserver(function (es) { es.forEach(function (en) { if (en.isIntersecting) { o.disconnect(); motion(sec); } }); }, { threshold: 0.12 });
    o.observe(sec);
  });
  $$('[data-motion-hover]').forEach(function (sec) {
    if (REDUCED) return;
    var name = sec.dataset.motionHover;
    sec.addEventListener('mouseover', function (e) {
      var t = e.target.closest && e.target.closest('.tile, .product, .prose img, .statement img, .btn-teal, .rge-cta .btn, .commission img');
      if (!t || !sec.contains(t) || t.classList.contains('animate__' + name)) return;
      t.classList.add('animate__animated', 'animate__' + name);
      t.addEventListener('animationend', function f() { t.removeEventListener('animationend', f); t.classList.remove('animate__animated', 'animate__' + name); });
    });
  });

  /* ---------- start ---------- */
  applyLang(L, false);
  if (!REDUCED) requestAnimationFrame(function () { setTimeout(function () { hero.classList.add('in'); }, 60); });
  else hero.classList.add('in');
  observe($$('.rv, .rv-stagger'));
  if (!io) { carVisible = true; startAuto(); }

  /* the CV download: hidden if the PDF is not there (it is made on Publish) */
  var cvA = document.querySelector('.cv-dl a');
  if (cvA && !PREVIEW && window.fetch && location.protocol !== 'file:') fetch(cvA.href, { method: 'HEAD' }).then(function (r) { if (!r.ok) cvA.parentNode.hidden = true; }).catch(function () {});
  /* ---------- simple visitor counts for the editor (Settings → Visitors) ----------
     No cookies, nothing personal: once per page view it sends where the visitor came from
     (YouTube, Instagram…), the page, language, phone or computer, how long each part of the
     page was on screen, which pieces were opened and whether the chat was opened. */
  (function () {
    var host = location.hostname;
    if (PREVIEW || navigator.webdriver || !/(^|\.)rozinglass\.com$/.test(host) || !navigator.sendBeacon) return;
    try { if (localStorage.getItem('rg-notrack')) return; } catch (e) {}
    if (/[?&]notrack=1/.test(location.search)) { try { localStorage.setItem('rg-notrack', '1'); } catch (e) {} return; }
    var q = new URLSearchParams(location.search), ref = '', src;
    try { ref = document.referrer ? new URL(document.referrer).hostname.replace(/^www\.|^m\.|^l\.|^lm\./, '') : ''; } catch (e) {}
    var u = (q.get('utm_source') || '').toLowerCase(), medium = (q.get('utm_medium') || '').toLowerCase(), campaign = (q.get('utm_campaign') || '').trim().slice(0, 40);
    var map = [['chatgpt', /chatgpt|openai/], ['claude', /claude|anthropic/], ['perplexity', /perplexity/], ['gemini', /gemini|bard\.google/], ['copilot', /copilot|bingchat/], ['youtube', /youtu/], ['instagram', /instagram/], ['facebook', /facebook|fb\.|messenger/], ['whatsapp', /whatsapp|wa\.me/], ['google', /google\./], ['tiktok', /tiktok/], ['bing', /bing\./], ['linkedin', /linkedin|lnkd/], ['pinterest', /pinterest/], ['telegram', /telegram|t\.me/]];
    for (var i = 0; i < map.length && !src; i++) if (map[i][1].test(u) || map[i][1].test(ref)) src = map[i][0];
    if ((src === 'google' && /^(cpc|ppc|paid|ads)$/.test(medium)) || q.has('gclid') || q.has('dclid')) src = 'google_ads';
    if (!src) src = u ? u.slice(0, 20) : (ref && !/rozinglass/.test(ref) ? ref.slice(0, 30) : 'direct');
    if (ref && /rozinglass/.test(ref)) src = 'inside';   /* moving between pages of the site */
    var t0 = Date.now(), secs = {}, seen = {}, pieces = [], chat = 0, sent = false, vis = {}, last = Date.now();
    var parts = Array.prototype.slice.call(document.querySelectorAll('main > section'));
    function key(el) { return el.id || (el.classList.contains('hero') ? 'banner' : 'part'); }
    function tick() { var now = Date.now(), d = (now - last) / 1000; last = now; if (document.hidden || d > 30) return; Object.keys(vis).forEach(function (k) { if (vis[k]) secs[k] = (secs[k] || 0) + d; }); }
    if (window.IntersectionObserver) {
      var io = new IntersectionObserver(function (es) { tick(); es.forEach(function (e) { var k = key(e.target); vis[k] = e.intersectionRatio >= 0.35 || e.intersectionRect.height > innerHeight * 0.5; if (vis[k]) seen[k] = 1; }); }, { threshold: [0, 0.35, 0.6, 1] });
      parts.forEach(function (el) { io.observe(el); });
    }
    setInterval(tick, 2000);
    window.rgT = { piece: function (n) { n = String(n || '').slice(0, 40); if (n && pieces.indexOf(n) < 0 && pieces.length < 6) pieces.push(n); }, chat: function () { chat = 1; } };
    function send() {
      if (sent) return; tick(); var total = Math.round((Date.now() - t0) / 1000); if (total < 2) return; sent = true;
      var x = {}; Object.keys(secs).forEach(function (k) { x[k] = Math.round(secs[k]); }); Object.keys(seen).forEach(function (k) { if (!(k in x)) x[k] = 0; });
      var slug = (document.querySelector('meta[name="rg-slug"]') || {}).content || 'home';
      var data = { s: src, a: campaign, u: medium, p: slug, l: document.documentElement.lang || 'en', m: /Mobi|Android|iPhone/i.test(navigator.userAgent) ? 1 : 0, t: Math.min(total, 3600), x: x, g: pieces, c: chat, n: (function () { try { var f = !localStorage.getItem('rg-seen'); localStorage.setItem('rg-seen', '1'); return f ? 1 : 0; } catch (e) { return 0; } })() };
      try { navigator.sendBeacon('/api/visit', new Blob([JSON.stringify(data)], { type: 'application/json' })); } catch (e) {}
    }
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') send(); });
    window.addEventListener('pagehide', send);
  })();
  /* ---------- accessibility menu: remembered in this browser, changes only how the page is shown ---------- */
  (function () {
    var box = $('#a11y'), btn = $('#a11y-btn'), panel = $('#a11y-panel'); if (!box || !btn) return;
    var cfg = C.a11y || {}; if (cfg.show === false) { box.remove(); var fl = $('.a11y-foot-link'); if (fl) fl.nextSibling && fl.nextSibling.nodeName === 'BR' && fl.nextSibling.remove(); return; }
    box.dataset.side = cfg.side === 'right' ? 'right' : 'left';
    /* where the button sits: in the bottom corner just above the chat button (default), or in the middle of the side */
    box.dataset.pos = cfg.pos === 'middle' ? 'middle' : 'corner';
    if (!document.getElementById('rg-fab') && !document.querySelector('[data-chat-fab]')) setTimeout(function () { if (!document.getElementById('rg-fab')) box.dataset.nochat = ''; }, 1500);
    /* optional: kept out of the way while the top banner is on screen; it comes back as soon as the visitor scrolls,
       and a keyboard user reaching it with Tab always sees it */
    var heroEl = document.querySelector('.hero');
    if (cfg.away && heroEl && 'IntersectionObserver' in window) new IntersectionObserver(function (es) { box.classList.toggle('a11y-away', es[0].isIntersecting && es[0].intersectionRatio > 0.35 && panel.hidden); }, { threshold: [0, 0.35, 0.6] }).observe(heroEl);
    var KEYS = ['contrast', 'gray', 'links', 'font', 'spacing', 'still', 'cursor'], st = {};
    try { st = JSON.parse(localStorage.getItem('rg-a11y') || '{}') || {}; } catch (e) {}
    function apply() {
      var h = document.documentElement;
      ['a11y-t1', 'a11y-t2', 'a11y-t3', 'a11y-tm'].forEach(function (c) { h.classList.remove(c); });
      if (st.text > 0) h.classList.add('a11y-t' + Math.min(3, st.text)); else if (st.text < 0) h.classList.add('a11y-tm');
      KEYS.forEach(function (k) { h.classList.toggle('a11y-' + k, !!st[k]); });
      $$('#a11y-panel [data-a]').forEach(function (b) { var a = b.dataset.a; if (a === 'reset') return; b.setAttribute('aria-pressed', a === 'bigger' ? st.text > 0 : a === 'smaller' ? st.text < 0 : !!st[a]); });
      $$('video').forEach(function (v) { if (st.still) { try { v.pause(); } catch (e) {} } });
      try { localStorage.setItem('rg-a11y', JSON.stringify(st)); } catch (e) {}
    }
    function open(on) { panel.hidden = !on; btn.setAttribute('aria-expanded', on); if (on) { var f = $('#a11y-panel [data-a]'); if (f) f.focus(); } }
    btn.addEventListener('click', function () { open(panel.hidden); });
    $('.a11y-x', panel).addEventListener('click', function () { open(false); btn.focus(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !panel.hidden) { open(false); btn.focus(); } });
    document.addEventListener('click', function (e) { if (!panel.hidden && !box.contains(e.target)) open(false); });
    panel.addEventListener('click', function (e) {
      var b = e.target.closest('[data-a]'); if (!b) return; var a = b.dataset.a;
      if (a === 'bigger') st.text = Math.min(3, Math.max(0, st.text || 0) + 1);
      else if (a === 'smaller') st.text = (st.text || 0) > 0 ? st.text - 1 : -1;
      else if (a === 'reset') st = {};
      else st[a] = !st[a];
      apply();
    });
    apply();
  })();
})();

/* Stories: "Listen" plays the story in Olga's voice and lights up each word as it is said.
   A click on a word jumps there. Without audio, or when the word times do not match the text, the page just reads. */
(function () {
  var art = document.querySelector('.story[data-audio]');
  if (!art) return;
  var btn = art.querySelector('.story-play'); if (!btn) return;
  var words = [], spans = art.querySelectorAll('.w'), audio = null, cur = -1, raf = 0;
  btn.innerHTML = '<span class="sp-ic" aria-hidden="true"></span><span class="sp-lb">' + btn.getAttribute('data-listen') + '</span>';
  var lb = btn.querySelector('.sp-lb');
  function label(playing) { btn.setAttribute('aria-pressed', playing ? 'true' : 'false'); lb.textContent = btn.getAttribute(playing ? 'data-pause' : 'data-listen'); art.classList.toggle('listening', playing || !!(audio && audio.currentTime > 0)); }
  function mark(i) {
    if (i === cur) return;
    if (cur >= 0 && spans[cur]) spans[cur].classList.remove('on');
    cur = i; if (i < 0 || !spans[i]) return;
    spans[i].classList.add('on');
    var r = spans[i].getBoundingClientRect();
    if (r.top < 70 || r.bottom > window.innerHeight - 70) spans[i].scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }
  function tick() {
    var t = audio.currentTime, i = cur >= 0 && words[cur] && t >= words[cur][0] && t < words[cur][1] + .05 ? cur : -1;
    if (i < 0) { for (var k = 0; k < words.length; k++) if (t >= words[k][0] && (k + 1 >= words.length || t < words[k + 1][0])) { i = k; break; } }
    mark(t < (words[0] || [0])[0] && t < .05 ? -1 : i);
    if (!audio.paused) raf = requestAnimationFrame(tick);
  }
  function load(cb) {
    if (audio) return cb();
    audio = new Audio(art.getAttribute('data-audio')); audio.preload = 'auto';
    audio.addEventListener('play', function () { label(true); cancelAnimationFrame(raf); raf = requestAnimationFrame(tick); });
    audio.addEventListener('pause', function () { label(false); });
    audio.addEventListener('ended', function () { mark(-1); label(false); audio.currentTime = 0; });
    audio.addEventListener('seeked', function () { if (words.length) tick(); });
    audio.addEventListener('error', function () { btn.hidden = true; });
    fetch(art.getAttribute('data-words')).then(function (r) { return r.json(); }).then(function (w) {
      words = Array.isArray(w) && w.length === spans.length && spans.length === +art.getAttribute('data-n') ? w : [];
    }).catch(function () { words = []; }).then(cb);
  }
  btn.addEventListener('click', function () {
    load(function () { if (audio.paused) { var p = audio.play(); if (p && p.catch) p.catch(function () { label(false); }); } else audio.pause(); });
  });
  art.addEventListener('click', function (ev) {
    var w = ev.target.closest && ev.target.closest('.w');
    if (!w || !audio || !words.length) return;
    var i = +w.getAttribute('data-i'); if (!words[i]) return;
    audio.currentTime = words[i][0]; if (audio.paused) audio.play();
  });
})();
