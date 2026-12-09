import { randomBytes } from 'node:crypto';
import { AuthError } from './auth.mjs';
const fail = (c, s = 409) => {
  throw new AuthError(s, c);
};
const open = ['accepted', 'waiting', 'near'];
export const timePolicy = {
  version: 1,
  extensionStepMinutes: 15,
  maxExtensionMinutes: 120,
  proposalExpiryMinutes: 10,
  optionalCourtesyMinutes: 10,
  automaticCharges: false,
};
export class BookingTimeService {
  constructor(a, m) {
    this.a = a;
    this.m = m;
    a.db.exec(`
 CREATE TABLE IF NOT EXISTS offer_time_terms(offer_id TEXT PRIMARY KEY REFERENCES market_offers(id),policy_version INTEGER NOT NULL,starts_at INTEGER NOT NULL,ends_at INTEGER NOT NULL,amount INTEGER NOT NULL,created_at INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS booking_time_terms(booking_id TEXT PRIMARY KEY REFERENCES market_bookings(id),policy_version INTEGER NOT NULL,starts_at INTEGER NOT NULL,original_end INTEGER NOT NULL,extended_end INTEGER NOT NULL,base_amount INTEGER NOT NULL,worker_confirmed_at INTEGER,customer_confirmed_at INTEGER,checked_in_at INTEGER,courtesy_end INTEGER,courtesy_at INTEGER);
 CREATE TABLE IF NOT EXISTS booking_extensions(id TEXT PRIMARY KEY,booking_id TEXT NOT NULL REFERENCES market_bookings(id),proposer_id TEXT NOT NULL REFERENCES users(id),minutes INTEGER NOT NULL,amount INTEGER NOT NULL,base_end INTEGER NOT NULL,new_end INTEGER NOT NULL,status TEXT NOT NULL,expires_at INTEGER NOT NULL,created_at INTEGER NOT NULL,responded_at INTEGER,fee_snapshot TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS extension_payment_notices(extension_id TEXT PRIMARY KEY REFERENCES booking_extensions(id),snapshot TEXT NOT NULL,created_at INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS customer_arrivals(booking_id TEXT PRIMARY KEY REFERENCES market_bookings(id),user_id TEXT NOT NULL REFERENCES users(id),arrived_at INTEGER NOT NULL,note TEXT NOT NULL,media_id TEXT REFERENCES booking_media(id),location_box TEXT);
 CREATE INDEX IF NOT EXISTS extension_booking ON booking_extensions(booking_id,status);
 `);
  }
  quoteOffer(offerId, p, amount) {
    this.a.run(
      'INSERT OR REPLACE INTO offer_time_terms VALUES(?,?,?,?,?,?)',
      offerId,
      1,
      p.starts_at,
      p.ends_at,
      amount,
      this.a.clock(),
    );
  }
  lock(b) {
    const p = this.m.post(b.post_id),
      o = this.a.get('SELECT * FROM offer_time_terms WHERE offer_id=?', b.offer_id);
    this.a.run(
      'INSERT OR IGNORE INTO booking_time_terms VALUES(?,?,?,?,?,?,?,?,NULL,NULL,NULL)',
      b.id,
      1,
      p.starts_at,
      p.ends_at,
      p.ends_at,
      b.amount,
      o?.created_at || null,
      this.a.clock(),
    );
  }
  ensure(b) {
    let t = this.a.get('SELECT * FROM booking_time_terms WHERE booking_id=?', b.id);
    if (!t) {
      const p = this.m.post(b.post_id);
      this.a.run(
        'INSERT OR IGNORE INTO booking_time_terms VALUES(?,?,?,?,?,?,NULL,NULL,NULL,NULL,NULL)',
        b.id,
        1,
        p.starts_at,
        p.ends_at,
        p.ends_at,
        b.amount,
      );
      t = this.a.get('SELECT * FROM booking_time_terms WHERE booking_id=?', b.id);
    }
    return t;
  }
  expire(bookingId) {
    this.a.run(
      "UPDATE booking_extensions SET status='expired',responded_at=? WHERE status='pending' AND expires_at<=?" +
        (bookingId ? ' AND booking_id=?' : ''),
      ...[this.a.clock(), this.a.clock(), ...(bookingId ? [bookingId] : [])],
    );
  }
  info(b) {
    const t = this.ensure(b);
    this.expire(b.id);
    const extensions = this.a.db
        .prepare(
          'SELECT id,proposer_id,minutes,amount,base_end,new_end,status,expires_at,created_at FROM booking_extensions WHERE booking_id=? ORDER BY created_at DESC,rowid DESC LIMIT 100',
        )
        .all(b.id),
      extra = this.a.get(
        "SELECT COALESCE(sum(amount),0) total FROM booking_extensions WHERE booking_id=? AND status='accepted'",
        b.id,
      ).total,
      deadline = Math.max(t.extended_end, t.courtesy_end || 0);
    return {
      policy: timePolicy,
      ...t,
      serverNow: this.a.clock(),
      serviceDeadline: deadline,
      extensionAmount: extra,
      agreedTotal: t.base_amount + extra,
      baseHours: (t.original_end - t.starts_at) / 3600000,
      lateCheckInMinutes: t.checked_in_at
        ? Math.max(0, Math.floor((t.checked_in_at - t.starts_at) / 60000))
        : null,
      extensions,
      arrival: this.arrivalInfo(b),
      automaticCharges: false,
      paymentsEnabled: false,
    };
  }
  end(b) {
    return this.ensure(b).extended_end;
  }
  assertHandover(b) {
    const t = this.ensure(b);
    if (this.a.clock() > Math.max(t.extended_end, t.courtesy_end || 0)) fail('TIME_ENDED');
  }
  checkIn(b) {
    this.ensure(b);
    this.a.run(
      'UPDATE booking_time_terms SET checked_in_at=COALESCE(checked_in_at,?) WHERE booking_id=?',
      this.a.clock(),
      b.id,
    );
  }
  propose(raw, bid, body) {
    const { user, b } = this.m.booking(raw, bid, true),
      t = this.ensure(b),
      now = this.a.clock();
    if (!open.includes(b.status)) fail('MARKET_INVALID_TRANSITION');
    if (body.version !== b.version) fail('MARKET_CHANGED');
    if (
      !Number.isInteger(body.minutes) ||
      body.minutes < 15 ||
      body.minutes > 120 ||
      body.minutes % 15 ||
      body.confirmed !== true
    )
      fail('TIME_INVALID', 400);
    if (now > Math.max(t.extended_end, t.courtesy_end || 0) + 600000) fail('TIME_ENDED');
    this.expire(bid);
    if (
      this.a.get("SELECT id FROM booking_extensions WHERE booking_id=? AND status='pending'", bid)
    )
      fail('TIME_PENDING');
    this.a.rate('time-proposal:' + user, 10, 3600000);
    const amount = Math.ceil(
      (t.base_amount * body.minutes * 60000) / (t.original_end - t.starts_at),
    );
    if (!Number.isSafeInteger(amount) || amount > 10000000) fail('TIME_INVALID', 400);
    if (t.extended_end + body.minutes * 60000 <= now) fail('TIME_ENDED');
    const extensionId = randomBytes(18).toString('base64url'),
      expires = Math.min(now + 600000, Math.max(t.extended_end, t.courtesy_end || 0) + 600000);
    this.a.transaction(() => {
      this.a.run(
        "INSERT INTO booking_extensions VALUES(?,?,?,?,?,?,?,'pending',?,?,NULL,?)",
        extensionId,
        bid,
        user,
        body.minutes,
        amount,
        t.extended_end,
        t.extended_end + body.minutes * 60000,
        expires,
        now,
        JSON.stringify(this.m.fees.quote(amount)),
      );
      this.m.event(bid, user, 'extension_proposed', body.minutes + ' min');
      this.m.notice(
        user === b.customer_id ? b.worker_id : b.customer_id,
        'extension_proposed',
        bid,
      );
    });
    return this.m.getBooking(raw, bid);
  }
  respond(raw, bid, body) {
    const { user, b } = this.m.booking(raw, bid, true),
      t = this.ensure(b);
    this.expire(bid);
    if (body.version !== b.version) fail('MARKET_CHANGED');
    if (
      !['accept', 'decline', 'withdraw'].includes(body.action) ||
      typeof body.extensionId !== 'string'
    )
      fail('TIME_INVALID', 400);
    return this.a.transaction(() => {
      const e = this.a.get(
        'SELECT * FROM booking_extensions WHERE id=? AND booking_id=?',
        body.extensionId,
        bid,
      );
      if (!e || e.status !== 'pending' || !open.includes(b.status)) fail('TIME_CHANGED');
      if (body.action === 'withdraw' ? e.proposer_id !== user : e.proposer_id === user)
        fail('TIME_OTHER_PARTY', 403);
      if (e.base_end !== t.extended_end) fail('TIME_CHANGED');
      if (body.action === 'accept') {
        if (!this.m.w.statusForUser(b.worker_id)?.workEligible) fail('MARKET_WORKER_UNAVAILABLE');
        if (e.new_end <= this.a.clock()) fail('TIME_ENDED');
        if (body.confirmed !== true) fail('TIME_INVALID', 400);
        const conflict = this.a.get(
          `SELECT other.id FROM market_bookings other JOIN market_posts p ON p.id=other.post_id LEFT JOIN booking_time_terms bt ON bt.booking_id=other.id WHERE other.worker_id=? AND other.id!=? AND other.status NOT IN ('completed','cancelled') AND p.starts_at<? AND MAX(COALESCE(bt.extended_end,p.ends_at),COALESCE(bt.courtesy_end,0))>?`,
          b.worker_id,
          b.id,
          e.new_end,
          t.extended_end,
        );
        if (conflict) fail('TIME_SCHEDULE_CONFLICT');
        this.a.run(
          'UPDATE booking_time_terms SET extended_end=? WHERE booking_id=?',
          e.new_end,
          bid,
        );
        this.extensionDocument(b, e, this.a.clock());
        this.a.run(
          'UPDATE market_bookings SET version=version+1,updated_at=? WHERE id=?',
          this.a.clock(),
          bid,
        );
      }
      const status = { accept: 'accepted', decline: 'declined', withdraw: 'withdrawn' }[
        body.action
      ];
      this.a.run(
        'UPDATE booking_extensions SET status=?,responded_at=? WHERE id=?',
        status,
        this.a.clock(),
        e.id,
      );
      this.m.event(bid, user, 'extension_' + status, e.minutes + ' min');
      for (const recipient of [b.customer_id, b.worker_id])
        this.m.notice(recipient, 'extension_' + status, bid);
      return this.m.getBooking(raw, bid);
    });
  }
  courtesy(raw, bid, body) {
    const { user, b } = this.m.booking(raw, bid, true),
      t = this.ensure(b),
      now = this.a.clock();
    if (user !== b.worker_id) fail('WORKER_REQUIRED', 403);
    if (body.version !== b.version) fail('MARKET_CHANGED');
    if (
      !open.includes(b.status) ||
      body.confirmed !== true ||
      t.courtesy_at ||
      now < t.extended_end - 900000 ||
      now > t.extended_end + 600000
    )
      fail('TIME_CHANGED');
    const conflict = this.a.get(
      "SELECT other.id FROM market_bookings other JOIN market_posts p ON p.id=other.post_id LEFT JOIN booking_time_terms bt ON bt.booking_id=other.id WHERE other.worker_id=? AND other.id!=? AND other.status NOT IN ('completed','cancelled') AND p.starts_at<? AND MAX(COALESCE(bt.extended_end,p.ends_at),COALESCE(bt.courtesy_end,0))>?",
      b.worker_id,
      b.id,
      t.extended_end + 600000,
      t.extended_end,
    );
    if (conflict) fail('TIME_SCHEDULE_CONFLICT');
    return this.a.transaction(() => {
      this.a.run(
        'UPDATE booking_time_terms SET courtesy_at=?,courtesy_end=? WHERE booking_id=?',
        now,
        t.extended_end + 600000,
        bid,
      );
      this.a.run('UPDATE market_bookings SET version=version+1,updated_at=? WHERE id=?', now, bid);
      this.m.event(bid, user, 'courtesy_granted', '10 min, no extra charge');
      this.m.notice(b.customer_id, 'courtesy_granted', bid);
      return this.m.getBooking(raw, bid);
    });
  }
  release(raw, bid, body) {
    if (body.confirmed !== true) fail('TIME_INVALID', 400);
    const { user, b } = this.m.booking(raw, bid, true),
      t = this.ensure(b);
    if (user !== b.worker_id) fail('WORKER_REQUIRED', 403);
    if (body.version !== b.version) fail('MARKET_CHANGED');
    if (this.a.clock() < Math.max(t.extended_end, t.courtesy_end || 0)) fail('TIME_NOT_ENDED');
    return this.m.operations.issue(raw, bid, {
      ...body,
      kind: 'cancel',
      reason: 'unreachable',
      details: body.details,
    });
  }
  aggregateFees(bid) {
    const base = this.m.fees.booking(bid);
    if (!base) return null;
    const rows = this.a.db
        .prepare(
          "SELECT id,minutes,amount,fee_snapshot FROM booking_extensions WHERE booking_id=? AND status='accepted' ORDER BY created_at,id",
        )
        .all(bid),
      parts = [base, ...rows.map((e) => JSON.parse(e.fee_snapshot))],
      out = {
        ...base,
        baseGross: base.gross,
        extensionGross: rows.reduce((n, e) => n + e.amount, 0),
        extensionCount: rows.length,
        mixedPolicy: parts.some((p) => p.policyVersion !== base.policyVersion),
        components: rows.map((e) => ({
          id: e.id,
          minutes: e.minutes,
          ...JSON.parse(e.fee_snapshot),
        })),
      };
    for (const key of ['gross', 'feeGross', 'workerBeforeWithholding', 'companyRevenue', 'feeVat'])
      out[key] = parts.some((p) => p[key] === null) ? null : parts.reduce((n, p) => n + p[key], 0);
    if (out.mixedPolicy) out.feeBps = null;
    return out;
  }
  extensionDocument(b, e, issuedAt) {
    const old = this.a.get(
      'SELECT snapshot FROM extension_payment_notices WHERE extension_id=?',
      e.id,
    );
    if (old) return JSON.parse(old.snapshot);
    const base = this.m.ensurePaymentNotice(b),
      doc = {
        ...base,
        number: 'WE-' + e.id,
        kind: 'extension_notice',
        originalNumber: base.number,
        extensionId: e.id,
        issuedAt,
        startsAt: e.base_end,
        endsAt: e.new_end,
        minutes: e.minutes,
        amount: e.amount,
        demoCustomerFee: 0,
      };
    this.a.run(
      'INSERT INTO extension_payment_notices VALUES(?,?,?)',
      e.id,
      JSON.stringify(doc),
      issuedAt,
    );
    return doc;
  }
  documents(raw, bid) {
    const { b } = this.m.booking(raw, bid);
    return {
      documents: this.a.db
        .prepare(
          "SELECT * FROM booking_extensions WHERE booking_id=? AND status='accepted' ORDER BY created_at,id",
        )
        .all(bid)
        .map((e) => ({
          ...this.extensionDocument(b, e, e.responded_at || e.created_at),
          bookingStatus: b.status,
          paymentStatus: b.payment_status,
          paymentsEnabled: false,
        })),
      baseAmount: b.amount,
      totalAmount: this.aggregateFees(bid)?.gross || b.amount,
    };
  }
  arrivalInfo(b) {
    const row = this.a.get('SELECT * FROM customer_arrivals WHERE booking_id=?', b.id);
    return row
      ? {
          userId: row.user_id,
          arrivedAt: row.arrived_at,
          note: row.note,
          mediaId: row.media_id,
          location: row.location_box
            ? this.m.w.open(row.user_id, 'arrival:' + b.id, row.location_box)
            : null,
          claimed: true,
        }
      : null;
  }
  arrive(raw, bid, body) {
    const { user, b } = this.m.booking(raw, bid, true);
    if (user !== b.customer_id) fail('CUSTOMER_REQUIRED', 403);
    if (!['accepted', 'waiting', 'near', 'handoff', 'disputed'].includes(b.status))
      fail('MARKET_INVALID_TRANSITION');
    if (body.confirmed !== true || typeof body.note !== 'string' || body.note.length > 600)
      fail('ARRIVAL_INVALID', 400);
    const existing = this.arrivalInfo(b);
    if (existing) return this.m.getBooking(raw, bid);
    if (body.version !== b.version) fail('MARKET_CHANGED');
    if (
      body.mediaId &&
      !this.a.get(
        'SELECT id FROM booking_media WHERE id=? AND booking_id=? AND author_id=?',
        body.mediaId,
        bid,
        user,
      )
    )
      fail('MEDIA_NOT_FOUND', 404);
    let box = null;
    if (body.location) {
      const p = body.location;
      if (
        body.locationConsent !== true ||
        !Number.isFinite(p.latitude) ||
        Math.abs(p.latitude) > 90 ||
        !Number.isFinite(p.longitude) ||
        Math.abs(p.longitude) > 180 ||
        !Number.isFinite(p.accuracy) ||
        p.accuracy < 0 ||
        p.accuracy > 1000 ||
        !Number.isFinite(p.capturedAt) ||
        Math.abs(p.capturedAt - this.a.clock()) > 120000
      )
        fail('ARRIVAL_INVALID', 400);
      box = this.m.w.seal(user, 'arrival:' + bid, {
        latitude: p.latitude,
        longitude: p.longitude,
        accuracy: p.accuracy,
        capturedAt: p.capturedAt,
      });
    }
    this.a.rate('arrival:' + user, 10, 3600000);
    return this.a.transaction(() => {
      this.a.run(
        'INSERT INTO customer_arrivals VALUES(?,?,?,?,?,?)',
        bid,
        user,
        this.a.clock(),
        body.note.trim(),
        body.mediaId || null,
        box,
      );
      this.m.event(bid, user, 'customer_arrived', body.note.trim());
      this.m.notice(b.worker_id, 'customer_arrived', bid);
      return this.m.getBooking(raw, bid);
    });
  }
}
