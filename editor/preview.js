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
    if (h) { var t = d.getElementById(h); if (t) t.scrollIntoView(); } else if (y) window.scrollTo(0, y);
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

  if (!CTL) return;

  /* ---------- section controls ---------- */
  var css = d.createElement('style');
  css.textContent = [
    '.rge-box{position:absolute;pointer-events:none;outline:2px solid #3a83e6;outline-offset:-2px;z-index:2147483000;display:none}',
    '.rge-bar{position:absolute;display:none;gap:4px;z-index:2147483001;font:500 12px/1 system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif}',
    '.rge-bar button{background:#23272c;color:#fff;border:0;padding:7px 10px;border-radius:3px;cursor:pointer;font:inherit}',
    '.rge-bar button:hover{background:#3a83e6}',
    '.rge-add{position:absolute;display:none;z-index:2147483001;transform:translate(-50%,-50%);width:34px;height:34px;border-radius:50%;border:0;background:#3a83e6;color:#fff;font:400 24px/34px system-ui,sans-serif;cursor:pointer;box-shadow:0 2px 10px rgba(0,0,0,.3)}',
    '.rge-add:hover{transform:translate(-50%,-50%) scale(1.1)}',
    '[data-rge-hidden]{opacity:.35;position:relative}',
    '[data-rge-hidden]::after{content:"Hidden on the site";position:absolute;top:10px;left:10px;background:#23272c;color:#fff;font:500 12px system-ui,sans-serif;padding:5px 9px;border-radius:3px;z-index:5}',
    EDIT ? '.rge-t{cursor:text}.rge-t:hover{outline:1px dashed rgba(58,131,230,.8);outline-offset:3px}' : '',
    '.rge-on{outline:2px solid #3a83e6!important;outline-offset:3px;background:rgba(58,131,230,.06);cursor:text}'
  ].join('\n');
  d.head.appendChild(css);
  var box = d.createElement('div'); box.className = 'rge-box';
  var bar = d.createElement('div'); bar.className = 'rge-bar';
  var add = d.createElement('button'); add.className = 'rge-add'; add.type = 'button'; add.title = 'Add a section here'; add.textContent = '+';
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
    bar.innerHTML = '<button data-a="edit">' + (t === 'banner' ? 'Edit banner' : 'Edit') + '</button>' +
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

  if (!EDIT) return;

  /* ---------- typing straight on the page ---------- */
  function editable(el) {
    if (el.closest('a,button,label,summary,select,input,textarea,.rge-bar,#rg-chat,.rg-chat,[hidden]')) return null;
    return el;
  }
  d.querySelectorAll('[data-t]').forEach(function (el) { if (editable(el) && el.dataset.t) el.classList.add('rge-t'); });
  d.querySelectorAll('[data-rge-type="text"] .prose, [data-rge-type="text"] .title h2').forEach(function (el) { el.classList.add('rge-t'); });
  var editing = null, before = '', beforeHTML = '';
  function clean(el) {
    var c = el.cloneNode(true);
    c.querySelectorAll('img[data-rge-orig]').forEach(function (i) { i.setAttribute('src', i.dataset.rgeOrig); });
    c.querySelectorAll('*').forEach(function (n) { Array.prototype.slice.call(n.attributes).forEach(function (at) { if (/^data-rge/.test(at.name)) n.removeAttribute(at.name); }); n.classList.remove('rge-t', 'rge-on', 'in'); if (n.getAttribute('class') === '') n.removeAttribute('class'); });
    return c.innerHTML.trim();
  }
  function value(el) { return el.dataset.t || el.tagName === 'H2' ? el.textContent.replace(/\s+/g, ' ').trim() : clean(el); }
  function begin(el) {
    if (editing === el) return;
    if (editing) finish(true);
    editing = el; R.start();
    if (el.classList.contains('kin')) { el.textContent = el.getAttribute('aria-label') || el.textContent; }
    el.classList.add('rge-on');
    var plain = !!el.dataset.t || el.tagName === 'H2';
    try { el.contentEditable = plain ? 'plaintext-only' : 'true'; } catch (err) { el.contentEditable = 'true'; }
    before = value(el); beforeHTML = el.innerHTML; el.focus();
  }
  function push(el) {
    var v = value(el);
    if (el.dataset.t) R.setText(el.dataset.t, v);
    else { var sec = el.closest('[data-rge]'); if (sec) R.setField(+sec.dataset.rge, el.tagName === 'H2' ? 'heading' : 'body', v); }
  }
  function finish(save) {
    var el = editing; if (!el) return; editing = null;
    el.contentEditable = 'false'; el.classList.remove('rge-on');
    if (!save) { el.innerHTML = beforeHTML; R.done(false); return; }
    var changed = value(el) !== before; if (changed) push(el);
    R.done(changed);
  }
  d.addEventListener('click', function (e) {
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
    else if (e.key === 'Enter' && (editing.dataset.t || editing.tagName === 'H2')) { e.preventDefault(); finish(true); }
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
