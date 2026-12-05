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

/* the candlesticks: three styles (glass = hand-blown in the studio's teal glass, silver = classic, simple = drawn in lines)
   and three candle lengths; the flames are lit with the site's highlight colour. All drawn, so they stay sharp at any size. */
const CANDLE_H = { short: 40, medium: 66, tall: 92 };
function candle(id, style, len) {
  const H = CANDLE_H[len] || CANDLE_H.medium, top = 74 - H - 10, vh = H + 10 + 96;
  const wax = style === 'simple'
    ? `<rect x="25" y="${74 - H}" width="10" height="${H}" rx="3" fill="var(--paper)" stroke="var(--line-art)" stroke-width="1.6"/>`
    : `<rect x="25" y="${74 - H}" width="10" height="${H}" rx="2" fill="url(#w${id})"/>`;
  const wick = `<path d="M30 ${74 - H}v-5" stroke="${style === 'simple' ? 'var(--line-art)' : '#3b2f22'}" stroke-width="1.2" stroke-linecap="round"/>`;
  let holder = '';
  if (style === 'silver') holder = `<path d="M15 74h30c0 4-4 5-6 6l-2 6H23l-2-6c-2-1-6-2-6-6z" fill="url(#s${id})"/>
<path d="M26.5 86h7l-.7 16h-5.6z" fill="url(#s${id})"/><ellipse cx="30" cy="104" rx="7.5" ry="4" fill="url(#s${id})"/>
<path d="M27 107h6l1.2 23h-8.4z" fill="url(#s${id})"/><ellipse cx="30" cy="132" rx="6" ry="3.2" fill="url(#s${id})"/>
<path d="M23 134h14c2 7 8 11 15 15H8c7-4 13-8 15-15z" fill="url(#s${id})"/><rect x="6" y="149" width="48" height="6" rx="3" fill="url(#s${id})"/><rect x="9" y="155" width="42" height="3" rx="1.5" fill="var(--sil-d)"/>`;
  else if (style === 'simple') holder = `<g fill="none" stroke="var(--line-art)" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
<path d="M16 74h28M20 74q10 12 20 0"/><path d="M30 80v52"/><path d="M14 156q16-30 32 0z" fill="color-mix(in srgb,var(--line-art) 12%,transparent)"/><path d="M10 156h40"/></g>`;
  else holder = `<path d="M16 74q14 7 28 0c0 6-6 9-9 10q-1 8-1 14 13 3 16 16c3 14-6 27-20 29h-0c-14-2-23-15-20-29 3-13 16-16 16-16q0-6-1-14c-3-1-9-4-9-10z" fill="url(#g${id})" stroke="var(--gl-e)" stroke-width=".8"/>
<path d="M27 141h6l1.5 15h-9z" fill="url(#g${id})" stroke="var(--gl-e)" stroke-width=".8"/>
<path d="M21 120c-2 9 1 17 7 21" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="2" stroke-linecap="round"/>
<ellipse cx="30" cy="160" rx="21" ry="5" fill="url(#g${id})" stroke="var(--gl-e)" stroke-width=".8"/>`;
  return `<svg viewBox="0 ${top} 60 ${vh}" width="60" height="${vh}" aria-hidden="true"><defs>
<linearGradient id="g${id}" x1="0" x2="1"><stop offset="0" stop-color="var(--gl-a)" stop-opacity=".95"/><stop offset=".32" stop-color="var(--gl-b)" stop-opacity=".55"/><stop offset=".5" stop-color="#fff" stop-opacity=".75"/><stop offset=".66" stop-color="var(--gl-b)" stop-opacity=".45"/><stop offset="1" stop-color="var(--gl-a)" stop-opacity=".95"/></linearGradient>
<linearGradient id="s${id}" x1="0" x2="1"><stop offset="0" stop-color="#6f737a"/><stop offset=".28" stop-color="#e9ecef"/><stop offset=".45" stop-color="#ffffff"/><stop offset=".62" stop-color="#b9bec5"/><stop offset="1" stop-color="#5b6068"/></linearGradient>
<linearGradient id="w${id}" x1="0" x2="1"><stop offset="0" stop-color="#e9e1d3"/><stop offset=".45" stop-color="#fffaf2"/><stop offset="1" stop-color="#d9ccb6"/></linearGradient>
<radialGradient id="h${id}" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="var(--hl)" stop-opacity=".5"/><stop offset="1" stop-color="var(--hl)" stop-opacity="0"/></radialGradient></defs>
${style === 'simple' ? '' : `<ellipse cx="30" cy="${style === 'silver' ? 80 : 104}" rx="24" ry="9" fill="url(#h${id})"/>`}${wax}${wick}${holder}</svg><i class="f${style === 'simple' ? ' flat' : ''}"></i>`;
}
function candles(o, cls, k) {
  const st = ['glass', 'silver', 'simple'].includes(o.style) ? o.style : 'glass', ln = CANDLE_H[o.len] ? o.len : 'medium';
  return `<div class="candles ${cls}" aria-hidden="true"><div class="stick">${candle(k + 'a', st, ln)}</div><div class="stick">${candle(k + 'b', st, ln)}</div></div>`;
}

/* the Shabbat page wears the site's own clothes: its stylesheet, top bar, fonts, section title and light / dark mode.
   o = /shabbat.json: hl (highlight colour), look ('candles' or 'photo'), photo, theme {d: default, t: button shown} */
export function page(lang, reopen, o, force) {
  o = o || {}; force = force || {};
  const hl = /^#[0-9a-fA-F]{6}$/.test(o.hl || '') ? o.hl : '#e8742a';
  const t = T[lang] || T.en, other = Object.keys(T).filter(k => k !== lang);
  const names = { en: 'English', he: 'עברית', ru: 'Русский' };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const th = o.theme || {}, dflt = ['light', 'dark', 'auto'].includes(th.d) ? th.d : 'auto', btn = th.t !== 0;
  const want = ['light', 'dark'].includes(force.theme) ? force.theme : '';
  o = Object.assign({}, o, force.style ? { style: force.style } : {}, force.len ? { len: force.len } : {});
  const look = (force.look || o.look) === 'photo' && o.photo ? 'photo' : 'candles';
  const visual = look === 'photo'
    ? `<figure class="sh-photo"><img src="/${esc(String(o.photo).replace(/^\/+/, ''))}${o.v ? '?v=' + esc(o.v) : ''}" alt=""><span class="glow" aria-hidden="true"></span></figure>`
    : candles(o, 'big', 'a');
  return `<!doctype html><html lang="${t.lang}" dir="${t.dir}"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="robots" content="noindex"><title>${esc(t.title)} · Olga Rozin Glass</title>
<link rel="icon" href="/favicon.ico">
<script>(function(){var m=${JSON.stringify(want || dflt)};${want ? '' : `try{var s=${btn ? 'localStorage.getItem("rg-theme")' : 'null'};if(s==="light"||s==="dark")m=s}catch(e){}`}if(m==="auto"){var h=new Date().getHours();m=h>=7&&h<18?"light":"dark"}document.documentElement.setAttribute("data-theme",m)})();</script>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Oswald:wght@400;500;600&family=Open+Sans:wght@400;600;700&family=Heebo:wght@400;500;700&display=swap">
<link rel="stylesheet" href="/site.css">
<style>
:root{--hl:${hl};--paper:#fffdf8;--line-art:#37718d;--sil-d:#4d5158;--gl-a:#2f6f8a;--gl-b:#9fd3e6;--gl-e:rgba(47,111,138,.55);--warm:rgba(255,183,94,.16)}
html[data-theme=dark]{--paper:#f3ede2;--line-art:#8cc3dc;--gl-a:#5aa6c4;--gl-b:#cdeefa;--gl-e:rgba(160,215,235,.5);--warm:rgba(255,170,80,.14)}
::selection{background:transparent;color:var(--hl)}::-moz-selection{background:transparent;color:var(--hl)}
body{min-height:100dvh;display:flex;flex-direction:column}
.bar .in{grid-template-columns:1fr auto 1fr}
.sh{flex:1;padding:44px max(20px,env(safe-area-inset-right,0px)) 56px max(20px,env(safe-area-inset-left,0px));text-align:center;
  background:radial-gradient(ellipse 70% 42% at 50% 16%,var(--warm),transparent 72%)}
.sh-in{max-width:36rem;margin:0 auto}
.candles{display:flex;justify-content:center;align-items:flex-end;gap:46px;margin:22px auto 30px}
.stick{position:relative;width:60px}
.stick svg{display:block;overflow:visible}
.candles.small{gap:60px;margin:34px auto 0;zoom:.5}
.candles.small .f{animation-duration:2.2s}
.f.flat{border-radius:50% 50% 50% 50%/65% 65% 35% 35%;background:radial-gradient(ellipse at 50% 75%,#fff3c4 0 30%,var(--hl) 34%);filter:none}
.f{position:absolute;left:50%;top:-14px;width:12px;height:24px;margin-left:-6px;border-radius:50% 50% 45% 45%/62% 62% 38% 38%;
  background:radial-gradient(ellipse at 50% 78%,#fff8db 0 24%,#ffcf7a 48%,var(--hl) 72%,transparent 75%);
  filter:drop-shadow(0 0 8px rgba(255,190,90,.75)) drop-shadow(0 0 22px color-mix(in srgb,var(--hl) 45%,transparent));transform-origin:50% 92%;animation:fl 2.6s ease-in-out infinite}
.stick:nth-child(2) .f{animation-duration:3.1s;animation-delay:-.8s}
@keyframes fl{0%,100%{transform:scale(1) rotate(-1.5deg)}30%{transform:scale(1.06,.95) rotate(1.5deg)}60%{transform:scale(.96,1.05) rotate(-.5deg)}}
.sh-photo{position:relative;margin:4px auto 34px;max-width:420px;border-radius:2px;overflow:hidden;box-shadow:0 18px 40px rgba(0,0,0,.18)}
.sh-photo img{display:block;width:100%;height:auto}
.sh-photo .glow{position:absolute;inset:0;background:radial-gradient(ellipse 60% 45% at 50% 35%,rgba(255,190,110,.22),transparent 70%);mix-blend-mode:screen;animation:br 5s ease-in-out infinite}
@keyframes br{0%,100%{opacity:.55}50%{opacity:1}}
@media (prefers-reduced-motion:reduce){.f,.sh-photo .glow{animation:none}}
.sh .title{margin-bottom:22px}
.sh .title h2{font-size:clamp(30px,6vw,44px)}
html[data-theme=dark] .sh .title h2{color:var(--ink)}
.lead{font:400 clamp(17px,3.2vw,21px)/1.4 var(--head);letter-spacing:.03em;margin:0 0 14px}
.sh p{margin:0 0 14px}
.back{display:inline-block;margin:10px 0 20px;padding:12px 20px;border:1px solid var(--teal);border-radius:2px}
.back b{color:var(--teal);font-weight:700}
.muted{color:var(--muted)}
.wish{font:400 18px/1.4 var(--head);letter-spacing:.03em;margin-top:6px}
.sh-foot{background:var(--black);color:#bbb;text-align:center;padding:20px max(16px,env(safe-area-inset-right,0px)) calc(20px + env(safe-area-inset-bottom,0px)) max(16px,env(safe-area-inset-left,0px));font-size:13px}
.sh-foot a{color:#fff;margin:0 10px;text-decoration:none;font:400 14px var(--head);letter-spacing:.06em}
.sh-foot a:hover{text-decoration:underline}
</style></head><body>
<header class="bar"><div class="in"><div class="left"></div>
<span class="logo"><img src="/images/logo.png" alt="Olga Rozin" width="51" height="34"></span>
<div class="right">${btn ? `<button class="ib theme-btn" type="button" id="theme-btn" aria-label="Light or dark mode"><svg viewBox="0 0 24 24" aria-hidden="true"><mask id="tm"><rect width="24" height="24" fill="#fff"/><circle class="tm-c" cx="24" cy="2" r="7" fill="#000"/></mask><circle class="tm-o" cx="12" cy="12" r="5.2" mask="url(#tm)"/><g class="tm-r" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 1.5v2.2M12 20.3v2.2M1.5 12h2.2M20.3 12h2.2M4.6 4.6l1.6 1.6M17.8 17.8l1.6 1.6M4.6 19.4l1.6-1.6M17.8 6.2l1.6-1.6"/></g></svg></button>` : ''}</div></div></header>
<main class="sh"><div class="sh-in">
${visual}
<div class="title"><h2>${esc(t.title)}</h2></div>
<p class="lead">${esc(t.lead)}</p>
<p>${esc(t.body)}</p>
<p class="back">${esc(t.back).replace('{t}', '<b dir="ltr">' + esc(reopen) + '</b>')}</p>
<p class="muted">${esc(t.olga)}</p>
<p class="wish">${esc(t.wish)}</p>
${look === 'photo' ? candles(o, 'small', 's') : ''}
</div></main>
<footer class="sh-foot">${other.map(k => `<a href="?l=${k}" lang="${k}">${names[k]}</a>`).join('')}</footer>
${btn ? `<script>(function(){var b=document.getElementById('theme-btn'),H=document.documentElement;b.addEventListener('click',function(){var m=H.getAttribute('data-theme')==='dark'?'light':'dark';H.classList.add('theme-anim');H.setAttribute('data-theme',m);${want ? '' : `try{localStorage.setItem('rg-theme',m)}catch(e){}`}setTimeout(function(){H.classList.remove('theme-anim')},700)})})();</script>` : ''}
</body></html>`;
}
