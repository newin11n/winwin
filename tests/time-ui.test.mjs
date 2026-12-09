import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
const source = readFileSync(new URL('../public/time-ui.js', import.meta.url), 'utf8');
function fixture() {
  const context = {
    window: {},
    document: { addEventListener() {} },
    setInterval: () => 1,
    Intl,
    Date,
    crypto: {},
  };
  vm.runInNewContext(source, context);
  return context;
}
test('time UI displays absolute Bangkok windows, explicit consent, exact extra price/end and localized roles', () => {
  const c = fixture(),
    ui = c.window.WinwinTimeUI,
    start = Date.parse('2026-10-28T13:00:00+07:00'),
    end = start + 150 * 60000;
  const data = {
    booking: {
      id: 'booking',
      role: 'client',
      customer_id: 'customer',
      worker_id: 'worker',
      status: 'waiting',
      version: 1,
    },
    timing: {
      starts_at: start,
      original_end: end,
      extended_end: end,
      base_amount: 50000,
      serverNow: end - 600000,
      serviceDeadline: end,
      agreedTotal: 50000,
      worker_confirmed_at: 1,
      customer_confirmed_at: 1,
      extensions: [
        {
          id: 'extension',
          proposer_id: 'customer',
          minutes: 30,
          amount: 10000,
          new_end: end + 1800000,
          status: 'pending',
          expires_at: end,
        },
      ],
    },
  };
  for (const lang of ['th', 'en', 'zh']) {
    let html = ui.panel(data, lang);
    assert(html.includes('UTC+7'));
    assert(html.includes('time-respond'));
    assert(html.includes('value="withdraw"'));
    assert(!html.includes('value="accept"'));
    if (lang !== 'th') assert(!/[\u0E00-\u0E7F]/.test(html));
    html = ui.panel({ ...data, booking: { ...data.booking, role: 'worker' } }, lang);
    assert(html.includes('value="accept"'));
    assert(html.includes('name="confirmed"'));
    assert(html.includes('formnovalidate'));
    assert(!/undefined|NaN|Invalid Date/.test(html));
  }
  assert(ui.panel(data, 'th').includes('2 ชั่วโมง 30 นาที'));
});
test('time labels do not overwrite the main marketplace title or job acceptance status', () => {
  const c = fixture();
  vm.runInNewContext(readFileSync(new URL('../public/market.js', import.meta.url), 'utf8'), c);
  const html = c.window.WinwinMarket.render({
    lang: 'th',
    user: { id: 'customer' },
    worker: { mode: 'client' },
  });
  assert(html.includes('<h1>งานและการจอง</h1>'));
  assert(!html.includes('<h1>เวลาจ้างและการมาสาย</h1>'));
});
test('compact time summary keeps rules collapsed and arrival controls customer-only', () => {
  const c = fixture(),
    ui = c.window.WinwinTimeUI,
    start = Date.parse('2026-10-29T13:00:00+07:00'),
    end = start + 7200000;
  const d = {
    booking: {
      id: 'job',
      customer_id: 'customer',
      worker_id: 'partner',
      role: 'client',
      status: 'accepted',
      version: 1,
    },
    timing: {
      starts_at: start,
      original_end: end,
      extended_end: end,
      base_amount: 30000,
      extensionAmount: 7500,
      agreedTotal: 37500,
      serverNow: start,
      serviceDeadline: end,
      worker_confirmed_at: 1,
      customer_confirmed_at: 1,
      extensions: [],
    },
  };
  const html = ui.panel(d, 'th');
  assert(html.includes('time-price'));
  assert(html.includes('฿375.00'));
  assert(html.includes('<details class="time-rules">'));
  assert(!html.includes('<details class="time-rules" open'));
  assert(html.includes('market:time-arrival'));
  assert(
    !ui
      .panel({ ...d, booking: { ...d.booking, role: 'worker' } }, 'th')
      .includes('market:time-arrival'),
  );
  assert(
    !ui
      .panel(
        {
          ...d,
          timing: { ...d.timing, arrival: { arrivedAt: start, note: 'At Gate A', claimed: true } },
        },
        'th',
      )
      .includes('market:time-arrival'),
  );
});
test('arrival without optional proof does not request GPS or upload a photo', async () => {
  const c = fixture(),
    ui = c.window.WinwinTimeUI,
    calls = [];
  const result = await ui.prepareArrival(
    { confirmed: 'on', note: 'At Gate A' },
    async (...args) => {
      calls.push(args);
    },
    'job',
  );
  assert.equal(result.confirmed, true);
  assert.equal(result.note, 'At Gate A');
  assert.equal(result.locationConsent, false);
  assert.equal(calls.length, 0);
  await assert.rejects(
    () => ui.prepareArrival({ note: 'Here' }, async () => {}, 'job'),
    (e) => e.code === 'ARRIVAL_INVALID',
  );
});
