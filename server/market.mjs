import { categoryIds } from './job-categories.mjs';
import { randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { AuthError } from './auth.mjs';
import { paymentNoticeSnapshot } from './payment-notice.mjs';
const fail = (code, status = 400) => {
  throw new AuthError(status, code);
};
const id = () => randomBytes(18).toString('base64url');
export const categories = categoryIds;
const text = (v, min, max) => typeof v === 'string' && v.trim().length >= min && v.length <= max;
const money = (v) => Number.isSafeInteger(v) && v >= 100 && v <= 10000000;
// Operational pilot only: agreed prices are records, never payment/escrow receipts.
export class MarketService {
  constructor(auth, worker, { production = false, liveScopes = [] } = {}) {
    this.a = auth;
    this.w = worker;
    this.production = production;
    this.liveScopes = new Set(liveScopes);
    auth.db.exec(`
    CREATE TABLE IF NOT EXISTS market_posts(id TEXT PRIMARY KEY,customer_id TEXT NOT NULL REFERENCES users(id),title TEXT NOT NULL,category TEXT NOT NULL,venue TEXT NOT NULL,city TEXT NOT NULL,details TEXT NOT NULL,starts_at INTEGER NOT NULL,ends_at INTEGER NOT NULL,budget_min INTEGER NOT NULL,budget_max INTEGER NOT NULL,status TEXT NOT NULL DEFAULT 'open',created_at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS market_offers(id TEXT PRIMARY KEY,post_id TEXT NOT NULL REFERENCES market_posts(id),worker_id TEXT NOT NULL REFERENCES users(id),amount INTEGER NOT NULL,note TEXT NOT NULL,status TEXT NOT NULL DEFAULT 'pending',version INTEGER NOT NULL DEFAULT 1,created_at INTEGER NOT NULL,UNIQUE(post_id,worker_id));
    CREATE TABLE IF NOT EXISTS market_bookings(id TEXT PRIMARY KEY,post_id TEXT NOT NULL UNIQUE REFERENCES market_posts(id),offer_id TEXT NOT NULL UNIQUE REFERENCES market_offers(id),customer_id TEXT NOT NULL REFERENCES users(id),worker_id TEXT NOT NULL REFERENCES users(id),amount INTEGER NOT NULL,status TEXT NOT NULL DEFAULT 'accepted',payment_status TEXT NOT NULL DEFAULT 'not_collected',version INTEGER NOT NULL DEFAULT 1,created_at INTEGER NOT NULL,updated_at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS market_events(id INTEGER PRIMARY KEY,booking_id TEXT NOT NULL REFERENCES market_bookings(id),actor_id TEXT NOT NULL REFERENCES users(id),kind TEXT NOT NULL,note TEXT NOT NULL,created_at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS market_handover(booking_id TEXT PRIMARY KEY REFERENCES market_bookings(id),code_hash TEXT NOT NULL,expires_at INTEGER NOT NULL,attempts INTEGER NOT NULL DEFAULT 0,used INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE IF NOT EXISTS market_notices(id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id),kind TEXT NOT NULL,resource_id TEXT NOT NULL,created_at INTEGER NOT NULL,read_at INTEGER);
    CREATE TABLE IF NOT EXISTS market_payment_notices(booking_id TEXT PRIMARY KEY REFERENCES market_bookings(id),snapshot TEXT NOT NULL,created_at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS post_targets(post_id TEXT PRIMARY KEY REFERENCES market_posts(id),worker_id TEXT NOT NULL REFERENCES users(id));
    CREATE INDEX IF NOT EXISTS market_open ON market_posts(status,starts_at);
    CREATE INDEX IF NOT EXISTS market_notice_user ON market_notices(user_id,created_at);
  `);
  }
  actor(raw, write = false, partner = false, scope = 'market') {
    const s = this.w.requirePhone(raw);
    if (this.a.get('SELECT role FROM admin_roles WHERE user_id=?', s.user_id)?.role === 'staff')
      fail('ADMIN_FORBIDDEN', 403);
    if (write && this.production && !this.liveScopes.has(scope)) fail('MARKET_PILOT_ONLY', 503);
    if (partner) this.w.requireWork(raw);
    return s.user_id;
  }
  notice(user, kind, resource) {
    if (kind === 'chat_message' && this.operations && !this.operations.preferences(user).chat)
      return;
    this.a.run(
      'INSERT INTO market_notices VALUES(?,?,?,?,?,NULL)',
      id(),
      user,
      kind,
      resource,
      this.a.clock(),
    );
  }
  event(booking, user, kind, note = '') {
    this.a.run(
      'INSERT INTO market_events(booking_id,actor_id,kind,note,created_at) VALUES(?,?,?,?,?)',
      booking,
      user,
      kind,
      note,
      this.a.clock(),
    );
    this.a.audit('market_' + kind, user);
  }
  post(id) {
    const p = this.a.get(
      'SELECT p.*,u.name customer_name FROM market_posts p JOIN users u ON u.id=p.customer_id WHERE p.id=?',
      id,
    );
    if (!p) fail('MARKET_NOT_FOUND', 404);
    return p;
  }
  booking(raw, id, write = false) {
    const user = this.actor(raw, write),
      b = this.a.get('SELECT * FROM market_bookings WHERE id=?', id);
    if (!b || ![b.customer_id, b.worker_id].includes(user)) fail('MARKET_NOT_FOUND', 404);
    return { user, b };
  }
  list(raw, query = {}) {
    const user = this.actor(raw),
      category = categories.includes(query.category) ? query.category : null,
      q = typeof query.q === 'string' ? query.q.trim().slice(0, 80) : '';
    const rows = this.a.db
      .prepare(
        `SELECT p.*,u.name customer_name,(SELECT COUNT(*) FROM market_offers o WHERE o.post_id=p.id AND o.status='pending') offer_count FROM market_posts p JOIN users u ON u.id=p.customer_id WHERE p.status='open' AND p.ends_at>? AND (? IS NULL OR p.category=?) AND (?='' OR instr(lower(p.title||' '||p.venue||' '||p.city),lower(?))>0) AND (p.customer_id=? OR NOT EXISTS(SELECT 1 FROM post_targets t WHERE t.post_id=p.id AND t.worker_id!=?)) ORDER BY p.created_at DESC,p.id LIMIT 100`,
      )
      .all(this.a.clock(), category, category, q, q, user, user);
    return {
      posts: rows
        .filter((p) => !this.operations?.blocked(user, p.customer_id))
        .map((p) => ({ ...p, mine: p.customer_id === user })),
      availability: this.community?.list(raw, query).availability || [],
      categories,
      mode: 'pilot',
      paymentsEnabled: false,
    };
  }
  create(raw, body) {
    const user = this.actor(raw, true),
      now = this.a.clock();
    if (
      body.targetWorkerId !== undefined &&
      (typeof body.targetWorkerId !== 'string' ||
        !/^[A-Za-z0-9_-]{1,80}$/.test(body.targetWorkerId))
    )
      fail('MARKET_INVALID');
    if (
      body.targetWorkerId &&
      (body.targetWorkerId === user ||
        !this.w.statusForUser(body.targetWorkerId)?.workEligible ||
        this.a.get('SELECT user_id FROM account_restrictions WHERE user_id=?', body.targetWorkerId))
    )
      fail('MARKET_WORKER_UNAVAILABLE', 409);
    if (
      !text(body.title, 5, 120) ||
      !text(body.venue, 3, 200) ||
      !text(body.city, 2, 80) ||
      !text(body.details, 15, 2000) ||
      !categories.includes(body.category) ||
      !Number.isSafeInteger(body.startsAt) ||
      !Number.isSafeInteger(body.endsAt) ||
      body.startsAt < now ||
      body.startsAt > now + 366 * 86400000 ||
      body.endsAt <= body.startsAt ||
      body.endsAt - body.startsAt > 48 * 3600000 ||
      !money(body.budgetMin) ||
      !money(body.budgetMax) ||
      body.budgetMax < body.budgetMin ||
      body.queueAllowed !== true
    )
      fail('MARKET_INVALID');
    if (body.targetWorkerId) this.operations?.assertPair(user, body.targetWorkerId);
    this.a.rate('market-post:' + user, 10, 3600000);
    const postId = id();
    this.a.run(
      "INSERT INTO market_posts VALUES(?,?,?,?,?,?,?,?,?,?,?,'open',?)",
      postId,
      user,
      body.title.trim(),
      body.category,
      body.venue.trim(),
      body.city.trim(),
      body.details.trim(),
      body.startsAt,
      body.endsAt,
      body.budgetMin,
      body.budgetMax,
      now,
    );
    if (body.targetWorkerId) {
      this.a.run('INSERT INTO post_targets VALUES(?,?)', postId, body.targetWorkerId);
      this.notice(body.targetWorkerId, 'direct_request', postId);
    }
    this.a.audit('market_post_created', user);
    return this.detail(raw, postId);
  }
  detail(raw, postId) {
    const user = this.actor(raw),
      p = this.post(postId);
    this.checkTarget(user, p);
    if (p.customer_id !== user) this.operations?.assertPair(user, p.customer_id);
    const offers = this.a.db
      .prepare(
        `SELECT o.*,u.name worker_name FROM market_offers o JOIN users u ON u.id=o.worker_id WHERE o.post_id=? AND (?=1 OR o.worker_id=?) ORDER BY o.created_at,o.id`,
      )
      .all(postId, p.customer_id === user ? 1 : 0, user);
    const b = this.a.get(
      'SELECT id FROM market_bookings WHERE post_id=? AND (customer_id=? OR worker_id=?)',
      postId,
      user,
      user,
    );
    return {
      post: { ...p, mine: p.customer_id === user },
      offers: offers
        .filter((o) => !this.operations?.blocked(user, o.worker_id))
        .map((o) => ({ ...o, fees: this.fees?.offer(o.id) || null })),
      bookingId: b?.id || null,
    };
  }
  offer(raw, postId, body) {
    const user = this.actor(raw, true, true),
      p = this.post(postId);
    if (p.customer_id === user) fail('MARKET_SELF_OFFER', 403);
    if (p.status !== 'open' || p.ends_at <= this.a.clock()) fail('MARKET_CLOSED', 409);
    if (!money(body.amount) || !text(body.note, 10, 1000)) fail('MARKET_INVALID');
    this.checkTarget(user, p);
    this.operations?.assertPair(user, p.customer_id);
    this.a.rate('market-offer:' + user, 20, 3600000);
    if (
      this.fees &&
      body.feePolicyVersion !== undefined &&
      body.feePolicyVersion !== this.fees.policy().version
    )
      fail('FEE_POLICY_CHANGED', 409);
    this.a.transaction(() => {
      const old = this.a.get(
        'SELECT * FROM market_offers WHERE post_id=? AND worker_id=?',
        postId,
        user,
      );
      if (old) {
        if (body.version !== old.version) fail('MARKET_CHANGED', 409);
        this.a.run(
          "UPDATE market_offers SET amount=?,note=?,version=version+1,status='pending' WHERE id=?",
          body.amount,
          body.note.trim(),
          old.id,
        );
      } else
        this.a.run(
          "INSERT INTO market_offers VALUES(?,?,?,?,?,'pending',1,?)",
          id(),
          postId,
          user,
          body.amount,
          body.note.trim(),
          this.a.clock(),
        );
      if (this.fees) {
        const saved = this.a.get(
          'SELECT id FROM market_offers WHERE post_id=? AND worker_id=?',
          postId,
          user,
        );
        this.fees.lockOffer(saved.id, body.amount);
        this.time?.quoteOffer(saved.id, p, body.amount);
      }
      this.notice(p.customer_id, 'offer', postId);
    });
    return this.detail(raw, postId);
  }
  accept(raw, postId, body) {
    const user = this.actor(raw, true),
      p = this.post(postId);
    if (typeof body.offerId !== 'string' || !Number.isSafeInteger(body.version) || body.version < 1)
      fail('MARKET_INVALID');
    if (p.customer_id !== user) fail('MARKET_NOT_FOUND', 404);
    const bookingId = this.a.transaction(() => {
      const previous = this.a.get('SELECT * FROM market_bookings WHERE post_id=?', postId);
      if (previous) {
        if (previous.offer_id === body.offerId) return previous.id;
        fail('MARKET_CLOSED', 409);
      }
      if (p.status !== 'open' || p.ends_at <= this.a.clock()) fail('MARKET_CLOSED', 409);
      const o = this.a.get(
        "SELECT * FROM market_offers WHERE id=? AND post_id=? AND status='pending'",
        body.offerId,
        postId,
      );
      if (!o || o.version !== body.version) fail('MARKET_CHANGED', 409);
      this.operations?.assertPair(user, o.worker_id);
      // Recheck eligibility at assignment; revoked checks cannot be reused from an old offer.
      const session = this.a.get('SELECT * FROM users WHERE id=?', o.worker_id),
        profile = this.a.publicUser(session);
      const w = this.w.statusForUser ? this.w.statusForUser(o.worker_id) : null;
      if (!profile.phoneVerified || !profile.emailVerified || !w?.workEligible)
        fail('MARKET_WORKER_UNAVAILABLE', 409);
      const overlap = this.a.get(
        `SELECT b.id FROM market_bookings b JOIN market_posts p ON p.id=b.post_id LEFT JOIN booking_time_terms bt ON bt.booking_id=b.id WHERE b.worker_id=? AND b.status NOT IN ('completed','cancelled') AND p.starts_at<? AND MAX(COALESCE(bt.extended_end,p.ends_at),COALESCE(bt.courtesy_end,0))>?`,
        o.worker_id,
        p.ends_at,
        p.starts_at,
      );
      if (overlap) fail('MARKET_SCHEDULE_CONFLICT', 409);
      const booking = id(),
        now = this.a.clock();
      this.a.run(
        "INSERT INTO market_bookings VALUES(?,?,?,?,?,?,'accepted','not_collected',1,?,?)",
        booking,
        postId,
        o.id,
        user,
        o.worker_id,
        o.amount,
        now,
        now,
      );
      if (this.fees) this.fees.lock(booking, o.amount, body.feePolicyVersion, o.id);
      this.time?.lock(this.a.get('SELECT * FROM market_bookings WHERE id=?', booking));
      this.ensurePaymentNotice(this.a.get('SELECT * FROM market_bookings WHERE id=?', booking));
      this.a.run("UPDATE market_posts SET status='assigned' WHERE id=?", postId);
      this.a.run(
        "UPDATE market_offers SET status=CASE WHEN id=? THEN 'accepted' ELSE 'declined' END WHERE post_id=?",
        o.id,
        postId,
      );
      this.a.run(
        "INSERT INTO job_assignments(job_id,customer_id,worker_id,status) VALUES(?,?,?,'accepted')",
        booking,
        user,
        o.worker_id,
      );
      this.event(booking, user, 'accepted');
      this.notice(o.worker_id, 'accepted', booking);
      this.notice(user, 'payment_notice', booking);
      return booking;
    });
    return this.getBooking(raw, bookingId);
  }
  mine(raw) {
    const user = this.actor(raw);
    return {
      posts: this.a.db
        .prepare(
          'SELECT * FROM market_posts WHERE customer_id=? ORDER BY created_at DESC LIMIT 100',
        )
        .all(user),
      offers: this.a.db
        .prepare(
          'SELECT o.*,p.title FROM market_offers o JOIN market_posts p ON p.id=o.post_id WHERE o.worker_id=? ORDER BY o.created_at DESC LIMIT 100',
        )
        .all(user),
      bookings: this.a.db
        .prepare(
          'SELECT b.*,p.title,p.venue,p.starts_at FROM market_bookings b JOIN market_posts p ON p.id=b.post_id WHERE b.customer_id=? OR b.worker_id=? ORDER BY b.created_at DESC LIMIT 100',
        )
        .all(user, user)
        .map((b) => ({
          ...b,
          baseAmount: b.amount,
          extensionAmount: this.time?.aggregateFees(b.id)?.extensionGross || 0,
          agreedTotal: this.time?.aggregateFees(b.id)?.gross || b.amount,
        })),
    };
  }
  ensurePaymentNotice(b) {
    const existing = this.a.get(
      'SELECT snapshot FROM market_payment_notices WHERE booking_id=?',
      b.id,
    );
    if (existing) return JSON.parse(existing.snapshot);
    const now = this.a.clock(),
      doc = paymentNoticeSnapshot(
        b,
        this.post(b.post_id),
        this.a.db
          .prepare('SELECT id,name FROM users WHERE id IN (?,?)')
          .all(b.customer_id, b.worker_id),
        now,
      );
    this.a.run('INSERT INTO market_payment_notices VALUES(?,?,?)', b.id, JSON.stringify(doc), now);
    return doc;
  }
  checkTarget(user, p) {
    const target = this.a.get('SELECT worker_id FROM post_targets WHERE post_id=?', p.id);
    if (target && user !== p.customer_id && user !== target.worker_id)
      fail('MARKET_NOT_FOUND', 404);
  }
  paymentNotice(raw, bookingId) {
    const { b } = this.booking(raw, bookingId);
    return {
      ...this.ensurePaymentNotice(b),
      bookingStatus: b.status,
      paymentStatus: b.payment_status,
      receiptIssued: false,
      paymentsEnabled: false,
    };
  }
  getBooking(raw, bookingId) {
    const { user, b } = this.booking(raw, bookingId),
      p = this.post(b.post_id);
    return {
      timing: this.time?.info(b) || null,
      operations: this.operations?.info(user, b) || null,
      booking: { ...b, role: user === b.customer_id ? 'client' : 'worker' },
      post: p,
      events: this.a.db
        .prepare('SELECT kind,note,created_at FROM market_events WHERE booking_id=? ORDER BY id')
        .all(bookingId),
      participants: this.a.db
        .prepare('SELECT id,name FROM users WHERE id IN (?,?)')
        .all(b.customer_id, b.worker_id),
      handover:
        this.a.get(
          'SELECT expires_at,used,attempts FROM market_handover WHERE booking_id=?',
          bookingId,
        ) || null,
      mode: 'pilot',
      paymentsEnabled: false,
      fees: this.time?.aggregateFees(bookingId) || this.fees?.booking(bookingId) || null,
    };
  }
  change(raw, bookingId, body) {
    if (body.action === 'cancelled' && this.operations)
      return this.operations.issue(raw, bookingId, {
        ...body,
        kind: 'cancel',
        reason: body.reason || 'other',
        details: body.note,
      });
    const { user, b } = this.booking(raw, bookingId, true);
    if (body.version !== b.version) fail('MARKET_CHANGED', 409);
    if (!text(body.note ?? '', 0, 1000)) fail('MARKET_INVALID');
    const partner = user === b.worker_id,
      action = body.action;
    let next;
    if (partner && action === 'waiting' && b.status === 'accepted') {
      this.w.requireWork(raw);
      this.time?.assertHandover(b);
      const p = this.post(b.post_id);
      if (this.a.clock() < p.starts_at - 2 * 3600000) fail('MARKET_TOO_EARLY', 409);
      next = 'waiting';
    }
    if (partner && action === 'near' && b.status === 'waiting') next = 'near';
    if (!partner && action === 'completed' && b.status === 'handoff') next = 'completed';
    if (action === 'cancelled' && b.status === 'accepted' && text(body.note, 5, 1000))
      next = 'cancelled';
    if (
      action === 'disputed' &&
      ['accepted', 'waiting', 'near', 'handoff'].includes(b.status) &&
      text(body.note, 5, 1000)
    )
      next = 'disputed';
    if (!next) fail('MARKET_INVALID_TRANSITION', 409);
    if (['waiting', 'near'].includes(next) && !text(body.note, 5, 1000)) fail('MARKET_INVALID');
    this.a.transaction(() => {
      if (next === 'waiting') this.time?.checkIn(b);
      this.a.run(
        'UPDATE market_bookings SET status=?,version=version+1,updated_at=? WHERE id=?',
        next,
        this.a.clock(),
        bookingId,
      );
      this.a.run('UPDATE job_assignments SET status=? WHERE job_id=?', next, bookingId);
      if (['completed', 'cancelled', 'disputed'].includes(next)) {
        this.a.run('DELETE FROM job_location_shares WHERE job_id=?', bookingId);
        this.a.run('DELETE FROM market_handover WHERE booking_id=?', bookingId);
      }
      if (next === 'cancelled')
        this.a.run("UPDATE market_posts SET status='cancelled' WHERE id=?", b.post_id);
      if (next === 'disputed' && this.admin)
        this.admin.createTicket(raw, {
          bookingId,
          subject: 'Booking issue · ' + bookingId,
          details: body.note.trim(),
        });
      this.event(bookingId, user, next, body.note?.trim() || '');
      this.notice(partner ? b.customer_id : b.worker_id, next, bookingId);
    });
    return this.getBooking(raw, bookingId);
  }
  handoverCode(raw, bookingId) {
    const { user, b } = this.booking(raw, bookingId, true);
    this.time?.assertHandover(b);
    if (user !== b.customer_id || b.status !== 'near') fail('MARKET_INVALID_TRANSITION', 409);
    this.a.rate('handover-code:' + bookingId, 3, 900000);
    const code = String(randomInt(1000000)).padStart(6, '0'),
      expiresAt = this.a.clock() + 900000;
    this.a.run(
      'INSERT OR REPLACE INTO market_handover VALUES(?,?,?,0,0)',
      bookingId,
      this.a.digest(bookingId + ':' + code),
      expiresAt,
    );
    return { code, expiresAt };
  }
  handover(raw, bookingId, body) {
    const { user, b } = this.booking(raw, bookingId, true);
    this.time?.assertHandover(b);
    if (user !== b.worker_id || b.status !== 'near') fail('MARKET_INVALID_TRANSITION', 409);
    const row = this.a.get('SELECT * FROM market_handover WHERE booking_id=?', bookingId);
    if (!row || row.used || row.attempts >= 5 || row.expires_at <= this.a.clock())
      fail('MARKET_HANDOVER_INVALID', 409);
    this.a.run('UPDATE market_handover SET attempts=attempts+1 WHERE booking_id=?', bookingId);
    if (
      !timingSafeEqual(
        Buffer.from(row.code_hash, 'hex'),
        Buffer.from(this.a.digest(bookingId + ':' + String(body.code || '')), 'hex'),
      )
    )
      fail('MARKET_HANDOVER_INVALID', 409);
    this.a.transaction(() => {
      this.a.run('UPDATE market_handover SET used=1 WHERE booking_id=?', bookingId);
      this.a.run(
        "UPDATE market_bookings SET status='handoff',version=version+1,updated_at=? WHERE id=?",
        this.a.clock(),
        bookingId,
      );
      this.a.run("UPDATE job_assignments SET status='handoff' WHERE job_id=?", bookingId);
      this.event(bookingId, user, 'handoff');
      this.notice(b.customer_id, 'handoff', bookingId);
    });
    return this.getBooking(raw, bookingId);
  }
  closePost(raw, postId) {
    const user = this.actor(raw, true),
      p = this.post(postId);
    if (p.customer_id !== user) fail('MARKET_NOT_FOUND', 404);
    if (p.status !== 'open') fail('MARKET_CLOSED', 409);
    this.a.transaction(() => {
      this.a.run("UPDATE market_posts SET status='cancelled' WHERE id=?", postId);
      this.a.run("UPDATE market_offers SET status='declined' WHERE post_id=?", postId);
    });
    return this.detail(raw, postId);
  }
  notices(raw) {
    const user = this.actor(raw);
    return {
      preferences: this.operations?.preferences(user) || { reminders: 1, chat: 1 },
      notices: this.a.db
        .prepare('SELECT * FROM market_notices WHERE user_id=? ORDER BY created_at DESC LIMIT 100')
        .all(user),
    };
  }
  readNotice(raw, noticeId) {
    const user = this.actor(raw, true, false, 'notice');
    this.a.run(
      'UPDATE market_notices SET read_at=? WHERE id=? AND user_id=?',
      this.a.clock(),
      noticeId,
      user,
    );
    return { ok: true };
  }
}
