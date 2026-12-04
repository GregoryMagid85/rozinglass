
const AGENT = 'agent_4701m8ecy9vvef6ajvhg18gvmvgx';
const SDK = 'https://cdn.jsdelivr.net/npm/@elevenlabs/client@1.38.0/+esm';
const T = {
  en: { title: "Olga's assistant", hi: "Hi, welcome to Rozin Glass! Ask me anything, in any language, or tap a question:", ph: "Type a message…",
    q: ["Do you make custom orders?", "How much do pieces cost?", "Can I visit the studio?", "Who is Olga Rozin?", "How do I care for glass?", "Tell me when new pieces are ready", "I'd like to leave a message for Olga"],
    vhi: "Hi! I'm listening. How can I help?", listen: "Listening… speak now (tap the voice button again to stop)", vbtn: "Talk by voice with Olga's assistant", speak: "Speaking…", conn: "Connecting…",
    sorry: "Sorry, the assistant is resting right now. Please use the phone or email icons at the top of the page.", err: "Connection problem. Please try again.", mic: "Please allow the microphone to talk by voice.", tr: "Show the whole website in English", orig: "Show the original website", code: "EN", name: "English", ex_t: "Before you go…", ex_p: "Every piece is one of a kind and sells once. Get first pick of Olga's new pieces before they go online, or ask about one made just for you.", ex_voice: "Talk with Olga's voice", ex_chat: "Get first pick of new pieces", ex_new: "I'd like first pick of new pieces before they go online", ex_cb: "Have Olga call me back", ex_cb_ph: "Your phone number", ex_cb_send: "Call me back", ex_cb_ok: "Thank you! Olga will call you back soon.", ex_cb_bad: "Please write a phone number.", ex_cart_t: "Need help with your order?", ex_cart_p: "Olga can answer any question about a piece, shipping or payment, or call you back to finish the order together.", ex_call: "Call Olga now", ex_no: "No thanks", cbmsg: "I would like Olga to call me back.", vid: "Watch Olga at work", vidtxt: "Every piece is blown and shaped by hand in Olga's studio in Ramat Gan. Would you like something made just for you?" },
  he: { title: "העוזרת של אולגה", hi: "שלום, ברוכים הבאים לרוזין גלאס! אפשר לשאול אותי כל דבר, בכל שפה, או ללחוץ על שאלה:", ph: "כתבו הודעה…",
    q: ["האם את מקבלת הזמנות אישיות?", "כמה עולות העבודות?", "אפשר לבקר בסטודיו?", "מי זו אולגה רוזין?", "איך מטפלים בזכוכית?", "עדכנו אותי כשיש עבודות חדשות", "אני רוצה להשאיר הודעה לאולגה"],
    vhi: "שלום! אני מקשיבה. במה אפשר לעזור?", listen: "מקשיבה… דברו עכשיו (לחצו שוב על כפתור הקול כדי לסיים)", vbtn: "לדבר בקול עם העוזרת של אולגה", speak: "מדברת…", conn: "מתחבר…",
    sorry: "מצטערים, העוזרת לא זמינה כרגע. אפשר ליצור קשר דרך הטלפון או המייל בראש העמוד.", err: "בעיית חיבור. נסו שוב.", mic: "יש לאשר את המיקרופון כדי לדבר.", tr: "לתרגם את כל האתר לעברית", orig: "להציג את האתר המקורי", code: "עב", name: "Hebrew", ex_t: "רגע לפני שהולכים…", ex_p: "כל עבודה היא יחידה במינה ונמכרת פעם אחת. קבלו זכות ראשונים על העבודות החדשות של אולגה לפני שהן עולות לאתר, או שאלו על עבודה שתיווצר במיוחד בשבילכם.", ex_voice: "לדבר בקול של אולגה", ex_chat: "זכות ראשונים על עבודות חדשות", ex_new: "אשמח לקבל זכות ראשונים על עבודות חדשות לפני שהן עולות לאתר", ex_cb: "שאולגה תחזור אליי", ex_cb_ph: "מספר הטלפון שלך", ex_cb_send: "שתחזור אליי", ex_cb_ok: "תודה! אולגה תחזור אליך בקרוב.", ex_cb_bad: "נא לכתוב מספר טלפון.", ex_cart_t: "צריכים עזרה עם ההזמנה?", ex_cart_p: "אולגה תענה על כל שאלה על עבודה, משלוח או תשלום, או תחזור אליכם כדי להשלים את ההזמנה יחד.", ex_call: "להתקשר לאולגה עכשיו", ex_no: "לא תודה", cbmsg: "אשמח שאולגה תחזור אליי בטלפון.", vid: "לראות את אולגה בעבודה", vidtxt: "כל עבודה נופחת ומעוצבת ביד בסטודיו של אולגה ברמת גן. רוצים שתכין משהו במיוחד בשבילכם?" },
  ru: { title: "Помощница Ольги", hi: "Здравствуйте, добро пожаловать в Rozin Glass! Спросите что угодно на любом языке или нажмите на вопрос:", ph: "Напишите сообщение…",
    q: ["Вы делаете изделия на заказ?", "Сколько стоят работы?", "Можно посетить студию?", "Кто такая Ольга Розин?", "Как ухаживать за стеклом?", "Сообщите мне о новых работах", "Хочу оставить сообщение Ольге"],
    vhi: "Здравствуйте! Я слушаю. Чем могу помочь?", listen: "Слушаю… говорите (нажмите на кнопку голоса ещё раз, чтобы завершить)", vbtn: "Поговорить голосом с помощницей Ольги", speak: "Говорю…", conn: "Подключение…",
    sorry: "Извините, помощница сейчас недоступна. Свяжитесь через телефон или почту вверху страницы.", err: "Проблема со связью. Попробуйте ещё раз.", mic: "Разрешите доступ к микрофону, чтобы говорить.", tr: "Перевести весь сайт на русский", orig: "Показать сайт без перевода", code: "RU", name: "Russian", ex_t: "Прежде чем уйти…", ex_p: "Каждая работа уникальна и продаётся один раз. Узнайте о новых работах Ольги первыми, ещё до появления на сайте, или спросите о работе, сделанной специально для вас.", ex_voice: "Поговорить голосом Ольги", ex_chat: "Первым узнать о новых работах", ex_new: "Хочу первым узнавать о новых работах, ещё до появления на сайте", ex_cb: "Попросить Ольгу перезвонить", ex_cb_ph: "Ваш номер телефона", ex_cb_send: "Перезвоните мне", ex_cb_ok: "Спасибо! Ольга скоро вам перезвонит.", ex_cb_bad: "Пожалуйста, напишите номер телефона.", ex_cart_t: "Нужна помощь с заказом?", ex_cart_p: "Ольга ответит на любой вопрос о работе, доставке или оплате или перезвонит, чтобы вместе оформить заказ.", ex_call: "Позвонить Ольге сейчас", ex_no: "Нет, спасибо", cbmsg: "Я бы хотел(а), чтобы Ольга мне перезвонила.", vid: "Посмотреть, как работает Ольга", vidtxt: "Каждое изделие выдувается и формируется вручную в студии Ольги в Рамат-Гане. Хотите, чтобы она сделала что-то специально для вас?" }
};
function detectLang() {
  const langs = (navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || 'en']).map(x => String(x).slice(0, 2).toLowerCase());
  const phone = langs[0] === 'iw' ? 'he' : langs[0];
  if (phone === 'he' || phone === 'ru') return phone;
  let tz = ''; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) {}
  const ruZones = /^(Europe\/(Moscow|Minsk|Kaliningrad|Samara|Volgograd|Kirov|Ulyanovsk|Saratov|Astrakhan|Simferopol)|Asia\/(Yekaterinburg|Omsk|Novosibirsk|Barnaul|Tomsk|Novokuznetsk|Krasnoyarsk|Irkutsk|Chita|Yakutsk|Khandyga|Vladivostok|Ust-Nera|Magadan|Sakhalin|Srednekolymsk|Kamchatka|Anadyr|Almaty|Qostanay|Bishkek|Tashkent|Dushanbe|Ashgabat))$/;
  if (ruZones.test(tz)) return 'ru';
  return 'en';
}
/* the words in the chat can be changed in the editor (Settings → Chat assistant → Words in the chat) */
(function () {
  const X = window.RG_T || {};
  for (const l of Object.keys(T)) {
    const x = X[l] || {}, q = [];
    for (const k of Object.keys(x)) { if (!/^ch_/.test(k) || !String(x[k] || '').trim()) continue; const n = /^ch_q(\d+)$/.exec(k); const v = String(x[k]).replace(/<\/?(b|i|u|s)>/g, ''); if (n) q[+n[1] - 1] = v; else T[l][k.slice(3)] = v; }
    if (q.filter(Boolean).length) T[l].q = q.filter(Boolean);
  }
})();
let DEFAULT_LANG = (window.RG_LANG && T[window.RG_LANG]) ? window.RG_LANG : detectLang();
let LANG = DEFAULT_LANG;
let t = T[LANG];
const LIMIT = /quota|credit|limit|exceed|insufficient|payment|billing|balance|429|402/i;
const $ = (id) => document.getElementById(id);
const panel = $('rg-panel'), msgs = $('rg-msgs'), chips = $('rg-chips'), input = $('rg-in'), status = $('rg-status'), mic = $('rg-mic');
/* the voice button: an icon chosen in the editor (Chat assistant > Voice button), in the site's colour, dark or light */
const VICONS = {
  wave: '<line class="b b1" x1="4" y1="10" x2="4" y2="14"/><line class="b b2" x1="8" y1="6" x2="8" y2="18"/><line class="b b3" x1="12" y1="3" x2="12" y2="21"/><line class="b b4" x1="16" y1="6" x2="16" y2="18"/><line class="b b5" x1="20" y1="10" x2="20" y2="14"/>',
  orb: '<circle class="r1" cx="12" cy="12" r="9" stroke-opacity=".35"/><circle class="r2" cx="12" cy="12" r="6" stroke-opacity=".65"/><circle cx="12" cy="12" r="3" fill="currentColor" stroke="none"/>',
  sparkle: '<line class="b b1" x1="4" y1="10" x2="4" y2="14"/><line class="b b2" x1="8" y1="6" x2="8" y2="18"/><line class="b b3" x1="12" y1="8" x2="12" y2="16"/><path d="M18 4l1 2.5 2.5 1-2.5 1L18 11l-1-2.5-2.5-1 2.5-1z" fill="currentColor" stroke="none"/>',
  micbubble: '<path d="M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8v.5z"/><rect x="10.5" y="7" width="3" height="6" rx="1.5"/><path d="M8.5 11a3.5 3.5 0 0 0 7 0"/>',
  headset: '<path d="M3 18v-6a9 9 0 0 1 18 0v6"/><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z"/>',
  speaker: '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path class="w1" d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path class="w2" d="M19.07 4.93a10 10 0 0 1 0 14.14"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>'
};
{ const ui = (window.RG && window.RG.chat_ui) || {}, k = VICONS[ui.icon] ? ui.icon : 'wave';
  mic.innerHTML = '<svg class="rg-vi rg-vi-' + k + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + VICONS[k] + '</svg>';
  mic.dataset.tone = ['theme', 'dark', 'light'].includes(ui.color) ? ui.color : 'theme'; }

let Conversation = null, conv = null, mode = null, connecting = null, typing = null, voiceBusy = false, unmuteTimer = null, agentSpeaking = false;
const sessions = new Set();
const history = [];
const VB = window.RG_VOICE_BUDGET;
const voiceLimits = {
  en: { available: 'Voice availability is limited. You can also type your message.', test: n => 'Tester voice time left: ' + n + ' sec. You can continue in writing.' },
  he: { available: 'הזמינות של הצ׳אט הקולי מוגבלת. אפשר גם לכתוב הודעה.', test: n => 'נותרו ' + n + ' שניות של קול לבדיקה. אפשר להמשיך בכתב.' },
  ru: { available: 'Голосовой чат доступен с ограничениями. Можно также написать сообщение.', test: n => 'Осталось ' + n + ' сек. голосового теста. Можно продолжить письменно.' }
};
function showVoiceLimit() {
  const notice = $('rg-voice-limit');
  if (notice) notice.textContent = VB ? voiceLimits[LANG].test(Math.max(0, VB.left)) : voiceLimits[LANG].available;
}

function esc(s) { return s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
function linkify(s) {
  return esc(s)
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>')
    .replace(/(^|[\s(])(https?:\/\/[^\s<)]+)/g, '$1<a href="$2" target="_blank" rel="noopener">$2</a>')
    .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
}
function bubble(who, text) {
  const d = document.createElement('div');
  d.className = 'rg-b ' + (who === 'me' ? 'rg-me' : 'rg-ai');
  d.innerHTML = linkify(text);
  msgs.appendChild(d); msgs.scrollTop = msgs.scrollHeight;
  return d;
}
/* the voice's stage directions ([warm], [happy], [apologetic]…) shape how it sounds; they are not shown as text */
function clean(t) { return String(t || '').replace(/\s*\[(?:[a-z][a-z' -]{1,30})\]\s*/gi, ' ').replace(/ {2,}/g, ' ').trim(); }
/* Hebrew has gendered second-person forms. Until the visitor identifies themselves, keep common AI phrases impersonal. */
function neutralVisitor(t, l) {
  if (l !== 'he') return t;
  return String(t).replace(/אתה צודק|את צודקת/g, 'נכון')
    .replace(/אתה יכול|את יכולה|תוכל|תוכלי/g, 'אפשר')
    .replace(/אתה מוזמן|את מוזמנת/g, 'אפשר')
    .replace(/אם אתה|אם את/g, 'אם')
    .replace(/אתה רוצה|את רוצה|תרצה|תרצי/g, 'מתאים לך')
    .replace(/אתה יודע|את יודעת/g, 'אפשר לדעת');
}
function add(who, text) { if (who === 'ai') text = neutralVisitor(clean(text), LANG); history.push({ who, text }); stopTyping(); const d = bubble(who, text); d.classList.add('rg-msg'); d._orig = text; saveHist(); return d; }
/* ---------- the conversation follows the chosen language: earlier messages are translated too ---------- */
const trCache = {};
async function gtx(text, to) {
  const key = to + '|' + text;
  if (trCache[key]) return trCache[key];
  const r = await fetch('https://translate.googleapis.com/translate_a/single?client=gtx&dt=t&sl=auto&tl=' + (to === 'he' ? 'iw' : to) + '&q=' + encodeURIComponent(text));
  const j = await r.json();
  const out = { text: (j[0] || []).map(x => x && x[0] ? x[0] : '').join(''), src: String(j[2] || '').replace('iw', 'he') };
  trCache[key] = out; return out;
}
/* the assistant is a woman: machine translation of her earlier messages often comes out masculine in Russian and Hebrew
   ("я понял", "אני שמח"), so her own words are put back in the feminine. Visitors' messages are never changed. */
function fem(t, l) {
  if (l === 'ru') {
    return t
      .replace(/(^|[^А-Яа-яЁё])(помощник)(ом|а|у|е)?(?=[^А-Яа-яЁё]|$)/g, (m, a, w, e) => a + 'помощниц' + ({ 'ом': 'ей', 'а': 'ы', 'у': 'е', 'е': 'е' }[e] || 'а'))
      .replace(/(^|[^А-Яа-яЁё])([Яя])(\s+(?:бы|уже|не|тоже|так|вам|вас))?\s+(смог|помог|мог|пришёл|нашёл|шёл|принёс|отнёс)(?=[^А-Яа-яЁё]|$)/g,
        (m, a, ya, mid, w) => a + ya + (mid || '') + ' ' + ({ 'смог': 'смогла', 'помог': 'помогла', 'мог': 'могла', 'пришёл': 'пришла', 'нашёл': 'нашла', 'шёл': 'шла', 'принёс': 'принесла', 'отнёс': 'отнесла' }[w]))
      .replace(/(^|[^А-Яа-яЁё])([Яя])(\s+(?:бы|уже|не|тоже|очень|так|вас|вам|его|её|ее|это|сейчас|сразу|с радостью)){0,3}\s+([а-яё]+?)(л)(ся|сь)?(?=[^А-Яа-яЁё]|$)/g,
        (m, a, ya, mid, stem, l2, refl) => a + ya + (mid || '') + ' ' + stem + 'ла' + (refl ? 'сь' : ''))
      .replace(/(^|[^А-Яа-яЁё])([Яя])(\s+(?:бы|уже|не|тоже|очень|так|буду|всегда))?\s+(рад|готов|уверен|должен|согласен|благодарен|счастлив|обязан|свободен|занят)(?=[^А-Яа-яЁё]|$)/g,
        (m, a, ya, mid, w) => a + ya + (mid || '') + ' ' + ({ 'должен': 'должна', 'согласен': 'согласна', 'благодарен': 'благодарна', 'свободен': 'свободна', 'занят': 'занята' }[w] || w + 'а'))
      .replace(/(^|[^А-Яа-яЁё])(Рад|Готов)(\s+(?:помочь|ответить|рассказать|подсказать|вас))/g, (m, a, w, rest) => a + w + 'а' + rest);
  }
  if (l === 'he') {
    const W = { 'עוזר': 'עוזרת', 'שמח': 'שמחה', 'מקשיב': 'מקשיבה', 'יכול': 'יכולה', 'מוכן': 'מוכנה', 'צריך': 'צריכה', 'יודע': 'יודעת', 'מבין': 'מבינה', 'בטוח': 'בטוחה', 'מעביר': 'מעבירה', 'שולח': 'שולחת', 'ממליץ': 'ממליצה', 'מצטער': 'מצטערת', 'זמין': 'זמינה', 'כאן': 'כאן', 'רוצה': 'רוצה', 'אוהב': 'אוהבת', 'חושב': 'חושבת', 'מציע': 'מציעה', 'עונה': 'עונה', 'נציג': 'נציגה' };
    return t.replace(/(^|[^֐-׿])(אני)(\s+(?:לא|גם|מאוד|כבר|תמיד|פשוט|רק))?\s+([֐-׿]+)/g, (m, a, ani, mid, w) => a + ani + (mid || '') + ' ' + (W[w] || w))
      .replace(/(^|[^֐-׿])(ה?עוזר)(\s+(?:של|הדיגיטלי|האישי|הווירטואלי))/g, (m, a, w, rest) => a + w + 'ת' + rest.replace('הדיגיטלי', 'הדיגיטלית').replace('האישי', 'האישית').replace('הווירטואלי', 'הווירטואלית'))
      .replace(/(^|[^֐-׿])(אשמח|אעזור|אעביר)/g, '$1$2');
  }
  return t;
}
async function trBubble(d, l) {
  if (!d._orig) return;
  d._want = l;
  if (d._src === l) { d.innerHTML = linkify(d._orig); return; }
  try {
    const o = await gtx(d._orig, l);
    d._src = o.src;
    if (d._want !== l) return;
    d.innerHTML = linkify(o.src === l || !o.text ? d._orig : (d.classList.contains('rg-ai') ? fem(neutralVisitor(o.text, l), l) : o.text));
  } catch (e) { /* no translation available: keep the original words */ }
}
function translateChat(l) { msgs.querySelectorAll('.rg-msg').forEach(d => trBubble(d, l)); }
function saveHist() { try { sessionStorage.setItem('rg-chat-hist', JSON.stringify(history.slice(-40))); } catch (e) {} }
function startTyping() { stopTyping(); typing = bubble('ai', '…'); typing.classList.add('rg-typing'); }
function stopTyping() { if (typing) { typing.remove(); typing = null; } }
const ICON = { mic: 'M12 14a3 3 0 0 0 3-3V5a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.92V21h2v-3.08A7 7 0 0 0 19 11h-2z', speaker: 'M3 9v6h4l5 5V4L7 9H3zm13.5 3A4.5 4.5 0 0 0 14 7.97v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z', dots: 'M6 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm6 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm6 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4z' };
function setStatus(s, icon) {
  status.innerHTML = '';
  if (s && icon) { const ns = 'http://www.w3.org/2000/svg', sv = document.createElementNS(ns, 'svg'), pa = document.createElementNS(ns, 'path'); sv.setAttribute('viewBox', '0 0 24 24'); sv.setAttribute('class', 'rg-i'); pa.setAttribute('d', ICON[icon]); sv.appendChild(pa); status.appendChild(sv); }
  if (s) { const sp = document.createElement('span'); sp.textContent = s; status.appendChild(sp); }
  status.style.padding = s ? '4px 16px' : '0 16px';
}
function fail(e) { stopTyping(); const s = String((e && (e.message || e.reason)) || e || ''); setStatus(LIMIT.test(s) ? t.sorry : t.err); }

function gcode(l) { return l === 'he' ? 'iw' : l; }
function siteLang() { let ck = ''; try { ck = document.cookie; } catch (e) {} const m = ck.match(/(?:^|;\s*)googtrans=\/[^/]*\/([^;]+)/); return m ? decodeURIComponent(m[1]) : ''; }
function setGT(v) {
  const host = location.hostname, base = host.replace(/^www\./, '');
  const exp = v ? '' : ';expires=Thu, 01 Jan 1970 00:00:00 GMT';
  const val = v ? '/auto/' + v : '';
  try {
    document.cookie = 'googtrans=' + val + ';path=/' + exp;
    document.cookie = 'googtrans=' + val + ';path=/;domain=' + host + exp;
    document.cookie = 'googtrans=' + val + ';path=/;domain=.' + base + exp;
  } catch (e) {}
}
function loadGT() {
  if (window.__rgGT) return; window.__rgGT = true;
  window.rgGTInit = () => { try { new google.translate.TranslateElement({ pageLanguage: 'en', autoDisplay: false }, 'rg-gt'); } catch (e) {} };
  const sc = document.createElement('script'); sc.src = 'https://translate.google.com/translate_a/element.js?cb=rgGTInit'; sc.async = true; document.head.appendChild(sc);
}
if (siteLang()) setGT(''); /* the site has its own translations now; clear any old Google Translate setting */
const hiEl = bubble('ai', t.hi);
msgs.appendChild(chips);
const menu = $('rg-menu');
function applyLang(l) {
  LANG = l; t = T[l];
  panel.dir = l === 'he' ? 'rtl' : 'ltr';
  $('rg-title').textContent = t.title;
  $('rg-code').textContent = t.code;
  input.placeholder = t.ph;
  mic.setAttribute('aria-label', t.vbtn); mic.title = t.vbtn;
  showVoiceLimit();
  hiEl.textContent = t.hi;
  chips.innerHTML = '';
  { const v = document.createElement('button'); v.type = 'button'; v.className = 'vid'; v.innerHTML = '<svg class="rg-i" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>'; const sp = document.createElement('span'); sp.textContent = t.vid; v.appendChild(sp); v.onclick = () => showVideo(); chips.appendChild(v); }
  t.q.forEach(q => { const b = document.createElement('button'); b.type = 'button'; b.textContent = q; b.onclick = () => send(q); chips.appendChild(b); });
  const tr = $('rg-tr'), orig = $('rg-orig'), cur = document.documentElement.lang || 'en';
  tr.querySelector('span').textContent = t.tr; orig.querySelector('span').textContent = t.orig;
  tr.style.display = 'none';   /* the site always follows the chat now */
  orig.style.display = 'none';
  menu.querySelector('hr').style.display = (tr.style.display === 'none' && orig.style.display === 'none') ? 'none' : 'block';
  translateChat(l);
  if (conv) { try { conv.sendContextualUpdate('The visitor chose ' + t.name + '. From now on always answer in ' + t.name + '.'); } catch (e) {} }
}
/* bring back the conversation after the visitor moved to another page or language */
try {
  /* the conversation is carried over only when the visitor moves to another page or language of the site;
     a refresh, a new visit or the Back button starts a clean chat */
  const carry = sessionStorage.getItem('rg-chat-carry') === '1';
  sessionStorage.removeItem('rg-chat-carry');
  const nav = (performance.getEntriesByType && performance.getEntriesByType('navigation')[0] || {}).type;
  if (!carry || nav === 'reload' || nav === 'back_forward') { sessionStorage.removeItem('rg-chat-hist'); sessionStorage.removeItem('rg-chat-open'); }
  const old = JSON.parse(sessionStorage.getItem('rg-chat-hist') || '[]');
  old.forEach(x => { if (x && x.text) { const text = x.who === 'ai' ? neutralVisitor(x.text, LANG) : x.text; history.push({ ...x, text }); const d = bubble(x.who, text); d.classList.add('rg-msg'); d._orig = text; } });
  if (old.length) msgs.appendChild(chips);
} catch (e) {}
applyLang(LANG);
let wasOpen = null;
new MutationObserver(() => { const o = panel.classList.contains('open'); if (o === wasOpen) return; wasOpen = o; try { sessionStorage.setItem('rg-chat-open', o ? '1' : ''); } catch (e) {} }).observe(panel, { attributes: true, attributeFilter: ['class'] });
$('rg-lang').onclick = (e) => { e.stopPropagation(); menu.classList.toggle('open'); };
/* choosing a language in the chat switches the whole site with it */
menu.querySelectorAll('button[data-l]').forEach(b => b.onclick = () => { menu.classList.remove('open'); if (window.rgSiteLang) window.rgSiteLang(b.dataset.l); else applyLang(b.dataset.l); });
$('rg-tr').onclick = () => { menu.classList.remove('open'); if (window.rgSiteLang) window.rgSiteLang(LANG); };
$('rg-orig').onclick = () => { menu.classList.remove('open'); if (window.rgSiteLang) window.rgSiteLang('en'); };
panel.addEventListener('click', (e) => { if (!menu.contains(e.target) && !$('rg-lang').contains(e.target)) menu.classList.remove('open'); });
const VID = 'https://www.youtube-nocookie.com/embed/Et8KFwQmsZY?rel=0&playsinline=1&modestbranding=1';
/* a YouTube link in any form, or a video uploaded to the site */
function vidOf(v) {
  if (typeof v !== 'string') v = '';   /* a click passes an event, not a video */
  v = String(v || (window.RG && window.RG.video) || '').trim(); if (!v) return { yt: VID };
  const m = /(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/))([\w-]{11})/.exec(v);
  if (m) return { yt: 'https://www.youtube-nocookie.com/embed/' + m[1] + '?rel=0&playsinline=1&modestbranding=1' };
  if (/\.(mp4|webm|mov)(\?|$)/i.test(v)) return { file: v.replace(/^\/+/, '') };
  return { yt: VID };
}
function showVideo(which) {
  if (mode === 'voice') { endAll(); setStatus(''); }
  /* only one video at a time: an earlier one (from the chat or from a link on the page) is stopped and removed */
  msgs.querySelectorAll('.rg-vid').forEach(o => { o.querySelectorAll('video').forEach(v => { try { v.pause(); } catch (e) {} }); o.remove(); });
  add('me', t.vid);
  const w = document.createElement('div'); w.className = 'rg-vid';
  /* no video named: the list from the editor (holiday / chosen / random), then the main chat video */
  const CL = (window.RG && window.RG.videos && window.RG.videos.chat) || {};
  const list = (typeof which === 'string' && which.trim()) ? [which] : ((window.rgPickVideo && window.rgPickVideo('chat', false, (window.RG && window.RG.video) || '')) || [(window.RG && window.RG.video) || '']);
  if (!(window.RG && window.RG.video) && list[list.length - 1] !== '') list.push('');   // last of all, the usual chat video
  const src = vidOf(list[0]);
  if (src.file) {
    const v = document.createElement('video'); v.src = src.file;
    let k = 0; v.onerror = () => { if (window.rgProblem) window.rgProblem('video', 'Chat video did not play: ' + (list[k] || '')); while (++k < list.length) { const n = vidOf(list[k]); if (n.file) { v.src = n.file; return; } } }; v.controls = true; v.autoplay = true; v.playsInline = true; if (CL.m && CL.m !== 'main' && CL.snd === 0) v.muted = true; v.style.cssText = 'width:100%;height:100%;object-fit:cover;display:block;background:#000;border-radius:8px';
    w.appendChild(v);
  } else {
    const f = document.createElement('iframe'); f.src = src.yt + '&autoplay=1'; f.dataset.s = src.yt; f.title = 'Olga Rozin glass';
    f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen'; f.setAttribute('allowfullscreen', ''); f.loading = 'lazy';
    w.appendChild(f);
  }
  msgs.appendChild(w);
  add('ai', t.vidtxt);
  setTimeout(() => { msgs.scrollTop = msgs.scrollHeight; }, 50);
  if (conv) { try { conv.sendContextualUpdate('The visitor just watched the video in the chat.' + ((window.RG_T && window.RG_T.en && window.RG_T.en.ch_vid_desc) ? ' What the video shows: ' + window.RG_T.en.ch_vid_desc : '')); } catch (e) {} }
}
function langNote() {
  const limit = VB ? 'This tester has ' + Math.max(0, VB.left) + ' seconds of voice time left at the start of this exchange. The timer shown in the interface is the up-to-date source.' : 'Voice availability can be limited.';
  return 'The visitor\'s chosen language is ' + t.name + '. Answer in ' + t.name + ' unless they write in another language. ' + limit + ' Never say the voice chat is unlimited. Tell the visitor they can switch to written chat. IMPORTANT: do not guess the visitor\'s gender, age, surname, or form of address from their voice, name, language, or anything else. Until the visitor explicitly tells you their preferred name or form of address, use gender-neutral greetings and wording. In Hebrew specifically, do not use אתה, את, אתה צודק, את צודקת, אתה יכול, or את יכולה for the visitor; rewrite those sentences impersonally, such as נכון, אפשר, or מתאים לך. Do not use gendered Russian forms for the visitor. Olga is a woman, so use feminine grammar only when referring to Olga or to yourself as Olga\'s female assistant.';
}

async function lib() { if (!Conversation) Conversation = (await import(SDK)).Conversation; return Conversation; }
function onMessage(m) {
  const role = m.source || m.role, text = (m.message || m.text || '').trim();
  if (!text) return;
  if (role === 'user') { if (mode === 'voice') add('me', text); }
  else add('ai', text);
}
function onDisconnect(c) { return () => { sessions.delete(c); if (conv === c || !conv) { conv = null; mode = null; mic.classList.remove('on'); if (status.textContent !== t.sorry) setStatus(''); } }; }
function onError(e) { const s = String((e && e.message) || e); if (window.rgProblem) window.rgProblem('chat', 'Chat assistant: ' + s.slice(0, 200)); if (LIMIT.test(s)) setStatus(t.sorry); }
function priorContext(skipLast) {
  const h = history.slice(0, skipLast ? -1 : undefined).slice(-12);
  return h.length ? 'Earlier in this chat:\n' + h.map(x => (x.who === 'me' ? 'Visitor: ' : 'Assistant: ') + x.text).join('\n') : '';
}
async function ensureText() {
  if (conv && mode === 'text') return conv;
  if (connecting) return connecting;
  connecting = (async () => {
    const C = await lib();
    let c;
    c = await C.startSession({
      agentId: AGENT, connectionType: 'websocket', textOnly: true,
      overrides: { conversation: { textOnly: true }, agent: { firstMessage: '', language: LANG } },
      onMessage, onError, onDisconnect: () => onDisconnect(c)()
    });
    sessions.add(c);
    if (!panel.classList.contains('open')) { endAll(); throw new Error('closed'); }
    conv = c; mode = 'text';
    const ctx = priorContext(true);
    c.sendContextualUpdate(langNote() + (ctx ? '\n' + ctx : ''));
    return c;
  })();
  try { return await connecting; } finally { connecting = null; }
}
async function send(text) {
  text = (text || '').trim(); if (!text) return;
  setStatus('');
  if (voiceBusy) return;
  if (mode === 'voice' && conv) { add('me', text); conv.sendUserMessage(text); return; }
  add('me', text); startTyping();
  try { const c = await ensureText(); c.sendUserMessage(text); }
  catch (e) { fail(e); }
}
async function endAll() {
  clearTimeout(unmuteTimer); panel.classList.remove('rg-voice', 'rg-listen'); panel.style.setProperty('--rg-v', 0);
  vbStop();
  const list = Array.from(sessions); sessions.clear();
  conv = null; mode = null; mic.classList.remove('on');
  for (const c of list) { try { await c.endSession(); } catch (e) {} }
}
/* tester view only: voice time is limited by the admin (window.RG_VOICE_BUDGET = { left: seconds, msg }); the public site has no budget */
let vbT = null;
const vbStop = () => { clearInterval(vbT); vbT = null; };
async function toggleVoice() {
  if (voiceBusy) return;
  if (mode === 'voice') { await endAll(); setStatus(''); return; }
  if (VB && VB.left <= 0) { setStatus(VB.msg || 'The voice test time is used up.'); return; }
  voiceBusy = true; agentSpeaking = false;
  try {
    try { const s = await navigator.mediaDevices.getUserMedia({ audio: true }); s.getTracks().forEach(tr => tr.stop()); }
    catch (e) { setStatus(t.mic); return; }
    await endAll();
    setStatus(t.conn, 'dots'); mic.classList.add('on'); panel.classList.add('rg-voice');
    const C = await lib();
    let c;
    c = await C.startSession({
      agentId: AGENT,
      overrides: { agent: { firstMessage: history.length > 1 ? '' : t.vhi, language: LANG } },
      onMessage, onError, onDisconnect: () => onDisconnect(c)(),
      onModeChange: (m) => {
        const speaking = (m && m.mode) === 'speaking'; agentSpeaking = speaking;
        if (mode === 'voice') setStatus(speaking ? t.speak : t.listen, speaking ? 'speaker' : 'mic');
        clearTimeout(unmuteTimer);
        if (speaking) { try { c && c.setMicMuted(true); } catch (e) {} }
        else { unmuteTimer = setTimeout(() => { try { if (c && sessions.has(c)) c.setMicMuted(false); } catch (e) {} }, 400); }
      }
    });
    sessions.add(c);
    if (agentSpeaking) { try { c.setMicMuted(true); } catch (e) {} }
    if (!panel.classList.contains('open')) { await endAll(); return; }
    conv = c; mode = 'voice'; if (!agentSpeaking) setStatus(t.listen, 'mic');
    if (VB) { vbStop(); vbT = setInterval(() => { if (mode !== 'voice') return vbStop(); VB.left--; showVoiceLimit(); try { parent.postMessage({ rgVoiceSec: 1 }, '*'); } catch (e) {}
      if (VB.left <= 0) { vbStop(); endAll().then(() => setStatus(VB.msg || 'The voice test time is used up.')); } }, 1000); }
    panel.classList.add('rg-voice');
    const tick = () => {
      if (conv !== c || mode !== 'voice') { panel.classList.remove('rg-voice', 'rg-listen'); panel.style.setProperty('--rg-v', 0); return; }
      let v = 0; try { if (agentSpeaking) v = Math.min(1, (c.getOutputVolume() || 0) * 2.2); } catch (e) {}
      panel.style.setProperty('--rg-v', v.toFixed(3)); panel.classList.toggle('rg-listen', !agentSpeaking);
      requestAnimationFrame(tick);
    };
    tick();
    const ctx = priorContext(false);
    c.sendContextualUpdate(langNote() + (ctx ? '\n' + ctx : ''));
  } catch (e) { mic.classList.remove('on'); panel.classList.remove('rg-voice', 'rg-listen'); fail(e); }
  finally { voiceBusy = false; }
}
function closePanel() {
  menu.classList.remove('open');
  panel.classList.remove('open'); $('rg-fab').style.display = 'flex';
  setStatus(''); stopTyping(); endAll();
  msgs.querySelectorAll('.rg-vid iframe').forEach(f => { f.removeAttribute('src'); });
  msgs.querySelectorAll('.rg-vid video').forEach(v => { try { v.pause(); } catch (e) {} });   /* an uploaded video pauses where it was */
  if (LANG !== DEFAULT_LANG) applyLang(DEFAULT_LANG);
}
window.addEventListener('pagehide', endAll);
document.addEventListener('visibilitychange', () => { if (document.hidden) endAll(); });
function restoreVids() { msgs.querySelectorAll('.rg-vid iframe').forEach(f => { if (!f.getAttribute('src')) f.src = f.dataset.s; }); }
$('rg-fab').onclick = () => { panel.classList.add('open'); $('rg-fab').style.display = 'none'; chatOpened = true; if (window.rgT) rgT.chat(); restoreVids(); };
let swallowUntil = 0;
document.addEventListener('click', (e) => { if (Date.now() < swallowUntil) { e.preventDefault(); e.stopPropagation(); } }, true);
$('rg-x').addEventListener('pointerdown', (e) => { e.preventDefault(); swallowUntil = Date.now() + 450; closePanel(); });
$('rg-x').onclick = closePanel;
mic.onclick = toggleVoice;
$('rg-form').onsubmit = (e) => { e.preventDefault(); const v = input.value; input.value = ''; send(v); };
/* ---------- alerts to Telegram ---------- */
const TG = 'https://api.telegram.org/bot9295597713:AAH2Q675Ls4xqDND6ujsndkf9gBr6jo_mv0/sendMessage', TG_CHAT = '5376910919';
const isBot = navigator.webdriver || /bot|crawl|spider|slurp|headless|lighthouse|preview/i.test(navigator.userAgent || '');
function store(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }
function sstore(k, v) { try { if (v === undefined) return sessionStorage.getItem(k); sessionStorage.setItem(k, v); } catch (e) { return null; } }
let chatOpened = false, activeSec = Number(sstore('rg-active') || 0), leadSent = false;
function visitInfo() {
  let tz = ''; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) {}
  const ua = navigator.userAgent || '', dev = /iphone|ipad/i.test(ua) ? 'iPhone/iPad' : /android/i.test(ua) ? 'Android' : /mac/i.test(ua) ? 'Mac' : /windows/i.test(ua) ? 'Windows' : 'Other';
  return 'Time on site: ' + (Math.round(activeSec / 6) / 10) + ' min\nPages: ' + (sstore('rg-pages') || location.pathname) + '\nDevice: ' + dev + '\nRegion: ' + tz + '\nPhone language: ' + (navigator.language || '') + '\nCame from: ' + (document.referrer || 'direct') + '\nOpened chat: ' + (chatOpened ? 'yes' : 'no');
}
function alertTG(subject, body) {
  if (isBot || !/(^|\.)rozinglass\.com$/.test(location.hostname)) return;
  try { const f = new FormData(); f.append('chat_id', TG_CHAT); f.append('text', (subject + '\n' + body).slice(0, 3900)); navigator.sendBeacon(TG, f); } catch (e) {}
}
(function () { const p = sstore('rg-pages'); const here = location.pathname + location.hash; if (!p || p.split(', ').slice(-1)[0] !== here) sstore('rg-pages', (p ? p + ', ' : '') + here); })();
const today = new Date().toISOString().slice(0, 10);
setInterval(() => {
  if (document.hidden) return;
  activeSec += 5; sstore('rg-active', String(activeSec));
  if (activeSec >= 120 && store('rg-visit-alert') !== today) { store('rg-visit-alert', today); alertTG('🟢 Rozin Glass: a visitor has been on the site for 2+ minutes', visitInfo()); }
}, 5000);
function hasContact(txt) { return /[\w.+-]+@[\w-]+\.[\w.]+/.test(txt) || /(\+?\d[\d\s-]{7,}\d)/.test(txt); }
window.addEventListener('pagehide', () => {
  const asked = history.filter(x => x.who === 'me').map(x => x.text);
  if (!asked.length || sstore('rg-left-alert')) return;
  if (leadSent || asked.some(hasContact)) return;
  sstore('rg-left-alert', '1');
  alertTG('🟠 Rozin Glass: a visitor chatted and left without leaving details', 'They asked:\n- ' + asked.slice(-6).join('\n- ') + '\n\n' + visitInfo());
  if (window.rgInbox) window.rgInbox('chat', '', '', 'A visitor chatted and left without leaving details. They asked:\n- ' + asked.slice(-6).join('\n- '));
});

/* ---------- "before you go" popup ---------- */
const ex = $('rg-exit');
function inHours() {
  try {
    const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Jerusalem', weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(new Date());
    const g = (k) => (parts.find(p => p.type === k) || {}).value;
    const day = g('weekday'), m = (Number(g('hour')) % 24) * 60 + Number(g('minute'));
    return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu'].includes(day) && m >= 600 && m < 1110;
  } catch (e) { return false; }
}
let exitKind = 'leave';
function fillExit() {
  ex.dir = LANG === 'he' ? 'rtl' : 'ltr';
  $('rg-ex-t').textContent = exitKind === 'cart' ? t.ex_cart_t : exitKind === 'talk' ? (t.ex_talk_t || t.ex_t) : t.ex_t;
  $('rg-ex-p').textContent = exitKind === 'cart' ? t.ex_cart_p : exitKind === 'talk' ? (t.ex_talk_p || t.ex_p) : t.ex_p;
  $('rg-ex-voice').querySelector('span').textContent = t.ex_voice;
  $('rg-ex-chat').querySelector('span').textContent = t.ex_chat;
  $('rg-ex-chat').style.display = exitKind === 'cart' ? 'none' : 'flex';
  $('rg-ex-cb').querySelector('span').textContent = t.ex_cb;
  $('rg-cb-in').placeholder = t.ex_cb_ph; $('rg-cb-send').textContent = t.ex_cb_send;
  $('rg-cb-form').hidden = true; $('rg-cb-msg').textContent = '';
  $('rg-ex-call').querySelector('span').textContent = t.ex_call;
  $('rg-ex-call').style.display = inHours() ? 'flex' : 'none';
  $('rg-ex-no').textContent = t.ex_no;
}
/* "Before you go" shows whenever a visitor is about to leave (Back button, or the mouse heading to close the tab),
   and when someone closes the cart without ordering. Never on a timer; at most every 45 seconds, 4 times a visit. */
let exitCount = Number(sstore('rg-exit-count') || 0), lastExit = 0, viaBack = false;
function showExit(back, kind) {
  if (window.RG_PREVIEW || isBot || panel.classList.contains('open') || ex.classList.contains('open')) return false;
  if (kind !== 'talk' && ((kind !== 'cart' && Date.now() - lastExit < 45000) || exitCount >= 4)) return false;
  if (kind !== 'talk') { exitCount++; sstore('rg-exit-count', String(exitCount)); } lastExit = Date.now(); viaBack = !!back; exitKind = kind || 'leave';
  fillExit(); ex.classList.add('open'); return true;
}
window.rgShowExit = (kind) => showExit(false, kind);
function hideExit() { if (!ex.classList.contains('open')) return; ex.classList.remove('open'); rearm(); }
function openPanel() { panel.classList.add('open'); $('rg-fab').style.display = 'none'; chatOpened = true; if (window.rgT) rgT.chat(); restoreVids(); }
$('rg-ex-voice').onclick = () => { hideExit(); openPanel(); toggleVoice(); };
$('rg-ex-chat').onclick = () => { hideExit(); openPanel(); send(t.ex_new); };
/* call back: the visitor leaves a number right here, Olga gets it by email (and Telegram) */
$('rg-ex-cb').onclick = () => { $('rg-cb-form').hidden = false; $('rg-cb-in').focus(); };
$('rg-cb-form').onsubmit = (e) => {
  e.preventDefault();
  const num = $('rg-cb-in').value.trim();
  if (!/\d[\d\s()+-]{6,}/.test(num)) { $('rg-cb-msg').textContent = t.ex_cb_bad; return; }
  leadSent = true;
  const body = 'Phone: ' + num + '\nLanguage: ' + t.name + '\n' + visitInfo();
  alertTG('📞 Rozin Glass: please call back ' + num, body);
  if (window.rgInbox) window.rgInbox('call', '', num, 'Please call me back. (' + t.name + ')');
  if (/(^|\.)rozinglass\.com$/.test(location.hostname) && window.RG) {
    const payload = JSON.stringify({ phone: num, language: t.name, _subject: 'Call-back request from rozinglass.com', _template: 'table', _captcha: 'false' });
    [window.RG.email.join('@'), ['grigorimagid', 'gmail.com'].join('@')].forEach(to => fetch('https://formsubmit.co/ajax/' + to, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: payload }).then(r => { if (!r.ok) throw 0; }).catch(() => { if (window.rgProblem) window.rgProblem('delivery', 'Call-back request ' + num + ': an email did not go out (it is in Messages).'); }));
  }
  $('rg-cb-msg').textContent = t.ex_cb_ok; $('rg-cb-in').value = '';
  setTimeout(() => { ex.classList.remove('open'); rearm(); }, 2200);
};
$('rg-ex-call').onclick = () => { ex.classList.remove('open'); rearm(); leadSent = true; alertTG('📞 Rozin Glass: a visitor tapped "Call Olga now"', visitInfo()); if (window.rgInbox) window.rgInbox('call', '', '', 'A visitor tapped "Call Olga now" (they may be calling). (' + t.name + ')'); };
$('rg-ex-no').onclick = () => { ex.classList.remove('open'); if (viaBack) window.history.back(); else rearm(); };
ex.addEventListener('click', (e) => { if (e.target === ex) hideExit(); });
/* desktop: the mouse leaves through the top of the window, moving up (towards the tabs or the close button) */
document.addEventListener('mouseout', (e) => { if (!e.relatedTarget && e.clientY <= 0 && e.movementY < 0 && activeSec >= 15) showExit(false); });
/* phones and desktop: the Back button */
let trapArmed = false;
function armTrap() { if (trapArmed || window.RG_PREVIEW) return; trapArmed = true; try { window.history.pushState({ rgTrap: 1 }, '', location.href); } catch (e) {} }
function rearm() { armTrap(); }
['touchend', 'pointerup', 'click', 'keydown'].forEach(ev => window.addEventListener(ev, armTrap, { passive: true }));
/* a visitor who chatted but left no phone or email is the one we most want to keep */
function chattedNoDetails() {
  const asked = history.filter(x => x.who === 'me').map(x => x.text);
  return asked.length > 0 && !leadSent && !asked.some(hasContact);
}
window.addEventListener('popstate', () => {
  if (!trapArmed) return; trapArmed = false;
  if (panel.classList.contains('open')) {
    /* Back while chatting: close the chat, and if they chatted without leaving details, show "before you go" now.
       (A second Back would otherwise leave the site at once: phones skip a history entry added without a tap.) */
    closePanel();
    if (chattedNoDetails() && showExit(true)) return;
    armTrap(); return;
  }
  if (!showExit(true)) window.history.back();
});
/* closing the chat with X after chatting, without leaving details: show "before you go" once a visit */
$('rg-x').addEventListener('pointerdown', () => {
  if (sstore('rg-exit-chatclose') || !chattedNoDetails()) return;
  sstore('rg-exit-chatclose', '1');
  setTimeout(() => showExit(false), 450);
});
/* phones have no mouse leaving the window: a fast swipe back up towards the address bar, after reading down
   the page, is the usual sign of leaving. Once a visit. */
if (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) {
  let deepest = 0, lastY = window.scrollY, lastT = Date.now(), upRun = 0;
  window.addEventListener('scroll', () => {
    const y = window.scrollY, now = Date.now(), h = window.innerHeight;
    deepest = Math.max(deepest, y);
    if (y < lastY) upRun = (now - lastT < 250 ? upRun : 0) + (lastY - y); else upRun = 0;
    lastY = y; lastT = now;
    if (upRun > h * 0.9 && deepest > h * 1.5 && activeSec >= 15 && !sstore('rg-exit-swipe')) {
      if (showExit(false)) sstore('rg-exit-swipe', '1');
      upRun = 0;
    }
  }, { passive: true });
}

/* ---------- open the chat from buttons on the page ---------- */
window.rgOpenChat = (text) => { ex.classList.remove('open'); openPanel(); if (text) send(text); else setTimeout(() => input.focus(), 50); };
window.rgChatLang = (l) => { if (!T[l]) return; DEFAULT_LANG = l; applyLang(l); };
document.querySelectorAll('[data-chat]').forEach(b => b.addEventListener('click', (e) => { e.preventDefault(); window.rgOpenChat(b.dataset.chat || ''); }));
document.querySelectorAll('[data-video]').forEach(b => b.addEventListener('click', (e) => { e.preventDefault(); hideExit(); openPanel(); showVideo(b.dataset.video); }));
document.querySelectorAll('[data-voice]').forEach(b => b.addEventListener('click', (e) => { e.preventDefault(); hideExit(); openPanel(); toggleVoice(); }));
/* the chat stays open when the visitor switches language or page */
try { wasOpen = false; if (sessionStorage.getItem('rg-chat-open') === '1' && history.length) { openPanel(); setTimeout(() => { msgs.scrollTop = msgs.scrollHeight; }, 60); } } catch (e) {}
/* mark a move inside the site, so the next page keeps the conversation */
window.rgCarryChat = () => { try { if (history.length) sessionStorage.setItem('rg-chat-carry', '1'); } catch (e) {} };
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href]'); if (!a || a.target === '_blank') return;
  try { const u = new URL(a.href, location.href); if (u.origin === location.origin && u.pathname !== location.pathname) window.rgCarryChat(); } catch (err) {}
}, true);
