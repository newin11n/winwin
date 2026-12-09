import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { AuthService } from '../server/auth.mjs';
import { createApp } from '../server/main.mjs';

const password = 'My queue time is valuable!';
const signup = {
  email: 'client@example.test',
  name: 'คุณทดสอบ',
  password,
  role: 'client',
  terms: true,
};
const rejects = (fn, code) => assert.rejects(fn, (e) => e.code === code);
const throws = (fn, code) => assert.throws(fn, (e) => e.code === code);
async function fixture(t) {
  const dir = await mkdtemp(join(tmpdir(), 'winwin-auth-'));
  let now = 1_800_000_000_000;
  const mails = [];
  const options = {
    database: join(dir, 'test.sqlite'),
    secret: 'test-secret-'.repeat(8),
    mail: async (m) => mails.push(m),
    clock: () => now,
  };
  let auth = new AuthService(options);
  t.after(async () => {
    auth.close();
    await rm(dir, { recursive: true, force: true });
  });
  return {
    get auth() {
      return auth;
    },
    mails,
    tick(ms) {
      now += ms;
    },
    restart() {
      auth.close();
      auth = new AuthService(options);
    },
    dir,
  };
}
async function register(f, data = signup) {
  const result = await f.auth.challenge('signup', data, 'one');
  f.auth.verify({ challengeId: result.challengeId, code: f.mails.at(-1).code }, 'one');
  return f.auth.login(data, 'one');
}
test('real account lifecycle, persistence, reset, sessions and PIN', async (t) => {
  const f = await fixture(t);
  await t.test('registration remains pending until email verified, with one-use OTP', async () => {
    const result = await f.auth.challenge('signup', signup, 'one');
    assert(!JSON.stringify(result).includes(f.mails[0].code));
    await rejects(() => f.auth.login(signup, 'one'), 'LOGIN_INVALID');
    assert.equal(f.auth.get('SELECT count(*) n FROM users').n, 0);
    throws(
      () => f.auth.verify({ challengeId: result.challengeId, code: 'not-six-digits' }, 'one'),
      'OTP_INVALID',
    );
    const challenge = f.auth.get('SELECT * FROM challenges WHERE id=?', result.challengeId);
    assert.notEqual(challenge.code_hash, f.mails[0].code);
    f.auth.verify({ challengeId: result.challengeId, code: f.mails[0].code }, 'one');
    throws(
      () => f.auth.verify({ challengeId: result.challengeId, code: f.mails[0].code }, 'one'),
      'OTP_INVALID',
    );
    assert.equal(
      f.auth.get('SELECT pending_hash FROM challenges WHERE id=?', result.challengeId).pending_hash,
      null,
    );
    const user = f.auth.get('SELECT * FROM users');
    assert.notEqual(user.password_hash, password);
    assert(user.password_hash.startsWith('scrypt$'));
  });
  let session;
  await t.test(
    'login rejects incorrect password; durable session survives service restart',
    async () => {
      await rejects(
        () => f.auth.login({ ...signup, password: 'Wrong password!' }, 'one'),
        'LOGIN_INVALID',
      );
      session = await f.auth.login(signup, 'one');
      assert.equal(f.auth.me(session.token).user.name, signup.name);
      assert(!JSON.stringify(f.auth.me(session.token)).includes('password_hash'));
      const dbSession = f.auth.get('SELECT * FROM sessions');
      assert.notEqual(dbSession.token_hash, session.token);
      f.restart();
      assert.equal(f.auth.me(session.token).user.email, signup.email);
    },
  );
  await t.test(
    'PIN enforces server lock and hides personal data, five attempts then password',
    async () => {
      await rejects(() => f.auth.setPin(session.token, { pin: '123456' }), 'PIN_WEAK');
      await f.auth.setPin(session.token, { pin: '829461' });
      f.auth.lock(session.token);
      assert.equal(f.auth.me(session.token).user, null);
      assert(f.auth.me(session.token).locked);
      throws(() => f.auth.session(session.token), 'PIN_REQUIRED');
      for (let i = 0; i < 5; i++)
        await rejects(() => f.auth.unlock(session.token, { pin: '000000' }, 'one'), 'PIN_INVALID');
      await rejects(
        () => f.auth.unlock(session.token, { pin: '829461' }, 'one'),
        'REAUTH_REQUIRED',
      );
      const reauthed = await f.auth.reauth(session.token, { password });
      throws(() => f.auth.me(session.token), 'LOGIN_REQUIRED');
      session = { token: reauthed.token };
      assert(!f.auth.me(session.token).locked);
      f.auth.lock(session.token);
      await f.auth.unlock(session.token, { pin: '829461' }, 'one');
      assert.equal(f.auth.me(session.token).user.email, signup.email);
    },
  );
  await t.test('idle locking and recent-password gate for PIN changes', async () => {
    f.tick(5 * 60_000 + 1);
    assert(f.auth.me(session.token).locked);
    await f.auth.unlock(session.token, { pin: '829461' }, 'one');
    await rejects(() => f.auth.setPin(session.token, { pin: '728194' }), 'REAUTH_REQUIRED');
    throws(() => f.auth.removePin(session.token), 'REAUTH_REQUIRED');
    session = await f.auth.reauth(session.token, { password });
    f.auth.removePin(session.token);
    assert(!f.auth.me(session.token).pinEnabled);
  });
  await t.test(
    'forgot response does not reveal account; reset revokes every device and cannot replay',
    async () => {
      f.tick(60_000);
      const prior = f.mails.length;
      const unknown = await f.auth.challenge('reset', { email: 'missing@example.test' }, 'two');
      assert.equal(f.mails.length, prior);
      const result = await f.auth.challenge('reset', { email: signup.email }, 'two');
      assert.deepEqual(Object.keys(unknown), Object.keys(result));
      assert.equal(result.message, unknown.message);
      const grant = f.auth.verify(
        { challengeId: result.challengeId, code: f.mails.at(-1).code },
        'two',
      );
      const other = await f.auth.login(signup, 'two');
      const newPassword = 'A completely new queue phrase!';
      await f.auth.reset({ resetToken: grant.resetToken, password: newPassword }, 'two');
      throws(() => f.auth.me(session.token), 'LOGIN_REQUIRED');
      throws(() => f.auth.me(other.token), 'LOGIN_REQUIRED');
      await rejects(
        () => f.auth.reset({ resetToken: grant.resetToken, password: newPassword }, 'two'),
        'RESET_INVALID',
      );
      await rejects(() => f.auth.login(signup, 'two'), 'LOGIN_INVALID');
      const changed = await f.auth.login({ ...signup, password: newPassword }, 'two');
      assert.equal(changed.user.email, signup.email);
      f.auth.logout(changed.token);
      throws(() => f.auth.me(changed.token), 'LOGIN_REQUIRED');
    },
  );
});
test('OTP expires, resends invalidate previous code and guesses are capped', async (t) => {
  const f = await fixture(t);
  const a = await f.auth.challenge('signup', signup, 'one');
  await rejects(() => f.auth.challenge('signup', signup, 'one'), 'TOO_MANY_ATTEMPTS');
  const firstCode = f.mails.at(-1).code;
  f.tick(31_000);
  const b = await f.auth.challenge('signup', signup, 'one');
  throws(
    () => f.auth.verify({ challengeId: a.challengeId, code: firstCode }, 'one'),
    'OTP_INVALID',
  );
  const wrong = f.mails.at(-1).code === '000000' ? '999999' : '000000';
  for (let i = 0; i < 5; i++)
    throws(() => f.auth.verify({ challengeId: b.challengeId, code: wrong }, 'one'), 'OTP_INVALID');
  throws(
    () => f.auth.verify({ challengeId: b.challengeId, code: f.mails.at(-1).code }, 'one'),
    'OTP_INVALID',
  );
  f.tick(31_000);
  const c = await f.auth.challenge('signup', signup, 'one');
  f.tick(300_001);
  throws(
    () => f.auth.verify({ challengeId: c.challengeId, code: f.mails.at(-1).code }, 'one'),
    'OTP_INVALID',
  );
  assert.equal(f.auth.get('SELECT count(*) n FROM users').n, 0);
});
test('accounts cannot operate each other’s device sessions and reset tokens are race safe', async (t) => {
  const f = await fixture(t),
    a = await register(f),
    b = await register(f, { ...signup, email: 'worker@example.test', role: 'worker' });
  assert.notEqual(a.user.id, b.user.id);
  assert.equal(b.user.role, 'worker');
  await f.auth.setPin(a.token, { pin: '982731' });
  f.auth.lock(a.token);
  assert(!f.auth.me(b.token).locked);
  f.tick(31_000);
  const c = await f.auth.challenge('reset', { email: signup.email }, 'three');
  const g = f.auth.verify({ challengeId: c.challengeId, code: f.mails.at(-1).code }, 'three');
  const results = await Promise.allSettled([
    f.auth.reset({ resetToken: g.resetToken, password: 'first reset passphrase here' }, 'three'),
    f.auth.reset({ resetToken: g.resetToken, password: 'second reset passphrase here' }, 'three'),
  ]);
  assert.equal(results.filter((r) => r.status === 'fulfilled').length, 1);
  assert(f.auth.me(b.token).user);
});
function request(server, path, { method = 'POST', body = {}, headers = {} } = {}) {
  return new Promise((resolve) => {
    const req = Readable.from(method === 'POST' ? [Buffer.from(JSON.stringify(body))] : []);
    Object.assign(req, {
      method,
      url: path,
      headers: {
        host: '127.0.0.1:3000',
        origin: 'http://127.0.0.1:3000',
        'content-type': 'application/json',
        'x-winwin-request': '1',
        ...headers,
      },
      socket: { remoteAddress: 'test' },
    });
    const res = {
      destroyed: false,
      writeHead(status, head) {
        this.status = status;
        this.headers = head;
      },
      end(raw) {
        resolve({
          status: this.status,
          headers: this.headers,
          raw: String(raw),
          json: () => JSON.parse(raw),
        });
      },
    };
    server.emit('request', req, res);
  });
}
test('HTTP contract: CSRF, Host, cookies, no OTP endpoint and real login integration', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'winwin-http-'));
  const mails = [];
  const { server, auth } = await createApp({
    env: { WINWIN_DATA: dir },
    mail: async (m) => mails.push(m),
  });
  t.after(async () => {
    server.emit('close');
    await rm(dir, { recursive: true, force: true });
  });
  const post = (path, body = {}, headers = {}) => request(server, path, { body, headers });
  assert.equal(
    (await post('/api/auth/signup', signup, { origin: 'https://evil.example' })).status,
    403,
  );
  assert.equal((await post('/api/auth/signup', signup, { 'x-winwin-request': '' })).status, 403);
  assert.equal((await post('/api/auth/signup', signup, { host: 'evil.example' })).status, 403);
  const c = await post('/api/auth/signup', signup);
  assert.equal(c.status, 200);
  assert(!c.raw.includes(mails[0].code));
  assert.equal(
    (await post('/api/auth/verify', { challengeId: c.json().challengeId, code: mails[0].code }))
      .status,
    200,
  );
  const login = await post('/api/auth/login', signup);
  assert.equal(login.status, 200);
  const cookie = login.headers['Set-Cookie'];
  assert(cookie.includes('HttpOnly'));
  assert(cookie.includes('SameSite=Strict'));
  assert(!login.raw.includes('token'));
  const me = await request(server, '/api/auth/me', { method: 'GET', headers: { cookie } });
  assert.equal(me.json().user.email, signup.email);
  const staticPage = await request(server, '/', { method: 'GET' });
  assert.equal(staticPage.status, 200);
  assert(staticPage.headers['Content-Security-Policy'].includes("script-src 'self'"));
  assert.equal((await request(server, '/.env', { method: 'GET' })).status, 404);
  assert.equal((await request(server, '/api/mail', { method: 'GET' })).status, 404);
  assert.equal((await post('/api/auth/logout', {}, { cookie })).status, 200);
  assert.equal(
    (await request(server, '/api/auth/me', { method: 'GET', headers: { cookie } })).status,
    401,
  );
  assert.equal(auth.get('SELECT count(*) n FROM users').n, 1);
});
test('production refuses local outbox, HTTP and missing secrets', async () => {
  await assert.rejects(() => createApp({ env: { NODE_ENV: 'production' } }), /Production requires/);
});
test('signup resend rotates the challenge without retaining or resending a password', async (t) => {
  const f = await fixture(t),
    first = await f.auth.challenge('signup', signup, 'one');
  const oldCode = f.mails.at(-1).code;
  await rejects(
    () => f.auth.resend({ challengeId: first.challengeId }, 'one'),
    'TOO_MANY_ATTEMPTS',
  );
  f.tick(31000);
  const next = await f.auth.resend({ challengeId: first.challengeId }, 'one');
  assert.notEqual(first.challengeId, next.challengeId);
  throws(
    () => f.auth.verify({ challengeId: first.challengeId, code: oldCode }, 'one'),
    'OTP_INVALID',
  );
  f.auth.verify({ challengeId: next.challengeId, code: f.mails.at(-1).code }, 'one');
  assert((await f.auth.login(signup, 'one')).user);
});
test('frontend has translations for all declared controls and no secret browser persistence', async () => {
  const source = await readFile(new URL('../public/app.js', import.meta.url), 'utf8');
  assert(!/localStorage|sessionStorage|document\.cookie/.test(source));
  for (const row of source.matchAll(/\w+:\['([^\n]+?)\]/g)) assert(row[1].includes("','"));
  assert(source.includes("credentials:'same-origin'"));
});
test('phone HTTP flow, truthful provider capabilities and authenticated identity gate', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'winwin-trust-http-')),
    sms = [];
  const { server } = await createApp({
    env: { WINWIN_DATA: dir },
    smsOutbox: async (m) => sms.push(m),
  });
  t.after(async () => {
    server.emit('close');
    await rm(dir, { recursive: true, force: true });
  });
  const methods = await request(server, '/api/auth/methods', { method: 'GET' });
  assert.deepEqual(methods.json(), {
    google: false,
    facebook: false,
    thaid: false,
    sms: 'local-outbox',
    phonePolicy: 'required',
    liveVenues: true,
    marketWrites: true,
    payments: false,
    identity: 'unavailable',
  });
  assert.equal(
    (await request(server, '/api/auth/oauth/start', { body: { provider: 'thaid', terms: true } }))
      .status,
    503,
  );
  const started = await request(server, '/api/auth/phone/start', {
    body: { phone: '0812345678', name: 'คนทดสอบ', terms: true },
  });
  assert.equal(started.status, 200);
  assert(!started.raw.includes(sms[0].code));
  const logged = await request(server, '/api/auth/phone/verify', {
    body: { challengeId: started.json().challengeId, code: sms[0].code },
  });
  assert.equal(logged.status, 200);
  const cookie = logged.headers['Set-Cookie'];
  assert(cookie.includes('HttpOnly'));
  const status = await request(server, '/api/trust/status', { method: 'GET', headers: { cookie } });
  assert(status.json().phoneVerified);
  assert(!status.json().identity.verified);
  assert(!status.json().workEligible);
  assert.equal(
    (
      await request(server, '/api/trust/work-access', {
        headers: { cookie },
        body: { identityVerified: true },
      })
    ).status,
    403,
  );
  assert.equal(
    (
      await request(server, '/api/trust/identity/start', {
        headers: { cookie },
        body: { consent: true, status: 'verified' },
      })
    ).status,
    503,
  );
  assert.equal((await request(server, '/api/trust/status', { method: 'GET' })).status, 401);
  assert.equal((await request(server, '/api/sms', { method: 'GET' })).status, 404);
  const badCallback = await request(server, '/api/auth/oauth/google/callback?state=bad&code=bad', {
    method: 'GET',
  });
  assert.equal(badCallback.status, 303);
  assert(badCallback.headers.Location.includes('OAUTH_STATE_INVALID'));
  assert(!badCallback.headers['Set-Cookie'].some((v) => v.startsWith('winwin_dev=')));
});
test('verified email still requires phone for both modes and protected service APIs', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'winwin-phone-required-')),
    mail = [],
    sms = [];
  const { server } = await createApp({
    env: { WINWIN_DATA: dir },
    mail: async (m) => mail.push(m),
    smsOutbox: async (m) => sms.push(m),
  });
  t.after(async () => {
    server.emit('close');
    await rm(dir, { recursive: true, force: true });
  });
  const start = await request(server, '/api/auth/signup', { body: signup });
  await request(server, '/api/auth/verify', {
    body: { challengeId: start.json().challengeId, code: mail[0].code },
  });
  const login = await request(server, '/api/auth/login', { body: signup }),
    cookie = login.headers['Set-Cookie'];
  for (const [path, body] of [
    ['/api/account/use-service', {}],
    ['/api/account/mode', { mode: 'client' }],
    ['/api/account/mode', { mode: 'worker' }],
    ['/api/account/worker-profile', { phoneVerified: true }],
    ['/api/account/bank', { verified: true }],
  ]) {
    const r = await request(server, path, { body, headers: { cookie } });
    assert.equal(r.status, 403);
    assert.equal(r.json().error, 'PHONE_REQUIRED');
  }
  const phone = await request(server, '/api/auth/phone/start', {
    headers: { cookie },
    body: { phone: '0812345678', country: 'TH', intent: 'link' },
  });
  assert.equal(phone.status, 200);
  await request(server, '/api/auth/phone/verify', {
    headers: { cookie },
    body: { challengeId: phone.json().challengeId, code: sms[0].code },
  });
  assert.equal(
    (await request(server, '/api/account/use-service', { body: {}, headers: { cookie } })).status,
    200,
  );
  const blocked = await request(server, '/api/account/mode', {
    body: { mode: 'worker' },
    headers: { cookie },
  });
  assert.equal(blocked.status, 403);
  assert.equal(blocked.json().error, 'WORKER_ONBOARDING_REQUIRED');
});
