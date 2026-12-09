import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { webcrypto } from 'node:crypto';

function boot(saved) {
  let payload;
  const lists = {},
    lookups = {};
  const make = () => ({
    innerHTML: '',
    hidden: false,
    dataset: {},
    style: { setProperty() {} },
    setAttribute() {},
    listeners: {},
    addEventListener(k, v) {
      this.listeners[k] = v;
    },
    querySelectorAll(q) {
      return lists[q] || [];
    },
    querySelector(q) {
      return lookups[q] || null;
    },
  });
  const root = make(),
    phone = make(),
    admin = make();
  root.dataset.initialView = 'mobile';
  root.querySelector = () => null;
  root.querySelectorAll = () => [];
  class FixedDate extends Date {
    constructor(...v) {
      super(...(v.length ? v : ['2026-10-28T10:00:00+07:00']));
    }
    static now() {
      return new Date('2026-10-28T10:00:00+07:00').getTime();
    }
  }
  const ctx = {
    Date: FixedDate,
    crypto: webcrypto,
    TextEncoder,
    document: {
      getElementById(id) {
        return id === 'wq-design' ? root : id === 'q-admin' ? admin : phone;
      },
      addEventListener() {},
    },
    window: {
      openai: {
        widgetState: saved,
        setWidgetState(v) {
          payload = v;
          return Promise.resolve();
        },
      },
      addEventListener() {},
    },
  };
  const source = readFileSync(
    new URL('../prototype/winwin-queue.html', import.meta.url),
    'utf8',
  ).match(/<script>([\s\S]*?)<\/script>/)[1];
  vm.runInNewContext(
    readFileSync(new URL('../public/quick-replies.js', import.meta.url), 'utf8'),
    ctx,
  );
  vm.runInNewContext(
    source.replace(
      'render();showView(s.view);',
      'globalThis.inspect=()=>({s,authRuntime});render();showView(s.view);',
    ),
    ctx,
  );
  const click = async (action) => {
    phone.listeners.click({
      target: {
        closest() {
          return { dataset: { action }, disabled: false };
        },
      },
    });
    await ctx.inspect().authRuntime.pending;
  };
  const form = (obj) => {
    lists['[data-auth-field]'] = Object.entries(obj).map(([k, v]) => ({
      dataset: { authField: k },
      type: typeof v === 'boolean' ? 'checkbox' : 'text',
      checked: v,
      value: v,
    }));
  };
  return {
    phone,
    click,
    form,
    lookups,
    state: () => ctx.inspect().s,
    auth: () => ctx.inspect().authRuntime,
    get payload() {
      return payload;
    },
  };
}
test('prototype registration, login, PIN, reset and state contain no saved secrets', async () => {
  const a = boot();
  assert(a.phone.innerHTML.includes('เวลาของคุณ'));
  await a.click('auth-guest');
  await a.click('go:account');
  assert.equal(a.state().page, 'auth-login');
  await a.click('auth-show:auth-signup');
  const password = 'A prototype passphrase!';
  a.form({
    name: 'คนทดสอบ',
    email: 'demo@example.test',
    password,
    confirm: password,
    role: 'client',
    terms: true,
  });
  await a.click('auth-register');
  a.form({});
  assert.equal(a.state().page, 'auth-otp');
  assert.equal(a.auth().accounts.length, 2);
  await a.click('auth-test-code');
  a.form({ otp: a.auth().challenge.code });
  await a.click('auth-verify');
  a.form({});
  assert.equal(a.state().page, 'auth-pin-setup');
  assert.equal(a.auth().accounts.length, 3);
  const id = a.auth().user.id;
  a.form({ pin: '829461' });
  await a.click('auth-pin-next');
  a.form({ pin: '829461' });
  await a.click('auth-pin-confirm');
  a.form({});
  assert(a.auth().accounts.find((x) => x.id === id).pin);
  await a.click('auth-lock');
  assert.equal(a.state().page, 'auth-pin-unlock');
  a.form({ pin: '000000' });
  await a.click('auth-pin-unlock');
  assert(a.auth().locked);
  a.form({ pin: '829461' });
  await a.click('auth-pin-unlock');
  a.form({});
  assert(!a.auth().locked);
  await a.click('auth-logout');
  assert.equal(a.auth().user, null);
  await a.click('auth-show:auth-login');
  a.form({ identifier: 'demo@example.test', password });
  await a.click('auth-login');
  a.form({});
  assert.equal(a.auth().user.id, id);
  await a.click('auth-show:auth-forgot');
  a.form({ identifier: 'demo@example.test' });
  await a.click('auth-recover');
  a.form({ otp: a.auth().challenge.code });
  await a.click('auth-verify');
  const next = 'A new prototype passphrase!';
  a.form({ password: next, confirm: next });
  await a.click('auth-reset');
  a.form({});
  assert.equal(a.state().page, 'auth-login');
  assert(a.phone.innerHTML.includes('ตั้งรหัสผ่านใหม่แล้ว'));
  a.form({ identifier: 'demo@example.test', password });
  await a.click('auth-login');
  assert.equal(a.auth().user, null);
  a.form({ identifier: 'demo@example.test', password: next });
  await a.click('auth-login');
  a.form({});
  assert.equal(a.auth().user.id, id);
  await a.click('go:account');
  const serialized = JSON.stringify(a.payload);
  for (const secret of [
    password,
    next,
    '829461',
    'demo@example.test',
    'resetGrant',
    'pinDraft',
    'code_hash',
    'password_hash',
  ])
    assert(!serialized.includes(secret), 'Persisted secret ' + secret);
  assert(Buffer.byteLength(serialized) < 16384);
  const cold = boot(a.payload);
  assert.equal(cold.auth().user, null);
  assert.equal(cold.state().page, 'auth-welcome');
});
test('prototype role changes keep same identity and public demand ownership is distinct', async () => {
  const a = boot();
  await a.click('auth-demo:client');
  const id = a.auth().user.id;
  await a.click('role');
  assert.equal(a.state().page, 'auth-worker-onboard');
  assert.equal(a.auth().user.id, id);
  await a.click('auth-add-worker');
  assert.equal(a.auth().user.id, id);
  assert(a.state().workerId >= 3);
  await a.click('role');
  await a.click('new-demand');
  assert.equal(a.state().demandDraft.owner, id);
  await a.click('auth-logout');
  await a.click('auth-demo:worker');
  await a.click('go:my-posts');
  assert.equal(a.auth().user.id, 'U002');
  for (const lang of ['th', 'en', 'zh']) {
    await a.click('lang:' + lang);
    await a.click('auth-show:auth-security');
    assert(
      a.phone.innerHTML.includes(
        lang === 'th' ? 'ความปลอดภัยบัญชี' : lang === 'en' ? 'Account security' : '账户安全',
      ),
    );
  }
});
test('translated auth screens do not leave Thai UI text in English/Chinese', async () => {
  const a = boot();
  await a.click('auth-demo:client');
  const missing = new Set();
  for (const lang of ['en', 'zh'])
    for (const page of [
      'auth-welcome',
      'auth-login',
      'auth-signup',
      'auth-forgot',
      'auth-otp',
      'auth-reset',
      'auth-pin-setup',
      'auth-pin-confirm',
      'auth-security',
      'auth-reauth',
      'auth-worker-onboard',
    ]) {
      await a.click('lang:' + lang);
      await a.click('auth-show:' + page);
      const text = a.phone.innerHTML.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');
      for (const m of text.matchAll(/[\u0E00-\u0E7F]+(?:\s+[\u0E00-\u0E7F]+)*/g))
        if (!['ไทย', 'คุณลูกค้า'].includes(m[0])) missing.add(m[0]);
    }
  assert.deepEqual([...missing], []);
});

test('demo chat quick replies preserve a draft and require the explicit send action', async () => {
  const a = boot();
  await a.click('auth-demo:client');
  await a.click('go:chat');
  assert(a.phone.innerHTML.includes('q-chat-quick'));
  const input = { value: 'ขอพบทางเข้า A', focus() {} };
  a.lookups['[data-message]'] = input;
  const before = a.state().messages.length;
  await a.click('quick-reply:clientAsk');
  assert(input.value.startsWith('ขอพบทางเข้า A\n'));
  assert.equal(a.state().messages.length, before);
  await a.click('send');
  assert.equal(a.state().messages.length, before + 1);
  await a.click('auth-demo:worker');
  await a.click('go:chat');
  assert(a.phone.innerHTML.includes('quick-reply:workerAsk'));
});
