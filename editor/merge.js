/* Two people (or a Publish) changed the site's content since the editor opened it: put both sets of changes together.
   rgMerge(base, mine, theirs, picks) → { merged, conflicts, changed }
     base    what the editor last loaded or saved        mine   what is on this screen
     theirs  what is saved now                           picks  { conflictId: 'mine' | 'theirs' }, the person's choices
   All three are { 'content/….json': data }. Nothing given to it is changed. A place that only one side changed takes
   that side's version. The same place changed on both sides, differently, is a conflict: it keeps "mine" in the result
   and is listed, so the person decides; it is never dropped or overwritten without asking.
   changed = the files where "theirs" brought something new. Used by editor.html; tested in tools/test_message_and_save_fixes.cjs. */
(function (root) {
  var str = function (v) { return JSON.stringify(v); };
  var isObj = function (v) { return !!v && typeof v === 'object' && !Array.isArray(v); };
  var copy = function (v) { return v === undefined ? undefined : JSON.parse(str(v)); };
  /* the same data in another key order is the same data */
  var norm = function (v) { return Array.isArray(v) ? v.map(norm) : isObj(v) ? Object.keys(v).sort().reduce(function (o, k) { if (v[k] !== undefined) o[k] = norm(v[k]); return o; }, {}) : v; };
  var sig = function (v) { return v === undefined ? 'undefined' : str(norm(v)); };
  var uniqueOf = function (list) { return new Set(list).size === list.length; };

  /* what a row is known by, when every row has it and no two share it: its id, the piece it stands for, or the kind of section */
  var rowName = function (lists) {
    var f = ['id', 'piece', 'type'].find(function (f) { return lists.every(function (l) { var ks = l.map(function (x) { return isObj(x) && typeof x[f] === 'string' && x[f] || null; }); return ks.indexOf(null) < 0 && uniqueOf(ks); }); });
    return f && lists.some(function (l) { return l.length; }) ? function (x) { return x[f]; } : null;
  };

  /* make "old" equal to "now" while keeping the same objects, so an open window that works on one of them stays connected */
  root.rgPatch = function patch(old, now) {
    if (isObj(old) && isObj(now)) {
      Object.keys(old).forEach(function (k) { if (!(k in now)) delete old[k]; });
      Object.keys(now).forEach(function (k) { old[k] = patch(old[k], now[k]); });
      return old;
    }
    if (Array.isArray(old) && Array.isArray(now)) {
      var name = rowName([old, now]) || sig, left = old.slice(), rows = now.map(function (x) {
        var i = left.findIndex(function (y) { return name(y) === name(x); }); if (i < 0) return copy(x);
        return patch(left.splice(i, 1)[0], x);
      });
      old.length = 0; rows.forEach(function (x) { old.push(x); });
      return old;
    }
    return sig(old) === sig(now) ? old : copy(now);
  };

  root.rgMerge = function (base, mine, theirs, picks) {
    picks = picks || {};
    var conflicts = [], path = '';
    function clash(b, m, t, keys) {
      var id = path + '|' + str(keys), pick = picks[id];
      if (pick === 'theirs') return copy(t);
      if (pick !== 'mine') conflicts.push({ id: id, path: path, key: str(keys), base: b === undefined ? null : copy(b), mine: m === undefined ? null : copy(m), theirs: t === undefined ? null : copy(t) });
      return copy(m);
    }
    function merge(b, m, t, keys) {
      var sb = sig(b), sm = sig(m), st = sig(t);
      if (sm === st) return copy(t);
      if (st === sb) return copy(m);
      if (sm === sb) return copy(t);
      if (isObj(m) && isObj(t) && (isObj(b) || b === undefined)) {
        var out = {}, B = b || {};
        Object.keys(m).concat(Object.keys(t).filter(function (k) { return !(k in m); })).forEach(function (k) {
          var v = merge(B[k], m[k], t[k], keys.concat(k)); if (v !== undefined) out[k] = v;
        });
        return out;
      }
      if (Array.isArray(b) && Array.isArray(m) && Array.isArray(t)) { var l = list(b, m, t, keys); if (l) return l; }
      return clash(b, m, t, keys);
    }
    /* lists. Rows with a name of their own (rowName) are matched by it, so a row can be moved on one side and edited on the
       other. Rows without one are matched by what is in them; an edited row then looks like one gone and one new, so
       whenever that could hide somebody's change the answer is null: ask about the whole list. */
    function list(b, m, t, keys) {
      var name = rowName([b, m, t]), key = name || sig, kb = b.map(key), km = m.map(key), kt = t.map(key);
      var has = function (l, k) { return l.indexOf(k) >= 0; }, at = function (rows, ks, k) { return rows[ks.indexOf(k)]; };
      if (!name) {
        var still = function (ks) { return ks.length === kb.length && ks.every(function (k, i) { return k === kb[i] || !has(kb, k); }); };
        if (still(km) && still(kt)) return b.map(function (x, i) { return kt[i] === kb[i] || km[i] === kt[i] ? copy(m[i]) : km[i] === kb[i] ? copy(t[i]) : clash(x, m[i], t[i], keys.concat(i)); });
        if (!uniqueOf(kb) || !uniqueOf(km) || !uniqueOf(kt)) return null;
      }
      var order = function (ks, other) { return ks.filter(function (k) { return has(other, k); }); };
      var movedM = str(order(kb, km)) !== str(order(km, kb)), movedT = str(order(kb, kt)) !== str(order(kt, kb));
      var both = kb.filter(function (k) { return has(km, k) && has(kt, k); });
      if (movedM && movedT && str(order(km, both)) !== str(order(kt, both))) return null;
      if (!name) {
        var gone = function (ks) { return kb.some(function (k) { return !has(ks, k); }); }, added = function (ks) { return ks.some(function (k) { return !has(kb, k); }); };
        if (kb.some(function (k) { return !has(km, k) && !has(kt, k); }) && (added(km) || added(kt))) return null;
        if ((gone(km) && added(km) && movedT) || (gone(kt) && added(kt) && movedM)) return null;
      }
      /* the order: whoever moved rows decides; rows only the other side has go after the row they followed there */
      var first = movedT && !movedM ? kt : km, second = first === km ? kt : km, all = first.slice();
      second.forEach(function (k, i) {
        if (has(all, k)) return;
        var j = i - 1; while (j >= 0 && !has(all, second[j])) j--;
        all.splice(j < 0 ? 0 : all.indexOf(second[j]) + 1, 0, k);
      });
      var out = [];
      all.forEach(function (k) {
        var inB = has(kb, k), inM = has(km, k), inT = has(kt, k);
        if (name) { var v = merge(inB ? at(b, kb, k) : undefined, inM ? at(m, km, k) : undefined, inT ? at(t, kt, k) : undefined, keys.concat('#' + k)); if (v !== undefined) out.push(v); return; }
        if (inB && (!inM || !inT)) return;   /* one side took it away */
        out.push(copy(inM ? at(m, km, k) : at(t, kt, k)));
      });
      return out;
    }
    var merged = {}, changed = [];
    Object.keys(mine).concat(Object.keys(theirs).filter(function (k) { return !(k in mine); }), Object.keys(base).filter(function (k) { return !(k in mine) && !(k in theirs); })).forEach(function (p) {
      path = p; if (sig(theirs[p]) !== sig(base[p])) changed.push(p);
      var v = merge(base[p], mine[p], theirs[p], []); if (v !== undefined) merged[p] = v;
    });
    return { merged: merged, conflicts: conflicts, changed: changed };
  };
})(typeof window === 'undefined' ? globalThis : window);
