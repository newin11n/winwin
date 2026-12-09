import test from 'node:test';
import assert from 'node:assert/strict';
import { weeklyPayoutProjection, PAYOUT_SCHEDULE } from '../server/payout-schedule.mjs';

test('weekly rounds use Bangkok Sunday cutoff and following Wednesday, after 48-hour review', () => {
  const cases = [
    ['2026-10-28T10:00:00+07:00', '2026-11-01T23:59:59.999+07:00', '2026-11-04T00:00:00+07:00'],
    // Exactly eligible at cutoff belongs to this round; one millisecond later rolls forward.
    ['2026-10-30T23:59:59.999+07:00', '2026-11-01T23:59:59.999+07:00', '2026-11-04T00:00:00+07:00'],
    ['2026-10-31T00:00:00+07:00', '2026-11-08T23:59:59.999+07:00', '2026-11-11T00:00:00+07:00'],
    ['2026-12-31T23:00:00+07:00', '2027-01-03T23:59:59.999+07:00', '2027-01-06T00:00:00+07:00'],
    ['2028-02-29T10:00:00+07:00', '2028-03-05T23:59:59.999+07:00', '2028-03-08T00:00:00+07:00'],
  ];
  for (const [completed, cutoff, payout] of cases) {
    const at = Date.parse(completed),
      r = weeklyPayoutProjection(at);
    assert.equal(r.payoutEligibleAt, at + 48 * 3600000);
    assert.equal(r.payoutCutoffAt, Date.parse(cutoff));
    assert.equal(r.plannedPayoutAt, Date.parse(payout));
  }
  assert.equal(PAYOUT_SCHEDULE.frequency, 'weekly');
  assert.equal(PAYOUT_SCHEDULE.settlementEnabled, false);
  for (const bad of [null, NaN, -1, Infinity, '2026-10-28', 1.5, Number.MAX_SAFE_INTEGER])
    assert.throws(() => weeklyPayoutProjection(bad), RangeError);
});
