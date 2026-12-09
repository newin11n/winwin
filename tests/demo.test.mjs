import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { webcrypto } from 'node:crypto';
import { AuthService } from '../server/auth.mjs';
import { DemoService, demoFixture } from '../server/demo.mjs';
import { countries, normalizePhone } from '../server/phone.mjs';

test('country codes put Thailand first and normalize each selected country', () => {
  assert.equal(countries[0].country, 'TH');
  assert.equal(countries[0].callingCode, '+66');
  assert(countries.length > 200);
  assert.equal(normalizePhone('0812345678'), '+66812345678');
  assert.equal(normalizePhone('2025550123', 'US'), '+12025550123');
  assert.equal(normalizePhone('13800138000', 'CN'), '+8613800138000');
  assert.equal(normalizePhone('07400123456', 'GB'), '+447400123456');
  assert.throws(
    () => normalizePhone('+66812345678', 'US'),
    (e) => e.code === 'INVALID_PHONE',
  );
  assert.throws(
    () => normalizePhone('123', 'TH'),
    (e) => e.code === 'INVALID_PHONE',
  );
});
const fragment = readFileSync(new URL('../prototype/winwin-queue.html', import.meta.url), 'utf8');
function boot(html) {
  const make = () => ({
    innerHTML: '',
    dataset: {},
    hidden: false,
    listeners: {},
    style: { setProperty() {} },
    setAttribute() {},
    querySelector() {
      return null;
    },
    querySelectorAll() {
      return [];
    },
    addEventListener(type, fn) {
      this.listeners[type] = fn;
    },
  });
  const root = make(),
    phone = make(),
    admin = make(),
    bar = make();
  root.dataset.initialView = 'mobile';
  const context = {
    crypto: webcrypto,
    TextEncoder,
    WeakSet,
    Date,
    document: {
      getElementById: (id) =>
        ({ 'wq-design': root, 'wq-phone': phone, 'q-admin': admin, 'demo-bar': bar })[id],
      addEventListener() {},
    },
    window: { addEventListener() {} },
    fetch: async () => ({ ok: true }),
  };
  for (const script of html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)) {
    if (!script[1]) continue;
    vm.runInNewContext(
      script[1].replace(
        'render();showView(s.view);',
        'globalThis.inspect=()=>s;render();showView(s.view);',
      ),
      context,
    );
  }
  return {
    root,
    phone,
    admin,
    bar,
    state: () => context.inspect(),
    click(action) {
      phone.listeners.click({
        target: { closest: () => ({ dataset: { action }, disabled: false }) },
      });
    },
    scene(value) {
      bar.listeners.change({ target: { value, matches: () => true } });
    },
    adminPage(id) {
      admin.listeners.click({
        target: { closest: () => ({ dataset: { adminAction: 'nav:' + id } }) },
      });
    },
  };
}
test('populated demo includes coherent linked jobs, evidence, reviews and users', () => {
  const seed = demoFixture(fragment);
  for (const key of [
    'listings',
    'requests',
    'proposals',
    'workerProfiles',
    'messages',
    'workEvidence',
    'bookingHistory',
    'verifiedReviews',
    'relationships',
    'announcements',
    'supportCases',
    'audit',
  ])
    assert(seed[key].length > 0, key + ' is empty');
  for (const job of seed.bookingHistory) {
    assert.equal(job.total, job.laborPrice + job.fee);
    assert.equal(job.payment.amount, job.total);
    assert(seed.verifiedReviews.some((r) => r.jobId === job.id));
  }
  assert(seed.workEvidence.some((e) => e.jobId === seed.job.id));
  for (const l of seed.listings)
    assert(l.title && l.place && l.details && l.startsAt && l.endsAt && l.languages.length);
});
test('demo pages render all major scenarios and admin data without granting real authentication', async (t) => {
  const auth = new AuthService({
    database: ':memory:',
    secret: 'test'.repeat(20),
    mail: async () => {},
  });
  await auth.dummy;
  t.after(() => auth.close());
  const demo = new DemoService(auth),
    raw = 'a'.repeat(43),
    html = demo.page(raw, 'mobile', 'test-nonce'),
    app = boot(html);
  assert(app.phone.innerHTML.includes('Summer Sound'));
  assert.equal(auth.get('SELECT count(*) n FROM users').n, 0);
  for (const scene of [
    'waiting',
    'payment',
    'handoff',
    'complete',
    'booking-history',
    'chat',
    'profile',
    'contacts',
    'proposals',
  ]) {
    app.scene(scene);
    assert(app.phone.innerHTML.length > 500, scene);
    assert(!/undefined|NaN|Invalid Date/.test(app.phone.innerHTML), scene + ' has missing data');
  }
  app.scene('home');
  app.click('new-demand');
  assert(app.state().demandDraft.title);
  assert(app.state().demandDraft.place);
  const admin = boot(demo.page(raw, 'admin', 'test-nonce'));
  assert(admin.phone.hidden === false || admin.admin.innerHTML.includes('ศูนย์ควบคุม'));
  for (const section of [
    'overview',
    'users',
    'listings',
    'requests',
    'proposals',
    'payments',
    'support',
    'announcements',
    'categories',
    'settings',
    'audit',
  ]) {
    admin.adminPage(section);
    assert(admin.admin.innerHTML.length > 500, section);
    assert(
      !/undefined|NaN|Invalid Date/.test(admin.admin.innerHTML),
      section + ' has missing data',
    );
  }
});
test('demo edits persist per browser and never create real sessions/accounts', async (t) => {
  const auth = new AuthService({
    database: ':memory:',
    secret: 'test'.repeat(20),
    mail: async () => {},
  });
  await auth.dummy;
  t.after(() => auth.close());
  const demo = new DemoService(auth),
    a = 'a'.repeat(43),
    b = 'b'.repeat(43);
  demo.save(a, { version: 2, lang: 'en', messages: ['ข้อความตัวอย่างที่แก้ไข'] });
  assert.equal(demo.load(a).lang, 'en');
  assert.equal(demo.load(a).messages[0], 'ข้อความตัวอย่างที่แก้ไข');
  assert.equal(demo.load(b).lang, 'th');
  assert.equal(auth.get('SELECT count(*) n FROM users').n, 0);
  assert.equal(auth.get('SELECT count(*) n FROM sessions').n, 0);
});
