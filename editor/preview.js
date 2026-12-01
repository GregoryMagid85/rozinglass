/* Rozin Glass Editor: runs inside the preview of the real site.
   Section controls (Edit, move, hide, +), typing straight on the page, links that stay in the preview. */
(function () {
  'use strict';
  var P = window.parent, R = P && P.RGE; if (!R) return;
  var frame = window.frameElement, CTL = !!window.RGE_CTL, EDIT = !!window.RGE_EDIT;
  var d = document, info = R.info();

  /* photos given as backgrounds (banner): fall back to the original when not published yet */
  d.querySelectorAll('[style*="background-image"]').forEach(function (el) { if (window.rgeFixBg) window.rgeFixBg(el); });

  /* a re-draw after a change: no entrance animations, same scroll position */
  if (frame && frame.dataset.quiet) {
    var q = d.createElement('style'); q.textContent = '*,*::before,*::after{transition:none!important;animation-duration:0s!important;animation-delay:0s!important}';
    d.head.appendChild(q); d.querySelectorAll('.rv,.rv-stagger,.hero').forEach(function (el) { el.classList.add('in'); });
    setTimeout(function () { q.remove(); }, 900);
  }
  function restore() {
    if (!frame) return;
    var h = frame.dataset.hash, y = +frame.dataset.y || 0;
    if (h && h.charAt(0) === '@') {
      /* a switch was flipped: stay where you were, unless the thing it changes is out of sight */
      if (y) window.scrollTo(0, y);
      var see = function (el) { var r = el.getBoundingClientRect(); return r.bottom > 60 && r.top < innerHeight - 40; };
      if (h === '@hero') { var hb = d.querySelector('.hero'); if (hb && !see(hb)) window.scrollTo(0, 0); }
      else if (h === '@gallery') { var gl = d.getElementById('grid') || d.getElementById('gallery'); if (gl && !see(gl)) gl.scrollIntoView({ block: 'start' }); }
      else { var ts = [].slice.call(d.querySelectorAll('.title h2')); if (ts.length && !ts.some(see)) ts[0].scrollIntoView({ block: 'center' }); }
    }
    else if (h) { var t = d.getElementById(h); if (t) t.scrollIntoView(); } else if (y) window.scrollTo(0, y);
  }
  if (d.readyState === 'complete') restore(); else window.addEventListener('load', restore);
  restore();

  /* links: other pages open in the preview, outside links in a new tab */
  d.addEventListener('click', function (e) {
    if (e.defaultPrevented || e.button) return;
    var a = e.target.closest && e.target.closest('a[href]'); if (!a || a.isContentEditable) return;
    var raw = a.getAttribute('href') || '';
    if (/^(mailto:|tel:|sms:|javascript:)/i.test(raw)) return;
    var u; try { u = new URL(a.href); } catch (err) { return; }
    e.preventDefault();
    if (u.origin !== P.location.origin) { window.open(u.href, '_blank', 'noopener'); return; }
    var parts = u.pathname.replace(/^\/+|\/+$/g, '').split('/').filter(Boolean), lang = 'en';
    if (parts[0] === 'he' || parts[0] === 'ru') lang = parts.shift();
    var slug = parts[0] || 'home', hash = (u.hash || '').slice(1);
    if (slug === info.slug && lang === info.lang) {
      var t = hash ? d.getElementById(hash) : d.body; if (t) t.scrollIntoView({ behavior: 'smooth' }); return;
    }
    R.go(slug, lang, hash);
  });

  if (frame && frame.dataset.replay !== '' && frame.dataset.replay != null) setTimeout(function () {
    var sec = d.querySelector('[data-rge="' + frame.dataset.replay + '"]'); if (!sec) return;
    if (sec.dataset.motion && window.rgMotion) { sec.scrollIntoView({ block: 'center' }); return window.rgMotion(sec); }
    var els = sec.classList.contains('hero') ? [sec] : Array.prototype.slice.call(sec.querySelectorAll('.rv,.rv-stagger')); els.forEach(function (x) { x.classList.remove('in'); });
    void sec.offsetHeight; setTimeout(function () { els.forEach(function (x) { x.classList.add('in'); }); }, 120);
  }, 950);

  if (!CTL) return;

  /* ---------- section controls ---------- */
  var css = d.createElement('style');
  css.textContent = [
    '.rge-box{position:absolute;pointer-events:none;outline:2px solid #3a83e6;outline-offset:-2px;z-index:2147483000;display:none}',
    '.rge-bar{position:absolute;display:none;gap:4px;z-index:2147483001;font:500 12px/1 system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif}',
    '.rge-bar button{background:#23272c;color:#fff;border:0;padding:7px 10px;border-radius:3px;cursor:pointer;font:inherit}',
    '.rge-bar button:hover{background:#3a83e6}',
    '.rge-add{position:absolute;display:none;z-index:2147483001;transform:translate(-50%,-50%);width:34px;height:34px;border-radius:50%;border:0;padding:0;background:#3a83e6;cursor:pointer;box-shadow:0 2px 10px rgba(0,0,0,.3)}',
    '.rge-add svg{display:block;margin:auto}',
    '.rge-fmt{position:absolute;display:none;z-index:2147483002;background:#23272c;border-radius:5px;padding:3px;gap:2px;box-shadow:0 6px 18px rgba(0,0,0,.3)}',
    '.rge-fmt button{width:30px;height:28px;border:0;border-radius:3px;background:none;color:#fff;font:15px Georgia,serif;cursor:pointer}',
    '.rge-fmt button:hover{background:#3a83e6}',
    '.rge-fmt button.on{background:#3a83e6}',
    '.rge-fmt .ln{width:auto;padding:0 8px;font:500 12px system-ui,sans-serif;border-left:1px solid #444;border-radius:0 3px 3px 0}',
    '.rge-link{outline:2px dashed rgba(240,160,60,.9)!important;outline-offset:3px;cursor:pointer}',
    '.rge-add:hover{transform:translate(-50%,-50%) scale(1.1)}',
    '[data-rge-hidden]{opacity:.35;position:relative}',
    '[data-rge-hidden]::after{content:"Hidden on the site";position:absolute;top:10px;left:10px;background:#23272c;color:#fff;font:500 12px system-ui,sans-serif;padding:5px 9px;border-radius:3px;z-index:5}',
    EDIT ? '.rge-t{cursor:text}.rge-t:hover{outline:1px dashed rgba(58,131,230,.8);outline-offset:3px}' : '',
    CTL && !EDIT ? 'li[data-rge-cv]{cursor:pointer}li[data-rge-cv]:hover{outline:1px dashed rgba(58,131,230,.8);outline-offset:3px;background:rgba(58,131,230,.05)}' : '',
    '.rge-on{outline:2px solid #3a83e6!important;outline-offset:3px;background:rgba(58,131,230,.06);cursor:text}'
  ].join('\n');
  d.head.appendChild(css);
  var box = d.createElement('div'); box.className = 'rge-box';
  var bar = d.createElement('div'); bar.className = 'rge-bar';
  var add = d.createElement('button'); add.className = 'rge-add'; add.type = 'button'; add.title = 'Add a section here'; add.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>';
  d.body.appendChild(box); d.body.appendChild(bar); d.body.appendChild(add);
  var cur = null, hideT = 0;
  function place() {
    if (!cur) return;
    var r = cur.getBoundingClientRect(), sx = window.scrollX, sy = window.scrollY;
    box.style.cssText = 'display:block;left:' + (r.left + sx) + 'px;top:' + (r.top + sy) + 'px;width:' + r.width + 'px;height:' + r.height + 'px';
    var top = Math.max(r.top, 8) + sy + 8;
    if (r.top < 0 && r.bottom < 60) top = r.top + sy + 8;
    bar.style.cssText = 'display:flex;top:' + (cur.classList.contains('hero') ? r.top + sy + 80 : top) + 'px;right:' + (d.documentElement.clientWidth - r.right + 10) + 'px';
    add.style.cssText = 'display:block;left:' + (r.left + sx + r.width / 2) + 'px;top:' + (r.bottom + sy) + 'px';
  }
  function show(sec) {
    clearTimeout(hideT);
    if (sec === cur) return place();
    cur = sec;
    var i = +sec.dataset.rge, t = sec.dataset.rgeType, n = info.types.length;
    var canUp = i > 0 && info.types[i - 1] !== 'banner' && t !== 'banner', canDown = i < n - 1 && t !== 'banner';
    bar.innerHTML = (t === 'banner' ? '<button data-a="media">Video &amp; photo</button><button data-a="edit">Text</button>' : '<button data-a="edit">Edit</button>') +
      '<button data-a="anim" title="How it appears and moves">Animate</button>' +
      (canUp ? '<button data-a="up" title="Move up">↑</button>' : '') + (canDown ? '<button data-a="down" title="Move down">↓</button>' : '') +
      (t !== 'banner' ? '<button data-a="hide">' + (sec.hasAttribute('data-rge-hidden') ? 'Show' : 'Hide') + '</button>' : '') +
      (t === 'text' ? '<button data-a="del" title="Remove">✕</button>' : '');
    place();
  }
  function hideSoon() { hideT = setTimeout(function () { cur = null; box.style.display = bar.style.display = add.style.display = 'none'; }, 350); }
  d.addEventListener('mouseover', function (e) {
    if (e.target.closest('.rge-bar,.rge-add')) { clearTimeout(hideT); return; }
    var sec = e.target.closest('[data-rge]'); if (sec) show(sec); else if (cur) hideSoon();
  });
  d.addEventListener('mouseleave', hideSoon);
  window.addEventListener('scroll', place, { passive: true }); window.addEventListener('resize', place);
  bar.addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b || !cur) return; e.preventDefault(); e.stopPropagation(); R.act(b.dataset.a, +cur.dataset.rge); });
  add.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); if (cur) R.add(+cur.dataset.rge); });
  /* touch screens: a tap on a section shows its controls */
  d.addEventListener('touchstart', function (e) { var sec = e.target.closest && e.target.closest('[data-rge]'); if (sec) show(sec); }, { passive: true });

  /* Hebrew or Russian preview: a line of Education & Experience opens its translation, to fix it */
  if (CTL && !EDIT) d.addEventListener('click', function (e) {
    var text = e.target.closest && e.target.closest('[data-t]');
    if (text && R.translateText && !linkOf(text)) { e.preventDefault(); e.stopPropagation(); R.translateText(text.dataset.t); return; }
    var li = e.target.closest && e.target.closest('li[data-rge-cv]'); if (!li || !R.cvFix) return;
    e.preventDefault(); e.stopPropagation(); var cv = li.dataset.rgeCv.split(':'); R.cvFix(cv[0], +cv[1]);
  }, true);

  /* the artist statement picture (photo, GIF or video): click it to change it */
  (function () {
    var fig = d.querySelector('#statement figure'); if (!fig || !R.stMedia) return;
    fig.style.cursor = 'pointer'; fig.title = 'Click to change this photo, GIF or video';
    fig.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); R.stMedia(); }, true);
  })();

  /* the accessibility button: click it in the preview for its settings (where it sits, on or off) */
  (function () {
    var b = d.getElementById('a11y-btn'); if (!b || !R.a11y) return;
    b.title = 'Click for the accessibility button settings';
    b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); R.a11y(); }, true);
  })();

  /* ---------- typing straight on the page ---------- */
  function editable(el) {
    if (el.closest('a,button,label,summary,select,input,textarea,.rge-bar,#rg-chat,.rg-chat,[hidden]')) return null;
    return el;
  }
  d.querySelectorAll('[data-t]').forEach(function (el) { if (editable(el) && el.dataset.t) el.classList.add('rge-t'); });
  d.querySelectorAll('[data-rge-type="text"] .prose, [data-rge-type="text"] .title h2, li[data-rge-cv] > b, li[data-rge-cv] > span').forEach(function (el) { el.classList.add('rge-t'); });
  /* links and buttons: click to choose where they lead */
  function linkOf(el) {
    var a = el.closest && el.closest('a,button'); if (!a || !a.closest('main') || a.closest('.rge-bar,.rge-fmt,#rg-chat')) return null;
    if (a.closest('.prose') || (a.dataset.t && (a.tagName === 'A' || a.hasAttribute('data-chat-key') || a.hasAttribute('data-chat')))) return a;
    return null;
  }
  d.querySelectorAll('main a[data-t], main button[data-chat-key][data-t], .prose a').forEach(function (a) { a.classList.add('rge-link'); a.title = 'Click to change the words or where this leads'; });
  function describe(a) {
    var h = a.getAttribute('href') || '', o = { text: a.textContent.trim() };
    if (a.hasAttribute('data-video')) { o.type = 'video'; o.value = a.getAttribute('data-video') || ''; }
    else if (a.hasAttribute('data-voice')) o.type = 'voice';
    else if (a.hasAttribute('data-chat-key')) { o.type = 'chat'; o.key = a.dataset.chatKey; }
    else if (a.hasAttribute('data-chat')) { o.type = 'chat'; o.value = a.dataset.chat; }
    else if (/^#/.test(h)) { o.type = 'section'; o.value = h.slice(1) || 'top'; }
    else if (/^tel:/.test(h)) { o.type = 'phone'; o.value = h.slice(4); }
    else if (/wa\.me\//.test(h)) { o.type = 'whatsapp'; o.value = h.split('wa.me/')[1]; }
    else if (/^https?:/.test(h) && !/rozinglass\./.test(h)) { o.type = 'url'; o.value = h; }
    else { var pth = h.replace(/^https?:\/\/[^/]+/, '').replace(/^\/+|\/+$/g, '').split('#'); var seg = pth[0].split('/').filter(Boolean); if (seg[0] === 'he' || seg[0] === 'ru') seg.shift(); if (pth[1]) { o.type = 'section'; o.value = pth[1]; } else { o.type = 'page'; o.value = seg[0] || 'home'; } }
    if (a.dataset.t) o.key = a.dataset.t;
    var pr = a.closest('.prose'), sec = a.closest('[data-rge]');
    if (pr && sec) { o.sec = +sec.dataset.rge; o.n = Array.prototype.indexOf.call(pr.querySelectorAll('a'), a); }
    return o;
  }
  d.addEventListener('click', function (e) {
    if (editing && editing.contains(e.target)) return;
    var a = linkOf(e.target); if (!a) return;
    e.preventDefault(); e.stopPropagation(); if (editing) finish(true); R.link(describe(a));
  }, true);
  if (!EDIT) return;
  /* formatting while typing: B I U S (also Ctrl+B, Ctrl+I, Ctrl+U, Ctrl+Shift+X) */
  var fmt = d.createElement('div'); fmt.className = 'rge-fmt';
  fmt.innerHTML = '<button data-c="bold" title="Bold (Ctrl+B)"><b>B</b></button><button data-c="italic" title="Italic (Ctrl+I)"><i>I</i></button><button data-c="underline" title="Underline (Ctrl+U)"><u>U</u></button><button data-c="strikeThrough" title="Strikethrough (Ctrl+Shift+X)"><s>S</s></button><button data-c="removeFormat" title="Plain text">⌫</button>';
  d.body.appendChild(fmt);
  fmt.addEventListener('mousedown', function (e) {
    e.preventDefault(); e.stopPropagation(); var b = e.target.closest('button'); if (!b || !editing) return;
    if (b.dataset.c === 'line') { R.nameLine(); var on = !b.classList.contains('on'); b.classList.toggle('on', on); editing.style.borderBottomWidth = on ? '' : '0'; return; }
    var sel = window.getSelection();
    /* nothing selected: the button applies to the whole text */
    if (!sel.rangeCount || sel.isCollapsed || !editing.contains(sel.anchorNode)) { var rg = d.createRange(); rg.selectNodeContents(editing); sel.removeAllRanges(); sel.addRange(rg); }
    d.execCommand(b.dataset.c, false, null); push(editing); states();
  });
  fmt.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); }, true);
  function states() { fmt.querySelectorAll('[data-c]').forEach(function (b) { if (b.dataset.c === 'line' || b.dataset.c === 'removeFormat') return; var on = false; try { on = d.queryCommandState(b.dataset.c); } catch (err) {} b.classList.toggle('on', on); }); }
  d.addEventListener('selectionchange', function () { if (editing) states(); });
  function showFmt(el) {
    var ln = fmt.querySelector('.ln'); if (ln) ln.remove();
    if (el.dataset.t === 'hero_name') { var b = d.createElement('button'); b.className = 'ln' + (getComputedStyle(el).borderBottomWidth !== '0px' ? ' on' : ''); b.dataset.c = 'line'; b.title = 'The line under the name'; b.textContent = 'Line under'; fmt.appendChild(b); }
    var r = el.getBoundingClientRect(); fmt.style.cssText = 'display:flex;left:' + (r.left + window.scrollX) + 'px;top:' + Math.max(0, r.top + window.scrollY - 38) + 'px'; states();
  }
  var editing = null, before = '', beforeHTML = '';
  function clean(el) {
    var c = el.cloneNode(true);
    c.querySelectorAll('img[data-rge-orig]').forEach(function (i) { i.setAttribute('src', i.dataset.rgeOrig); });
    c.querySelectorAll('*').forEach(function (n) { Array.prototype.slice.call(n.attributes).forEach(function (at) { if (/^data-rge/.test(at.name)) n.removeAttribute(at.name); }); n.classList.remove('rge-t', 'rge-on', 'in'); if (n.getAttribute('class') === '') n.removeAttribute('class'); });
    return c.innerHTML.trim();
  }
  function inline(el) {   /* only bold, italic, underline and strikethrough are kept in a short text */
    var h = el.innerHTML.replace(/<(\/?)(strong|em|strike|del)\b[^>]*>/gi, function (m, c, t) { return '<' + c + ({ strong: 'b', em: 'i', strike: 's', del: 's' })[t.toLowerCase()] + '>'; })
      .replace(/<br\s*\/?>/gi, ' ').replace(/<(?!\/?(b|i|u|s)>)[^>]*>/gi, '').replace(/&nbsp;/g, ' ');
    var t = d.createElement('textarea'); t.innerHTML = h.replace(/<(\/?)(b|i|u|s)>/g, '\u0001$1$2\u0002');
    return t.value.replace(/\s+/g, ' ').trim().replace(/\u0001(\/?)(b|i|u|s)\u0002/g, '<$1$2>').replace(/<(b|i|u|s)><\/\1>/g, '');
  }
  function value(el) {
    if (el.dataset.t) return inline(el);
    if (el.tagName === 'H2' || el.parentNode.hasAttribute('data-rge-cv')) return el.textContent.replace(/\s+/g, ' ').trim();
    return clean(el);
  }
  function begin(el) {
    if (editing === el) return;
    if (editing) finish(true);
    editing = el; R.start();
    beforeHTML = el.innerHTML;
    if (el.dataset.t) el.innerHTML = R.rich(R.textOf(el.dataset.t));
    else if (el.classList.contains('kin')) el.textContent = el.getAttribute('aria-label') || el.textContent;
    el.classList.add('rge-on');
    var plain = el.tagName === 'H2' && !el.dataset.t || el.parentNode.hasAttribute('data-rge-cv');
    try { el.contentEditable = plain ? 'plaintext-only' : 'true'; } catch (err) { el.contentEditable = 'true'; }
    try { d.execCommand('styleWithCSS', false, false); } catch (err) {}
    before = value(el); el.focus();
    if (!plain) showFmt(el);
  }
  function push(el) {
    var v = value(el);
    if (el.dataset.t) R.setText(el.dataset.t, v);
    else if (el.parentNode.hasAttribute('data-rge-cv')) { var cv = el.parentNode.dataset.rgeCv.split(':'); R.setCV(cv[0], +cv[1], el.tagName === 'B' ? 'year' : 'text', v); }
    else { var sec = el.closest('[data-rge]'); if (sec) R.setField(+sec.dataset.rge, el.tagName === 'H2' ? 'heading' : 'body', v); }
  }
  function finish(save) {
    var el = editing; if (!el) return; editing = null;
    el.contentEditable = 'false'; el.classList.remove('rge-on'); fmt.style.display = 'none';
    if (!save) { el.innerHTML = beforeHTML; R.done(false); return; }
    var changed = value(el) !== before; if (changed) push(el);
    R.done(changed);
  }
  d.addEventListener('click', function (e) {
    if (e.target.closest && e.target.closest('.rge-fmt')) return;
    var t = e.target.closest && e.target.closest('.rge-t');
    if (editing && t === editing) return;
    if (editing && !e.target.closest('.rge-on')) finish(true);
    if (!t) return;
    e.preventDefault(); e.stopPropagation(); begin(t);
  }, true);
  d.addEventListener('input', function (e) { if (editing && editing.contains(e.target)) push(editing); });
  d.addEventListener('keydown', function (e) {
    if (!editing) return;
    if (e.key === 'Escape') { e.preventDefault(); finish(false); }
    else if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === 'x' || e.key === 'X')) { e.preventDefault(); d.execCommand('strikeThrough', false, null); push(editing); }
    else if ((e.ctrlKey || e.metaKey) && /^[biu]$/i.test(e.key) && (editing.tagName === 'H2' || editing.parentNode.hasAttribute('data-rge-cv'))) e.preventDefault();
    else if (e.key === 'Enter' && (editing.dataset.t || editing.tagName === 'H2' || editing.parentNode.hasAttribute('data-rge-cv'))) { e.preventDefault(); finish(true); }
  });
  d.addEventListener('paste', function (e) {
    if (!editing) return; e.preventDefault();
    var txt = (e.clipboardData || window.clipboardData).getData('text/plain'); d.execCommand('insertText', false, txt);
  });
  /* photos inside a text section: double-click to replace */
  d.querySelectorAll('[data-rge-type="text"] .prose img').forEach(function (img) {
    img.title = 'Double-click to replace this photo';
    img.addEventListener('dblclick', function (e) { e.preventDefault(); var sec = img.closest('[data-rge]'); R.photo(+sec.dataset.rge, img.dataset.rgeOrig || img.getAttribute('src')); });
  });
  window.addEventListener('pagehide', function () { if (editing) finish(true); });
})();
