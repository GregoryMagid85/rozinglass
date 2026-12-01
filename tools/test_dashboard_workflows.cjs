const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

const source = readFileSync(join(__dirname, '..', 'functions', 'api', '[[path]].js'), 'utf8');
const server = import('data:text/javascript;base64,' + Buffer.from(source + '\nexport { qaAssign, listMessages, removeMessages };').toString('base64'));

function storage() {
  const entries = new Map();
  return {
    entries,
    async list({ prefix, limit = 1000, cursor }) {
      const keys = [...entries].filter(([key]) => key.startsWith(prefix)).map(([name, data]) => ({ name, metadata: data.meta }));
      const offset = Number(cursor || 0);
      const end = offset + limit;
      return { keys: keys.slice(offset, end), list_complete: end >= keys.length, cursor: String(end) };
    },
    async get(key, type) {
      const value = entries.get(key)?.value;
      return value == null ? null : type === 'json' ? JSON.parse(value) : value;
    },
    async put(key, value, options) { entries.set(key, { value, meta: options?.metadata }); },
    async delete(key) { entries.delete(key); }
  };
}

const post = data => new Request('https://example.com', { method: 'POST', body: JSON.stringify(data) });

test('QA requests can be sent to all active testers or selected testers; reports stay scoped', async () => {
  const { qaAssign, guestApi } = await server;
  const env = { MSGS: storage(), GITHUB_TOKEN: 'test-only' };
  for (const [index, email] of ['first@example.com', 'Second@example.com', 'expired@example.com'].entries()) {
    await env.MSGS.put('gt:' + index, '', { metadata: { email, exp: Date.now() + (index < 2 ? 60000 : -1) } });
  }
  const publicTask = await qaAssign(env, post({ title: 'Check mobile', all: true }));
  const privateTask = await qaAssign(env, post({ title: 'Check cart', recipients: ['SECOND@example.com', 'expired@example.com'] }));
  assert.deepEqual(publicTask.recipients.sort(), ['first@example.com', 'second@example.com']);
  assert.deepEqual(privateTask.recipients, ['second@example.com']);
  const response = await guestApi(new Request('https://example.com'), env, '/qa/tasks', { email: 'first@example.com' });
  const tasks = await response.json();
  assert.deepEqual(tasks.map(task => task.id), [publicTask.id]);
  assert.equal('recipients' in tasks[0], false);
  await assert.rejects(guestApi(post({ task: privateTask.id, text: 'Wrong tester' }), env, '/qa/note', { email: 'first@example.com' }));
  await guestApi(post({ task: privateTask.id, text: 'Passed' }), env, '/qa/note', { email: 'Second@example.com' });
  const mine = await guestApi(new Request('https://example.com'), env, '/qa/mine', { email: 'second@example.com' });
  assert.equal((await mine.json())[0].task, privateTask.id);
});

test('message history paginates and deletion is scoped to explicit message IDs', async () => {
  const { listMessages, removeMessages } = await server;
  const env = { MSGS: storage() };
  for (let i = 0; i < 201; i++) await env.MSGS.put('m:' + i, JSON.stringify({ text: String(i) }));
  await env.MSGS.put('qa:note', 'untouched');
  const page = await listMessages(env);
  assert.equal(page.messages.length, 200);
  assert.equal((await listMessages(env, page.next)).messages.length, 1);
  assert.equal((await removeMessages(env, post({ ids: ['m:0', 'qa:note'] }))).status, 400);
  assert.ok(await env.MSGS.get('m:0'));
  const result = await (await removeMessages(env, post({ ids: ['m:0', 'm:0'] }))).json();
  assert.deepEqual(result, { removed: ['m:0'], failed: false });
  assert.equal(await env.MSGS.get('m:0'), null);
  assert.equal(await env.MSGS.get('qa:note'), 'untouched');
});
