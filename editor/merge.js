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
    /* lists: rows with an id are matched by it; other rows by what is in them. null = can't be told apart, so ask */
    function list(b, m, t, keys) {
      var all = b.concat(m, t), byId = all.length && all.every(function (x) { return isObj(x) && typeof x.id === 'string' && x.id; });
      var key = byId ? function (x) { return x.id; } : sig;
      var kb = b.map(key), km = m.map(key), kt = t.map(key);
      var has = function (l, k) { return l.indexOf(k) >= 0; };
      /* rows only edited where they stand, none added, removed or moved: row by row, so two fields of one row can both change */
      var still = function (ks) { return ks.length === kb.length && ks.every(function (k, i) { return k === kb[i] || !has(kb, k); }); };
      if (!byId && still(km) && still(kt)) return b.map(function (x, i) { return merge(x, m[i], t[i], keys.concat(i)); });
      if (!uniqueOf(kb) || !uniqueOf(km) || !uniqueOf(kt)) return null;
      var at = function (rows, ks, k) { return rows[ks.indexOf(k)]; };
      if (!byId) {   /* a changed row looks like one row gone and a new one: the same row changed on both sides can't be matched */
        var goneBoth = kb.some(function (k) { return !has(km, k) && !has(kt, k); });
        if (goneBoth && km.some(function (k) { return !has(kb, k); }) && kt.some(function (k) { return !has(kb, k); })) return null;
      }
      /* the order: whoever moved the rows decides; moved on both sides, differently, is a question */
      var common = kb.filter(function (k) { return has(km, k) && has(kt, k); });
      var ob = str(common), om = str(km.filter(function (k) { return has(common, k); })), ot = str(kt.filter(function (k) { return has(common, k); }));
      if (om !== ob && ot !== ob && om !== ot) return null;
      var first = ot !== ob && om === ob ? kt : km, second = first === km ? kt : km, order = first.slice();
      second.forEach(function (k, i) {   /* rows only the other side has go after the row they followed there */
        if (has(order, k)) return;
        var j = i - 1; while (j >= 0 && !has(order, second[j])) j--;
        order.splice(j < 0 ? 0 : order.indexOf(second[j]) + 1, 0, k);
      });
      var out = [];
      order.forEach(function (k) {
        var inB = has(kb, k), inM = has(km, k), inT = has(kt, k);
        if (byId) { var v = merge(inB ? at(b, kb, k) : undefined, inM ? at(m, km, k) : undefined, inT ? at(t, kt, k) : undefined, keys.concat('#' + k)); if (v !== undefined) out.push(v); return; }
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
