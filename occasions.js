/* Holidays, national days and shopping days, worked out for any year.
   Used by the website (which video to show on a holiday) and by the editor (what is coming up).
   Jewish and Israeli days follow the Hebrew calendar (the browser's own Intl Hebrew calendar). */
(function () {
  'use strict';
  var HEB = {};          // 'YYYY-MM-DD' -> [hebrew month name, day]
  var fmt = null;
  try { fmt = new Intl.DateTimeFormat('en-u-ca-hebrew', { day: 'numeric', month: 'long', timeZone: 'UTC' }); } catch (e) {}
  function iso(d) { return d.toISOString().slice(0, 10); }
  function day(y, m, dd) { return new Date(Date.UTC(y, m - 1, dd)); }
  function add(d, n) { return new Date(d.getTime() + n * 864e5); }
  function heb(d) {
    var k = iso(d); if (HEB[k]) return HEB[k]; if (!fmt) return null;
    var p = {}; fmt.formatToParts(d).forEach(function (x) { p[x.type] = x.value; });
    return (HEB[k] = [p.month, +p.day]);
  }
  /* the Gregorian date of a Hebrew date within a Gregorian year (first match) */
  function fromHeb(y, months, dd) {
    for (var d = day(y, 1, 1); d.getUTCFullYear() === y; d = add(d, 1)) { var h = heb(d); if (h && months.indexOf(h[0]) >= 0 && h[1] === dd) return d; }
    return null;
  }
  function nth(y, m, weekday, n) { var d = day(y, m, 1); while (d.getUTCDay() !== weekday) d = add(d, 1); return add(d, 7 * (n - 1)); }
  function iyar5(y) {      // Independence Day moves so it never touches Shabbat, and not Monday (Memorial Day would fall on Sunday)
    var d = fromHeb(y, ['Iyar'], 5); if (!d) return null; var w = d.getUTCDay();
    if (w === 5) return add(d, -1); if (w === 6) return add(d, -2); if (w === 1) return add(d, 1); return d;
  }
  /* id, names, the first day in a year, how many days it lasts, how many days before to start showing it */
  var LIST = [
    ['rosh_hashana', 'Rosh Hashanah', 'ראש השנה', 'Рош ха-Шана', function (y) { return fromHeb(y, ['Tishri'], 1); }, 2, 12, 'jewish'],
    ['yom_kippur', 'Yom Kippur', 'יום כיפור', 'Йом Кипур', function (y) { return fromHeb(y, ['Tishri'], 10); }, 1, 0, 'jewish'],
    ['sukkot', 'Sukkot', 'סוכות', 'Суккот', function (y) { return fromHeb(y, ['Tishri'], 15); }, 8, 4, 'jewish'],
    ['hanukkah', 'Hanukkah', 'חנוכה', 'Ханука', function (y) { return fromHeb(y, ['Kislev'], 25); }, 8, 12, 'jewish'],
    ['tu_bishvat', "Tu BiShvat", 'ט"ו בשבט', 'Ту би-Шват', function (y) { return fromHeb(y, ['Shevat'], 15); }, 1, 5, 'jewish'],
    ['family_day', 'Family Day (Israel)', 'יום המשפחה', 'День семьи (Израиль)', function (y) { return fromHeb(y, ['Shevat'], 30); }, 1, 7, 'israel'],
    ['purim', 'Purim', 'פורים', 'Пурим', function (y) { return fromHeb(y, ['Adar II'], 14) || fromHeb(y, ['Adar'], 14); }, 2, 10, 'jewish'],
    ['pesach', 'Passover', 'פסח', 'Песах', function (y) { return fromHeb(y, ['Nisan'], 15); }, 7, 14, 'jewish'],
    ['yom_hashoah', 'Holocaust Remembrance Day', 'יום השואה', 'День памяти Катастрофы', function (y) { return fromHeb(y, ['Nisan'], 27); }, 1, 0, 'israel'],
    ['yom_hazikaron', 'Memorial Day (Israel)', 'יום הזיכרון', 'День памяти (Израиль)', function (y) { var d = iyar5(y); return d && add(d, -1); }, 1, 0, 'israel'],
    ['yom_haatzmaut', 'Independence Day (Israel)', 'יום העצמאות', 'День независимости Израиля', iyar5, 1, 4, 'israel'],
    ['lag_baomer', "Lag BaOmer", 'ל"ג בעומר', 'Лаг ба-Омер', function (y) { return fromHeb(y, ['Iyar'], 18); }, 1, 2, 'jewish'],
    ['jerusalem_day', 'Jerusalem Day', 'יום ירושלים', 'День Иерусалима', function (y) { return fromHeb(y, ['Iyar'], 28); }, 1, 1, 'israel'],
    ['shavuot', 'Shavuot', 'שבועות', 'Шавуот', function (y) { return fromHeb(y, ['Sivan'], 6); }, 1, 7, 'jewish'],
    ['valentines', "Valentine's Day", 'ולנטיין', 'День святого Валентина', function (y) { return day(y, 2, 14); }, 1, 10, 'world'],
    ['womens_day', "International Women's Day", 'יום האישה', 'Международный женский день', function (y) { return day(y, 3, 8); }, 1, 5, 'world'],
    ['st_patricks', "St. Patrick's Day", 'יום פטריק הקדוש', 'День святого Патрика', function (y) { return day(y, 3, 17); }, 1, 3, 'world'],
    ['mothers_day', "Mother's Day", 'יום האם', 'День матери', function (y) { return nth(y, 5, 0, 2); }, 1, 10, 'world'],
    ['fathers_day', "Father's Day", 'יום האב', 'День отца', function (y) { return nth(y, 6, 0, 3); }, 1, 10, 'world'],
    ['halloween', 'Halloween', 'הלואין', 'Хэллоуин', function (y) { return day(y, 10, 31); }, 1, 7, 'world'],
    ['black_friday', 'Black Friday', 'בלאק פריידי', 'Чёрная пятница', function (y) { return add(nth(y, 11, 4, 4), 1); }, 3, 7, 'shopping'],
    ['cyber_monday', 'Cyber Monday', 'סייבר מאנדיי', 'Киберпонедельник', function (y) { return add(nth(y, 11, 4, 4), 4); }, 1, 0, 'shopping'],
    ['christmas', 'Christmas', 'חג המולד', 'Рождество', function (y) { return day(y, 12, 24); }, 3, 14, 'world'],
    ['new_year', 'New Year', 'השנה האזרחית החדשה', 'Новый год', function (y) { return day(y, 12, 31); }, 2, 5, 'world']
  ];
  function occ(id) { for (var i = 0; i < LIST.length; i++) if (LIST[i][0] === id) return LIST[i]; return null; }
  /* every occurrence touching a given date window: [{id, name, start, end, showFrom}] */
  function around(date, before, after) {
    var out = [], y = date.getUTCFullYear();
    [y - 1, y, y + 1].forEach(function (yy) {
      LIST.forEach(function (o) {
        var s; try { s = o[4](yy); } catch (e) { s = null; } if (!s) return;
        var e = add(s, o[5] - 1), f = add(s, -o[6]);
        if (e >= add(date, -before) && f <= add(date, after)) out.push({ id: o[0], name: o[1], he: o[2], ru: o[3], kind: o[7], start: iso(s), end: iso(e), showFrom: iso(f) });
      });
    });
    return out.sort(function (a, b) { return a.start < b.start ? -1 : 1; });
  }
  function today() { var n = new Date(); return day(n.getFullYear(), n.getMonth() + 1, n.getDate()); }
  window.RG_OCC = {
    list: LIST.map(function (o) { return { id: o[0], name: o[1], he: o[2], ru: o[3], kind: o[7] }; }),
    name: function (id, l) { var o = occ(id); return o ? (l === 'he' ? o[2] : l === 'ru' ? o[3] : o[1]) : id; },
    /* the occasions to show something for on this day (including the days leading up to them) */
    active: function (d) { d = d || today(); var k = iso(d); return around(d, 0, 0).filter(function (x) { return x.showFrom <= k && k <= x.end; }); },
    /* is this holiday on today, counting `before` days ahead of it (null: its usual lead time) */
    on: function (id, before, d) { d = d || today(); var k = iso(d), o = occ(id); if (!o) return false; var b = before == null || before === '' ? o[6] : Math.max(0, +before || 0);
      return around(d, 0, 400).concat(around(d, 400, 0)).some(function (x) { return x.id === id && iso(add(new Date(Date.parse(x.start)), -b)) <= k && k <= x.end; }); },
    lead: function (id) { var o = occ(id); return o ? o[6] : 0; },
    /* what is coming within n days (for the editor) */
    upcoming: function (n, d) { d = d || today(); var k = iso(d), lim = iso(add(d, n)); return around(d, 0, n + 30).filter(function (x) { return x.end >= k && x.start <= lim; }).map(function (x) { x.inDays = Math.round((Date.parse(x.start) - Date.parse(k)) / 864e5); return x; }); }
  };
})();
