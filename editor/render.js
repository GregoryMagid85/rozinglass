/* Rozin Glass Editor: builds the real website page in the browser, exactly like build.py does on Publish,
   so the editor can show the actual site (same layout, styles, scripts, video) with unsaved and unpublished changes.
   Keep in step with build.py.  Used as: rgRender(C, {lang, slug, tpl, chat, origin, src(path), ctl}) -> full HTML. */
(function () {
  'use strict';
  var LANGS = ['en', 'he', 'ru'];
  function e(x) { return String(x == null ? '' : x).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#x27;' }[c]; }); }
  function rich(x) { return e(x).replace(/&lt;(\/?)(b|i|u|s)&gt;/g, '<$1$2>'); }
  function plain(x) { return String(x || '').replace(/<\/?(b|i|u|s)>/g, ''); }
  window.rgRich = rich;
  function rep(s, a, b) { return s.split(a).join(b); }
  function base(p) { return p.split('/').pop().replace(/\.[^.]*$/, ''); }
  /* how a banner video sits in the banner (never changes the file): fx / fy the point in view (0-100 %), zoom 0.5-3; old "focus" words still work */
  function vview(o) {
    var out = {}, num = function (k, lo, hi) { var x = o[k]; return typeof x === 'number' && isFinite(x) ? Math.max(lo, Math.min(hi, x)) : null; };
    var y = num('fy', 0, 100); if (y === null) { y = { top: 0, upper: 25, lower: 75, bottom: 100 }[o.focus]; if (y === undefined) y = null; }
    if (y !== null && y !== 50) out.y = Math.round(y * 10) / 10 + '%';
    var x = num('fx', 0, 100); if (x !== null && x !== 50) out.x = Math.round(x * 10) / 10 + '%';
    var z = num('zoom', 0.5, 3); if (z !== null && Math.abs(z - 1) > 0.001) out.z = Math.round(z * 100) / 100;
    return out;
  }
  function cmp(a, b) { return a < b ? -1 : a > b ? 1 : 0; }
  function clone(x) { return JSON.parse(JSON.stringify(x == null ? null : x)); }
  function strip(p) { return String(p || '').replace(/^\/+/, ''); }
  function photoKey(p) {
    if (!p) return '';
    var rel = strip(p).replace(/\.[^./]*$/, '').replace(/^images\/(media\/)?/, '');
    return rel.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  }
  /* colorsys.rgb_to_hls / hls_to_rgb */
  function rgb2hls(r, g, b) {
    var mx = Math.max(r, g, b), mn = Math.min(r, g, b), sum = mx + mn, rg = mx - mn, l = sum / 2, s, h;
    if (mn === mx) return [0, l, 0];
    s = l <= 0.5 ? rg / sum : rg / (2 - mx - mn);
    var rc = (mx - r) / rg, gc = (mx - g) / rg, bc = (mx - b) / rg;
    h = r === mx ? bc - gc : g === mx ? 2 + rc - bc : 4 + gc - rc;
    h = ((h / 6) % 1 + 1) % 1;
    return [h, l, s];
  }
  function hv(m1, m2, h) { h = (h % 1 + 1) % 1; if (h < 1 / 6) return m1 + (m2 - m1) * h * 6; if (h < 0.5) return m2; if (h < 2 / 3) return m1 + (m2 - m1) * (2 / 3 - h) * 6; return m1; }
  function hls2rgb(h, l, s) { if (s === 0) return [l, l, l]; var m2 = l <= 0.5 ? l * (1 + s) : l + s - l * s, m1 = 2 * l - m2; return [hv(m1, m2, h + 1 / 3), hv(m1, m2, h), hv(m1, m2, h - 1 / 3)]; }
  function lighter(hx, k) {   /* the accent for dark mode (as build.py) */
    hx = hx.replace(/^#/, ''); var c = [0, 2, 4].map(function (i) { return parseInt(hx.substr(i, 2), 16) / 255; });
    var hls = rgb2hls(c[0], c[1], c[2]); k = k || 0.45; c = hls2rgb(hls[0], hls[1] + (1 - hls[1]) * k, hls[2]);
    return '#' + c.map(function (v) { return ('0' + Math.trunc(v * 255).toString(16)).slice(-2); }).join('');
  }
  function tone(hx, shift, bg) {   /* as build.py: lighter / darker, then readable on white or black */
    hx = hx.replace(/^#/, ''); var c = [0, 2, 4].map(function (i) { return parseInt(hx.substr(i, 2), 16) / 255; });
    var hls = rgb2hls(c[0], c[1], c[2]), h = hls[0], li = shift ? Math.min(1, Math.max(0, hls[1] + shift / 100)) : hls[1], s = hls[2], li0 = li;
    var lum = function (l) { var q = hls2rgb(h, l, s).map(function (v) { var x = Math.trunc(v * 255) / 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }); return 0.2126 * q[0] + 0.7152 * q[1] + 0.0722 * q[2]; };
    if (bg === 'white' || bg === 'black') for (var n = 0; n < 60; n++) { var L = lum(li), ok = bg === 'white' ? 1.05 / (L + 0.05) >= 4.5 : (L + 0.05) / 0.05 >= 4.5; if (ok) break; li = bg === 'white' ? Math.max(0, li - 0.02) : Math.min(1, li + 0.02); }
    if (li === li0) return '#' + hx.toLowerCase();   /* unchanged: the colour exactly as chosen */
    return '#' + hls2rgb(h, li, s).map(function (v) { return ('0' + Math.floor(v * 255 + 0.5).toString(16)).slice(-2); }).join('');
  }
  function darker(hx, f) {
    hx = hx.replace(/^#/, ''); var c = [0, 2, 4].map(function (i) { return parseInt(hx.substr(i, 2), 16) / 255; });
    var hls = rgb2hls(c[0], c[1], c[2]); c = hls2rgb(hls[0], hls[1] * (f || 0.8), hls[2]);
    return '#' + c.map(function (v) { return ('0' + Math.trunc(v * 255).toString(16)).slice(-2); }).join('');
  }
  function iconCss(mode, speed) {
    var dur = { slow: 2.4, fast: 0.6 }[speed] || 1.2, base = '.js .si path{stroke-dashoffset:0!important;transition:none!important}', show = '.js .in .si,.js .rv.in.si{transform:none;opacity:1}';
    var css = { fade: base + '.js .si{opacity:0;transition:opacity ' + dur + 's ease}' + show,
      pop: base + '.js .si{transform:scale(.2);opacity:0;transition:transform ' + dur + 's cubic-bezier(.34,1.56,.64,1),opacity ' + num(dur * 0.6) + 's ease}' + show,
      spin: base + '.js .si{transform:rotate(-200deg) scale(.4);opacity:0;transition:transform ' + dur + 's cubic-bezier(.22,.61,.36,1),opacity ' + num(dur * 0.6) + 's ease}' + show,
      drop: base + '.js .si{transform:translateY(-40px);opacity:0;transition:transform ' + dur + 's cubic-bezier(.34,1.56,.64,1),opacity ' + num(dur * 0.5) + 's ease}' + show,
      none: base + '.js .rv-stagger .ic{transform:none!important;transition:none!important}' }[mode];
    if (css == null && (speed === 'slow' || speed === 'fast')) css = '.js .si path{transition-duration:' + { slow: 3, fast: 0.7 }[speed] + 's!important}';
    return css ? '@media (prefers-reduced-motion:no-preference){' + css + '}' : '';
    function num(x) { return String(Math.round(x * 1e10) / 1e10); }
  }
  function color(v, dflt) { var m = /#?([0-9a-fA-F]{6})(?:\.png)?$/.exec(v || ''); return m ? '#' + m[1].toLowerCase() : dflt; }
  var FONTS = { 'Oswald': 'Oswald:wght@400;500;600', 'Playfair Display': 'Playfair+Display:wght@400;600', 'Cormorant Garamond': 'Cormorant+Garamond:wght@400;600',
    'Montserrat': 'Montserrat:wght@400;500;600', 'Raleway': 'Raleway:wght@400;500;600', 'Josefin Sans': 'Josefin+Sans:wght@400;600',
    'Open Sans': 'Open+Sans:wght@400;600;700', 'Lato': 'Lato:wght@400;700', 'Nunito Sans': 'Nunito+Sans:wght@400;600;700', 'Lora': 'Lora:wght@400;600', 'Source Sans 3': 'Source+Sans+3:wght@400;600;700' };
  var META = { en: 'Olga Rozin – Art In Glass | Hand-blown glass, Ramat Gan', he: 'אולגה רוזין – אמנות בזכוכית | זכוכית מנופחת בעבודת יד, רמת גן', ru: 'Ольга Розин – Искусство в стекле | Выдувное стекло ручной работы, Рамат-Ган' };
  var BLOCK_IDS = { banner: 'hero', statement: 'statement', gallery: 'gallery', shop: 'shop', custom: 'custom', newsletter: 'newsletter', reviews: 'reviews', experience: 'experience', contact: 'contact' };

  /* a line of Education & Experience is known by its English words (same as cvid in build.py) */
  function cvid(t) {
    var b = new TextEncoder().encode(String(t == null ? '' : t).split(/\s+/).filter(Boolean).join(' ')), h = 0x811c9dc5;
    for (var i = 0; i < b.length; i++) h = Math.imul(h ^ b[i], 0x01000193) >>> 0;
    return 'cv:' + ('0000000' + h.toString(16)).slice(-8);
  }
  window.rgCvId = cvid;
  var CV_FILE = 'content/sections/education_and_experience.json', CV_NOW = { he: 'היום', ru: 'н. в.' };
  window.rgColor = { tone: tone, lighter: lighter, darker: darker };   /* the editor's Colors screen shows the same colours the site gets */
  window.rgRender = function (C, o) {
    var l = LANGS.indexOf(o.lang) >= 0 ? o.lang : 'en';
    var files = Object.keys(C).sort(cmp);
    var S = clone(C['content/settings.json'] || {}); S.design = S.design || {};
    var TRX = {};
    files.forEach(function (f) {
      if (f.indexOf('content/translations/') !== 0 || !/\.json$/.test(f)) return;
      var src = 'content/' + base(f).replace(/--/g, '/') + '.json';
      ((C[f] || {}).items || []).forEach(function (it) { TRX[src + '\u0000' + it.id] = it; });
    });
    function trl(file, tid, lang, en) { var v = lang !== 'en' ? (TRX[file + '\u0000' + tid] || {})[lang] : null; return String(v || en || '').trim(); }
    var SEC = {};
    files.forEach(function (f) { if (/^content\/sections\/[^/]+\.json$/.test(f)) SEC[base(f)] = C[f] || {}; });
    var ed = SEC.education_and_experience || {}, CV = {};
    ['education', 'work', 'exhibitions', 'awards'].forEach(function (k) { CV[k] = ed[k] || []; });
    S.contact = (SEC.contact || {}).details || {};
    var tb = SEC.top_banner || {};
    /* videos: an edit shows its first clip in the preview (the finished edit is made at Publish); lists pick one on the site */
    var VIDS = SEC.videos || {}, EDITS = VIDS.edits || {};
    function vres(src) { src = String(src || '').trim(); var m = /^edit:([\w-]+)$/.exec(src); if (!m) return src; var ed = EDITS[m[1]]; return ed && ed.clips && ed.clips[0] ? String(ed.clips[0].src || '').trim() : ''; }
    function vlist(k) {
      var L = (VIDS.lists || {})[k] || {};
      var items = (L.items || []).filter(function (i) { return String(i.src || '').trim(); }).map(function (i, n) { var x = { n: String(i.name || '').trim() || 'Video ' + (n + 1), s: vres(i.src) }; if (i.off) x.o = 1; return Object.assign(x, vview(i)); });
      var rules = (L.rules || []).filter(function (r) { return r.item; }).map(function (r) { var x = { o: r.occasion || '', f: String(r.from || '').slice(0, 10), t: String(r.to || '').slice(0, 10), i: String(r.item || '') }; if (/^\d+$/.test(String(r.before == null ? '' : r.before).trim())) x.b = parseInt(r.before, 10); return x; });
      return { m: ['random', 'order', 'fixed'].indexOf(L.mode) >= 0 ? L.mode : 'main', x: String(L.fixed || ''), items: items, rules: rules,
        mo: L.main_off ? 1 : 0, pl: L.playlist ? 1 : 0, snd: L.sound === false ? 0 : 1 };
    }
    tb = JSON.parse(JSON.stringify(tb)); tb.video = vres(tb.video);
    S.design.hero_image = tb.photo; S.design.hero_video = tb.video && (String(tb.video).indexOf('http') === 0 || String(tb.video_check || '').indexOf('⚠') !== 0) ? tb.video : null;
    S.design.statement_image = vres((SEC.artist_statement || {}).photo) || null;
    S.gallery = { first_count: (SEC.gallery || {}).first_count, carousel_seconds: (SEC.gallery || {}).carousel_seconds, new_badges: (SEC.gallery || {}).new_badges, gap: (SEC.gallery || {}).gap, inset: (SEC.gallery || {}).inset, outline: (SEC.gallery || {}).outline, outline_color: (SEC.gallery || {}).outline_color, zoom: (SEC.gallery || {}).zoom };
    function num(v) { return typeof v === 'number' ? v : 999; }
    function coll(folder) {
      var items = [];
      files.forEach(function (f) {
        if (f.indexOf('content/' + folder + '/') !== 0 || !/\.json$/.test(f)) return;
        var d = clone(C[f]) || {}; d._slug = base(f); d._file = f;
        (d.sections || []).forEach(function (b, i) { if (b && typeof b === 'object') { b._file = f; b._prefix = 'sections/' + i + '/'; b._i = i; } });
        var parts = f.split('/'), sub = parts[parts.length - 2];
        if (folder === 'gallery' && !d.category && (sub === 'blown' || sub === 'sculpted')) d.category = sub;
        if (!d.hidden) items.push(d);
      });
      return items.sort(function (a, b) { return num(a.order) - num(b.order) || cmp(a._slug, b._slug); });
    }
    function fl(d, name, lang) { var en = d[name + '_en'] || ''; return d._file ? trl(d._file, (d._prefix || '') + name, lang, en) : String(en).trim(); }
    var ORDER = C['content/order.json'] || {};
    function arrange(items, folder) {
      var pos = {};
      (ORDER[folder] || []).forEach(function (p, i) {
        p = (p && typeof p === 'object' ? (p.piece || '') : (p || '')); p = String(p).replace(/^\//, '');
        var a = p.trim().toLowerCase(), b = base(p);
        if (!(a in pos)) pos[a] = i; if (!(b in pos)) pos[b] = i;
      });
      function k1(d) { var t = fl(d, 'title', 'en').toLowerCase(); return t in pos ? pos[t] : (d._slug in pos ? pos[d._slug] : 10000); }
      return items.slice().sort(function (a, b) { return k1(a) - k1(b) || num(a.order) - num(b.order); });
    }
    var GALLERY = arrange(coll('gallery'), 'gallery'), SHOP = arrange(coll('shop'), 'shop'), PAGES = arrange(coll('pages'), 'pages');
    /* stories (content/stories): the preview shows them even as drafts, so a change is seen at once; the live site builds only the ones switched on */
    var STSEC = SEC.stories || {};
    var STORIES = STSEC.show === false ? [] : coll('stories').sort(function (a, b) { return cmp(String(b.date || ''), String(a.date || '')); });
    var SPAGES = STORIES.map(function (d) { var q = clone(d); q._slug = 'stories/' + d._slug; q._story = d._slug; q.sections = [{ type: 'story', _file: d._file, _prefix: '', body_en: d.body_en }]; return q; });
    if (STORIES.length) SPAGES.unshift({ _slug: 'stories', _list: true, _file: 'content/sections/stories.json', title_en: (STSEC.texts || {}).st_title || 'Stories', sections: [{ type: 'storylist' }] });
    var TX = { en: {}, he: {}, ru: {} };
    Object.keys(SEC).forEach(function (name) {
      var t = SEC[name].texts || {};
      Object.keys(t).forEach(function (k) {
        var en = t[k] && typeof t[k] === 'object' ? (t[k].en || '') : (t[k] || '');
        TX.en[k] = en; TX.he[k] = trl('content/sections/' + name + '.json', k, 'he', en); TX.ru[k] = trl('content/sections/' + name + '.json', k, 'ru', en);
      });
    });

    /* photos: the site uses images/<key>.jpg and images/<key>-sm.jpg; unpublished ones fall back to the original */
    var FB = {};
    function photo(p) { if (!p) return ''; var k = photoKey(p), u = o.src(strip(p)); FB['images/' + k + '.jpg'] = u; FB['images/' + k + '-sm.jpg'] = u; return k; }
    function media(p) { p = strip(p); if (p) FB[p] = o.src(p); return p; }

    var gallery = GALLERY.map(function (g) { return { title: fl(g, 'title', 'en'), cat: g.category || 'blown', images: (g.images || []).filter(Boolean).map(photo), featured: !!g.featured, 'new': !!g['new'] }; }).filter(function (g) { return g.images.length; });
    var products = SHOP.map(function (p) {
      var imgs = (p.images || []).filter(Boolean).map(photo), price = p.price;
      return { id: p._slug, title: fl(p, 'title', 'en'), price: typeof price === 'number' && price > 0 ? price : null, image: imgs[0] || '', paypal: String(p.paypal || '').trim(),
        status: p.status || 'soon', desc: fl(p, 'description', 'en') ? LANGS.map(function (x) { return fl(p, 'description', x); }) : null };
    });
    /* shop settings: hide "coming soon" pieces; the "talk to Olga" pop-up; PayPal for the whole cart */
    var SH = SEC.shop || {};
    if (SH.show_soon === false) products = products.filter(function (p) { return (p.status === 'available' && p.price) || p.status === 'sold'; });
    var PP = String(SH.paypal || '').trim();
    var shop_ui = { popup: SH.talk_popup !== false, pay: PP.indexOf('@') >= 0 ? PP.split('@') : PP.replace(/^.*paypal\.me\//i, '').replace(/^[\/ ]+|[\/ ]+$/g, '') };
    var titles = {};
    GALLERY.concat(SHOP).forEach(function (g) { var t = fl(g, 'title', 'en'); if (t) titles[t] = [fl(g, 'title', 'he'), fl(g, 'title', 'ru')]; });
    /* kind words (testimonials): shown ones with consent; stars stay private */
    function review(r) {
      var lg = ['en', 'he', 'ru'].indexOf(r.lang) >= 0 ? r.lang : '';
      return { n: String(r.name || '').trim(), a: String(r.about || '').trim(), p: String(r.place || '').trim(), q: String(r.quote || '').trim(), f: String(r.full || '').trim(), lang: lg,
        ph: r.photo ? photo(r.photo) : '', sh: r.shot ? photo(r.shot) : '', s: String(r.source || ''), d: String(r.date || '').slice(0, 7) };
    }
    var reviews = ((SEC.testimonials || {}).items || []).filter(function (r) { return r.show && r.consent && String(r.quote || '').trim(); })
      .map(function (r, i) { return [r.featured ? 0 : 1, i, r]; }).sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; }).map(function (x) { return review(x[2]); });
    var c = S.contact;
    var data = { phone: c.phone, whatsapp: String(c.whatsapp || '').replace(/\D/g, ''), email: String(c.email || '').split('@'),
      instagram: c.instagram, facebook: c.facebook, youtube: c.youtube,
      first_count: parseInt(S.gallery.first_count, 10) || 8, new_badges: S.gallery.new_badges !== false, carousel_seconds: parseFloat(S.gallery.carousel_seconds) || 4.2, gallery_gap: Number.isFinite(+S.gallery.gap) ? +S.gallery.gap : 20, gallery_inset: Number.isFinite(+S.gallery.inset) ? +S.gallery.inset : 8, gallery_outline: S.gallery.outline !== false, gallery_outline_color: String(S.gallery.outline_color || '#d9a441'), gallery_zoom: S.gallery.zoom !== false,
      gallery: gallery, products: products, reviews: reviews, sfx: (S.sounds || {}).site === false ? 0 : 1, cling_volume: Math.max(0, Math.min(1, Number.isFinite(+(S.sounds || {}).cling_volume) ? +(S.sounds || {}).cling_volume : .45)), a11y: Object.assign({ show: (SEC.accessibility || {}).show !== false, side: (SEC.accessibility || {}).side === 'right' ? 'right' : 'left', pos: (SEC.accessibility || {}).pos === 'middle' ? 'middle' : 'corner' }, (SEC.accessibility || {}).away === true ? { away: 1 } : {}), video: vres((SEC.chat_assistant || {}).video), videos: { hero: vlist('hero'), chat: vlist('chat') }, shop_ui: shop_ui, chat_ui: { icon: String((S.chat || {}).voice_icon || 'wave'), color: String((S.chat || {}).icon_color || 'theme') } };
    data.posters = {};   // made at Publish (tools/posters.py): the preview shows the banner photo
    if (/^\/?images\/media\//.test(data.video)) media(data.video);
    ['hero', 'chat'].forEach(function (k) { data.videos[k].items.forEach(function (i) { if (/^\/?(images\/)?media\//.test(i.s)) i.s = media(i.s); }); });
    /* the statement photos (shuffle): the same rules as at Publish */
    var ST = SEC.artist_statement || {}, stp = [ST.photo].concat(ST.photos || []).filter(function (x) { return x && String(x).trim() && !/\.(mp4|webm|mov|m4v)(\?|$)/i.test(x) && !/^edit:/.test(x); });
    data.statement = { photos: stp.length && stp[0] === ST.photo ? stp.map(media) : [], shuffle: ST.photo_shuffle && stp.length > 1 ? 1 : 0, sec: Math.max(0, Math.min(60, Math.round(+ST.photo_seconds || 0))) };

    /* ---------- layout ---------- */
    var tpl = rep(o.tpl, '{{CHAT_MARKUP}}', o.chat);
    tpl = rep(tpl, 'tel:+972546437772', 'tel:+' + data.whatsapp); tpl = rep(tpl, '+972-54-643-7772', e(c.phone));
    tpl = rep(tpl, 'https://www.instagram.com/olga_rozin/', e(c.instagram)); tpl = rep(tpl, 'https://www.facebook.com/olga.rozin.5', e(c.facebook)); tpl = rep(tpl, 'https://youtu.be/Et8KFwQmsZY', e(c.youtube));
    tpl = rep(tpl, 'https://wa.me/972546437772', 'https://wa.me/' + data.whatsapp);
    var d = S.design, heroImg = media(d.hero_image || 'images/hero.jpg');
    tpl = rep(tpl, 'images/hero.jpg', e(heroImg));
    if (d.hero_video) tpl = rep(tpl, 'images/hero.mp4', e(media(d.hero_video)));
    else tpl = tpl.replace(/<video [^>]*>[\s\S]*?<\/video>/, '');
    if (d.statement_image) tpl = rep(tpl, 'images/olga-at-work.jpg', e(media(d.statement_image)));
    var statementFeather = String((SEC.artist_statement || {}).photo_feather || 0);
    if (/^[0-9]{1,3}$/.test(statementFeather) && +statementFeather) {
      tpl = rep(tpl, '<figure class="rv rv-img">', '<figure class="rv rv-img feathered" style="--statement-feather:' + Math.min(24, +statementFeather) + '%">');
    }
    /* the statement picture can also be a video: it plays silently, in a loop */
    if (/\.(mp4|webm|mov|m4v)(\?|$)/i.test(String(d.statement_image || ''))) tpl = tpl.replace(/<img src="([^"]*)" data-t-alt="st_img" alt="([^"]*)" loading="lazy">/, function (m, a, b) { return '<video src="' + a + '" data-t-alt="st_img" alt="' + b + '" role="img" aria-label="' + b + '" autoplay muted loop playsinline preload="metadata"></video>'; });
    /* a list of banner videos is on: the site picks the video first (no first frame of the main video) */
    if (data.videos.hero.m !== 'main' && d.hero_video) {
      tpl = tpl.replace(/<video ([^>]*?)poster="[^"]*"([^>]*)><source src="([^"]*)" type="video\/mp4"><\/video>/, function (m, a, b, c) { return '<video ' + a + b + ' data-main="' + c + '"></video>'; });
      tpl = tpl.replace('<section class="hero" style="background-image:url(' + e(heroImg) + ')', function () { return '<section class="hero" style="'; });   // data-pick is added below, after the style
    }
    /* banner blur (0 sharp ... 1 fully blurred), done by the browser */
    /* the main banner video's place in the banner (the point in view, zoom) and how it fills it */
    var vv = vview(tb), hf = { contain: 'contain', stretch: 'fill' }[tb.fit];
    var hst = (hf ? '--hfit:' + hf + ';' : '') + ['x', 'y', 'z'].filter(function (k) { return k in vv; }).map(function (k) { return '--h' + k + ':' + vv[k] + ';'; }).join('');
    if (hst) tpl = tpl.replace('<section class="hero" style="', function () { return '<section class="hero" style="' + hst; });
    var hv = Math.max(0, Math.min(1, parseFloat(tb.vignette == null ? .35 : tb.vignette) || 0)), hc = Math.max(.5, Math.min(1.5, (parseFloat(tb.contrast == null ? .5 : tb.contrast) || 0) + .5)), hvc = /^#[0-9a-fA-F]{6}$/.test(String(tb.vignette_color || '')) ? String(tb.vignette_color) : '#000000';
    var hg = Math.max(0, Math.min(1, parseFloat(tb.glass == null ? 0 : tb.glass) || 0));
    var hl = Math.max(0, Math.min(1, parseFloat(tb.liquid == null ? 0 : tb.liquid) || 0));
    tpl = tpl.replace('<section class="hero" style="', function () { return '<section class="hero" data-hero-fx' + (hl > 0 ? ' data-hero-liquid' : '') + ' style="--hero-vignette:' + hv + ';--hero-vignette-color:' + hvc + ';--hero-contrast:' + hc + ';--hero-glass:' + hg + ';--hero-liquid:' + hl + ';--hero-image:url(' + e(heroImg) + ');background-image:none;'; });
    /* a logo over every banner video */
    var wm = tb.wm || {};
    if (wm.on) {
      var nn = function (k, dflt, lo, hi) { var x = parseFloat(wm[k]); return isNaN(x) ? dflt : Math.max(lo, Math.min(hi, x)); };
      var wsrc = media(String(wm.src || (SEC.menu_and_footer || {}).logo || 'images/logo.png'));
      tpl = tpl.replace('<div class="t">', function () { return '<img class="hero-wm" src="' + e(wsrc) + '" alt="" aria-hidden="true" style="left:' + nn('x', 88, 0, 100) + '%;top:' + nn('y', 86, 0, 100) + '%;width:' + nn('size', 10, 2, 60) + '%;opacity:' + nn('op', 0.8, 0, 1) + '">\n    <div class="t">'; });
    }
    var hb = Math.max(0, Math.min(1, parseFloat(tb.blur) || 0));
    if (hb > 0) { var hv = String(Math.round(hb * 100) / 100); tpl = tpl.replace('<section class="hero" style="', function () { return '<section class="hero" data-blur style="--hb:' + hv + ';'; }); }
    if (tb.name_line === false) tpl = tpl.replace('<section class="hero"', '<section class="hero" data-noline');
    if (tb.title_line === true) tpl = tpl.replace('<section class="hero"', '<section class="hero" data-tline');
    if ((vv.z || 1) < 1) tpl = tpl.replace('<section class="hero"', '<section class="hero" data-zo');
    if (data.videos.hero.m !== 'main' && d.hero_video) tpl = tpl.replace('<section class="hero"', '<section class="hero" data-pick');
    var KA = ['blur', 'type', 'drop', 'wave', 'zoom', 'fade', 'none'];
    tpl = tpl.replace('<h1 class="kin"', '<h1 class="kin' + (KA.indexOf(tb.title_anim) >= 0 ? ' ka-' + tb.title_anim : '') + '"');
    tpl = tpl.replace('<div class="sub" data-t="hero_name">', '<div class="sub kin' + (KA.indexOf(tb.name_anim) >= 0 ? ' ka-' + tb.name_anim : '') + '" style="--ko:' + ({ together: '.1', after: '1.3' }[tb.name_delay] || '.7') + 's" data-t="hero_name">');
    var logo = strip((SEC.menu_and_footer || {}).logo);
    if (logo) FB['images/logo.png'] = o.src(logo);
    var cvn = 0;
    function cvrow(i, lg) {
      lg = lg || l;
      var y = i.year == null ? '' : String(i.year), t = i.text || '';
      if (lg !== 'en') { y = y.replace(/\b(now|present|today)\b/gi, CV_NOW[lg]); t = trl(CV_FILE, cvid(t), lg, t); }
      if (lg === 'he' && y && !/[\u0590-\u05ff]/.test(y)) y = '\u2066' + y + '\u2069';   /* keep 2005–2010 in reading order on a right-to-left page */
      return [y, t];
    }
    function cvlist(items, list) { return '<ul>' + (items || []).map(function (i, n) { var r = cvrow(i); return '<li' + (o.ctl ? ' data-rge-cv="' + list + ':' + n + '"' : '') + '><b>' + e(r[0]) + '</b><span>' + e(r[1]) + '</span></li>'; }).join('') + '</ul>'; }
    var cvk = ['education', 'work', 'exhibitions', 'awards'], ci = 0;
    function cvAll() { var r = {}; LANGS.forEach(function (lg) { r[lg] = cvk.map(function (k) { return (CV[k] || []).map(function (i) { return cvrow(i, lg); }); }); }); return r; }
    tpl = tpl.replace(/<div class="acc-body" dir="ltr"><ul>[\s\S]*?<\/ul>/g, function () { var k = cvk[ci++]; return '<div class="acc-body" dir="' + (l === 'he' ? 'rtl' : 'ltr') + '">' + cvlist(CV[k], k); });
    tpl = tpl.replace('href="cv/olga-rozin-cv-en.pdf" download="Olga-Rozin-CV.pdf"', 'href="cv/olga-rozin-cv-' + l + '.pdf" download="Olga-Rozin-CV' + (l === 'en' ? '' : '-' + l.toUpperCase()) + '.pdf"');
    var accent = color(d.accent, '#37718d'), hl = color(d.highlight, '#e8742a');
    var hf = FONTS[d.heading_font] ? d.heading_font : 'Oswald', bf = FONTS[d.body_font] ? d.body_font : 'Open Sans';
    var fonts = 'https://fonts.googleapis.com/css2?family=' + FONTS[hf] + '&family=' + FONTS[bf] + '&family=Heebo:wght@400;500;700&display=swap';
    tpl = tpl.replace(/<link rel="stylesheet" href="https:\/\/fonts\.googleapis\.com\/css2\?[^"]*">/, function () { return '<link rel="stylesheet" href="' + fonts + '">'; });
    var num = function (v) { v = parseFloat(v); return isFinite(v) ? Math.max(-40, Math.min(40, Math.round(v))) : 0; };
    var auto = d.readable !== false, tl = num(d.tone_light), td = num(d.tone_dark);
    var light = tl || auto ? tone(accent, tl, auto ? 'white' : null) : accent;
    var night = tone(color(d.accent_dark, '') || lighter(accent), td, auto ? 'black' : null);
    var style = ':root{--teal:' + light + ';--teal-dark:' + darker(light) + ';--teal-night:' + night + ';--hl:' + hl + ';--head:"' + hf + '","Arial Narrow",Arial,sans-serif;--body:"' + bf + '",system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif}';
    if (d.heading_line === false) style += '.title h2::after{display:none}';
    style += iconCss(d.icon_anim, d.icon_speed);
    var cph = strip((SEC.chat_assistant || {}).photo);   /* the chat's round photo, when one was chosen */
    if (cph) style += ':root{--rg-olga:url("' + String(o.src(cph)).replace(/["\\)]/g, '') + '")}';
    tpl = tpl.replace('<link rel="stylesheet" href="chat.css">', function () { return '<link rel="stylesheet" href="chat.css">\n<style id="rg-design">' + style + '</style>'; });

    /* ---------- pages are built from blocks ---------- */
    var mainHtml = (/<main id="top">([\s\S]*?)<\/main>/.exec(tpl) || ['', ''])[1], BLOCKS = {};
    mainHtml.replace(/\n  <section (?:class="hero"|id="(\w+)")[^>]*>[\s\S]*?\n  <\/section>/g, function (m, id) { BLOCKS[id || 'hero'] = m; return m; });
    var STUBS = { hero: '<div class="hero"><div class="t"></div></div>',
      gallery: '<div id="grid"></div><div><button id="grid-more"></button></div><div id="viewport"><div id="track"></div></div><div id="dots"></div><button id="car-prev"></button><button id="car-next"></button>',
      shop: '<div id="products"></div>' };
    var HOME = PAGES.filter(function (p) { return p._slug === 'home'; })[0] || null;
    var LIVE = PAGES.filter(function (p) { return p.published !== false && ((p.sections || []).length || p._slug === 'home'); });
    if (!HOME) { HOME = { _slug: 'home', title_en: 'Home', sections: Object.keys(BLOCK_IDS).map(function (t) { return { type: t }; }) }; LIVE.unshift(HOME); }
    function slugOf(p) { return p === HOME ? '' : p._slug; }
    var WHERE = {};
    LIVE.forEach(function (p) { (p.sections || []).forEach(function (b) { if (!(b.type in WHERE)) WHERE[b.type] = slugOf(p); }); });
    function path(lang, slug) { return (lang === 'en' ? '' : lang + '/') + (slug ? slug + '/' : ''); }

    var ANI_IN = ['fade', 'zoom', 'left', 'right', 'high', 'blur', 'flip', 'bounce', 'spin', 'none'], ANI_HOVER = ['lift', 'zoom', 'glow', 'tilt'], ANI_TEXT = ['type', 'drop', 'wave', 'zoom', 'none'];
    var ANI_DEF = d.anim || {};
    function animate(x, blk) {
      var g = function (k) { return blk['anim_' + k] || ANI_DEF[k]; };
      var cls = (ANI_IN.indexOf(g('in')) >= 0 ? ['ani-' + g('in')] : []).concat(ANI_HOVER.indexOf(g('hover')) >= 0 ? ['hov-' + g('hover')] : []).concat(ANI_TEXT.indexOf(g('text')) >= 0 ? ['kin-' + g('text')] : []);
      var mo = [['', 'motion'], ['-hover', 'motion_hover'], ['-speed', 'motion_speed']].filter(function (a) { return g(a[1]); }).map(function (a) { return ' data-motion' + a[0] + '="' + String(g(a[1])).replace(/[^A-Za-z]/g, '') + '"'; }).join('');
      if (mo) x = x.replace('<section', '<section' + mo);
      return cls.length ? x.replace(/<section\b([^>]*?) class="([^"]*)"/, function (m, a, b) { return '<section' + a + ' class="' + b + ' ' + cls.join(' ') + '"'; }) : x;
    }
    var LINKS = {};
    Object.keys(SEC).forEach(function (n) { var lk = SEC[n].links || {}; Object.keys(lk).forEach(function (k) { if (lk[k] && typeof lk[k] === 'object' && lk[k].type) LINKS[k] = lk[k]; }); });
    function relink(s, lang) {
      return s.replace(/<(a|button)\b([^>]*\sdata-t="\w+"[^>]*)>([^<]*)<\/\1>/g, function (m, tag, attrs, txt) {
        var k = /data-t="(\w+)"/.exec(attrs)[1], lk = LINKS[k]; if (!lk) return m;
        attrs = attrs.replace(/\s(?:href|target|rel|type|data-video|data-voice|data-chat-key|data-chat)(?=[\s=]|$)(?:="[^"]*")?/g, '');
        var t = lk.type, v = String(lk.value || '').trim(), nw;
        if (t === 'video') { nw = ' href="#" data-video' + (v ? '="' + e(v) + '"' : ''); if (/^\/?images\/media\//.test(v)) media(v); }
        else if (t === 'voice') nw = ' href="#" data-voice';
        else if (t === 'chat') nw = ' href="#" data-chat="' + e(v) + '"';
        else if (t === 'section') nw = ' href="#' + e(v.replace(/[^\w-]/g, '') || 'top') + '"';
        else if (t === 'page') nw = ' href="' + e(path(lang, v === 'home' ? '' : v.replace(/[^\w-]/g, '')) || './') + '"';
        else if (t === 'whatsapp') nw = ' href="https://wa.me/' + v.replace(/\D/g, '') + '" target="_blank" rel="noopener"';
        else if (t === 'phone') nw = ' href="tel:+' + v.replace(/\D/g, '') + '"';
        else if (t === 'url') nw = ' href="' + e(/^https?:\/\//.test(v) ? v : 'https://' + v) + '" target="_blank" rel="noopener"';
        else return m;
        return '<a' + nw + attrs + '>' + txt + '</a>';
      });
    }

    function ptitle(p, lang) { return p._list ? (TX[lang].st_title || 'Stories') : fl(p, 'title', lang); }
    function unesc(x) { var t = document.createElement('textarea'); t.innerHTML = x; return t.value; }
    function stParas(h) { return String(h || '').split(/<\/?(?:p|li|ul|ol|h[1-6]|div|blockquote|br|hr|figure|figcaption)\b[^>]*>/i).map(function (x) { return unesc(x.replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim(); }).filter(Boolean); }
    function stMin(d) { var n = [String(d.title_en || '')].concat(stParas(d.body_en)).join(' ').split(/\s+/).filter(Boolean).length; return Math.max(1, Math.round(n / 200)); }
    function stDate(d) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(d.date || '')); return m ? m[3] + '.' + m[2] + '.' + m[1] : ''; }
    function storyHtml(d, lang) {
      var t = TX[lang], body = fl(d, 'body', lang).replace(/(src|href)="\//g, '$1="'), au = lang === 'en' && d.audio_on;
      var meta = [stDate(d), stMin(d) + ' ' + (t.st_min || 'min read')].filter(Boolean).join(' \u00b7 ');
      var tools = au ? '<div class="story-tools"><button type="button" class="story-play"><span class="sp-ic" aria-hidden="true"></span><span class="sp-lb">' + e(t.st_listen || 'Listen') + '</span></button><span class="story-voice">' + e(t.st_voice || '') + '</span></div>' : '';
      return '\n  <section class="sec sec-story"><div class="wrap"><article class="story">' + (d.published === true ? '' : '<p class="story-draft">Not on the site yet</p>') + '<p class="story-meta">' + e(meta) + '</p><h1 class="story-title">' + e(fl(d, 'title', lang)) + '</h1>' + tools +
        '<div class="prose story-body">' + body + '</div><p class="story-fine">' + e(t.st_true || '') + '</p><p class="story-back"><a href="' + (path(lang, 'stories') || './') + '">' + e(t.st_back || 'All stories') + '</a></p></article></div></section>';
    }
    function storylistHtml(lang) {
      var t = TX[lang];
      var cards = STORIES.map(function (d) {
        var meta = [stDate(d), stMin(d) + ' ' + (t.st_min || 'min read')].concat(lang === 'en' && d.audio_on ? ['\u266a'] : []).filter(Boolean).join(' \u00b7 ');
        return '<a class="story-card" href="' + path(lang, 'stories/' + d._slug) + '"><span class="story-card-meta">' + e(meta) + '</span><span class="story-card-title">' + e(fl(d, 'title', lang)) + '</span><span class="story-card-teaser">' + e(fl(d, 'teaser', lang)) + '</span></a>';
      }).join('');
      return '\n  <section class="sec sec-stories"><div class="wrap"><p class="story-intro">' + e(t.st_intro || '') + '</p><div class="story-list">' + (cards || '<p>' + e(t.st_empty || '') + '</p>') + '</div></div></section>';
    }
    function assemble(p, lang) {
      var parts = [], used = {};
      (p.sections || []).forEach(function (blk, i) {
        var t = blk.type, h = null;
        if (blk.hidden && !o.ctl) return;
        if (t === 'text') {
          var body = fl(blk, 'body', lang).replace(/(src|href)="\//g, '$1="'), hd = fl(blk, 'heading', lang);
          (body.match(/images\/media\/[^"'\s)]+/g) || []).forEach(media);
          h = '\n  <section class="sec sec-text"><div class="wrap">' + (hd ? '<div class="title rv"><h2 class="kin">' + e(hd) + '</h2></div>' : '') + '<div class="prose rv">' + body + '</div></div></section>';
        } else if (t === 'story') h = storyHtml(p, lang);
        else if (t === 'storylist') h = storylistHtml(lang);
        else if (BLOCK_IDS[t] && BLOCKS[BLOCK_IDS[t]] && !used[BLOCK_IDS[t]]) { used[BLOCK_IDS[t]] = 1; h = BLOCKS[BLOCK_IDS[t]]; }
        if (h != null) parts.push({ h: animate(h, blk), i: i, t: t, hidden: !!blk.hidden });
      });
      if (p !== HOME && ['banner', 'story'].indexOf(((p.sections || [{}])[0] || {}).type) < 0)
        parts.unshift({ h: '\n  <section class="sec page-head"><div class="wrap"><div class="title rv"><h2 class="kin">' + e(ptitle(p, lang)) + '</h2></div></div></section>', i: -1 });
      var n = 0;
      var out = parts.map(function (x) {
        var s = x.h;
        if (!(s.indexOf('\n  <section class="hero') === 0 || s.indexOf('page-head') >= 0) && s.indexOf('sec-custom') < 0 && !x.hidden) {
          s = s.replace(/class="sec(?: alt)?/, 'class="' + (n % 2 ? 'sec alt' : 'sec')); n++;
        }
        if (o.ctl && x.i >= 0 && x.t !== 'story' && x.t !== 'storylist') s = s.replace('<section', '<section data-rge="' + x.i + '" data-rge-type="' + x.t + '"' + (x.hidden ? ' data-rge-hidden' : ''));
        return s;
      });
      var stubs = Object.keys(STUBS).filter(function (k) { return !used[k]; }).map(function (k) { return STUBS[k]; }).join('');
      return '<main id="top"' + (p === HOME ? '' : ' class="subpage"') + '>' + out.join('') + '\n' + (stubs ? '<div hidden id="rg-stubs">' + stubs + '</div>' : '') + '</main>';
    }

    var p = o.slug && o.slug !== 'home' ? PAGES.concat(SPAGES).filter(function (q) { return q._slug === o.slug; })[0] || HOME : HOME;
    var slug = slugOf(p), dt = TX[l], s = tpl;
    var clean = function (x) { return String(x || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim(); };
    var hName = clean(dt.hero_name) || 'Olga Rozin', hArt = clean(dt.hero_title), hTag = clean(dt.seo_tag);
    var title = p === HOME ? hName + (hArt ? ' – ' + hArt : '') + (hTag ? ' | ' + hTag : '') : ptitle(p, l) + ' – ' + (l === 'he' ? 'אולגה רוזין' : l === 'ru' ? 'Ольга Розин' : 'Olga Rozin');
    if (p !== HOME && l === 'en' && p.seo && String(p.seo.title || '').trim()) title = String(p.seo.title).trim();
    s = s.replace(/<main id="top">[\s\S]*?<\/main>/, function () { return assemble(p, l); });
    if (s.indexOf('data-motion') >= 0) s = s.replace('</head>', function () { return '<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/animate.css/4.1.1/animate.min.css">\n</head>'; });
    if (hArt) s = s.replace('aria-label="Art In Glass"', function () { return 'aria-label="' + e(hArt) + '"'; });
    s = s.replace('<html lang="en" translate="no">', '<html lang="' + l + '" dir="' + (l === 'he' ? 'rtl' : 'ltr') + '" translate="no">');
    s = s.replace(/<title>[\s\S]*?<meta property="og:url"[^>]*>\n/, function () { return '<title>' + e(title) + '</title>\n'; });
    s = relink(s, l);
    s = s.replace(/<(\w+)([^>]*?) data-t="(\w+)"([^>]*)>([^<]*)<\/\1>/g, function (m, a, b, k, c2, txt) { return '<' + a + b + ' data-t="' + k + '"' + c2 + '>' + rich(k in dt ? dt[k] : txt) + '</' + a + '>'; });
    s = s.replace(/data-t-aria="(\w+)"([^>]*?)aria-label="[^"]*"/g, function (m, k, b) { return 'data-t-aria="' + k + '"' + b + 'aria-label="' + e(plain(dt[k] || '')) + '"'; });
    s = s.replace(/data-t-alt="(\w+)"([^>]*?)alt="[^"]*"/g, function (m, k, b) { return 'data-t-alt="' + k + '"' + b + 'alt="' + e(plain(dt[k] || '')) + '"'; });
    s = s.replace(/<a href="(#)(statement|gallery|shop|experience|contact)"([^>]*)>(.*?)<\/a>/g, function (m, h, sec, attrs, inner) {
      if (!(sec in WHERE)) return '';
      var target = WHERE[sec], href = target === slug ? '#' + sec : (path(l, target) || './') + '#' + sec;
      return '<a href="' + href + '"' + attrs + '>' + inner + '</a>';
    });
    s = rep(s, '<li></li>', '');
    if (slug) s = rep(s, 'href="#top"', 'href="' + (path(l) || './') + '"');
    if (!('shop' in WHERE)) s = s.replace(/\s*<button class="ib" type="button" id="open-cart"[\s\S]*?<\/button>/, '');
    var links = LIVE.filter(function (q) { return q.show_in_menu && q !== HOME; }).map(function (q) { return '<a href="' + path(l, slugOf(q)) + '">' + e(fl(q, 'title', l)) + '</a>'; }).join('');
    if (STORIES.some(function (d) { return d.published === true; }) && STSEC.menu !== false) links += '<a href="' + path(l, 'stories') + '">' + e(TX[l].st_menu || 'Stories') + '</a>';
    if (links) {
      s = s.replace('</nav>\n    <div class="right">', function () { return links + '</nav>\n    <div class="right">'; });
      s = s.replace(/(<ul class="menu-list">[\s\S]*?)(\n    <\/ul>)/, function (m, a, b) { return a + (links.match(/<a [^>]*>.*?<\/a>/g) || []).map(function (x) { return '<li>' + x + '</li>'; }).join('') + b; });
      s = s.replace(/(<footer>\s*<nav aria-label="Footer">[\s\S]*?)(<\/nav>)/, function (m, a, b) { return a + links + b; });
    }

    /* light or dark (as build.py): the visitor's choice, else the default from Design > Light & dark */
    (function () {
      var th = S.theme || {}, d = ['light', 'dark', 'auto'].indexOf(th.default) >= 0 ? th.default : 'light', on = th.toggle !== false;
      if (!on) s = s.replace(/\s*<button class="ib theme-btn"[\s\S]*?<\/button>/, '');
      var js = '<script>window.RG_THEME={t:' + (on ? 1 : 0) + ',d:"' + d + '"};(function(){var m="' + d + '";try{var t=' + (on ? 'localStorage.getItem("rg-theme")' : 'null') + ';if(t==="light"||t==="dark")m=t}catch(e){}' +
        'if(m==="auto"){var h=new Date().getHours();m=h>=7&&h<18?"light":"dark"}document.documentElement.setAttribute("data-theme",m)})();<\/script>';
      s = s.replace('<head>', function () { return '<head>\n' + js; });
    })();

    /* your own code (Settings > Custom code), as build.py adds it; in the editor's preview only the pieces marked "run in the preview" */
    ((SEC.custom_code || {}).snippets || []).forEach(function (c) {
      var code = String(c.code || '').trim();
      if (c.on === false || !code || (c.pages === 'home' && p !== HOME) || (o.ctl && !c.preview)) return;
      var mark = '<!-- custom code: ' + String(c.name || 'code').replace(/-{2,}|[<>]/g, '').slice(0, 60) + ' -->\n';
      if (c.where === 'head') s = s.replace('</head>', function () { return mark + code + '\n</head>'; });
      else { var i = s.lastIndexOf('</body>'); if (i >= 0) s = s.slice(0, i) + mark + code + '\n' + s.slice(i); }
    });

    /* ---------- preview only: no analytics, data inline, photos that aren't published yet still show ---------- */
    s = s.replace(/<script async src="https:\/\/www\.googletagmanager\.com[^>]*><\/script>\n?/, '').replace(/<script>window\.dataLayer[\s\S]*?<\/script>\n?/, '');
    var esc = function (x) { return JSON.stringify(x).replace(/</g, '\\u003c'); };
    var boot = '<base href="' + o.origin + '/">\n<script>window.RG_PREVIEW=1;window.RG_PREVIEW_LANG=' + esc(l) + ';window.RGE_FB=' + esc(FB) + ';' +
      '(function(){function fb(u){try{var p=new URL(u,document.baseURI).pathname.replace(/^\\/+/,"");return RGE_FB[decodeURIComponent(p)]||RGE_FB[p]}catch(e){}}' +
      'document.addEventListener("error",function(ev){var t=ev.target,f;if(!t||!t.tagName)return;' +
      'if(t.tagName==="IMG"&&!t.dataset.rgeFb&&(f=fb(t.currentSrc||t.src))){t.dataset.rgeFb=1;t.dataset.rgeOrig=t.getAttribute("src");t.src=f}' +
      'else if(t.tagName==="VIDEO"&&t.getAttribute("src")&&!t.dataset.rgeFb&&(f=fb(t.src))){t.dataset.rgeFb=1;t.src=f}'+
      'else if(t.tagName==="SOURCE"&&(f=fb(t.src))){var v=t.parentNode;t.remove();if(v&&!v.dataset.rgeFb){v.dataset.rgeFb=1;v.src=f;v.load()}}},true);' +
      'window.rgeFixBg=function(el){var m=/url\\(["\']?([^"\')]+)/.exec(el.style.backgroundImage||"");if(!m)return;var f=fb(m[1]);if(!f)return;var i=new Image();i.onerror=function(){el.style.backgroundImage="url(\'"+f+"\')"};i.src=m[1]};' +
      '})();<\/script>\n';
    s = s.replace(/<head>/, function () { return '<head>\n' + boot; });
    if (FB['images/logo.png']) s = s.replace(/src="images\/logo\.png"/g, function () { return 'src="' + e(FB['images/logo.png']) + '"'; });
    s = s.replace(/<script src="content\.js"><\/script>\n?<script src="i18n\.js"><\/script>/, function () {
      return '<script>window.RG=' + esc(data) + ';window.RG_T=' + esc(TX) + ';window.RG_TITLES=' + esc(titles) + ';window.RG_CV=' + esc(cvAll()) + ';<\/script>';
    });
    if (o.tail) s = s.replace('</body>', function () { return o.tail + '\n</body>'; });
    return s;
  };
})();
