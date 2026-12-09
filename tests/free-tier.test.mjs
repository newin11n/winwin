import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:net';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { createApp } from '../server/main.mjs';
import { sendSmtp, smtpConfig, buildMessage } from '../server/smtp.mjs';

const password = 'Free tier launch passphrase!';
const PUBLIC = 'winwin.example.test';
const prodEnv = (dir) => ({
  NODE_ENV: 'production',
  WINWIN_DATA: dir,
  WINWIN_ORIGIN: 'https://' + PUBLIC,
  WINWIN_SECRET: 's'.repeat(64),
  WINWIN_MAIL_MODE: 'smtp',
  WINWIN_SMTP_HOST: 'smtp.example.test',
  WINWIN_SMTP_PORT: '587',
  WINWIN_SMTP_USER: 'sender@example.test',
  WINWIN_SMTP_PASS: 'app-password',
  WINWIN_MAIL_FROM: 'Winwin <sender@example.test>',
  WINWIN_CONTACT_EMAIL: 'help@example.test',
  WINWIN_PHONE_POLICY: 'deferred',
  WINWIN_LIVE_VENUES: '1',
  WINWIN_TRUST_PROXY: '1',
});

function request(
  server,
  path,
  { method = 'POST', body = {}, headers = {}, host, origin, remote = 'test' } = {},
) {
  return new Promise((resolve) => {
    const req = Readable.from(method === 'POST' ? [Buffer.from(JSON.stringify(body))] : []);
    Object.assign(req, {
      method,
      url: path,
      headers: {
        host,
        origin,
        'content-type': 'application/json',
        'x-winwin-request': '1',
        ...headers,
      },
      socket: { remoteAddress: remote },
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
async function makeApp(t, env, extra = {}) {
  const dir = await mkdtemp(join(tmpdir(), 'winwin-free-'));
  const mails = [];
  const app = await createApp({ env: { ...env(dir) }, mail: async (m) => mails.push(m), ...extra });
  t.after(async () => {
    app.auth.close?.();
    await rm(dir, { recursive: true, force: true });
  });
  const prod = env(dir).NODE_ENV === 'production';
  const host = prod ? PUBLIC : '127.0.0.1:3000',
    origin = prod ? 'https://' + PUBLIC : 'http://127.0.0.1:3000',
    cookieName = prod ? '__Host-winwin' : 'winwin_dev';
  const call = (path, opts = {}) => request(app.server, path, { host, origin, ...opts });
  async function account(email) {
    const start = await call('/api/auth/signup', {
      body: { email, name: 'Free tier tester', password, role: 'client', terms: true },
    });
    assert.equal(start.status, 200, start.raw);
    assert.equal(
      (
        await call('/api/auth/verify', {
          body: { challengeId: start.json().challengeId, code: mails.at(-1).code },
        })
      ).status,
      200,
    );
    const login = await call('/api/auth/login', { body: { email, password } });
    assert.equal(login.status, 200, login.raw);
    const set = [login.headers['Set-Cookie']].flat().find((v) => v.startsWith(cookieName + '='));
    return set.split(';')[0];
  }
  return { app, call, account, mails, dir };
}

test('SMTP adapter speaks AUTH PLAIN, encodes Thai subject/body and reports rejections', async (t) => {
  const seen = [];
  let reject = false;
  const server = createServer((socket) => {
    let buf = '',
      data = false,
      body = '';
    socket.write('220 fake ESMTP\r\n');
    socket.on('data', (d) => {
      buf += d;
      let i;
      while ((i = buf.indexOf('\r\n')) >= 0) {
        const line = buf.slice(0, i);
        buf = buf.slice(i + 2);
        if (data) {
          if (line === '.') {
            data = false;
            seen.push({ data: body });
            socket.write('250 queued\r\n');
          } else body += line + '\r\n';
          continue;
        }
        seen.push(line);
        if (/^EHLO/.test(line)) socket.write('250-fake\r\n250 AUTH PLAIN\r\n');
        else if (/^AUTH PLAIN/.test(line))
          socket.write(reject ? '535 bad credentials\r\n' : '235 ok\r\n');
        else if (/^(MAIL|RCPT)/.test(line)) socket.write('250 ok\r\n');
        else if (line === 'DATA') {
          data = true;
          socket.write('354 go\r\n');
        } else if (line === 'QUIT') {
          socket.write('221 bye\r\n');
          socket.end();
        }
      }
    });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  t.after(() => server.close());
  const config = smtpConfig({
    WINWIN_SMTP_HOST: '127.0.0.1',
    WINWIN_SMTP_PORT: String(server.address().port),
    WINWIN_SMTP_SECURE: 'plain',
    WINWIN_SMTP_USER: 'me@example.test',
    WINWIN_SMTP_PASS: 'secret pass',
    WINWIN_MAIL_FROM: 'Winwin ทดสอบ <me@example.test>',
  });
  await sendSmtp(config, {
    to: 'user@example.test',
    subject: 'Winwin — รหัสยืนยันบัญชี',
    text: 'รหัสของคุณคือ 123456',
  });
  const auth = seen.find((l) => typeof l === 'string' && l.startsWith('AUTH PLAIN '));
  assert.equal(Buffer.from(auth.slice(11), 'base64').toString(), '\0me@example.test\0secret pass');
  assert(seen.includes('MAIL FROM:<me@example.test>'));
  assert(seen.includes('RCPT TO:<user@example.test>'));
  const message = seen.find((l) => l.data).data,
    [head, body] = message.split('\r\n\r\n');
  assert.match(head, /Subject: =\?UTF-8\?B\?/);
  assert.match(head, /From: =\?UTF-8\?B\?.+\?= <me@example\.test>/);
  assert.equal(
    Buffer.from(body.replace(/\r\n/g, ''), 'base64').toString('utf8'),
    'รหัสของคุณคือ 123456',
  );
  reject = true;
  await assert.rejects(
    () => sendSmtp(config, { to: 'user@example.test', subject: 'x', text: 'y' }),
    /AUTH rejected/,
  );
  assert.throws(
    () =>
      smtpConfig({
        ...config,
        NODE_ENV: 'production',
        WINWIN_SMTP_HOST: 'h',
        WINWIN_SMTP_USER: 'u',
        WINWIN_SMTP_PASS: 'p',
        WINWIN_MAIL_FROM: 'a@b.test',
        WINWIN_SMTP_SECURE: 'plain',
      }),
    /TLS/,
  );
  assert.throws(
    () =>
      buildMessage({
        from: 'a@b.test',
        to: 'x@y.test\r\nBcc: evil@z.test',
        subject: 's',
        text: 't',
      }),
    /Invalid mail header/,
  );
  await assert.rejects(
    () => sendSmtp(config, { to: 'x@y.test>\r\nRCPT TO:<evil@z.test', subject: 's', text: 't' }),
    /Invalid recipient/,
  );
});

test('signup email OTP is delivered through SMTP end to end', async (t) => {
  const received = [];
  const server = createServer((socket) => {
    let buf = '',
      data = false,
      body = '';
    socket.write('220 fake\r\n');
    socket.on('data', (d) => {
      buf += d;
      let i;
      while ((i = buf.indexOf('\r\n')) >= 0) {
        const line = buf.slice(0, i);
        buf = buf.slice(i + 2);
        if (data) {
          if (line === '.') {
            data = false;
            received.push(body);
            socket.write('250 ok\r\n');
          } else body += line + '\r\n';
          continue;
        }
        if (/^EHLO/.test(line)) socket.write('250 fake\r\n');
        else if (/^AUTH/.test(line)) socket.write('235 ok\r\n');
        else if (line === 'DATA') {
          data = true;
          socket.write('354 go\r\n');
        } else if (line === 'QUIT') socket.end('221 bye\r\n');
        else socket.write('250 ok\r\n');
      }
    });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  t.after(() => server.close());
  const dir = await mkdtemp(join(tmpdir(), 'winwin-smtp-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const app = await createApp({
    env: {
      WINWIN_DATA: dir,
      WINWIN_MAIL_MODE: 'smtp',
      WINWIN_SMTP_HOST: '127.0.0.1',
      WINWIN_SMTP_PORT: String(server.address().port),
      WINWIN_SMTP_SECURE: 'plain',
      WINWIN_SMTP_USER: 'u@example.test',
      WINWIN_SMTP_PASS: 'p',
      WINWIN_MAIL_FROM: 'Winwin <u@example.test>',
    },
  });
  t.after(() => app.auth.close?.());
  const res = await request(app.server, '/api/auth/signup', {
    host: '127.0.0.1:3000',
    origin: 'http://127.0.0.1:3000',
    body: { email: 'new@example.test', name: 'SMTP user', password, role: 'client', terms: true },
  });
  assert.equal(res.status, 200, res.raw);
  assert.equal(received.length, 1);
  const text = Buffer.from(
    received[0].split('\r\n\r\n')[1].replace(/\r\n/g, ''),
    'base64',
  ).toString('utf8');
  assert.match(text, /Winwin: รหัสยืนยันของคุณคือ \d{6}/);
});

test('free-tier production: email-only customers can use venues, money/queue features stay closed', async (t) => {
  const { call, account } = await makeApp(t, prodEnv);
  const methods = (await call('/api/auth/methods', { method: 'GET' })).json();
  assert.equal(methods.phonePolicy, 'deferred');
  assert.equal(methods.sms, 'unavailable');
  assert.equal(methods.liveVenues, true);
  assert.equal(methods.marketWrites, false);
  assert.equal(methods.payments, false);
  assert.equal(methods.identity, 'unavailable');
  const cookie = await account('customer@example.test');
  const status = (await call('/api/account/status', { method: 'GET', headers: { cookie } })).json();
  assert.equal(status.phoneVerified, false);
  assert.equal(status.emailVerified, true);
  assert.equal(status.workEligible, false);
  const apply = await call('/api/venues', {
    headers: { cookie },
    body: {
      action: 'apply',
      name: 'Free tier cafe',
      kind: 'restaurant',
      city: 'Bangkok',
      address: 'Test business address',
      details: 'Business rules and cancellation information',
      authorized: true,
    },
  });
  assert.equal(apply.status, 200, apply.raw);
  assert.equal(apply.json().shops[0].status !== 'approved', true);
  assert.equal(
    (await call('/api/market/posts', { headers: { cookie }, body: {} })).json().error,
    'MARKET_PILOT_ONLY',
  );
  assert.equal(
    (await call('/api/account/mode', { headers: { cookie }, body: { mode: 'worker' } })).json()
      .error,
    'WORKER_ONBOARDING_REQUIRED',
  );
  assert.equal(
    (
      await call('/api/auth/phone/start', {
        body: { country: 'TH', phone: '0812345678', intent: 'link', terms: true },
        headers: { cookie },
      })
    ).status >= 400,
    true,
  );
});

test('production keeps the strict phone rule unless WINWIN_PHONE_POLICY=deferred', async (t) => {
  const { call, account } = await makeApp(t, (dir) => ({
    ...prodEnv(dir),
    WINWIN_PHONE_POLICY: 'required',
  }));
  const cookie = await account('strict@example.test');
  const apply = await call('/api/venues', {
    headers: { cookie },
    body: {
      action: 'apply',
      name: 'Strict cafe',
      kind: 'restaurant',
      city: 'Bangkok',
      address: 'Test business address',
      details: 'Business rules and cancellation information',
      authorized: true,
    },
  });
  assert.equal(apply.json().error, 'PHONE_REQUIRED');
  const closed = await makeApp(t, (dir) => ({ ...prodEnv(dir), WINWIN_LIVE_VENUES: '0' }));
  const c2 = await closed.account('closed@example.test');
  assert.equal(
    (
      await closed.call('/api/venues', {
        headers: { cookie: c2 },
        body: {
          action: 'apply',
          name: 'Closed cafe',
          kind: 'restaurant',
          city: 'Bangkok',
          address: 'Test business address',
          details: 'Business rules and cancellation information',
          authorized: true,
        },
      })
    ).json().error,
    'MARKET_PILOT_ONLY',
  );
  await assert.rejects(
    () => createApp({ env: { ...prodEnv('/tmp/unused'), WINWIN_CONTACT_EMAIL: '' } }),
    /WINWIN_CONTACT_EMAIL/,
  );
  await assert.rejects(
    () => createApp({ env: { ...prodEnv('/tmp/unused'), WINWIN_PHONE_POLICY: 'off' } }),
    /WINWIN_PHONE_POLICY/,
  );
});

test('forwarded host/IP are trusted only from a local proxy when enabled', async (t) => {
  const { app } = await makeApp(t, prodEnv);
  const get = (remote, headers) =>
    request(app.server, '/api/health', { method: 'GET', host: '127.0.0.1:3000', remote, headers });
  assert.equal(
    (await get('127.0.0.1', { 'x-forwarded-host': PUBLIC, 'x-forwarded-for': '198.51.100.7' }))
      .status,
    200,
  );
  assert.equal((await get('203.0.113.5', { 'x-forwarded-host': PUBLIC })).status, 403);
  assert.equal((await get('127.0.0.1', {})).status, 403);
  const off = await makeApp(t, (dir) => ({ ...prodEnv(dir), WINWIN_TRUST_PROXY: '0' }));
  assert.equal(
    (
      await request(off.app.server, '/api/health', {
        method: 'GET',
        host: '127.0.0.1:3000',
        remote: '127.0.0.1',
        headers: { 'x-forwarded-host': PUBLIC },
      })
    ).status,
    403,
  );
});

test('privacy and terms pages are served with escaped operator details', async (t) => {
  const { call } = await makeApp(t, (dir) => ({
    ...prodEnv(dir),
    WINWIN_OPERATOR_NAME: 'Win <b>Shop</b>',
  }));
  for (const path of ['/privacy', '/terms']) {
    const page = await call(path, { method: 'GET' });
    assert.equal(page.status, 200);
    assert.match(page.raw, /help@example\.test/);
    assert.match(page.raw, /Win &lt;b&gt;Shop&lt;\/b&gt;/);
    assert(!page.raw.includes('{{'));
  }
  assert.match((await call('/privacy', { method: 'GET' })).raw, /Deleted user/);
});

test('account deletion needs recent auth and exact confirmation, erases personal data and blocks admins', async (t) => {
  let now = Date.parse('2026-12-09T10:00:00+07:00');
  const { app, call, account } = await makeApp(t, (dir) => ({ WINWIN_DATA: dir }), {
    clock: () => now,
  });
  const cookie = await account('leaving@example.test');
  const id = app.auth.get("SELECT id FROM users WHERE email='leaving@example.test'").id;
  assert.deepEqual(
    (await call('/api/account/delete', { method: 'GET', headers: { cookie } })).json(),
    { confirmation: 'DELETE', blockers: [] },
  );
  assert.equal(
    (await call('/api/account/delete', { headers: { cookie }, body: { confirm: 'delete' } })).json()
      .error,
    'DELETE_CONFIRMATION_REQUIRED',
  );
  app.auth.run("INSERT INTO admin_roles VALUES(?,'staff',?)", id, now);
  const blocked = await call('/api/account/delete', {
    headers: { cookie },
    body: { confirm: 'DELETE' },
  });
  assert.equal(blocked.status, 409);
  assert.deepEqual(blocked.json().blockers, ['ADMIN_ROLE']);
  app.auth.run('DELETE FROM admin_roles WHERE user_id=?', id);
  now += 6 * 60000;
  assert.equal(
    (await call('/api/account/delete', { headers: { cookie }, body: { confirm: 'DELETE' } })).json()
      .error,
    'REAUTH_REQUIRED',
  );
  const reauth = await call('/api/auth/reauth', { headers: { cookie }, body: { password } });
  assert.equal(reauth.status, 200);
  const fresh =
    [reauth.headers['Set-Cookie']]
      .flat()
      .find((v) => v?.startsWith('winwin_dev='))
      ?.split(';')[0] || cookie; // session cookie rotates on reauth
  const done = await call('/api/account/delete', {
    headers: { cookie: fresh },
    body: { confirm: 'DELETE' },
  });
  assert.equal(done.status, 200, done.raw);
  assert.match(String(done.headers['Set-Cookie']), /Max-Age=0/);
  const row = app.auth.get('SELECT * FROM users WHERE id=?', id);
  assert.equal(row.name, 'Deleted user');
  assert.match(row.email, /@deleted\.invalid$/);
  assert.match(row.password_hash, /^scrypt\$[0-9a-f]{32}\$[0-9a-f]{128}$/);
  assert.equal(
    (await call('/api/auth/login', { body: { email: row.email, password } })).status,
    401,
  );
  assert.equal(app.auth.get('SELECT count(*) n FROM sessions WHERE user_id=?', id).n, 0);
  assert.equal(
    app.auth.get('SELECT contact_email FROM account_details WHERE user_id=?', id)?.contact_email ??
      null,
    null,
  );
  assert(app.auth.get('SELECT 1 FROM account_deletions WHERE user_id=?', id));
  assert.equal(
    (await call('/api/auth/me', { method: 'GET', headers: { cookie: fresh } })).json().user ?? null,
    null,
  );
  assert.notEqual(
    (await call('/api/auth/login', { body: { email: 'leaving@example.test', password } })).status,
    200,
  );
  await account('leaving@example.test'); // the address can register a fresh account
});
