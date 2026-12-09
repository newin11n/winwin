const fs = require('fs'),
  vm = require('vm'),
  assert = require('assert');
const file = require('path').join(__dirname, '../prototype/winwin-queue.html');
const source = fs.readFileSync(file, 'utf8').match(/<script>([\s\S]*?)<\/script>/)[1];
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
    crypto: require('node:crypto').webcrypto,
    TextEncoder,
    Date: FixedDate,
    document: {
      getElementById(id) {
        return id === 'wq-design' ? root : id === 'q-admin' ? admin : phone;
      },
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
  vm.runInNewContext(
    source.replace(
      'render();showView(s.view);',
      'globalThis.readMarket=()=>s;render();showView(s.view);',
    ),
    ctx,
  );
  // Explicitly switch test accounts; role toggle in the product never impersonates another user.
  const click = (action) => {
    if (action === 'role')
      action = 'auth-demo:' + (ctx.readMarket().role === 'client' ? 'worker' : 'client');
    phone.listeners.click({
      target: {
        closest() {
          return { dataset: { action }, disabled: false };
        },
      },
    });
  };
  click('auth-demo:client');
  const aclick = (action) =>
    admin.listeners.click({
      target: {
        closest() {
          return { dataset: { adminAction: action } };
        },
      },
    });
  const fields = (obj, key) =>
    Object.entries(obj).map(([k, v]) => ({
      dataset: { [key]: k },
      type: typeof v === 'number' ? 'number' : 'text',
      value: String(v),
    }));
  const change = (selector, other) =>
    phone.listeners.change({
      target: {
        ...other,
        matches(q) {
          return q === selector;
        },
      },
    });
  return {
    phone,
    admin,
    lists,
    lookups,
    click,
    aclick,
    fields,
    change,
    state: () => ctx.readMarket(),
    get payload() {
      return payload;
    },
  };
}
const app = boot(),
  { phone, admin, lists, lookups, click, aclick, fields, change, state } = app;
const has = (t) => assert(phone.innerHTML.includes(t), 'Missing ' + t);
assert.equal(state().config.brand, '#ffd43b');
assert.equal(state().config.white, '#ffffff');
click('open-account:U002');
click('follow-account:U002');
click('favorite-account:U002');
assert(state().relationships.find((r) => r.from === 'U001' && r.to === 'U002').following);
assert(
  !state().relationships.find((r) => r.from === 'U002' && r.to === 'U001'),
  'Following is not automatically mutual',
);
click('role');
click('open-account:U001');
has('โปรไฟล์ลูกค้า');
click('favorite-account:U001');
click('follow-account:U001');
assert(state().relationships.find((r) => r.from === 'U002' && r.to === 'U001').favorite);
click('go:contacts');
has('รายการส่วนตัวของ มินท์');
click('role');
click('person:0');
has('เป็นคนโปรดแล้ว');
click('go:request');
click('review-request');
has('฿320');
click('hire');
assert.equal(state().job.payment.status, 'pending');
assert.equal(state().job.fee, 20);
assert(state().job.id);
const firstId = state().job.id;
click('role');
click('go:worker-job');
click('accept');
click('checkin');
assert.equal(state().job.status, 'accepted', 'Work cannot start before payment');
click('role');
click('go:payment');
has('จำลองชำระเงิน');
click('simulate-payment');
assert.equal(state().job.payment.status, 'paid');
assert.equal(state().job.payment.amount, 320);
click('role');
click('checkin');
has('ยืนยันว่าเริ่มรอแล้ว');
lists['[data-evidence-field]'] = fields(
  { location: 'ทางเข้า A', queue: '18', note: 'ถึงจุดนัดหมายและเริ่มต่อคิวแล้ว' },
  'evidenceField',
);
change('[data-evidence-file]', { files: [{ name: 'gate-proof.jpg' }] });
click('save-evidence');
lists['[data-evidence-field]'] = [];
assert.equal(state().workEvidence.length, 1);
assert.equal(state().workEvidence[0].fileName, 'gate-proof.jpg');
click('near');
click('role');
click('go:handoff');
change('[data-ack]', { checked: true });
click('finish');
assert.equal(state().bookingHistory.length, 1);
assert.equal(state().job.status, 'done');
click('rating:5');
assert.equal(state().verifiedReviews.length, 1);
click('rating:4');
assert.equal(state().verifiedReviews.length, 1, 'Only one review per author per booking');
click('role');
click('history-job:' + firstId);
click('rating:5');
assert.equal(
  state().verifiedReviews.length,
  2,
  'Both participants can review the paid completed job',
);
click('role');
click('rebook:' + firstId);
has('ผู้รับงานต้องยืนยันใหม่');
assert.equal(state().offerId, null, 'Repeat request does not reuse expired availability');
click('review-request');
has('฿310');
click('hire');
const secondId = state().job.id;
assert.notEqual(secondId, firstId);
assert.equal(state().job.fee, 10);
assert.equal(state().job.feeKind, 'repeat');
assert.equal(state().job.repeatOf, firstId);
click('history-job:' + firstId);
assert.equal(state().activeBookingBackup.id, secondId);
click('rebook:' + firstId);
assert.equal(
  state().activeBookingBackup.id,
  secondId,
  'History cannot bypass the active-booking limit',
);
click('go:jobs');
assert.equal(state().job.id, secondId, 'Viewing history preserves the active booking');
assert.equal(state().activeBookingBackup, null);
click('role');
click('accept');
click('role');
click('go:payment');
click('simulate-payment');
assert.equal(state().job.payment.amount, 310);
aclick('nav:settings');
lists['[data-admin-field]'] = fields({ repeatFee: 7 }, 'adminField');
aclick('save-settings');
lists['[data-admin-field]'] = [];
assert.equal(state().config.repeatFee, 7);
assert.equal(state().job.total, 310, 'Booked and paid price stays locked');
click('role');
click('checkin');
lists['[data-evidence-field]'] = fields(
  { location: 'ทางเข้า A', queue: '3', note: 'รับคิวแล้ว รอลูกค้ามาถึง' },
  'evidenceField',
);
click('save-evidence');
lists['[data-evidence-field]'] = [];
click('near');
click('role');
click('go:support');
lists['[data-support-field]'] = fields(
  { reason: 'handover', details: 'ขอให้ตรวจสอบจุดส่งต่อคิว' },
  'supportField',
);
lookups['[data-support-replacement]'] = { checked: true };
click('create-support');
lists['[data-support-field]'] = [];
assert.equal(state().supportCases.length, 1);
click('go:handoff');
change('[data-ack]', { checked: true });
click('finish');
assert.equal(state().job.status, 'near', 'Open support case pauses completion');
const caseId = state().supportCases[0].id;
aclick('nav:support');
aclick('edit:' + caseId);
lists['[data-admin-field]'] = fields(
  { status: 'resolved', adminNote: 'ตรวจสอบจุดนัดหมายและลูกค้ายืนยันรับคิวแล้ว' },
  'adminField',
);
aclick('save');
lists['[data-admin-field]'] = [];
click('go:handoff');
change('[data-ack]', { checked: true });
click('finish');
assert.equal(state().bookingHistory.length, 2);
click('contacts-tab:regular');
has('มินท์');
has('เคยทำงานร่วมกัน 2 ครั้ง');
click('history-job:' + firstId);
click('finish');
assert.equal(state().bookingHistory.length, 2, 'Completion cannot duplicate history');
aclick('nav:payments');
assert(admin.innerHTML.includes('รายการชำระเงินจำลอง'));
assert(admin.innerHTML.includes('฿310'));
click('lang:en');
click('go:contacts');
has('Regular partners');
click('lang:zh');
has('常合作伙伴');
click('lang:th');
const bytes = Buffer.byteLength(JSON.stringify(app.payload), 'utf8');
assert(bytes < 16384, 'Snapshot ' + bytes + ' exceeds 16 KiB');
const restored = boot(app.payload);
assert.equal(restored.state().bookingHistory.length, 2);
assert.equal(restored.state().relationships.length, 2);
assert.equal(restored.state().verifiedReviews.length, 2);
assert.equal(restored.state().config.brand, '#ffd43b');
assert(fs.statSync(file).size < 1024 * 1024);
console.log(
  'PASS: independent follow/favorites both ways, private lists, payment-before-start, evidence, supported handover, verified bilateral reviews, repeat fee and request confirmation, locked paid totals, regular-partner derivation, support/admin/payment screens, 3 languages, persistence. Snapshot ' +
    bytes +
    ' bytes.',
);
