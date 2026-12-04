/* Shabbat closing: when the site rests, and the page visitors see then.
   Times follow the studio in Ramat Gan (Israel time): the site closes `before` minutes before sunset on Friday
   and opens again `after` minutes after sunset on Saturday. Sunset is worked out (NOAA formula, about a minute
   accurate), so it follows the season by itself. Settings: editor > Settings > Shabbat (content/settings.json "shabbat"). */

const LAT = 32.07, LNG = 34.82, TZ = 'Asia/Jerusalem';
const rad = Math.PI / 180;

/* sunset (ms, UTC) on a calendar date */
export function sunset(y, m, d) {
  const J = Date.UTC(y, m - 1, d, 12) / 864e5 + 2440587.5;
  const n = Math.round(J - 2451545.0 + 0.0008);
  const Js = n - LNG / 360;
  const M = (357.5291 + 0.98560028 * Js) % 360;
  const C = 1.9148 * Math.sin(M * rad) + 0.02 * Math.sin(2 * M * rad) + 0.0003 * Math.sin(3 * M * rad);
  const lam = (M + C + 180 + 102.9372) % 360;
  const Jt = 2451545.0 + Js + 0.0053 * Math.sin(M * rad) - 0.0069 * Math.sin(2 * lam * rad);
  const dec = Math.asin(Math.sin(lam * rad) * Math.sin(23.4397 * rad));
  const cw = (Math.sin(-0.833 * rad) - Math.sin(LAT * rad) * Math.sin(dec)) / (Math.cos(LAT * rad) * Math.cos(dec));
  const w = Math.acos(Math.max(-1, Math.min(1, cw))) / rad;
  return (Jt + w / 360 - 2440587.5) * 864e5;
}

/* the Israeli calendar date and weekday (0 = Sunday) of a moment */
function local(ms) {
  const p = {};
  new Intl.DateTimeFormat('en-US', { timeZone: TZ, year: 'numeric', month: 'numeric', day: 'numeric', weekday: 'short' })
    .formatToParts(new Date(ms)).forEach(x => { p[x.type] = x.value; });
  return { y: +p.year, m: +p.month, d: +p.day, wd: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p.weekday) };
}
function addDays(dt, k) { const t = new Date(Date.UTC(dt.y, dt.m - 1, dt.d + k)); return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() }; }

export function config(raw) {
  const c = raw || {}, n = (v, d, lo, hi) => { v = Number(v); return Number.isFinite(v) ? Math.max(lo, Math.min(hi, Math.round(v))) : d; };
  return { on: c.on === true, before: n(c.before, 30, 0, 120), after: n(c.after, 50, 20, 120) };
}

/* this week's Shabbat window (or the coming one): { start, end } in ms, and whether `now` is inside it */
export function shabbatWindow(now, cfg) {
  const t = local(now);
  // the Friday of this Shabbat: today if Friday, yesterday if Saturday, else the coming Friday
  const fri = addDays(t, t.wd === 5 ? 0 : t.wd === 6 ? -1 : 5 - t.wd), sat = addDays(fri, 1);
  let start = sunset(fri.y, fri.m, fri.d) - cfg.before * 6e4, end = sunset(sat.y, sat.m, sat.d) + cfg.after * 6e4;
  if (now >= end) {   // Saturday night after it ended: the next one
    const f2 = addDays(fri, 7), s2 = addDays(f2, 1);
    start = sunset(f2.y, f2.m, f2.d) - cfg.before * 6e4; end = sunset(s2.y, s2.m, s2.d) + cfg.after * 6e4;
  }
  return { start, end, closed: now >= start && now < end };
}

export function hhmm(ms) { return new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(ms)); }

const T = {
  en: { dir: 'ltr', lang: 'en', title: 'Shabbat Shalom', lead: 'The studio is resting for Shabbat.',
    body: 'Olga makes Judaica and keeps Jewish tradition, so the website closes on Friday before candle lighting and opens again when Shabbat ends.',
    back: 'The site will be open again on Saturday evening at {t} (Israel time).',
    olga: 'Olga will be happy to answer you after Shabbat.', wish: 'Wishing you a peaceful Shabbat.' },
  he: { dir: 'rtl', lang: 'he', title: 'שבת שלום', lead: 'הסטודיו שובת בשבת.',
    body: 'אולגה יוצרת יודאיקה ושומרת על המסורת היהודית, ולכן האתר נסגר ביום שישי לפני הדלקת הנרות ונפתח שוב בצאת השבת.',
    back: 'האתר ייפתח שוב במוצאי שבת בשעה {t}.',
    olga: 'אולגה תשמח לחזור אליכם אחרי השבת.', wish: 'שבת של שקט ומנוחה.' },
  ru: { dir: 'ltr', lang: 'ru', title: 'Шаббат шалом', lead: 'Студия отдыхает в Шаббат.',
    body: 'Ольга создаёт иудаику и хранит еврейскую традицию, поэтому сайт закрывается в пятницу перед зажиганием свечей и открывается снова после исхода Шаббата.',
    back: 'Сайт снова откроется в субботу вечером в {t} (по израильскому времени).',
    olga: 'Ольга с радостью ответит вам после Шаббата.', wish: 'Спокойного и мирного Шаббата.' },
};

export function pickLang(req) {
  const q = new URL(req.url).searchParams.get('l');
  if (T[q]) return q;
  const al = (req.headers.get('accept-language') || '').toLowerCase();
  for (const part of al.split(',')) { const c = part.trim().slice(0, 2); if (c === 'he' || c === 'iw') return 'he'; if (c === 'ru') return 'ru'; if (c === 'en') return 'en'; }
  return 'en';
}

export function page(lang, reopen, hl) {
  hl = /^#[0-9a-fA-F]{6}$/.test(hl || '') ? hl : '#e8742a';
  const t = T[lang] || T.en, other = Object.keys(T).filter(k => k !== lang);
  const names = { en: 'English', he: 'עברית', ru: 'Русский' };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  return `<!doctype html><html lang="${t.lang}" dir="${t.dir}"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="robots" content="noindex"><title>${esc(t.title)} · Olga Rozin Glass</title>
<link rel="icon" href="/favicon.ico">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Oswald:wght@400;500;600&family=Open+Sans:wght@400;600;700&family=Heebo:wght@400;500;700&display=swap">
<style>
:root{--head:"Oswald","Arial Narrow","Helvetica Neue",Arial,sans-serif;--body:"Open Sans",system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;--hl:${hl};--bg:#0d0b09;--ink:#f3ede4;--mute:#b9ad9c;--gold:#c9a45c;--flame:#ffcf7a}
*{box-sizing:border-box}
::selection{background:transparent;color:var(--hl)}
::-moz-selection{background:transparent;color:var(--hl)}
html,body{margin:0;min-height:100%;background:var(--bg);color:var(--ink)}
body{min-height:100dvh;display:grid;place-items:center;padding:32px max(20px,env(safe-area-inset-right)) 32px max(20px,env(safe-area-inset-left));
  font:15px/1.7 var(--body);-webkit-font-smoothing:antialiased;text-align:center;
  background:radial-gradient(ellipse 60% 45% at 50% 30%,rgba(255,190,100,.13),transparent 70%),var(--bg)}
[dir=rtl]{--head:"Heebo","Arial Hebrew",Arial,sans-serif;--body:"Heebo","Open Sans",Arial,sans-serif}
main{max-width:34rem}
.logo{width:74px;height:auto;opacity:.92;margin:0 auto 22px;display:block}
.candles{display:flex;justify-content:center;gap:38px;margin:44px auto 26px;align-items:flex-end}
.stick{position:relative;width:46px;height:150px}
.stick svg{position:absolute;left:0;bottom:0;width:46px;height:150px;overflow:visible}
.f{position:absolute;left:50%;top:-24px;width:12px;height:24px;margin-left:-6px;border-radius:50% 50% 45% 45%/62% 62% 38% 38%;
  background:radial-gradient(ellipse at 50% 78%,#fff8db 0 24%,var(--flame) 48%,rgba(255,140,40,.85) 70%,transparent 73%);
  filter:drop-shadow(0 0 9px rgba(255,190,90,.8)) drop-shadow(0 0 24px rgba(255,160,60,.45));transform-origin:50% 92%;animation:fl 2.6s ease-in-out infinite}
.stick:nth-child(2) .f{animation-duration:3.1s;animation-delay:-.8s}
@keyframes fl{0%,100%{transform:scale(1) rotate(-1.5deg)}30%{transform:scale(1.06,.95) rotate(1.5deg)}60%{transform:scale(.96,1.05) rotate(-.5deg)}}
@media (prefers-reduced-motion:reduce){.f{animation:none}}
h1{font:600 clamp(34px,7vw,56px)/1.1 var(--head);letter-spacing:.03em;margin:0 0 6px;color:var(--ink)}
[dir=rtl] h1{letter-spacing:0}
.lead{color:var(--gold);font:500 clamp(17px,3.4vw,22px)/1.4 var(--head);letter-spacing:.03em;margin:0 0 18px}
p{margin:0 0 14px}
.back{display:inline-block;margin:6px 0 18px;padding:11px 18px;border:1px solid rgba(201,164,92,.45);border-radius:2px;color:var(--ink)}
.back b{color:var(--flame);font-weight:600}
.olga{color:var(--mute)}
.wish{font:400 18px/1.4 var(--head);letter-spacing:.03em;color:var(--mute);margin-top:4px}
.sig{margin-top:28px;font:400 14px/1.4 var(--head);letter-spacing:.08em;text-transform:uppercase;color:var(--mute)}
nav{margin-top:22px;font-size:13px}
nav a{color:var(--mute);margin:0 8px;text-decoration:underline;text-underline-offset:3px}
</style></head><body><main>
<img class="logo" src="/images/media/logo.png" alt="Olga Rozin">
<div class="candles" aria-hidden="true"><div class="stick"><svg viewBox="0 0 46 150" aria-hidden="true"><defs><linearGradient id="ag" x1="0" x2="1"><stop offset="0" stop-color="#6f737a"/><stop offset=".28" stop-color="#e9ecef"/><stop offset=".45" stop-color="#ffffff"/><stop offset=".62" stop-color="#b9bec5"/><stop offset="1" stop-color="#5b6068"/></linearGradient><linearGradient id="wx" x1="0" x2="1"><stop offset="0" stop-color="#e6dccb"/><stop offset=".45" stop-color="#fffaf2"/><stop offset="1" stop-color="#d8cbb4"/></linearGradient></defs><rect x="18.5" y="2" width="9" height="66" rx="1.5" fill="url(#wx)"/><path d="M23 2v-5" stroke="#3b2f22" stroke-width="1.2" stroke-linecap="round"/><path d="M10 68h26c0 3-3 4-5 5l-2 6H17l-2-6c-2-1-5-2-5-5z" fill="url(#ag)"/><path d="M10 68q2.2-2.6 4.3 0q2.2-2.6 4.3 0q2.2-2.6 4.4 0q2.2-2.6 4.3 0q2.2-2.6 4.3 0q2.2-2.6 4.4 0" fill="none" stroke="#f4f6f8" stroke-width="1"/><path d="M20 79h6l-.6 14h-4.8z" fill="url(#ag)"/><ellipse cx="23" cy="95" rx="6.5" ry="3.6" fill="url(#ag)"/><path d="M20.6 98h4.8l1 20h-6.8z" fill="url(#ag)"/><ellipse cx="23" cy="120" rx="5.2" ry="2.8" fill="url(#ag)"/><path d="M17 122h12c2 6 7 10 13 13H4c6-3 11-7 13-13z" fill="url(#ag)"/><rect x="2" y="135" width="42" height="5" rx="2.5" fill="url(#ag)"/><rect x="5" y="140" width="36" height="3" rx="1.5" fill="#4d5158"/></svg><div class="f"></div></div><div class="stick"><svg viewBox="0 0 46 150" aria-hidden="true"><defs><linearGradient id="ag2" x1="0" x2="1"><stop offset="0" stop-color="#6f737a"/><stop offset=".28" stop-color="#e9ecef"/><stop offset=".45" stop-color="#ffffff"/><stop offset=".62" stop-color="#b9bec5"/><stop offset="1" stop-color="#5b6068"/></linearGradient><linearGradient id="wx2" x1="0" x2="1"><stop offset="0" stop-color="#e6dccb"/><stop offset=".45" stop-color="#fffaf2"/><stop offset="1" stop-color="#d8cbb4"/></linearGradient></defs><rect x="18.5" y="2" width="9" height="66" rx="1.5" fill="url(#wx2)"/><path d="M23 2v-5" stroke="#3b2f22" stroke-width="1.2" stroke-linecap="round"/><path d="M10 68h26c0 3-3 4-5 5l-2 6H17l-2-6c-2-1-5-2-5-5z" fill="url(#ag2)"/><path d="M10 68q2.2-2.6 4.3 0q2.2-2.6 4.3 0q2.2-2.6 4.4 0q2.2-2.6 4.3 0q2.2-2.6 4.3 0q2.2-2.6 4.4 0" fill="none" stroke="#f4f6f8" stroke-width="1"/><path d="M20 79h6l-.6 14h-4.8z" fill="url(#ag2)"/><ellipse cx="23" cy="95" rx="6.5" ry="3.6" fill="url(#ag2)"/><path d="M20.6 98h4.8l1 20h-6.8z" fill="url(#ag2)"/><ellipse cx="23" cy="120" rx="5.2" ry="2.8" fill="url(#ag2)"/><path d="M17 122h12c2 6 7 10 13 13H4c6-3 11-7 13-13z" fill="url(#ag2)"/><rect x="2" y="135" width="42" height="5" rx="2.5" fill="url(#ag2)"/><rect x="5" y="140" width="36" height="3" rx="1.5" fill="#4d5158"/></svg><div class="f"></div></div></div>
<h1>${esc(t.title)}</h1>
<p class="lead">${esc(t.lead)}</p>
<p>${esc(t.body)}</p>
<p class="back">${esc(t.back).replace('{t}', '<b dir="ltr">' + esc(reopen) + '</b>')}</p>
<p class="olga">${esc(t.olga)}</p>
<p class="wish">${esc(t.wish)}</p>
<div class="sig">Olga Rozin · Hot glass art</div>
<nav>${other.map(k => `<a href="?l=${k}" lang="${k}">${names[k]}</a>`).join('')}</nav>
</main></body></html>`;
}
