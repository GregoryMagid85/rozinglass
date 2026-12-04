// Run: node --test tests/
// Synthetic data only. No email leaves this process: the default provider holds mail.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startSubscription, confirmSubscription, unsubscribe, reportUnwanted, mayReceiveMarketing, sha256Hex, normalizeEmail } from '../functions/lib/marketing.js';

function fakeStore() {
  const m = new Map();
  return {
    m,
    async get(k) { return m.has(k) ? m.get(k) : null; },
    async put(k, v) { m.set(k, String(v)); },
    async delete(k) { m.delete(k); },
    async list({ prefix }) { return { keys: [...m.keys()].filter(k => k.startsWith(prefix)).map(name => ({ name })) }; },
  };
}
const ENV = { MARKETING_SITE_URL: 'https://example.test', MARKETING_REPLY_ADDRESS: 'reply@example.test', MARKETING_PRIVACY_URL: 'https://example.test/privacy' };

test('email normalization rejects junk and accepts simple addresses', () => {
  assert.equal(normalizeEmail(' Test@Example.TEST '), 'test@example.test');
  assert.equal(normalizeEmail('not-an-email'), null);
  assert.equal(normalizeEmail('a b@c.d'), null);
});

test('no consent tick -> nothing stored', async () => {
  const s = fakeStore();
  const r = await startSubscription(s, ENV, { email: 'a@example.test', consent: false });
  assert.equal(r.ok, false);
  assert.equal(s.m.size, 0);
});

test('start answers the same for valid, suppressed and cooldown addresses (no enumeration)', async () => {
  const s = fakeStore();
  const a = await startSubscription(s, ENV, { email: 'a@example.test', consent: true, lang: 'en', source: 'footer' });
  await unsubscribe(s, ENV, 'b@example.test');
  const b = await startSubscription(s, ENV, { email: 'b@example.test', consent: true, lang: 'en', source: 'footer' });
  const c = await startSubscription(s, ENV, { email: 'a@example.test', consent: true, lang: 'en', source: 'footer' });
  assert.deepEqual(a, b);
  assert.deepEqual(a, c);
});

test('provider held by default: a pending record exists but no subscription is active', async () => {
  const s = fakeStore();
  await startSubscription(s, ENV, { email: 'c@example.test', consent: true, lang: 'he', source: 'footer' });
  assert.equal(await mayReceiveMarketing(s, 'c@example.test'), false);
  const held = [...s.m.keys()].filter(k => k.startsWith('outbox:'));
  assert.equal(held.length, 1, 'verification message held in outbox');
});

test('confirm is single-use and expired tokens are refused', async () => {
  const s = fakeStore();
  // generate a token the way the code does, then store its pending record by hand (test only)
  const token = 'T'.repeat(43);
  const th = await sha256Hex(token), h = await sha256Hex('d@example.test');
  await s.put('pa:' + h, 'd@example.test');
  await s.put('mt:' + th, JSON.stringify({ h, exp: Date.now() + 60000, used: false, consentVersion: 'v', lang: 'en', source: 'x', requested: Date.now() }));
  assert.equal((await confirmSubscription(s, ENV, token)).ok, true);
  assert.equal((await confirmSubscription(s, ENV, token)).ok, false, 'replay refused');
  assert.equal(await mayReceiveMarketing(s, 'd@example.test'), true);

  const old = 'E'.repeat(43), oth = await sha256Hex(old);
  await s.put('pa:' + h, 'd@example.test');
  await s.put('mt:' + oth, JSON.stringify({ h, exp: Date.now() - 1, used: false, consentVersion: 'v', lang: 'en', source: 'x', requested: 0 }));
  assert.equal((await confirmSubscription(s, ENV, old)).ok, false, 'expired refused');
});

test('unsubscribe overrides an active subscription and blocks confirmation', async () => {
  const s = fakeStore();
  const token = 'U'.repeat(43), th = await sha256Hex(token), h = await sha256Hex('e@example.test');
  await s.put('pa:' + h, 'e@example.test');
  await s.put('mt:' + th, JSON.stringify({ h, exp: Date.now() + 60000, used: false, consentVersion: 'v', lang: 'en', source: 'x', requested: Date.now() }));
  await unsubscribe(s, ENV, 'e@example.test');
  assert.equal(await mayReceiveMarketing(s, 'e@example.test'), false);
  assert.equal((await confirmSubscription(s, ENV, token)).ok, false);
});

test('"not me" report cancels pending request and blocks further requests', async () => {
  const s = fakeStore();
  const token = 'R'.repeat(43), th = await sha256Hex(token), h = await sha256Hex('f@example.test');
  await s.put('pa:' + h, 'f@example.test');
  await s.put('mt:' + th, JSON.stringify({ h, exp: Date.now() + 60000, used: false, consentVersion: 'v', lang: 'en', source: 'x', requested: Date.now() }));
  await reportUnwanted(s, ENV, 'f@example.test');
  assert.equal((await confirmSubscription(s, ENV, token)).ok, false);
  const before = [...s.m.keys()].filter(k => k.startsWith('outbox:')).length;
  await startSubscription(s, ENV, { email: 'f@example.test', consent: true, lang: 'en', source: 'x' });
  assert.equal([...s.m.keys()].filter(k => k.startsWith('outbox:')).length, before, 'no new mail after report');
});

test('daily cap: no more than MAX_VERIFY_PER_DAY mails per address', async () => {
  const s = fakeStore();
  const env = { ...ENV, MARKETING_RESEND_COOLDOWN_S: '0' };
  for (let i = 0; i < 6; i++) await startSubscription(s, env, { email: 'g@example.test', consent: true, lang: 'en', source: 'x' });
  const sent = [...s.m.keys()].filter(k => k.startsWith('outbox:')).length;
  assert.ok(sent <= 3, 'at most 3 per day, got ' + sent);
});
