// Run: node --test tools/test_message_and_save_fixes.cjs
// Visitors' messages are "sent" only when they really were, and two sets of changes in the editor never erase each other.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('../editor/merge.js');
const merge = globalThis.rgMerge;
const server = require('./load_server.cjs')(['addMessage']);
const read = p => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');

/* ---------- messages ---------- */
function store(broken) {
  const m = new Map();
  return { m, async get(k) { return m.has(k) ? m.get(k) : null; }, async getWithMetadata(k) { return { value: null, metadata: null }; },
    async put(k, v) { if (broken) throw new Error('daily limit'); m.set(k, v); } };
}
const post = (data, headers) => new Request('https://www.rozinglass.com/api/message', { method: 'POST', headers: { origin: 'https://www.rozinglass.com', 'cf-connecting-ip': '192.0.2.1', ...headers }, body: JSON.stringify(data) });
const kept = env => [...env.MSGS.m].filter(([k]) => k.startsWith('m:')).map(([, v]) => JSON.parse(v));
const problems = env => [...env.MSGS.m.keys()].filter(k => k.startsWith('p:')).length;
/* a stand-in for Telegram: nothing leaves this computer */
async function withTelegram(answer, run) {
  const real = globalThis.fetch, sent = [];
  globalThis.fetch = async (url, o) => { assert.match(String(url), /^https:\/\/api\.telegram\.org\/bottest-only\//); if (answer === 'down') throw new Error('no network'); sent.push(JSON.parse(o.body)); return new Response('{}', { status: answer }); };
  try { await run(sent); } finally { globalThis.fetch = real; }
}
const tg = { TELEGRAM_BOT: 'test-only', TELEGRAM_CHAT: '1' };
const form = { kind: 'form', name: 'Dana', contact: 'dana@example.com', text: 'Hello', info: 'Site language: he' };

test('a message is kept and an alert goes out; a page opened before the update still works', async () => {
  const { addMessage } = await server;
  await withTelegram(200, async sent => {
    const env = { MSGS: store(), ...tg };
    const r = await addMessage(post(form), env);
    assert.equal(r.status, 200); assert.deepEqual(await r.json(), { ok: true, kept: true });
    assert.match(sent[0].text, /contact form\nName: Dana\nEmail: dana@example.com\nMessage: Hello\nSite language: he/);
    assert.equal((await addMessage(post({ kind: 'call', name: '', contact: '0500000000', text: 'Please call me back. (English)', page: '/' }), env)).status, 200);
    assert.match(sent[1].text, /please call back 0500000000/);
    assert.equal((await addMessage(post({ kind: 'cart', text: 'Order' }), env)).status, 200);
    assert.equal(sent.length, 2);
    assert.deepEqual(kept(env).map(m => m.kind).sort(), ['call', 'cart', 'form']);
    assert.equal(JSON.stringify(kept(env)).includes('Site language'), false);
  });
});
test('"ok" only when the message was kept or delivered', async () => {
  const { addMessage } = await server;
  await withTelegram(401, async () => {
    const env = { MSGS: store(), ...tg };   // kept, but the bot key is no longer good: sent for the visitor, a problem for the editor
    assert.equal((await addMessage(post(form), { ...env })).status, 200); assert.equal(problems(env), 1);
    assert.equal((await addMessage(post(form), { MSGS: store(true), ...tg })).status, 503);
    assert.equal((await addMessage(post(form), { ...tg })).status, 503);
  });
  await withTelegram('down', async () => assert.equal((await addMessage(post(form), { MSGS: store(true), ...tg })).status, 503));
  await withTelegram(200, async () => assert.deepEqual(await (await addMessage(post(form), { MSGS: store(true), ...tg })).json(), { ok: true, kept: false }));
  assert.equal((await addMessage(post(form), {})).status, 503);
  const off = { MSGS: store() };
  assert.equal((await addMessage(post(form), off)).status, 200); assert.equal(problems(off), 1);
});
test('strangers, floods, empty and oversized messages are refused', async () => {
  const { addMessage } = await server;
  await withTelegram(200, async sent => {
    const env = { MSGS: store(), ...tg };
    assert.equal((await addMessage(post(form, { origin: 'https://evilrozinglass.com' }), env)).status, 403);
    assert.equal((await addMessage(post({ kind: 'form', text: ' ' }), env)).status, 400);
    assert.equal((await addMessage(post(form, { 'content-length': '70000' }), env)).status, 413);
    assert.equal(sent.length, 0);
    const codes = []; for (let i = 0; i < 12; i++) codes.push((await addMessage(post(form), env)).status);
    assert.deepEqual(codes, [...Array(10).fill(200), 429, 429]); assert.equal(sent.length, 10);
    assert.equal((await addMessage(post(form, { 'cf-connecting-ip': '192.0.2.2' }), env)).status, 200);
    assert.equal((await addMessage(post({ kind: 'visit', info: 'Device: Android' }), env)).status, 200);
    assert.match(sent.at(-1).text, /2\+ minutes\nDevice: Android/); assert.equal(kept(env).length, 11);
  });
});
test('no service key in anything a browser gets', () => {
  for (const f of ['site.js', 'chat.js', 'review.html', 'index.template.html', 'chat-markup.html', 'editor/editor.html', 'editor/render.js', 'editor/preview.js', 'editor/merge.js'])
    assert.doesNotMatch(read(f), /\d{8,10}:[A-Za-z0-9_-]{30,}|api\.telegram\.org/, f);
});

/* ---------- the editor: two sets of changes ---------- */
const A = 'content/sections/a.json', B = 'content/sections/b.json', T = 'content/translations/a.json';
const base = () => ({ [A]: { texts: { one: '1', two: '2' }, on: true }, [B]: { list: ['x', 'y', 'z'] }, [T]: { of: 'A', items: [{ id: 'one', en: '1', he: 'א' }, { id: 'two', en: '2', he: 'ב' }] } });
const edit = f => { const c = base(); f(c); return c; };

test('only the code changed: my edit stays, nothing to ask', () => {
  const mine = edit(c => { c[A].texts.one = 'mine'; }), m = merge(base(), mine, base());
  assert.deepEqual(m, { merged: mine, conflicts: [], changed: [] });
});
test('different places: both changes are kept', () => {
  const m = merge(base(), edit(c => { c[A].texts.one = 'mine'; c[B].list = ['x', 'y', 'z', 'mine']; c['content/pages/new.json'] = { title_en: 'New' }; }),
    edit(c => { c[A].texts.two = 'theirs'; c[B].list = ['theirs', 'x', 'z']; c[T].items[1].he = 'חדש'; c[T].items.push({ id: 'three', en: '3', he: 'ג' }); }));
  assert.deepEqual(m.conflicts, []);
  assert.deepEqual(m.merged[A].texts, { one: 'mine', two: 'theirs' });
  assert.deepEqual(m.merged[B].list, ['theirs', 'x', 'z', 'mine']);
  assert.deepEqual(m.merged[T].items.map(i => i.he), ['א', 'חדש', 'ג']);
  assert.ok(m.merged['content/pages/new.json']); assert.deepEqual(m.changed.sort(), [A, B, T]);
});
test('the same place: asks, keeps mine meanwhile, and follows the choice', () => {
  const mine = edit(c => { c[A].texts.one = 'mine'; c[T].items[0].he = 'שלי'; }), theirs = edit(c => { c[A].texts.one = 'theirs'; c[T].items[0].he = 'שלהם'; });
  const m = merge(base(), mine, theirs);
  assert.deepEqual(m.conflicts.map(c => [c.mine, c.theirs]), [['mine', 'theirs'], ['שלי', 'שלהם']]);
  assert.equal(m.merged[A].texts.one, 'mine');
  const done = merge(base(), mine, theirs, { [m.conflicts[0].id]: 'theirs', [m.conflicts[1].id]: 'mine' });
  assert.deepEqual(done.conflicts, []); assert.equal(done.merged[A].texts.one, 'theirs'); assert.equal(done.merged[T].items[0].he, 'שלי');
  assert.deepEqual(merge(base(), mine, mine).conflicts, []);
});
test('deleted on one side, changed on the other: asks', () => {
  const gone = edit(c => { delete c[B]; }), changed = edit(c => { c[B].list = ['x']; });
  assert.equal(merge(base(), gone, changed).conflicts.length, 1); assert.equal(merge(base(), changed, gone).conflicts.length, 1);
  const id = merge(base(), gone, changed).conflicts[0].id;
  assert.equal(B in merge(base(), gone, changed, { [id]: 'mine' }).merged, false);
  assert.equal(B in merge(base(), gone, base()).merged, false);
});
test('lists: one order wins only when one side moved things; the same row changed twice asks', () => {
  const L = (l) => ({ [B]: { list: l } }), run = (b, m, t) => merge(L(b), L(m), L(t));
  assert.deepEqual(run(['a', 'b', 'c'], ['a', 'b', 'c', 'd'], ['c', 'a', 'b']).merged[B].list, ['c', 'd', 'a', 'b']);
  assert.equal(run(['a', 'b', 'c'], ['b', 'a', 'c'], ['a', 'c', 'b']).conflicts.length, 1);
  assert.equal(run(['a', 'b'], ['a1', 'b'], ['a2', 'b']).conflicts.length, 1);
  assert.equal(run(['a', 'b'], ['a1', 'b', 'n'], ['a2', 'b']).conflicts.length, 1);
  const asks = (b, m, t) => assert.equal(run(b, m, t).conflicts.length, 1);
  asks([{ t: 1, u: 1 }], [{ t: 2, u: 1 }], [{ t: 1, u: 2 }]);
  asks(['a', 'b', 'c'], ['a', 'c'], ['a', 'b1', 'c']);        // I delete a row, they edit it
  asks(['a', 'b', 'c'], ['a', 'b1', 'c'], ['b', 'a', 'c']);   // I edit a row, they move it
  assert.deepEqual(run(['a', 'b', 'c'], ['a', 'c'], ['c', 'a', 'b']).merged[B].list, ['c', 'a']);
});
test('rows with a name (a piece, a kind of section): moved here and edited there is both', () => {
  const p = (piece, ...photos) => ({ piece, photos }), run = (b, m, t) => merge({ [B]: { list: b } }, { [B]: { list: m } }, { [B]: { list: t } });
  const base3 = [p('a', '1'), p('b', '2'), p('c', '3')];
  const r = run(base3, [p('c', '3'), p('a', '1'), p('b', '2')], [p('a', '1'), p('b', '2'), p('c', '3', '4')]);
  assert.deepEqual(r.conflicts, []); assert.deepEqual(r.merged[B].list, [p('c', '3', '4'), p('a', '1'), p('b', '2')]);
  assert.equal(run(base3, [p('a', '1'), p('b', '2')], [p('a', '1'), p('b', '2'), p('c', '3', '4')]).conflicts.length, 1);
  assert.equal(run(base3, [p('a', '1'), p('b', '2'), p('new', 'n')], [p('a', '1'), p('b', '2'), p('c', '3', '4')]).conflicts.length, 1);
  assert.deepEqual(run(base3, base3.concat(p('d', '5')), [p('e', '6')].concat(base3)).merged[B].list.map(x => x.piece), ['e', 'a', 'b', 'c', 'd']);
});
test('bringing in changes keeps the objects an open window works on', () => {
  const old = { a: { x: 1, gone: 1 }, list: [{ type: 'one', v: 1 }, { type: 'two', v: 2 }] }, a = old.a, l = old.list, two = old.list[1];
  const now = { a: { x: 2 }, list: [{ type: 'new', v: 0 }, { type: 'one', v: 1 }, { type: 'two', v: 3 }], b: 1 };
  assert.deepEqual(globalThis.rgPatch(old, now), now); assert.equal(old.a, a); assert.equal(old.list, l); assert.equal(old.list[2], two);
});
test('a file that is already gone does not stop a save', async () => {
  const { save } = await require('./load_server.cjs')(['save']), base = 'a'.repeat(40); let made;
  const Q = async (q, v) => { if (/^query/.test(q)) { assert.equal(v.p1, base + ':images/media/here.jpg'); return { repository: { f0: null, f1: { __typename: 'Blob' } } }; } made = v.i; return { createCommitOnBranch: { commit: { oid: 'b'.repeat(40) } } }; };
  await save(null, Q, {}, { base, remove: ['images/media/gone.jpg', 'images/media/here.jpg'] }, 'e@example.com');
  assert.deepEqual(made.fileChanges.deletions, [{ path: 'images/media/here.jpg' }]);
  assert.equal((await save(null, async () => ({ repository: { f0: null } }), {}, { base, remove: ['images/media/gone.jpg'] }, 'e@example.com')).unchanged, true);
});
