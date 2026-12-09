import { AuthError } from './auth.mjs';
const fail = (c, s = 400) => {
  throw new AuthError(s, c);
};
export class RefundReview {
  constructor(a, m, admin) {
    this.a = a;
    this.m = m;
    this.admin = admin;
    a.db.exec(
      `CREATE TABLE IF NOT EXISTS refund_reviews(scope TEXT NOT NULL,booking_id TEXT NOT NULL,revision INTEGER NOT NULL,payload TEXT NOT NULL,PRIMARY KEY(scope,booking_id,revision));CREATE TRIGGER IF NOT EXISTS refund_review_no_update BEFORE UPDATE ON refund_reviews BEGIN SELECT RAISE(ABORT,'Refund review history is immutable'); END;CREATE TRIGGER IF NOT EXISTS refund_review_no_delete BEFORE DELETE ON refund_reviews BEGIN SELECT RAISE(ABORT,'Refund review history is immutable'); END;`,
    );
  }
  context(raw, id, staff = false, write = false, demoScope = null, role = 'customer') {
    if (demoScope) {
      if (id !== 'DEMO-J001' || !['customer', 'worker', 'super'].includes(role))
        fail('MARKET_NOT_FOUND', 404);
      return {
        scope: 'demo:' + demoScope,
        user: role,
        role,
        gross: 100000,
        fee: 15000,
        status: 'disputed',
        customer: 'customer',
        worker: 'worker',
      };
    }
    if (staff) {
      const who = this.admin.access(raw, true, write),
        b = this.a.get('SELECT * FROM market_bookings WHERE id=?', id);
      if (!b) fail('MARKET_NOT_FOUND', 404);
      const f = this.m.time.aggregateFees(id);
      return {
        scope: 'live',
        user: who.user,
        role: 'super',
        gross: f.gross,
        fee: f.feeGross,
        status: b.status,
        customer: b.customer_id,
        worker: b.worker_id,
      };
    }
    const { user, b } = this.m.booking(raw, id, write),
      f = this.m.time.aggregateFees(id);
    return {
      scope: 'live',
      user,
      role: user === b.customer_id ? 'customer' : 'worker',
      gross: f.gross,
      fee: f.feeGross,
      status: b.status,
      customer: b.customer_id,
      worker: b.worker_id,
    };
  }
  read(c, id) {
    const history = this.a.db
      .prepare(
        'SELECT payload FROM refund_reviews WHERE scope=? AND booking_id=? ORDER BY revision',
      )
      .all(c.scope, id)
      .map((r) => JSON.parse(r.payload));
    return {
      bookingId: id,
      role: c.role,
      gross: c.gross,
      fee: c.fee,
      status: c.status,
      history,
      current: history.at(-1) || null,
      paymentsEnabled: false,
      refundExecuted: false,
    };
  }
  act(c, id, body) {
    if (!['disputed', 'cancelled'].includes(c.status)) fail('REFUND_REVIEW_ONLY', 409);
    if (
      !Number.isInteger(body.version) ||
      typeof body.reason !== 'string' ||
      body.reason.trim().length < 10 ||
      body.reason.length > 1000
    )
      fail('REFUND_INVALID');
    this.a.rate('refund-review:' + c.scope + ':' + c.user, 60, 3600000);
    return this.a.transaction(() => {
      const data = this.read(c, id),
        old = data.current;
      if (body.version !== (old?.revision || 0)) fail('REFUND_CHANGED', 409);
      let next;
      if (body.action === 'propose') {
        if (c.role !== 'super') fail('ADMIN_FORBIDDEN', 403);
        if (!Number.isSafeInteger(body.refund) || body.refund < 0 || body.refund > c.gross)
          fail('REFUND_INVALID');
        const feeCredit = Math.round((c.fee * body.refund) / c.gross),
          remainingGross = c.gross - body.refund,
          remainingFee = c.fee - feeCredit;
        next = {
          gross: c.gross,
          fee: c.fee,
          revision: body.version + 1,
          status: 'proposed',
          refund: body.refund,
          feeCredit,
          remainingFee,
          workerBeforeWithholding: remainingGross - remainingFee,
          customerAccepted: false,
          workerAccepted: false,
        };
      } else if (body.action === 'respond') {
        if (old && (old.gross !== c.gross || old.fee !== c.fee)) fail('REFUND_CHANGED', 409);
        if (
          !old ||
          c.role === 'super' ||
          old.status === 'contested' ||
          !['proposed', 'agreed_pending_verification'].includes(old.status) ||
          typeof body.accept !== 'boolean'
        )
          fail('REFUND_INVALID');
        const field = c.role === 'customer' ? 'customerAccepted' : 'workerAccepted';
        if (old[field]) fail('REFUND_CHANGED', 409);
        next = { ...old, revision: body.version + 1, [field]: body.accept };
        next.status = !body.accept
          ? 'contested'
          : next.customerAccepted && next.workerAccepted
            ? 'agreed_pending_verification'
            : 'proposed';
      } else fail('REFUND_INVALID');
      next = {
        ...next,
        reason: body.reason.trim(),
        actorRole: c.role,
        createdAt: this.a.clock(),
        refundExecuted: false,
        paymentStatus: 'not_enabled',
      };
      this.a.run(
        'INSERT INTO refund_reviews VALUES(?,?,?,?)',
        c.scope,
        id,
        next.revision,
        JSON.stringify(next),
      );
      if (c.scope === 'live') {
        this.admin.log(c.user, 'refund_review_' + body.action, id);
        for (const user of [c.customer, c.worker]) this.m.notice(user, 'refund_review_updated', id);
      }
      return this.read(c, id);
    });
  }
}
