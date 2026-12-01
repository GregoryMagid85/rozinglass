// Run: node --test tools/test_review_fixes.cjs
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const root = path.resolve(__dirname, '..');
const read = p => fs.readFileSync(path.join(root, p), 'utf8');
const api = import('data:text/javascript;base64,' + Buffer.from(read('functions/api/[[path]].js') + '\nexport { save };').toString('base64'));

test('optimistic save uses supplied base; stale snapshot is rejected without retry or overwrite', async () => {
  const { save } = await api;
  const base = 'a'.repeat(40), head = 'b'.repeat(40), newHead = 'c'.repeat(40);
  let calls = 0;
  const Q = async (_query, vars) => {
    calls++;
    assert.equal(vars.i.expectedHeadOid, base);
    if (vars.i.expectedHeadOid !== head) throw new Error('expectedHeadOid does not match current head');
  };
  const payload = { base, files: { 'content/settings.json': { test: true } } };
  await assert.rejects(save(null, Q, {}, payload, 'editor@example.com'), e => e.status === 409);
  assert.equal(calls, 1);
  await assert.rejects(save(null, Q, {}, { ...payload, base: null }, 'editor@example.com'), e => e.status === 409);
  assert.equal(calls, 1);
  const result = await save(null, async (_q, vars) => {
    assert.equal(vars.i.expectedHeadOid, base);
    return { createCommitOnBranch: { commit: { oid: newHead } } };
  }, {}, payload, 'editor@example.com');
  assert.equal(result.head, newHead);
});

test('cart removes the displayed product by ID even when an earlier saved product is unavailable', () => {
  const source = read('site.js');
  const handler = source.match(/var r = e\.target\.closest\('\[data-rm\]'\); if \(r\) \{([^\n]+)\}/)[1];
  const remove = new Function('cart', 'r', 'saveCart', 'drawCart', handler);
  const cart = ['unavailable', 'visible', 'other'];
  remove(cart, { dataset: { rm: 'visible' } }, () => {}, () => {});
  assert.deepEqual(cart, ['unavailable', 'other']);
  remove(cart, { dataset: { rm: 'missing' } }, () => {}, () => {});
  assert.deepEqual(cart, ['unavailable', 'other']);
});

test('hero video predicate agrees between Python build and preview for local/remote/warning cases', () => {
  const expression = read('editor/render.js').match(/S\.design\.hero_video = (.*?);/)[1];
  const preview = new Function('tb', 'return ' + expression);
  const python = read('build.py').match(/hero_video=(.*?)\, statement_image=/)[1];
  const fixtures = [
    { video: null }, { video: '' }, { video: 'media/a.mp4' },
    { video: 'media/a.mp4', video_check: '⚠ missing' },
    { video: 'https://example.com/a.mp4', video_check: '⚠ stale warning' }
  ];
  const { execFileSync } = require('node:child_process');
  const expected = JSON.parse(execFileSync('python', ['-c', 'import json,sys\ncases=json.loads(sys.argv[1])\nprint(json.dumps([eval(sys.argv[2], {"_tb":x}) for x in cases]))', JSON.stringify(fixtures), python], { encoding: 'utf8' }));
  assert.deepEqual(fixtures.map(preview), expected);
});
