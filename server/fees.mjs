import { AuthError } from './auth.mjs';
import { PAYOUT_SCHEDULE, weeklyPayoutProjection } from './payout-schedule.mjs';
export const VAT_REVIEW_AT = Date.parse('2027-10-01T00:00:00+07:00');
const fail = (code, status = 400) => {
  throw new AuthError(status, code);
};
const integer = (v) => Number.isSafeInteger(v) && v >= 0;
const roundRatio = (amount, numerator, denominator) => {
  if (
    !integer(amount) ||
    !integer(numerator) ||
    !Number.isSafeInteger(denominator) ||
    denominator <= 0 ||
    !Number.isSafeInteger(amount * numerator)
  )
    fail('FEE_INVALID');
  return Math.floor((amount * numerator + Math.floor(denominator / 2)) / denominator);
};
export function feeQuote(amount, policy, now = Date.now()) {
  if (!integer(amount) || amount > 10000000) fail('FEE_INVALID');
  const feeGross = roundRatio(amount, policy.feeBps, 10000),
    taxKnown =
      policy.vatStatus === 'unregistered' ||
      (policy.vatStatus === 'registered' && now < policy.vatReviewAt);
  const companyRevenue = taxKnown
    ? policy.vatStatus === 'registered'
      ? roundRatio(feeGross, 10000, 10000 + policy.vatBps)
      : feeGross
    : null;
  return {
    policyVersion: policy.version,
    feeBps: policy.feeBps,
    vatBps: policy.vatBps,
    vatStatus: policy.vatStatus,
    gross: amount,
    feeGross,
    companyRevenue,
    feeVat: taxKnown ? feeGross - companyRevenue : null,
    workerBeforeWithholding: amount - feeGross,
    workerPayable: null,
    withholdingAmount: null,
    withholdingStatus: 'needs_review',
    taxBreakdownStatus: taxKnown ? 'projected' : 'needs_review',
    pricing: 'fee_inclusive',
    currency: 'THB',
    paymentsEnabled: false,
  };
}
// Cumulative credits prevent a sequence of small refunds losing/creating rounding cents.
export function refundProjection(snapshot, cumulativeRefund) {
  if (!integer(cumulativeRefund) || cumulativeRefund > snapshot.gross) fail('FEE_INVALID');
  const refundedFee = roundRatio(snapshot.feeGross, cumulativeRefund, snapshot.gross),
    revenue =
      snapshot.companyRevenue === null
        ? null
        : roundRatio(snapshot.companyRevenue, cumulativeRefund, snapshot.gross);
  return {
    gross: cumulativeRefund,
    feeGross: refundedFee,
    companyRevenue: revenue,
    feeVat: revenue === null ? null : refundedFee - revenue,
    workerBeforeWithholding: cumulativeRefund - refundedFee,
    projected: true,
  };
}
export class FeeService {
  constructor(auth) {
    this.a = auth;
    auth.db.exec(`
    CREATE TABLE IF NOT EXISTS fee_policies(version INTEGER PRIMARY KEY,fee_bps INTEGER NOT NULL,vat_status TEXT NOT NULL,vat_bps INTEGER NOT NULL,vat_review_at INTEGER NOT NULL,company_tax_id TEXT,registration_ref TEXT,note TEXT NOT NULL,actor_id TEXT,created_at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS offer_fee_plans(offer_id TEXT PRIMARY KEY REFERENCES market_offers(id),snapshot TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS booking_fee_plans(booking_id TEXT PRIMARY KEY REFERENCES market_bookings(id),policy_version INTEGER NOT NULL REFERENCES fee_policies(version),snapshot TEXT NOT NULL,created_at INTEGER NOT NULL);
  `);
    if (!auth.get('SELECT version FROM fee_policies LIMIT 1'))
      auth.run(
        "INSERT INTO fee_policies VALUES(1,1500,'unknown',700,?,NULL,NULL,'Launch policy: 15% inclusive; tax registration unconfirmed',NULL,?)",
        VAT_REVIEW_AT,
        auth.clock(),
      );
  }
  policy() {
    const r = this.a.get('SELECT * FROM fee_policies ORDER BY version DESC LIMIT 1');
    return {
      version: r.version,
      feeBps: r.fee_bps,
      vatStatus: r.vat_status,
      vatBps: r.vat_bps,
      vatReviewAt: r.vat_review_at,
      companyTaxId: r.company_tax_id,
      registrationRef: r.registration_ref,
      note: r.note,
    };
  }
  quote(amount) {
    return feeQuote(amount, this.policy(), this.a.clock());
  }
  savePolicy(actor, body) {
    if (
      !Number.isSafeInteger(body.feeBps) ||
      body.feeBps < 100 ||
      body.feeBps > 3000 ||
      !['unknown', 'registered', 'unregistered'].includes(body.vatStatus) ||
      typeof body.note !== 'string' ||
      body.note.trim().length < 10 ||
      body.note.length > 1000
    )
      fail('FEE_INVALID');
    if (
      body.vatStatus !== 'unknown' &&
      (typeof body.registrationRef !== 'string' ||
        body.registrationRef.trim().length < 5 ||
        body.registrationRef.length > 200)
    )
      fail('FEE_TAX_REVIEW_REQUIRED', 409);
    if (body.vatStatus === 'registered' && !/^\d{13}$/.test(body.companyTaxId || ''))
      fail('FEE_TAX_REVIEW_REQUIRED', 409);
    return this.a.transaction(() => {
      const current = this.policy();
      if (body.version !== current.version) fail('FEE_POLICY_CHANGED', 409);
      this.a.run(
        'INSERT INTO fee_policies VALUES(?,?,?,?,?,?,?,?,?,?)',
        current.version + 1,
        body.feeBps,
        body.vatStatus,
        700,
        VAT_REVIEW_AT,
        body.vatStatus === 'registered' ? body.companyTaxId : null,
        body.registrationRef?.trim() || null,
        body.note.trim(),
        actor,
        this.a.clock(),
      );
      return this.policy();
    });
  }
  offer(id) {
    const row = this.a.get('SELECT snapshot FROM offer_fee_plans WHERE offer_id=?', id);
    return row ? JSON.parse(row.snapshot) : null;
  }
  lockOffer(id, amount) {
    this.a.run(
      'INSERT OR REPLACE INTO offer_fee_plans VALUES(?,?)',
      id,
      JSON.stringify(this.quote(amount)),
    );
  }
  lock(bookingId, amount, version, offerId) {
    const quote = offerId ? this.offer(offerId) : this.quote(amount);
    if (!quote || quote.gross !== amount) fail('FEE_REQUOTE_REQUIRED', 409);
    if (version !== undefined && quote.policyVersion !== version) fail('FEE_POLICY_CHANGED', 409);
    this.a.run(
      'INSERT INTO booking_fee_plans VALUES(?,?,?,?)',
      bookingId,
      quote.policyVersion,
      JSON.stringify(quote),
      this.a.clock(),
    );
    return quote;
  }
  booking(id) {
    const row = this.a.get('SELECT snapshot FROM booking_fee_plans WHERE booking_id=?', id),
      booking = this.a.get(
        'SELECT status,updated_at,payment_status FROM market_bookings WHERE id=?',
        id,
      );
    if (!row) return null;
    const round =
      booking?.status === 'completed'
        ? weeklyPayoutProjection(booking.updated_at)
        : { payoutEligibleAt: null, payoutCutoffAt: null, plannedPayoutAt: null };
    return {
      ...JSON.parse(row.snapshot),
      planStatus: 'projected',
      payoutSchedule: PAYOUT_SCHEDULE,
      ...round,
      settlementEnabled: false,
      expectedReleaseAt: round.payoutEligibleAt,
      releaseStatus: booking?.status === 'disputed' ? 'on_hold' : 'not_payable',
    };
  }
  summary() {
    const rows = this.a.db
      .prepare(
        "SELECT p.booking_id,p.snapshot,b.status,b.payment_status FROM booking_fee_plans p JOIN market_bookings b ON b.id=p.booking_id WHERE b.status!='cancelled'",
      )
      .all();
    const total = {
      gross: 0,
      feeGross: 0,
      companyRevenue: 0,
      feeVat: 0,
      workerBeforeWithholding: 0,
      unresolvedTax: 0,
    };
    for (const row of rows) {
      const q = this.time?.aggregateFees(row.booking_id) || JSON.parse(row.snapshot);
      for (const key of ['gross', 'feeGross', 'workerBeforeWithholding']) total[key] += q[key];
      if (q.companyRevenue === null) total.unresolvedTax++;
      else {
        total.companyRevenue += q.companyRevenue;
        total.feeVat += q.feeVat;
      }
    }
    return {
      policy: this.policy(),
      payoutSchedule: PAYOUT_SCHEDULE,
      projectedTotals: total,
      plans: rows.map((r) => ({
        bookingId: r.booking_id,
        status: r.status,
        paymentStatus: r.payment_status,
        ...(this.time?.aggregateFees(r.booking_id) || JSON.parse(r.snapshot)),
      })),
      paymentsEnabled: false,
      settlementEnabled: false,
    };
  }
}
