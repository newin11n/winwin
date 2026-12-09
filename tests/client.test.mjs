import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

async function client() {
  const source = await readFile(new URL('../public/app.js', import.meta.url), 'utf8');
  const listeners = {},
    requests = [];
  let values = {},
    pinEnabled = false,
    locked = false,
    loggedIn = false,
    requireReauth = false,
    phoneVerified = false,
    emailVerified = false;
  const app = {
    innerHTML: '',
    addEventListener(type, fn) {
      listeners[type] = fn;
    },
    querySelector(q) {
      return q === 'form' ? { values } : null;
    },
  };
  const user = { id: 'real-id', name: 'คุณทดสอบ', email: 'client@example.test', role: 'client' };
  const fetch = async (url, options) => {
    const body = options.body ? JSON.parse(options.body) : {};
    requests.push({ url, body });
    let value = { ok: true },
      status = 200;
    if (url.endsWith('/login')) {
      loggedIn = true;
      emailVerified = true;
    }
    if (url.endsWith('/me')) {
      if (!loggedIn) {
        status = 401;
        value = { error: 'LOGIN_REQUIRED' };
      } else
        value = {
          user: locked ? null : { ...user, phoneVerified, emailVerified },
          pinEnabled,
          locked,
        };
    }
    if (url.endsWith('/signup') || url.endsWith('/forgot') || url.endsWith('/resend'))
      value = { challengeId: 'challenge-id', resendAfter: 30 };
    if (url.endsWith('/email/start')) value = { challengeId: 'email-challenge', resendAfter: 30 };
    if (url.endsWith('/email/verify')) emailVerified = true;
    if (url.endsWith('/phone/start'))
      value = { challengeId: 'phone-challenge', resendAfter: 30, delivery: 'local-outbox' };
    if (url.endsWith('/phone/verify')) {
      loggedIn = true;
      phoneVerified = true;
      value = { user: { ...user, phoneVerified: true, email: null } };
    }
    if (url.endsWith('/trust/status') || url.endsWith('/identity/refresh'))
      value = {
        phoneVerified,
        identity: { status: 'not_started', verified: false, live: false },
        workEligible: false,
      };
    if (url.endsWith('/identity/start')) {
      status = 503;
      value = { error: 'IDENTITY_NOT_CONFIGURED' };
    }
    if (url.endsWith('/verify')) value = { verified: true, resetToken: 'reset-grant' };
    if (url.endsWith('/pin/set')) pinEnabled = true;
    if (url.endsWith('/pin/lock')) locked = true;
    if (url.endsWith('/pin/unlock')) locked = false;
    if (url.endsWith('/reauth')) {
      locked = false;
      requireReauth = false;
    }
    if (url.endsWith('/pin/remove')) {
      if (requireReauth) {
        status = 403;
        value = { error: 'REAUTH_REQUIRED' };
      } else pinEnabled = false;
    }
    if (url.endsWith('/logout') || url.endsWith('/reset')) loggedIn = false;
    if (url.endsWith('/account/delete')) {
      if (options.method === 'GET')
        value = { confirmation: 'DELETE', blockers: globalThis.__deleteBlockers || [] };
      else if (globalThis.__deleteBlockers?.length) {
        status = 409;
        value = { error: 'ACCOUNT_DELETE_BLOCKED', blockers: globalThis.__deleteBlockers };
      } else if (body.confirm !== 'DELETE') {
        status = 400;
        value = { error: 'DELETE_CONFIRMATION_REQUIRED' };
      } else {
        loggedIn = false;
        value = { deleted: true };
      }
    }
    return { ok: status === 200, status, json: async () => value };
  };
  class FormData {
    constructor(form) {
      this.values = form.values;
    }
    [Symbol.iterator]() {
      return Object.entries(this.values)[Symbol.iterator]();
    }
  }
  const doc = { getElementById: () => app, documentElement: {}, addEventListener() {} };
  const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
  const script = source.slice(0, source.lastIndexOf('render();\ntry{'));
  const api = await new AsyncFunction(
    'document',
    'fetch',
    'FormData',
    'setInterval',
    script + '\nreturn {state,render,t};',
  )(doc, fetch, FormData, () => {});
  const settle = async () => {
    for (let n = 0; api.state.busy && n < 100; n++)
      await new Promise((resolve) => setImmediate(resolve));
    assert(!api.state.busy);
  };
  return {
    ...api,
    app,
    requests,
    setReauth: () => {
      requireReauth = true;
    },
    async submit(action, data) {
      values = data;
      listeners.submit({
        preventDefault() {},
        target: { values: data, dataset: { form: action } },
      });
      await settle();
      values = {};
    },
    async click(action) {
      values = {};
      listeners.click({
        target: {
          closest(selector) {
            return selector === '[data-action]' ? { dataset: { action } } : null;
          },
        },
      });
      await settle();
    },
  };
}
test('live client signup, OTP resend, login, PIN and password-confirmed removal', async () => {
  const c = await client();
  c.state.health = { emailDelivery: 'local-outbox' };
  await c.click('signup');
  const password = 'My really long password!';
  await c.submit('signup', {
    email: 'client@example.test',
    name: 'คุณทดสอบ',
    password,
    confirm: password,
    terms: 'on',
    role: 'client',
  });
  assert.equal(c.state.page, 'otp');
  assert(!JSON.stringify(c.state.draft).includes(password));
  c.state.challenge.resendAt = 0;
  await c.click('resend');
  assert.equal(c.requests.at(-1).url, '/api/auth/resend');
  assert(!c.requests.at(-1).body.password);
  await c.submit('verify', { code: '123456' });
  assert.equal(c.state.page, 'login');
  await c.submit('login', { email: 'client@example.test', password });
  assert.equal(c.state.page, 'phone-required');
  await c.click('link-phone');
  await c.submit('phone-start', { phone: '0812345678', country: 'TH' });
  await c.submit('phone-verify', { code: '123456' });
  assert.equal(c.state.page, 'pin');
  await c.submit('pin', { pin: '982731' });
  assert.equal(c.state.page, 'pin-confirm');
  await c.submit('pin-confirm', { pin: '982731' });
  assert.equal(c.state.page, 'security');
  assert.equal(c.state.pinDraft, '');
  await c.click('lock');
  assert.equal(c.state.page, 'unlock');
  assert.equal(c.state.user, null);
  await c.submit('unlock', { pin: '982731' });
  assert.equal(c.state.page, 'account');
  await c.click('security');
  c.setReauth();
  await c.click('remove-pin');
  assert.equal(c.state.page, 'reauth');
  await c.submit('reauth', { password });
  assert.equal(c.state.page, 'security');
  assert(!c.state.pinEnabled);
  await c.click('logout');
  assert.equal(c.state.page, 'welcome');
  assert.equal(c.state.user, null);
});
test('live client account recovery discards reset token and secrets on completion', async () => {
  const c = await client();
  await c.click('forgot');
  await c.submit('forgot', { email: 'client@example.test' });
  await c.submit('verify', { code: '123456' });
  assert.equal(c.state.page, 'reset');
  assert(c.state.resetToken);
  await c.submit('reset', {
    password: 'A new password phrase!',
    confirm: 'A new password phrase!',
  });
  assert.equal(c.state.page, 'login');
  assert.equal(c.state.resetToken, '');
  assert.deepEqual(c.state.draft, {});
});
test('all live screen controls have three translations and user content is escaped', async () => {
  const c = await client();
  c.state.user = {
    name: '<img src=x onerror=alert(1)>',
    email: '<x@example.test>',
    role: 'client',
    phoneVerified: true,
    emailVerified: true,
  };
  for (const lang of ['th', 'en', 'zh'])
    for (const page of [
      'welcome',
      'login',
      'signup',
      'forgot',
      'otp',
      'reset',
      'pin',
      'pin-confirm',
      'unlock',
      'account',
      'security',
      'reauth',
      'policy',
      'phone',
      'phone-otp',
      'provider-help',
      'identity',
      'methods',
      'phone-required',
      'worker-onboarding',
      'bank',
      'worker-profile',
      'email-required',
      'email-link',
      'email-otp',
    ]) {
      c.state.lang = lang;
      c.state.page = page;
      c.render();
      assert(!c.app.innerHTML.includes('<img src=x'));
      assert(c.app.innerHTML.includes('app-header'));
      if (lang !== 'th') {
        const text = c.app.innerHTML.replace(/<[^>]*>/g, ' ').replace('ไทย', '');
        assert(!/[\u0E00-\u0E7F]/.test(text), `${page} ${lang} has untranslated Thai`);
      }
    }
});
test('phone client flow and identity UI do not turn contact OTP into an identity badge', async () => {
  const c = await client();
  c.state.methods = {
    google: false,
    facebook: false,
    thaid: false,
    sms: 'local-outbox',
    identity: 'unavailable',
  };
  await c.click('signup');
  assert(c.app.innerHTML.includes('Continue') || c.app.innerHTML.includes('Google'));
  await c.click('provider-thaid');
  assert.equal(c.state.page, 'provider-help');
  assert(c.app.innerHTML.includes('ยังไม่เปิดใช้งาน'));
  await c.click('phone');
  await c.submit('phone-start', {
    phone: '0812345678',
    name: 'คนทดสอบ',
    terms: 'on',
    role: 'client',
  });
  assert.equal(c.state.page, 'phone-otp');
  await c.submit('phone-verify', { code: '123456' });
  assert.equal(c.state.page, 'email-required');
  await c.click('email-link');
  await c.submit('email-start', { email: 'client@example.test' });
  assert.equal(c.state.page, 'email-otp');
  await c.submit('email-verify', { code: '654321' });
  assert.equal(c.state.page, 'account');
  assert(c.state.user.emailVerified);
  assert.equal(c.state.challenge, null);
  await c.click('identity');
  assert.equal(c.state.page, 'identity');
  assert(c.app.innerHTML.includes('ยังไม่ยืนยันตัวตน'));
  assert(!c.state.trust.identity.verified);
  await c.submit('identity-start', { consent: 'on' });
  assert.equal(c.state.error, 'IDENTITY_NOT_CONFIGURED');
  c.state.trust.identity = { status: 'verified', live: false, verified: false };
  c.render();
  assert(c.app.innerHTML.includes('ผลทดสอบ'));
  assert(!c.app.innerHTML.includes('is-verified'));
});

test('deferred phone policy skips the phone gate but labels SMS as pending; account deletion flow', async () => {
  const c = await client();
  c.state.methods = {
    google: false,
    facebook: false,
    thaid: false,
    sms: 'unavailable',
    phonePolicy: 'deferred',
    identity: 'unavailable',
  };
  const password = 'My really long password!';
  await c.submit('login', { email: 'client@example.test', password });
  assert.notEqual(c.state.page, 'phone-required');
  assert.notEqual(c.state.page, 'email-required');
  await c.click('account');
  assert.equal(c.state.page, 'account');
  c.state.lang = 'en';
  c.render();
  assert(c.app.innerHTML.includes('SMS setup pending'));
  assert(c.app.innerHTML.includes('My ratings'));
  await c.click('security');
  c.render();
  assert(c.app.innerHTML.includes('Delete account'));
  assert(c.app.innerHTML.includes('/privacy'));
  globalThis.__deleteBlockers = ['ACTIVE_RESERVATION'];
  await c.click('delete-account');
  assert.equal(c.state.page, 'delete-account');
  c.render();
  assert(c.app.innerHTML.includes('upcoming venue reservation'));
  await c.submit('delete-account', { confirm: 'DELETE' });
  assert.equal(c.state.error, 'ACCOUNT_DELETE_BLOCKED');
  assert.notEqual(c.state.user, null);
  globalThis.__deleteBlockers = [];
  await c.submit('delete-account', { confirm: 'nope' });
  assert.equal(c.state.error, 'DELETE_CONFIRMATION_REQUIRED');
  await c.submit('delete-account', { confirm: ' DELETE ' });
  assert.equal(c.state.page, 'welcome');
  assert.equal(c.state.user, null);
  assert.equal(c.state.message, 'accountDeleted');
  const strict = await client();
  strict.state.methods = { phonePolicy: 'required', sms: 'unavailable' };
  await strict.submit('login', { email: 'client@example.test', password });
  assert.equal(strict.state.page, 'phone-required');
});
