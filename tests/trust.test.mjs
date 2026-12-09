import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { generateKeyPairSync, sign, createHash } from 'node:crypto';
import { AuthService } from '../server/auth.mjs';
import { Providers } from '../server/providers.mjs';
import { TrustService, normalizePhone } from '../server/trust.mjs';
const reject = (fn, code) => assert.rejects(fn, (e) => e.code === code);
const throws = (fn, code) => assert.throws(fn, (e) => e.code === code);
async function fixture(t, env = {}) {
  const dir = await mkdtemp(join(tmpdir(), 'winwin-trust-')),
    sms = [],
    mail = [];
  let now = Date.now();
  const auth = new AuthService({
    database: join(dir, 'db.sqlite'),
    secret: 'trust-test-secret-'.repeat(5),
    mail: async (m) => mail.push(m),
    clock: () => now,
  });
  const providers = new Providers(env, 'http://127.0.0.1:3000');
  const trust = new TrustService(auth, providers, { smsOutbox: async (m) => sms.push(m) });
  t.after(async () => {
    auth.close();
    await rm(dir, { recursive: true, force: true });
  });
  return {
    auth,
    providers,
    trust,
    sms,
    mail,
    tick: (n) => {
      now += n;
    },
  };
}
async function phoneUser(f, phone = '0812345678') {
  const start = await f.trust.phoneStart({ phone, name: 'คนทดสอบ', terms: true }, '', 'test');
  return f.trust.phoneVerify({ challengeId: start.challengeId, code: f.sms.at(-1).code }, 'test');
}
test('phone signup/login verifies phone only; challenge expires, cannot replay, secrets remain server-side', async (t) => {
  const f = await fixture(t);
  assert.equal(normalizePhone('081 234 5678'), '+66812345678');
  throws(() => normalizePhone('+12025550123'), 'INVALID_PHONE');
  await reject(
    () => f.trust.phoneStart({ phone: '0812345678', terms: false }, '', 'test'),
    'TERMS_REQUIRED',
  );
  const start = await f.trust.phoneStart(
    { phone: '0812345678', name: 'คนทดสอบ', terms: true },
    '',
    'test',
  );
  assert.equal(f.auth.get('SELECT count(*) n FROM users').n, 0);
  assert(!JSON.stringify(start).includes(f.sms.at(-1).code));
  const dbRow = f.auth.get('SELECT * FROM phone_challenges WHERE id=?', start.challengeId);
  assert.notEqual(dbRow.code_hash, f.sms.at(-1).code);
  await reject(
    () => f.trust.phoneVerify({ challengeId: start.challengeId, code: 'x' }, 'test'),
    'OTP_INVALID',
  );
  const login = await f.trust.phoneVerify(
    { challengeId: start.challengeId, code: f.sms.at(-1).code },
    'test',
  );
  assert(login.user.phoneVerified);
  assert(!login.user.emailVerified);
  assert.equal(login.user.email, null);
  assert(!login.user.passwordEnabled);
  assert.deepEqual(login.user.methods, ['phone']);
  assert(!f.trust.status(login.token).identity.verified);
  throws(() => f.trust.requireWorkAccess(login.token), 'IDENTITY_REQUIRED');
  await reject(
    () => f.trust.phoneVerify({ challengeId: start.challengeId, code: f.sms.at(-1).code }, 'test'),
    'OTP_INVALID',
  );
  f.tick(31000);
  const again = await phoneUser(f);
  assert.equal(again.user.id, login.user.id);
  f.tick(31000);
  const expires = await f.trust.phoneStart({ phone: '0812345678', terms: true }, '', 'test');
  f.tick(300001);
  await reject(
    () =>
      f.trust.phoneVerify({ challengeId: expires.challengeId, code: f.sms.at(-1).code }, 'test'),
    'OTP_INVALID',
  );
});
test('phone linking requires recent authentication and cannot steal a phone or unlock an unrelated account', async (t) => {
  const f = await fixture(t),
    a = await phoneUser(f),
    b = await phoneUser(f, '0898765432');
  f.tick(31000);
  const link = await f.trust.phoneStart({ phone: '0812345678', intent: 'link' }, b.token, 'test');
  await reject(
    () => f.trust.phoneVerify({ challengeId: link.challengeId, code: f.sms.at(-1).code }, 'test'),
    'ACCOUNT_LINK_CONFLICT',
  );
  assert.equal(f.auth.me(a.token).user.id, a.user.id);
  assert.equal(f.auth.me(b.token).user.id, b.user.id);
  f.tick(300001);
  await reject(
    () => f.trust.phoneStart({ phone: '0861234567', intent: 'link' }, b.token, 'test'),
    'REAUTH_REQUIRED',
  );
});
test('OTP guesses capped and live mode never falls back to a developer SMS code', async (t) => {
  const f = await fixture(t),
    start = await f.trust.phoneStart(
      { phone: '0812345678', name: 'คนทดสอบ', terms: true },
      '',
      'test',
    );
  const code = f.sms.at(-1).code,
    wrong = code === '000000' ? '999999' : '000000';
  for (let n = 0; n < 5; n++)
    await reject(
      () => f.trust.phoneVerify({ challengeId: start.challengeId, code: wrong }, 'test'),
      'OTP_INVALID',
    );
  await reject(
    () => f.trust.phoneVerify({ challengeId: start.challengeId, code }, 'test'),
    'OTP_INVALID',
  );
  const live = await fixture(t, { NODE_ENV: 'production' });
  await reject(
    () => live.trust.phoneStart({ phone: '0812345678', name: 'คนทดสอบ', terms: true }, '', 'test'),
    'SMS_NOT_CONFIGURED',
  );
});
const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
function jwt(claims, header = { alg: 'RS256', kid: 'key1' }) {
  const parts = [header, claims].map((v) => Buffer.from(JSON.stringify(v)).toString('base64url'));
  return (
    parts.join('.') +
    '.' +
    sign('RSA-SHA256', Buffer.from(parts.join('.')), privateKey).toString('base64url')
  );
}
function googleMock(f, overrides = {}) {
  f.providers.request = async (url, options) => {
    const flow = f.auth.get('SELECT * FROM oauth_flows ORDER BY rowid DESC LIMIT 1');
    let value;
    if (url.endsWith('openid-configuration'))
      value = {
        issuer: 'https://accounts.google.com',
        authorization_endpoint: 'https://accounts.google.com/auth',
        token_endpoint: 'https://oauth2.googleapis.com/token',
        jwks_uri: 'https://www.googleapis.com/keys',
      };
    else if (url.endsWith('/keys'))
      value = {
        keys: [{ ...publicKey.export({ format: 'jwk' }), kid: 'key1', alg: 'RS256', use: 'sig' }],
      };
    else if (url.endsWith('/token')) {
      assert.equal(options.body.get('code_verifier'), flow.verifier);
      value = {
        id_token: jwt({
          iss: 'https://accounts.google.com',
          aud: 'test-client',
          sub: 'external-subject',
          nonce: flow.nonce,
          exp: Math.floor(Date.now() / 1000) + 300,
          iat: Math.floor(Date.now() / 1000),
          name: 'ผู้ใช้ Google',
          email: 'google@example.test',
          email_verified: true,
          ...overrides,
        }),
      };
    } else throw new Error('Unexpected provider endpoint');
    return { ok: true, json: async () => value };
  };
}
const googleEnv = {
  WINWIN_GOOGLE_CLIENT_ID: 'test-client',
  WINWIN_GOOGLE_CLIENT_SECRET: 'test-secret',
};
test('Google OIDC validates PKCE, signature, issuer, audience, nonce, expiry and browser binding', async (t) => {
  const f = await fixture(t, googleEnv);
  googleMock(f);
  const start = await f.trust.oauthStart('google', { terms: true }, '', 'test'),
    url = new URL(start.url),
    state = url.searchParams.get('state');
  const flow = f.auth.get('SELECT * FROM oauth_flows');
  assert.equal(
    url.searchParams.get('code_challenge'),
    createHash('sha256').update(flow.verifier).digest('base64url'),
  );
  await reject(
    () => f.trust.oauthCallback('google', state, 'wrong-browser', 'code'),
    'OAUTH_STATE_INVALID',
  );
  const login = await f.trust.oauthCallback('google', state, start.browser, 'code');
  assert(login.user.emailVerified);
  assert.deepEqual(login.user.methods, ['google']);
  assert(!f.trust.status(login.token).identity.verified);
  await reject(
    () => f.trust.oauthCallback('google', state, start.browser, 'code'),
    'OAUTH_STATE_INVALID',
  );
  for (const overrides of [
    { aud: 'another-client' },
    { azp: 'another-client' },
    { nonce: 'another-nonce' },
    { iss: 'https://evil.example' },
    { exp: 1 },
  ]) {
    googleMock(f, overrides);
    const s = await f.trust.oauthStart('google', { terms: true }, '', 'test');
    await reject(
      () =>
        f.trust.oauthCallback(
          'google',
          new URL(s.url).searchParams.get('state'),
          s.browser,
          'code',
        ),
      'PROVIDER_INVALID',
    );
  }
});
test('social email collision does not auto-link accounts; explicit signed-in linking is required', async (t) => {
  const f = await fixture(t, googleEnv),
    password = 'This is my existing password!';
  const c = await f.auth.challenge(
    'signup',
    { email: 'google@example.test', name: 'เจ้าของบัญชี', password, terms: true },
    'test',
  );
  f.auth.verify({ challengeId: c.challengeId, code: f.mail.at(-1).code }, 'test');
  const original = await f.auth.login({ email: 'google@example.test', password }, 'test');
  googleMock(f);
  const start = await f.trust.oauthStart('google', { terms: true }, '', 'test');
  await reject(
    () =>
      f.trust.oauthCallback(
        'google',
        new URL(start.url).searchParams.get('state'),
        start.browser,
        'code',
      ),
    'ACCOUNT_LINK_REQUIRED',
  );
  const link = await f.trust.oauthStart('google', { intent: 'link' }, original.token, 'test');
  const result = await f.trust.oauthCallback(
    'google',
    new URL(link.url).searchParams.get('state'),
    link.browser,
    'code',
  );
  assert(result.linked);
  const login = await f.trust.oauthStart('google', { terms: true }, '', 'test');
  const signed = await f.trust.oauthCallback(
    'google',
    new URL(login.url).searchParams.get('state'),
    login.browser,
    'code',
  );
  assert.equal(signed.user.id, original.user.id);
  assert.equal(f.auth.get('SELECT count(*) n FROM users').n, 1);
});
test('unconfigured providers and ThaID are unavailable, never fake-successful', async (t) => {
  const f = await fixture(t);
  for (const p of ['google', 'facebook', 'thaid'])
    await reject(
      () => f.trust.oauthStart(p, { terms: true }, '', 'test'),
      'PROVIDER_NOT_CONFIGURED',
    );
  const thaid = new Providers(
    { WINWIN_THAID_CLIENT_ID: 'a', WINWIN_THAID_CLIENT_SECRET: 'b' },
    'http://127.0.0.1:3000',
  );
  assert(!thaid.enabled('thaid'));
});
test('Facebook checks token type, app binding, expiration and the matching profile subject', async (t) => {
  const f = await fixture(t, {
    WINWIN_FACEBOOK_APP_ID: 'fb-app',
    WINWIN_FACEBOOK_APP_SECRET: 'fb-secret',
    WINWIN_FACEBOOK_API_VERSION: 'v99.0',
  });
  let data = {
    is_valid: true,
    app_id: 'fb-app',
    type: 'USER',
    user_id: 'subject1',
    expires_at: Math.floor(Date.now() / 1000) + 300,
  };
  f.providers.request = async (url) => ({
    ok: true,
    json: async () =>
      url.includes('/oauth/access_token')
        ? { access_token: 'provider-access-token' }
        : url.includes('/debug_token')
          ? { data }
          : { id: 'subject1', name: 'สมาชิกทดสอบ' },
  });
  const profile = await f.providers.facebook('server-auth-code');
  assert.equal(profile.subject, 'subject1');
  assert(!profile.emailVerified);
  for (const patch of [
    { app_id: 'other-app' },
    { type: 'PAGE' },
    { expires_at: 1 },
    { is_valid: false },
    { user_id: 'different-subject' },
  ]) {
    const original = data;
    data = { ...data, ...patch };
    await reject(() => f.providers.facebook('server-auth-code'), 'PROVIDER_INVALID');
    data = original;
  }
});
test('document/selfie results are owner-bound; test mode cannot grant verified badge or work access', async (t) => {
  const f = await fixture(t, { WINWIN_STRIPE_SECRET_KEY: 'sk_test_example' }),
    user = await phoneUser(f);
  let result;
  f.providers.stripe = async (path, body) => {
    if (body) {
      assert.equal(body['options[document][require_matching_selfie]'], 'true');
      result = {
        id: 'vs_test1',
        metadata: { winwin_user_id: user.user.id },
        options: { document: { require_matching_selfie: true } },
        type: 'document',
        status: 'requires_input',
        livemode: false,
        url: 'https://verify.stripe.com/start/test',
      };
    }
    return result;
  };
  await reject(
    () => f.trust.identityStart(user.token, { consent: false }),
    'IDENTITY_CONSENT_REQUIRED',
  );
  assert.equal((await f.trust.identityStart(user.token, { consent: true })).url, result.url);
  result = { ...result, status: 'verified', url: null };
  await f.trust.identityRefresh(user.token);
  assert.equal(f.trust.status(user.token).identity.status, 'verified');
  assert(!f.trust.status(user.token).identity.verified);
  throws(() => f.trust.requireWorkAccess(user.token), 'IDENTITY_REQUIRED');
  result = { ...result, metadata: { winwin_user_id: 'other-user' } };
  await reject(() => f.trust.identityRefresh(user.token), 'PROVIDER_INVALID');
  result = {
    ...result,
    metadata: { winwin_user_id: user.user.id },
    livemode: true,
    options: { document: { require_matching_selfie: false } },
  };
  await reject(() => f.trust.identityRefresh(user.token), 'PROVIDER_INVALID');
  f.providers.env.WINWIN_STRIPE_SECRET_KEY = 'sk_live_example';
  result = { ...result, options: { document: { require_matching_selfie: true } } };
  await f.trust.identityRefresh(user.token);
  assert(
    !f.trust.status(user.token).workEligible,
    'Identity alone cannot enable work without a verified bank and partner profile',
  );
  throws(() => f.trust.requireWorkAccess(user.token), 'WORKER_ONBOARDING_REQUIRED');
  result = { ...result, redaction: { status: 'processing' } };
  await f.trust.identityRefresh(user.token);
  assert(!f.trust.status(user.token).identity.verified);
});

test('email linking requires its OTP and originating session; expires, limits attempts and prevents account merging', async (t) => {
  const f = await fixture(t),
    login = await phoneUser(f),
    other = await phoneUser(f, '0898765432');
  let start = await f.trust.emailStart({ email: 'owner@example.test' }, login.token, 'email-test');
  const code = f.mail.at(-1).code;
  assert(!JSON.stringify(start).includes(code));
  throws(
    () => f.trust.emailVerify({ challengeId: start.challengeId, code }, other.token, 'email-test'),
    'OTP_INVALID',
  );
  assert(!f.auth.me(login.token).user.emailVerified);
  f.trust.emailVerify({ challengeId: start.challengeId, code }, login.token, 'email-test');
  assert(f.auth.me(login.token).user.emailVerified);
  assert.equal(f.auth.me(login.token).user.email, 'owner@example.test');
  assert.equal(f.auth.me(login.token).user.id, login.user.id);
  throws(
    () => f.trust.emailVerify({ challengeId: start.challengeId, code }, login.token, 'email-test'),
    'OTP_INVALID',
  );
  await reject(
    () => f.trust.emailStart({ email: 'changed@example.test' }, login.token, 'email-test'),
    'EMAIL_ALREADY_VERIFIED',
  );
  f.tick(31000);
  const before = f.mail.length;
  start = await f.trust.emailStart({ email: 'owner@example.test' }, other.token, 'email-test');
  assert.equal(f.mail.length, before);
  throws(
    () => f.trust.emailVerify({ challengeId: start.challengeId, code }, other.token, 'email-test'),
    'OTP_INVALID',
  );
  assert(!f.auth.me(other.token).user.emailVerified);
  start = await f.trust.emailStart({ email: 'second@example.test' }, other.token, 'email-test');
  const next = f.mail.at(-1).code;
  f.tick(300001);
  throws(
    () =>
      f.trust.emailVerify(
        { challengeId: start.challengeId, code: next },
        other.token,
        'email-test',
      ),
    'OTP_INVALID',
  );
  start = await f.trust.emailStart({ email: 'second@example.test' }, other.token, 'email-test');
  for (let i = 0; i < 5; i++)
    throws(
      () =>
        f.trust.emailVerify(
          { challengeId: start.challengeId, code: 'invalid' },
          other.token,
          'email-test',
        ),
      'OTP_INVALID',
    );
  throws(
    () =>
      f.trust.emailVerify(
        { challengeId: start.challengeId, code: f.mail.at(-1).code },
        other.token,
        'email-test',
      ),
    'OTP_INVALID',
  );
});
