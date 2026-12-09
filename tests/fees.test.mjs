import test from 'node:test';
import assert from 'node:assert/strict';
import { AuthService } from '../server/auth.mjs';
import { LocationService } from '../server/location.mjs';
import { MarketService } from '../server/market.mjs';
import { FeeService, feeQuote, refundProjection, VAT_REVIEW_AT } from '../server/fees.mjs';
const policy = {
  version: 1,
  feeBps: 1500,
  vatBps: 700,
  vatStatus: 'registered',
  vatReviewAt: VAT_REVIEW_AT,
};
const fails = (fn, code) => assert.throws(fn, (e) => e.code === code);
test('15% inclusive deduction separates platform revenue, VAT and partner funds, never 7% of the whole job', () => {
  const q = feeQuote(100000, policy, Date.parse('2026-10-28'));
  assert.equal(q.feeGross, 15000);
  assert.equal(q.companyRevenue, 14019);
  assert.equal(q.feeVat, 981);
  assert.equal(q.workerBeforeWithholding, 85000);
  assert.equal(q.gross, q.companyRevenue + q.feeVat + q.workerBeforeWithholding);
  assert.equal(q.workerPayable, null);
  assert.equal(q.withholdingAmount, null);
  assert.equal(q.paymentsEnabled, false);
  for (let amount = 100; amount < 100000; amount += 73) {
    const quote = feeQuote(amount, policy, Date.parse('2026-10-28'));
    assert.equal(quote.gross, quote.companyRevenue + quote.feeVat + quote.workerBeforeWithholding);
    assert(quote.feeVat >= 0);
  }
  fails(() => feeQuote(100.5, policy), 'FEE_INVALID');
  fails(() => feeQuote(-1, policy), 'FEE_INVALID');
});
test('unconfirmed tax or expired rate review never manufactures VAT; unregistered has zero VAT', () => {
  const now = Date.parse('2026-10-28'),
    unknown = feeQuote(100000, { ...policy, vatStatus: 'unknown' }, now),
    notRegistered = feeQuote(100000, { ...policy, vatStatus: 'unregistered' }, now);
  assert.equal(unknown.companyRevenue, null);
  assert.equal(unknown.feeVat, null);
  assert.equal(unknown.taxBreakdownStatus, 'needs_review');
  assert.equal(unknown.workerBeforeWithholding, 85000);
  assert.equal(notRegistered.companyRevenue, 15000);
  assert.equal(notRegistered.feeVat, 0);
  assert.equal(feeQuote(100000, policy, VAT_REVIEW_AT).feeVat, null);
});
test('cumulative partial refunds reconcile to the original plan with no rounding drift', () => {
  const q = feeQuote(99999, policy, Date.parse('2026-10-28'));
  let prior = { gross: 0, feeGross: 0, companyRevenue: 0, feeVat: 0, workerBeforeWithholding: 0 },
    sums = { ...prior };
  for (const refund of [1, 33333, 66667, 99999]) {
    const current = refundProjection(q, refund);
    for (const key of Object.keys(sums)) sums[key] += current[key] - prior[key];
    assert.equal(
      current.gross,
      current.companyRevenue + current.feeVat + current.workerBeforeWithholding,
    );
    prior = current;
  }
  for (const key of Object.keys(sums)) assert.equal(sums[key], q[key]);
  fails(() => refundProjection(q, 100000), 'FEE_INVALID');
});
test('fee policies are versioned; existing offers and bookings keep their snapshot, no retroactive deductions', async (t) => {
  const now = Date.parse('2026-10-28'),
    a = new AuthService({
      database: ':memory:',
      secret: 'fees-test-'.repeat(9),
      mail: async () => {},
      clock: () => now,
    });
  new LocationService(a);
  new MarketService(a, {});
  const fees = new FeeService(a);
  t.after(async () => {
    await a.dummy;
    a.close();
  });
  for (const user of ['customer', 'worker'])
    a.run(
      'INSERT INTO users VALUES(?,?,?,?,?,?)',
      user,
      user + '@example.test',
      user,
      'disabled',
      'client',
      now,
    );
  a.run(
    "INSERT INTO market_posts VALUES('p','customer','Queue request','concert','Venue','City','Test details',?,?,100,100000,'open',?)",
    now,
    now + 3600000,
    now,
  );
  a.run("INSERT INTO market_offers VALUES('o','p','worker',100000,'Test note','pending',1,?)", now);
  fees.lockOffer('o', 100000);
  const old = fees.offer('o');
  assert.equal(old.feeGross, 15000);
  assert.equal(old.feeVat, null);
  fails(
    () =>
      fees.savePolicy('customer', {
        version: 1,
        feeBps: 1500,
        vatStatus: 'registered',
        note: 'Testing registration reference',
      }),
    'FEE_TAX_REVIEW_REQUIRED',
  );
  const current = fees.savePolicy('customer', {
    version: 1,
    feeBps: 1200,
    vatStatus: 'registered',
    companyTaxId: '0000000000000',
    registrationRef: 'TEST ONLY - fictional tax registration',
    note: 'Unit test for future quotes only',
  });
  assert.equal(current.version, 2);
  assert.equal(fees.quote(100000).feeGross, 12000);
  assert.equal(fees.offer('o').feeGross, 15000);
  a.run(
    "INSERT INTO market_bookings VALUES('b','p','o','customer','worker',100000,'accepted','not_collected',1,?,?)",
    now,
    now,
  );
  fees.lock('b', 100000, 1, 'o');
  assert.equal(fees.booking('b').feeGross, 15000);
  assert.equal(fees.booking('b').settlementEnabled, false);
  assert.equal(fees.booking('b').workerPayable, null);
  fees.savePolicy('customer', {
    version: 2,
    feeBps: 2000,
    vatStatus: 'unknown',
    note: 'Future policy test version three',
  });
  assert.equal(fees.booking('b').policyVersion, 1);
  assert.equal(fees.summary().projectedTotals.unresolvedTax, 1);
  fails(
    () =>
      fees.savePolicy('customer', {
        version: 1,
        feeBps: 1500,
        vatStatus: 'unknown',
        note: 'Stale policy test update',
      }),
    'FEE_POLICY_CHANGED',
  );
  a.run("UPDATE market_bookings SET status='completed',updated_at=? WHERE id='b'", now);
  const completed = fees.booking('b');
  assert.equal(completed.payoutSchedule.frequency, 'weekly');
  assert.equal(completed.plannedPayoutAt, Date.parse('2026-11-04T00:00:00+07:00'));
  assert.equal(completed.expectedReleaseAt, completed.payoutEligibleAt);
  assert.equal(completed.workerPayable, null);
  assert.equal(completed.releaseStatus, 'not_payable');
  assert.equal(completed.settlementEnabled, false);
  assert.equal(fees.summary().payoutSchedule.timezone, 'Asia/Bangkok');
  for (const status of ['accepted', 'cancelled', 'disputed']) {
    a.run("UPDATE market_bookings SET status=? WHERE id='b'", status);
    const b = fees.booking('b');
    assert.equal(b.plannedPayoutAt, null);
    assert.equal(b.payoutCutoffAt, null);
    assert.equal(b.releaseStatus, status === 'disputed' ? 'on_hold' : 'not_payable');
  }
});

test('quote confirmation shows the deduction before sending and binds the saved policy version', async () => {
  const { readFile } = await import('node:fs/promises'),
    { default: vm } = await import('node:vm');
  const window = {},
    source = await readFile(new URL('../public/market.js', import.meta.url), 'utf8');
  vm.runInNewContext(source, { window, Intl, URLSearchParams, Date });
  const ui = window.WinwinMarket,
    calls = [],
    q = feeQuote(100000, policy, Date.parse('2026-10-28'));
  const post = {
    id: 'p',
    mine: false,
    status: 'open',
    title: 'Test queue',
    venue: 'Venue',
    city: 'City',
    details: 'Queue only',
    starts_at: Date.now(),
    ends_at: Date.now() + 3600000,
    budget_min: 100000,
    budget_max: 100000,
  };
  const api = async (path, body) => {
    calls.push({ path, body });
    if (path === 'market/fee-preview') return q;
    return { post, offers: [] };
  };
  await ui.load(api, 'post', 'p');
  await ui.submit('offer', { amount: '1000.00', note: 'Available for this queue' }, api);
  assert(!calls.some((c) => c.path.endsWith('/offer')));
  for (const lang of ['th', 'en', 'zh']) {
    const html = ui.render({ lang, user: { id: 'w' }, worker: { workEligible: true } });
    assert(html.includes('850.00'));
    assert(html.includes('150.00'));
    assert(html.includes('9.81'));
    assert(
      html.includes(
        lang === 'th' ? 'รับเงินรายสัปดาห์' : lang === 'en' ? 'Weekly payouts' : '每周收款',
      ),
    );
    assert(!html.includes('undefined'));
    if (lang !== 'th') assert(!/[\u0E00-\u0E7F]/.test(html));
  }
  await ui.click('offer-confirm', api);
  const saved = calls.find((c) => c.path.endsWith('/offer'));
  assert.equal(saved.body.feePolicyVersion, 1);
  assert.equal(saved.body.amount, 100000);
  ui.clear();
  const adminWindow = {},
    adminSource = await readFile(new URL('../public/admin-fees.js', import.meta.url), 'utf8');
  vm.runInNewContext(adminSource, { window: adminWindow, Intl });
  for (const lang of ['th', 'en', 'zh']) {
    const html = adminWindow.WinwinAdminFees.render(
      {
        policy,
        projectedTotals: {
          feeGross: 15000,
          companyRevenue: 14019,
          feeVat: 981,
          workerBeforeWithholding: 85000,
          unresolvedTax: 0,
        },
      },
      lang,
    );
    assert(!html.includes('undefined'));
    assert(html.includes('140.19'));
    assert(
      html.includes(
        lang === 'th' ? 'รายสัปดาห์' : lang === 'en' ? 'Default: weekly' : '默认每周结算',
      ),
    );
    if (lang !== 'th') assert(!/[\u0E00-\u0E7F]/.test(html));
  }
});
