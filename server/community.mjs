import { categoryIds } from './job-categories.mjs';
import { randomBytes } from 'node:crypto';
import { AuthError } from './auth.mjs';
import { weeklyPayoutProjection, PAYOUT_SCHEDULE } from './payout-schedule.mjs';
const fail = (code, status = 400) => {
    throw new AuthError(status, code);
  },
  id = () => randomBytes(18).toString('base64url');
const text = (v, min, max) => typeof v === 'string' && v.trim().length >= min && v.length <= max;
const categories = categoryIds;
export class CommunityService {
  constructor(auth, market, worker) {
    this.a = auth;
    this.m = market;
    this.w = worker;
    auth.db.exec(`
 CREATE TABLE IF NOT EXISTS availability_posts(id TEXT PRIMARY KEY,worker_id TEXT NOT NULL REFERENCES users(id),title TEXT NOT NULL,category TEXT NOT NULL,venue TEXT NOT NULL,city TEXT NOT NULL,details TEXT NOT NULL,starts_at INTEGER NOT NULL,ends_at INTEGER NOT NULL,amount INTEGER NOT NULL,status TEXT NOT NULL,version INTEGER NOT NULL DEFAULT 1,created_at INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS user_relationships(owner_id TEXT NOT NULL REFERENCES users(id),target_id TEXT NOT NULL REFERENCES users(id),kind TEXT NOT NULL CHECK(kind IN ('follow','favorite')),created_at INTEGER NOT NULL,PRIMARY KEY(owner_id,target_id,kind),CHECK(owner_id!=target_id));
 CREATE TABLE IF NOT EXISTS booking_reviews(id TEXT PRIMARY KEY,booking_id TEXT NOT NULL REFERENCES market_bookings(id),author_id TEXT NOT NULL REFERENCES users(id),target_id TEXT NOT NULL REFERENCES users(id),stars INTEGER NOT NULL CHECK(stars BETWEEN 1 AND 5),body TEXT NOT NULL,created_at INTEGER NOT NULL,UNIQUE(booking_id,author_id));
 CREATE TABLE IF NOT EXISTS review_reports(review_id TEXT NOT NULL REFERENCES booking_reviews(id),user_id TEXT NOT NULL REFERENCES users(id),reason TEXT NOT NULL,created_at INTEGER NOT NULL,PRIMARY KEY(review_id,user_id));
 CREATE TABLE IF NOT EXISTS ticket_resolutions(ticket_id TEXT PRIMARY KEY REFERENCES support_tickets(id),booking_id TEXT NOT NULL REFERENCES market_bookings(id),outcome TEXT NOT NULL,public_note TEXT NOT NULL,actor_id TEXT NOT NULL REFERENCES users(id),created_at INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS review_moderation(review_id TEXT PRIMARY KEY REFERENCES booking_reviews(id),hidden INTEGER NOT NULL,reason TEXT NOT NULL,actor_id TEXT NOT NULL REFERENCES users(id),created_at INTEGER NOT NULL);
 CREATE INDEX IF NOT EXISTS availability_date ON availability_posts(status,starts_at);
 `);
  }
  actor(raw, write = false, worker = false) {
    return this.m.actor(raw, write, worker);
  }
  eligible(user) {
    return (
      !this.a.get('SELECT user_id FROM account_restrictions WHERE user_id=?', user) &&
      this.w.statusForUser(user)?.workEligible
    );
  }
  publicUser(user) {
    const u = this.a.get(
      `SELECT u.id,u.name FROM users u JOIN account_details d ON d.user_id=u.id WHERE u.id=? AND d.phone_verified=1 AND d.email_verified=1 AND NOT EXISTS(SELECT 1 FROM account_restrictions x WHERE x.user_id=u.id)`,
      user,
    );
    if (!u) fail('MARKET_NOT_FOUND', 404);
    u.photoUrl = this.a.get('SELECT updated_at FROM user_profile_photos WHERE user_id=?', user)
      ? '/api/profiles/' + user + '/photo'
      : null;
    return u;
  }
  profile(raw, target) {
    const owner = this.actor(raw),
      user = this.publicUser(target),
      p = this.a.get(
        'SELECT bio,areas,categories,languages,experience FROM worker_profiles WHERE user_id=?',
        target,
      ),
      reviews = this.a.db
        .prepare(
          'SELECT r.id,r.booking_id,r.stars,r.body,r.created_at,u.name author_name FROM booking_reviews r JOIN users u ON u.id=r.author_id WHERE r.target_id=? AND NOT EXISTS(SELECT 1 FROM review_moderation m WHERE m.review_id=r.id AND m.hidden=1) ORDER BY r.created_at DESC LIMIT 50',
        )
        .all(target),
      stats = this.a.get(
        'SELECT count(*) count,avg(r.stars) rating FROM booking_reviews r WHERE r.target_id=? AND NOT EXISTS(SELECT 1 FROM review_moderation m WHERE m.review_id=r.id AND m.hidden=1)',
        target,
      );
    return {
      blocked: !!this.a.get(
        'SELECT 1 FROM user_blocks WHERE owner_id=? AND target_id=?',
        owner,
        target,
      ),
      pairBlocked: this.m.operations?.blocked(owner, target) || false,
      user,
      profile: p
        ? {
            ...p,
            areas: JSON.parse(p.areas),
            categories: JSON.parse(p.categories),
            languages: JSON.parse(p.languages),
          }
        : null,
      workEligible: !!this.eligible(target),
      reviews,
      stats,
      followers: this.a.get(
        "SELECT count(*) n FROM user_relationships WHERE target_id=? AND kind='follow'",
        target,
      ).n,
      following: !!this.a.get(
        "SELECT 1 FROM user_relationships WHERE owner_id=? AND target_id=? AND kind='follow'",
        owner,
        target,
      ),
      favorite: !!this.a.get(
        "SELECT 1 FROM user_relationships WHERE owner_id=? AND target_id=? AND kind='favorite'",
        owner,
        target,
      ),
    };
  }
  people(raw, kind) {
    const user = this.actor(raw);
    if (kind && !['follow', 'favorite'].includes(kind)) fail('COMMUNITY_INVALID');
    const rows = kind
      ? this.a.db
          .prepare(
            `SELECT u.id,u.name FROM user_relationships r JOIN users u ON u.id=r.target_id WHERE r.owner_id=? AND r.kind=? ORDER BY r.created_at DESC LIMIT 100`,
          )
          .all(user, kind)
      : this.a.db
          .prepare(
            'SELECT u.id,u.name FROM users u JOIN worker_profiles p ON p.user_id=u.id WHERE u.id!=? ORDER BY p.updated_at DESC LIMIT 50',
          )
          .all(user);
    return {
      people: rows
        .filter((u) => {
          if (this.m.operations?.blocked(user, u.id)) return false;
          try {
            this.publicUser(u.id);
            return true;
          } catch {
            return false;
          }
        })
        .map((u) => ({
          ...u,
          photoUrl: this.publicUser(u.id).photoUrl,
          workEligible: !!this.eligible(u.id),
        })),
      kind: kind || 'all',
    };
  }
  relationship(raw, target, body) {
    const user = this.actor(raw, true);
    this.publicUser(target);
    this.m.operations?.assertPair(user, target);
    if (
      user === target ||
      !['follow', 'favorite'].includes(body.kind) ||
      typeof body.enabled !== 'boolean'
    )
      fail('COMMUNITY_INVALID');
    this.a.rate('relationship:' + user, 60, 60000);
    if (body.enabled)
      this.a.run(
        'INSERT OR IGNORE INTO user_relationships VALUES(?,?,?,?)',
        user,
        target,
        body.kind,
        this.a.clock(),
      );
    else
      this.a.run(
        'DELETE FROM user_relationships WHERE owner_id=? AND target_id=? AND kind=?',
        user,
        target,
        body.kind,
      );
    return this.profile(raw, target);
  }
  list(raw, query = {}) {
    const user = this.actor(raw),
      mine = query.mine === '1',
      q = typeof query.q === 'string' ? query.q.trim().slice(0, 80) : '',
      cat = categories.includes(query.category) ? query.category : null;
    const rows = this.a.db
      .prepare(
        `SELECT p.*,u.name worker_name FROM availability_posts p JOIN users u ON u.id=p.worker_id WHERE (?=1 AND p.worker_id=? OR ?=0 AND p.status='open' AND p.starts_at>?) AND (? IS NULL OR p.category=?) AND (?='' OR instr(lower(p.title||' '||p.venue||' '||p.city),lower(?))>0) ORDER BY p.starts_at LIMIT 100`,
      )
      .all(+mine, user, +mine, this.a.clock(), cat, cat, q, q);
    return {
      availability: rows
        .filter(
          (p) =>
            mine ||
            (!this.m.operations?.blocked(user, p.worker_id) &&
              this.eligible(p.worker_id) &&
              !this.overlap(p.worker_id, p.starts_at, p.ends_at)),
        )
        .map((p) => ({ ...p, mine: p.worker_id === user })),
      mode: 'pilot',
    };
  }
  overlap(user, start, end) {
    return this.a.get(
      `SELECT b.id FROM market_bookings b JOIN market_posts p ON p.id=b.post_id LEFT JOIN booking_time_terms bt ON bt.booking_id=b.id WHERE b.worker_id=? AND b.status NOT IN ('completed','cancelled') AND p.starts_at<? AND MAX(COALESCE(bt.extended_end,p.ends_at),COALESCE(bt.courtesy_end,0))>?`,
      user,
      end,
      start,
    );
  }
  detail(raw, postId) {
    const user = this.actor(raw),
      p = this.a.get(
        'SELECT p.*,u.name worker_name FROM availability_posts p JOIN users u ON u.id=p.worker_id WHERE p.id=?',
        postId,
      );
    if (
      !p ||
      (p.worker_id !== user &&
        (p.status !== 'open' || p.starts_at <= this.a.clock() || !this.eligible(p.worker_id)))
    )
      fail('MARKET_NOT_FOUND', 404);
    if (p.worker_id !== user) this.m.operations?.assertPair(user, p.worker_id);
    return {
      availability: {
        ...p,
        mine: p.worker_id === user,
        available: !this.overlap(p.worker_id, p.starts_at, p.ends_at),
      },
      fees: this.m.fees.quote(p.amount),
    };
  }
  save(raw, body, postId) {
    const user = this.actor(raw, true, true),
      now = this.a.clock();
    if (
      !text(body.title, 5, 120) ||
      !text(body.venue, 3, 200) ||
      !text(body.city, 2, 80) ||
      !text(body.details, 15, 2000) ||
      !categories.includes(body.category) ||
      !Number.isSafeInteger(body.startsAt) ||
      !Number.isSafeInteger(body.endsAt) ||
      body.startsAt <= now ||
      body.startsAt > now + 366 * 86400000 ||
      body.endsAt <= body.startsAt ||
      body.endsAt - body.startsAt > 48 * 3600000 ||
      !Number.isSafeInteger(body.amount) ||
      body.amount < 100 ||
      body.amount > 10000000
    )
      fail('COMMUNITY_INVALID');
    if (this.overlap(user, body.startsAt, body.endsAt)) fail('MARKET_SCHEDULE_CONFLICT', 409);
    this.a.rate('availability:' + user, 20, 3600000);
    const pid = postId || id();
    if (postId) {
      const old = this.a.get(
        'SELECT * FROM availability_posts WHERE id=? AND worker_id=?',
        pid,
        user,
      );
      if (!old) fail('MARKET_NOT_FOUND', 404);
      if (body.version !== old.version) fail('MARKET_CHANGED', 409);
      this.a.run(
        "UPDATE availability_posts SET title=?,category=?,venue=?,city=?,details=?,starts_at=?,ends_at=?,amount=?,status='open',version=version+1 WHERE id=?",
        body.title.trim(),
        body.category,
        body.venue.trim(),
        body.city.trim(),
        body.details.trim(),
        body.startsAt,
        body.endsAt,
        body.amount,
        pid,
      );
    } else
      this.a.run(
        "INSERT INTO availability_posts VALUES(?,?,?,?,?,?,?,?,?,?,'open',1,?)",
        pid,
        user,
        body.title.trim(),
        body.category,
        body.venue.trim(),
        body.city.trim(),
        body.details.trim(),
        body.startsAt,
        body.endsAt,
        body.amount,
        now,
      );
    return this.detail(raw, pid);
  }
  close(raw, pid, body) {
    const user = this.actor(raw, true),
      old = this.a.get('SELECT * FROM availability_posts WHERE id=? AND worker_id=?', pid, user);
    if (!old) fail('MARKET_NOT_FOUND', 404);
    if (body.version !== old.version) fail('MARKET_CHANGED', 409);
    this.a.run("UPDATE availability_posts SET status='closed',version=version+1 WHERE id=?", pid);
    return { ok: true };
  }
  request(raw, pid, body) {
    const user = this.actor(raw, true),
      { availability: p } = this.detail(raw, pid);
    if (p.worker_id === user || !p.available) fail('MARKET_SCHEDULE_CONFLICT', 409);
    return this.m.create(raw, {
      title: p.title,
      category: p.category,
      venue: p.venue,
      city: p.city,
      details: body.details,
      startsAt: p.starts_at,
      endsAt: p.ends_at,
      budgetMin: p.amount,
      budgetMax: p.amount,
      queueAllowed: body.queueAllowed,
      targetWorkerId: p.worker_id,
    });
  }
  review(raw, bookingId, body) {
    const { user, b } = this.m.booking(raw, bookingId, true);
    if (b.status !== 'completed') fail('REVIEW_COMPLETED_ONLY', 409);
    if (
      !Number.isInteger(body.stars) ||
      body.stars < 1 ||
      body.stars > 5 ||
      !text(body.body, 5, 1000)
    )
      fail('COMMUNITY_INVALID');
    if (
      this.a.get(
        'SELECT id FROM booking_reviews WHERE booking_id=? AND author_id=?',
        bookingId,
        user,
      )
    )
      fail('REVIEW_EXISTS', 409);
    const target = user === b.customer_id ? b.worker_id : b.customer_id;
    this.a.transaction(() => {
      this.a.run(
        'INSERT INTO booking_reviews VALUES(?,?,?,?,?,?,?)',
        id(),
        bookingId,
        user,
        target,
        body.stars,
        body.body.trim(),
        this.a.clock(),
      );
      this.m.notice(target, 'review_received', bookingId);
    });
    return { ok: true };
  }
  report(raw, reviewId, body) {
    const user = this.actor(raw, true);
    if (
      !text(body.reason, 10, 1000) ||
      !this.a.get('SELECT id FROM booking_reviews WHERE id=?', reviewId)
    )
      fail('COMMUNITY_INVALID');
    this.a.rate('review-report:' + user, 10, 3600000);
    this.a.transaction(() => {
      const old = this.a.get(
        'SELECT 1 FROM review_reports WHERE review_id=? AND user_id=?',
        reviewId,
        user,
      );
      if (old) return;
      this.a.run(
        'INSERT INTO review_reports VALUES(?,?,?,?)',
        reviewId,
        user,
        body.reason.trim(),
        this.a.clock(),
      );
      this.a.run(
        "INSERT INTO support_tickets VALUES(?, ?,NULL,?,?,'open','',NULL,?,?)",
        id(),
        user,
        'Review report: ' + reviewId,
        body.reason.trim(),
        this.a.clock(),
        this.a.clock(),
      );
    });
    return { ok: true };
  }
  earnings(raw) {
    const user = this.actor(raw),
      rows = this.a.db
        .prepare(
          'SELECT b.*,p.title FROM market_bookings b JOIN market_posts p ON p.id=b.post_id LEFT JOIN booking_time_terms bt ON bt.booking_id=b.id WHERE b.worker_id=? ORDER BY b.created_at DESC LIMIT 500',
        )
        .all(user),
      projected = { pending: 0, completed: 0, disputed: 0 },
      rounds = new Map();
    const items = rows.map((b) => {
      const fees = this.m.time?.aggregateFees(b.id) || this.m.fees.booking(b.id),
        round =
          b.status === 'completed'
            ? weeklyPayoutProjection(b.updated_at)
            : { plannedPayoutAt: null };
      if (fees && b.status !== 'cancelled') {
        const bucket =
          b.status === 'completed' ? 'completed' : b.status === 'disputed' ? 'disputed' : 'pending';
        projected[bucket] += fees.workerBeforeWithholding;
        if (round.plannedPayoutAt) {
          const r = rounds.get(round.plannedPayoutAt) || {
            plannedPayoutAt: round.plannedPayoutAt,
            projectedBeforeWithholding: 0,
            count: 0,
          };
          r.projectedBeforeWithholding += fees.workerBeforeWithholding;
          r.count++;
          rounds.set(round.plannedPayoutAt, r);
        }
      }
      return {
        id: b.id,
        title: b.title,
        status: b.status,
        paymentStatus: b.payment_status,
        baseAmount: b.amount,
        extensionAmount: fees?.extensionGross || 0,
        agreedTotal: fees?.gross || b.amount,
        fees,
        ...round,
      };
    });
    return {
      mode: 'projected',
      paymentsEnabled: false,
      settlementEnabled: false,
      payable: null,
      payoutSchedule: PAYOUT_SCHEDULE,
      limit: 500,
      projected,
      rounds: [...rounds.values()].sort((a, b) => a.plannedPayoutAt - b.plannedPayoutAt),
      rows: items,
    };
  }

  reminders(raw) {
    this.actor(raw);
    return this.m.operations?.tick();
  }
}
