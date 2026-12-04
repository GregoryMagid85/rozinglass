/* Marketing subscriptions: double opt-in, consent evidence, unsubscribe and suppression.
   Pure logic over a KV-like store ({get, put, delete}). No route is exported here, so Pages does not expose it.
   Nothing is sent unless a provider is configured AND MARKETING_ENABLED is set; default is "held" (queued locally).
   Anti-enumeration: start() always answers the same way, whatever the address. */

export const DEFAULTS = {
  TOKEN_TTL_MS: 24 * 60 * 60 * 1000,      // confirmation link lives 24 h
  RESEND_COOLDOWN_S: 5 * 60,              // at least 5 min between emails to one address
  MAX_VERIFY_PER_DAY: 3,                  // per address, per UTC day
  BLOCK_AFTER_REPORT_S: 30 * 24 * 3600,   // "not me" report blocks new requests for 30 days
  CONSENT_VERSION: 'newsletter-v1',       // bump when the consent wording changes
};

const enc = new TextEncoder();
export async function sha256Hex(text) {
  const d = await crypto.subtle.digest('SHA-256', enc.encode(String(text)));
  return [...new Uint8Array(d)].map(b => b.toString(16).padStart(2, '0')).join('');
}
export function randomToken() {
  const b = new Uint8Array(32); crypto.getRandomValues(b);
  return btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function normalizeEmail(raw) {
  const e = String(raw || '').trim().toLowerCase();
  if (e.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e)) return null;
  return e;
}
const dayKey = now => new Date(now).toISOString().slice(0, 10);

/* Configuration comes from env (Cloudflare secrets/vars), never hard-coded contact details. */
export function config(env = {}) {
  const n = (v, d) => (Number.isFinite(+v) && v !== undefined && v !== '' ? +v : d);
  return {
    ...DEFAULTS,
    TOKEN_TTL_MS: n(env.MARKETING_TOKEN_TTL_MS, DEFAULTS.TOKEN_TTL_MS),
    RESEND_COOLDOWN_S: n(env.MARKETING_RESEND_COOLDOWN_S, DEFAULTS.RESEND_COOLDOWN_S),
    MAX_VERIFY_PER_DAY: n(env.MARKETING_MAX_VERIFY_PER_DAY, DEFAULTS.MAX_VERIFY_PER_DAY),
    enabled: env.MARKETING_ENABLED === '1',
    replyAddress: env.MARKETING_REPLY_ADDRESS || '',   // owner must set; nothing is invented
    privacyUrl: env.MARKETING_PRIVACY_URL || '',
    siteUrl: env.MARKETING_SITE_URL || '',
  };
}

/* Provider adapter. The default holds mail locally; a real provider is added later behind the same method. */
export function heldProvider(store) {
  return {
    name: 'held',
    async send(msg) {
      await store.put('outbox:' + (await sha256Hex(msg.id)), JSON.stringify({ kind: msg.kind, status: 'held', when: Date.now() }), { expirationTtl: 60 * 60 * 24 * 7 });
      return { status: 'held' };
    },
  };
}

export function verificationEmail(cfg, token) {
  const link = (cfg.siteUrl || '') + '/confirm#' + token;
  const text = [
    'You asked to receive news from Rozin Glass.',
    '',
    'To confirm, open this link (it works once and expires in 24 hours):',
    link,
    '',
    'No subscription starts until you confirm.',
    'If you did not ask for this, do nothing. No action is needed and you will not be subscribed.',
    'To report an unwanted request, reply to this email or write to: ' + (cfg.replyAddress || '(address not set yet)'),
    'Privacy Policy: ' + (cfg.privacyUrl || '(link not set yet)'),
  ].join('\n');
  return { subject: 'Please confirm your subscription', text };
}

/* Start: consent -> pending record -> verification email. Always returns the same answer. */
export async function startSubscription(store, env, { email, lang, consent, source }) {
  const cfg = config(env), reply = { ok: true, message: 'If the address is valid, we have sent a confirmation email.' };
  const addr = normalizeEmail(email);
  if (!addr || consent !== true) return { ok: false, message: 'Please enter an email and tick the consent box.' };
  const h = await sha256Hex(addr), now = Date.now();

  if (await store.get('sup:' + h)) return reply;               // suppressed: nothing sent, same answer
  if (await store.get('block:' + h)) return reply;              // reported as unwanted: nothing sent
  if (await store.get('vcd:' + h)) return reply;                // cooldown: nothing sent
  const cnt = 'vc:' + h + ':' + dayKey(now), c = +(await store.get(cnt) || 0);
  if (c >= cfg.MAX_VERIFY_PER_DAY) return reply;                // daily cap: nothing sent
  await store.put(cnt, String(c + 1), { expirationTtl: 2 * 24 * 3600 });
  await store.put('vcd:' + h, '1', { expirationTtl: Math.max(60, cfg.RESEND_COOLDOWN_S) });  // KV minimum is 60 s

  const token = randomToken(), th = await sha256Hex(token);
  await store.put('mt:' + th, JSON.stringify({ h, exp: now + cfg.TOKEN_TTL_MS, used: false, consentVersion: cfg.CONSENT_VERSION, lang: ['en', 'he', 'ru'].includes(lang) ? lang : 'en', source: String(source || '').slice(0, 40), requested: now }), { expirationTtl: Math.ceil(cfg.TOKEN_TTL_MS / 1000) + 60 });

  const mail = verificationEmail(cfg, token);
  const provider = cfg.enabled ? (env.MARKETING_PROVIDER_ADAPTER || heldProvider(store)) : heldProvider(store);
  // The address itself is kept only in the pending record and the email; the lookup key is its hash.
  await store.put('pa:' + h, addr, { expirationTtl: Math.ceil(cfg.TOKEN_TTL_MS / 1000) + 60 });
  await provider.send({ id: th, kind: 'verification', to: addr, subject: mail.subject, text: mail.text });
  return reply;
}

/* Confirm: runs only on an explicit POST from the confirmation page (never on a plain link open). */
export async function confirmSubscription(store, env, token) {
  const cfg = config(env);
  if (!/^[A-Za-z0-9_-]{30,80}$/.test(String(token || ''))) return { ok: false, message: 'This link is not valid.' };
  const th = await sha256Hex(token), raw = await store.get('mt:' + th);
  if (!raw) return { ok: false, message: 'This link is not valid or was already used.' };
  const p = JSON.parse(raw);
  if (p.used || p.exp < Date.now()) return { ok: false, message: 'This link has expired or was already used.' };
  // Mark used first, then re-check: a second request arriving in the same moment still sees used=true.
  p.used = true; await store.put('mt:' + th, JSON.stringify(p), { expirationTtl: 300 });
  if (await store.get('sup:' + p.h) || await store.get('block:' + p.h)) return { ok: false, message: 'We could not confirm this subscription.' };
  const addr = await store.get('pa:' + p.h);
  if (!addr) return { ok: false, message: 'This link is not valid.' };
  const now = Date.now();
  await store.put('sub:' + p.h, JSON.stringify({ state: 'active', lang: p.lang, since: now, consentVersion: p.consentVersion }));
  // Consent evidence: what was agreed, to which wording, when, from which page. No raw IP is stored.
  await store.put('ce:' + p.h + ':' + now, JSON.stringify({ event: 'confirmed', channel: 'email', consentVersion: p.consentVersion, source: p.source, requested: p.requested, confirmed: now, tokenId: th.slice(0, 12) }));
  await store.delete('mt:' + th);
  return { ok: true, message: 'Thank you. Your subscription is confirmed.' };
}

/* Unsubscribe: an explicit request always wins. Cancels any pending request and suppresses the address. */
export async function unsubscribe(store, env, rawEmail, reason = 'unsubscribe') {
  const addr = normalizeEmail(rawEmail); if (!addr) return { ok: true };
  const h = await sha256Hex(addr);
  await store.put('sup:' + h, JSON.stringify({ reason: String(reason).slice(0, 40), at: Date.now() }));
  await store.put('sub:' + h, JSON.stringify({ state: 'unsubscribed', since: Date.now() }));
  await store.put('ce:' + h + ':' + Date.now(), JSON.stringify({ event: 'unsubscribed', channel: 'email', reason: String(reason).slice(0, 40), at: Date.now() }));
  return { ok: true, message: 'You are unsubscribed. You will not receive marketing emails from us.' };
}

/* "Not me": cancels pending confirmations for that address, invalidates its tokens, blocks repeat requests. */
export async function reportUnwanted(store, env, rawEmail) {
  const cfg = config(env), addr = normalizeEmail(rawEmail); if (!addr) return { ok: true };
  const h = await sha256Hex(addr);
  await store.put('block:' + h, JSON.stringify({ at: Date.now() }), { expirationTtl: cfg.BLOCK_AFTER_REPORT_S });
  await store.delete('pa:' + h);
  return { ok: true, message: 'Thank you. We will not contact this address again.' };
}

/* Cheap check before any campaign or send: suppression always overrides older consent. */
export async function mayReceiveMarketing(store, rawEmail) {
  const addr = normalizeEmail(rawEmail); if (!addr) return false;
  const h = await sha256Hex(addr);
  if (await store.get('sup:' + h) || await store.get('block:' + h)) return false;
  const s = JSON.parse(await store.get('sub:' + h) || 'null');
  return !!s && s.state === 'active';
}
