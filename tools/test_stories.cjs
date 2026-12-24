/* Stories: the editor (JavaScript) and the Publish step (Python) must count words and fingerprint the text the same way,
   and the word spans on a page must match the audio's word times. */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

const editor = readFileSync(join(__dirname, '..', 'editor', 'editor.html'), 'utf8');
const grab = name => { const m = new RegExp('(?:function ' + name + '\\(|const ' + name + '=)').exec(editor); assert.ok(m, name + ' not found'); return m.index; };
// pull the small helper functions out of the editor and run them here (a fake document stands in for the browser)
const start = grab('stUnesc'), end = editor.indexOf('const stChip=');
const code = editor.slice(start, end).replace(/const stVoice=[^\n]*\n/, '').replace(/const stHash=[^\n]*\n/, '');
const entities = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&nbsp;': '\u00a0', '&quot;': '"', '&#39;': "'" };
global.document = { createElement: () => ({ set innerHTML(v) { this.value = v.replace(/&#?\w+;/g, m => entities[m] ?? m); } }) };
const js = new Function(code + '\nreturn { stScript, stFnv };')();

const SAMPLES = [
  { title_en: 'The Bubble  That Refused', body_en: '<p>It was hot.&nbsp;Very hot &amp; bright.</p><ul><li>One</li><li>Two <b>bold</b> words</li></ul>' },
  { title_en: 'סיפור קצר', body_en: '<p>שלום עולם, זה סיפור.</p><p>עוד שורה</p>' },
  { title_en: 'Emoji ☕ and "quotes"', body_en: '<div>One</div><div>Two<br>three</div>' }
];
const py = `
import json, sys
sys.path.insert(0, 'tools'); import story_tools as T
out = []
for d in json.loads(sys.stdin.read()):
    out.append({'script': T.script(d), 'hash': T.fnv(T.script(d) + '|voice1')})
print(json.dumps(out, ensure_ascii=False))`;

test('the editor and Publish agree on the read-aloud text and its fingerprint', () => {
  const res = JSON.parse(execFileSync('python3', ['-c', py], { input: JSON.stringify(SAMPLES), cwd: join(__dirname, '..') }).toString());
  SAMPLES.forEach((d, i) => {
    assert.equal(js.stScript(d), res[i].script, 'script differs for sample ' + i);
    assert.equal(js.stFnv(js.stScript(d) + '|voice1'), res[i].hash, 'hash differs for sample ' + i);
  });
});

test('the words on a built story page match the sample audio word times', { timeout: 120000 }, t => {
  const root = join(__dirname, '..');
  execFileSync('python3', ['build.py'], { cwd: root, env: { ...process.env, STORIES_PREVIEW: '1' }, stdio: 'pipe' });   // drafts are built too, to look at them
  t.after(() => execFileSync('python3', ['build.py'], { cwd: root, stdio: 'pipe' }));   // leave the normal build behind
  const html = readFileSync(join(__dirname, '..', '_site', 'stories', 'sample-the-bubble', 'index.html'), 'utf8');
  const spans = (html.match(/<span class="w" data-i="\d+">/g) || []).length;
  const n = +/data-n="(\d+)"/.exec(html)[1];
  const times = JSON.parse(readFileSync(join(__dirname, '..', '_site', 'media', 'stories', 'sample-the-bubble', 'en.json'), 'utf8'));
  assert.equal(spans, n); assert.equal(times.length, n);
});
