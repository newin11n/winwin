import { randomBytes } from 'node:crypto';
import { AuthError } from './auth.mjs';
const fail = (c, s = 400) => {
    throw new AuthError(s, c);
  },
  id = () => randomBytes(18).toString('base64url');
const text = (v, n = 10) => typeof v === 'string' && v.trim().length >= n && v.length <= 1000;
const active = ['accepted', 'waiting', 'near', 'handoff'];
export class OperationsService {
  constructor(a, market) {
    this.a = a;
    this.m = market;
    a.db.exec(`
 CREATE TABLE IF NOT EXISTS user_blocks(owner_id TEXT NOT NULL REFERENCES users(id),target_id TEXT NOT NULL REFERENCES users(id),created_at INTEGER NOT NULL,PRIMARY KEY(owner_id,target_id),CHECK(owner_id!=target_id));
 CREATE TABLE IF NOT EXISTS user_reports(id TEXT PRIMARY KEY,author_id TEXT NOT NULL REFERENCES users(id),target_id TEXT NOT NULL REFERENCES users(id),booking_id TEXT REFERENCES market_bookings(id),category TEXT NOT NULL,details TEXT NOT NULL,ticket_id TEXT NOT NULL REFERENCES support_tickets(id),created_at INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS booking_issues(id TEXT PRIMARY KEY,booking_id TEXT NOT NULL REFERENCES market_bookings(id),author_id TEXT NOT NULL REFERENCES users(id),kind TEXT NOT NULL,reason TEXT NOT NULL,details TEXT NOT NULL,eta_minutes INTEGER,ticket_id TEXT REFERENCES support_tickets(id),original_status TEXT NOT NULL,status TEXT NOT NULL,created_at INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS notification_preferences(user_id TEXT PRIMARY KEY REFERENCES users(id),reminders INTEGER NOT NULL DEFAULT 1,chat INTEGER NOT NULL DEFAULT 1);
 CREATE INDEX IF NOT EXISTS booking_issue_job ON booking_issues(booking_id,status);
 `);
  }
  blocked(a, b) {
    return !!this.a.get(
      'SELECT 1 FROM user_blocks WHERE (owner_id=? AND target_id=?) OR (owner_id=? AND target_id=?)',
      a,
      b,
      b,
      a,
    );
  }
  assertPair(a, b) {
    if (this.blocked(a, b)) fail('USER_BLOCKED', 409);
  }
  preferences(user) {
    return (
      this.a.get('SELECT reminders,chat FROM notification_preferences WHERE user_id=?', user) || {
        reminders: 1,
        chat: 1,
      }
    );
  }
  savePreferences(raw, body) {
    const user = this.m.actor(raw);
    if (typeof body.reminders !== 'boolean' || typeof body.chat !== 'boolean')
      fail('OPERATIONS_INVALID');
    this.a.run(
      'INSERT INTO notification_preferences VALUES(?,?,?) ON CONFLICT(user_id) DO UPDATE SET reminders=excluded.reminders,chat=excluded.chat',
      user,
      +body.reminders,
      +body.chat,
    );
    return { preferences: this.preferences(user) };
  }
  blocks(raw) {
    const user = this.m.actor(raw);
    return {
      blocked: this.a.db
        .prepare(
          'SELECT u.id,u.name,b.created_at FROM user_blocks b JOIN users u ON u.id=b.target_id WHERE b.owner_id=? ORDER BY b.created_at DESC',
        )
        .all(user),
    };
  }
  block(raw, target, body) {
    const user = this.m.actor(raw, true, false, 'safety');
    if (
      target === user ||
      typeof body.enabled !== 'boolean' ||
      !this.a.get('SELECT id FROM users WHERE id=?', target)
    )
      fail('OPERATIONS_INVALID');
    this.a.rate('block:' + user, 40, 60000);
    this.a.transaction(() => {
      if (body.enabled) {
        this.a.run('INSERT OR IGNORE INTO user_blocks VALUES(?,?,?)', user, target, this.a.clock());
        this.a.run(
          'DELETE FROM user_relationships WHERE (owner_id=? AND target_id=?) OR (owner_id=? AND target_id=?)',
          user,
          target,
          target,
          user,
        );
      } else this.a.run('DELETE FROM user_blocks WHERE owner_id=? AND target_id=?', user, target);
      this.a.audit(body.enabled ? 'user_blocked' : 'user_unblocked', user);
    });
    return {
      blocked: !!this.a.get(
        'SELECT 1 FROM user_blocks WHERE owner_id=? AND target_id=?',
        user,
        target,
      ),
      activeJobsContinue: true,
    };
  }
  report(raw, target, body) {
    const user = this.m.actor(raw, true, false, 'safety');
    if (
      target === user ||
      !this.a.get('SELECT id FROM users WHERE id=?', target) ||
      !['fraud', 'harassment', 'unsafe', 'spam', 'other'].includes(body.category) ||
      !text(body.details)
    )
      fail('OPERATIONS_INVALID');
    if (body.bookingId) {
      const { b } = this.m.booking(raw, body.bookingId);
      if (![b.customer_id, b.worker_id].includes(target)) fail('MARKET_NOT_FOUND', 404);
    }
    this.a.rate('user-report:' + user, 5, 3600000);
    const old = this.a.get(
      'SELECT ticket_id FROM user_reports WHERE author_id=? AND target_id=? AND category=? AND details=? AND created_at>?',
      user,
      target,
      body.category,
      body.details.trim(),
      this.a.clock() - 3600000,
    );
    if (old) return { ticketId: old.ticket_id };
    return this.a.transaction(() => {
      const ticketId = this.m.admin.createTicket(raw, {
        bookingId: body.bookingId,
        subject: 'User report · ' + target,
        details: body.category + ' · ' + body.details.trim(),
      }).id;
      this.a.run(
        'INSERT INTO user_reports VALUES(?,?,?,?,?,?,?,?)',
        id(),
        user,
        target,
        body.bookingId || null,
        body.category,
        body.details.trim(),
        ticketId,
        this.a.clock(),
      );
      this.a.audit('user_reported', user);
      return { ticketId };
    });
  }
  info(user, b) {
    const p = this.m.post(b.post_id),
      partner = user === b.worker_id;
    return {
      blocked: !!this.a.get(
        'SELECT 1 FROM user_blocks WHERE owner_id=? AND target_id=?',
        user,
        user === b.customer_id ? b.worker_id : b.customer_id,
      ),
      pairBlocked: this.blocked(b.customer_id, b.worker_id),
      cancellationHours: 24,
      noShowGraceMinutes: 15,
      earlyCancellation: b.status === 'accepted' && p.starts_at - this.a.clock() >= 86400000,
      noShowAfter: (partner ? this.m.time?.end(b) || p.ends_at : p.starts_at) + 900000,
      canReportNoShow:
        active.includes(b.status) &&
        this.a.clock() >= (partner ? this.m.time?.end(b) || p.ends_at : p.starts_at) + 900000,
      issues: this.a.db
        .prepare(
          'SELECT i.id,i.author_id,i.kind,i.reason,i.details,i.eta_minutes,i.status,i.created_at,t.status ticket_status,r.public_note FROM booking_issues i LEFT JOIN support_tickets t ON t.id=i.ticket_id LEFT JOIN ticket_resolutions r ON r.ticket_id=i.ticket_id WHERE i.booking_id=? ORDER BY i.created_at DESC LIMIT 50',
        )
        .all(b.id),
    };
  }
  issue(raw, bookingId, body) {
    const { user, b } = this.m.booking(raw, bookingId, true),
      now = this.a.clock(),
      p = this.m.post(b.post_id);
    if (body.version !== b.version) fail('MARKET_CHANGED', 409);
    if (!active.includes(b.status)) fail('MARKET_INVALID_TRANSITION', 409);
    if (
      !['cancel', 'late', 'no_show'].includes(body.kind) ||
      !text(body.details) ||
      !['schedule', 'travel', 'illness', 'venue', 'unreachable', 'other'].includes(body.reason)
    )
      fail('OPERATIONS_INVALID');
    if (
      body.kind === 'late' &&
      (!Number.isInteger(body.etaMinutes) || body.etaMinutes < 1 || body.etaMinutes > 240)
    )
      fail('OPERATIONS_INVALID');
    if (
      body.kind === 'no_show' &&
      now < (user === b.worker_id ? this.m.time?.end(b) || p.ends_at : p.starts_at) + 900000
    )
      fail('NO_SHOW_TOO_EARLY', 409);
    this.a.rate('booking-issue:' + user, 10, 3600000);
    return this.a.transaction(() => {
      const early =
          body.kind === 'cancel' && b.status === 'accepted' && p.starts_at - now >= 86400000,
        review = body.kind !== 'late' && !early,
        next = early ? 'cancelled' : review ? 'disputed' : b.status,
        kind =
          body.kind === 'no_show'
            ? user === b.worker_id
              ? 'customer_no_show'
              : 'worker_no_show'
            : body.kind;
      let ticketId = null;
      if (review)
        ticketId = this.m.admin.createTicket(raw, {
          bookingId,
          subject: 'Booking ' + kind + ' · ' + bookingId,
          details: body.reason + ' · ' + body.details.trim(),
        }).id;
      this.a.run(
        'INSERT INTO booking_issues VALUES(?,?,?,?,?,?,?,?,?,?,?)',
        id(),
        bookingId,
        user,
        kind,
        body.reason,
        body.details.trim(),
        body.kind === 'late' ? body.etaMinutes : null,
        ticketId,
        b.status,
        review ? 'under_review' : early ? 'cancelled' : 'notified',
        now,
      );
      this.a.run(
        'UPDATE market_bookings SET status=?,version=version+1,updated_at=? WHERE id=?',
        next,
        now,
        bookingId,
      );
      this.a.run('UPDATE job_assignments SET status=? WHERE job_id=?', next, bookingId);
      if (next === 'disputed' || next === 'cancelled') {
        this.a.run('DELETE FROM job_location_shares WHERE job_id=?', bookingId);
        this.a.run('DELETE FROM market_handover WHERE booking_id=?', bookingId);
      }
      if (early) this.a.run("UPDATE market_posts SET status='cancelled' WHERE id=?", b.post_id);
      this.m.event(
        bookingId,
        user,
        body.kind === 'late' ? 'delay_reported' : early ? 'cancelled' : 'issue_submitted',
        body.reason +
          ' · ' +
          body.details.trim() +
          (body.kind === 'late' ? ' · ETA ' + body.etaMinutes + ' min' : ''),
      );
      for (const recipient of [b.customer_id, b.worker_id])
        this.m.notice(
          recipient,
          body.kind === 'late' ? 'delay_reported' : early ? 'cancelled' : 'issue_submitted',
          bookingId,
        );
      return this.m.getBooking(raw, bookingId);
    });
  }
  tick() {
    const now = this.a.clock(),
      jobs = this.a.db
        .prepare(
          `SELECT b.*,p.starts_at,COALESCE(bt.extended_end,p.ends_at) ends_at FROM market_bookings b JOIN market_posts p ON p.id=b.post_id LEFT JOIN booking_time_terms bt ON bt.booking_id=b.id WHERE b.status IN ('accepted','waiting','near','handoff') AND p.starts_at<=? AND COALESCE(bt.extended_end,p.ends_at)>=? AND NOT EXISTS(SELECT 1 FROM account_restrictions r WHERE r.user_id=b.customer_id OR r.user_id=b.worker_id)`,
        )
        .all(now + 86400000, now - 86400000);
    this.a.transaction(() => {
      for (const b of jobs) {
        if (['waiting', 'near', 'accepted'].includes(b.status)) {
          const left = b.ends_at - now,
            kind =
              left > 0 && left <= 900000
                ? 'time_ending'
                : left <= 0 && left >= -900000
                  ? 'time_expired'
                  : null;
          if (kind)
            for (const user of [b.customer_id, b.worker_id])
              this.a.run(
                'INSERT OR IGNORE INTO market_notices VALUES(?,?,?,?,?,NULL)',
                'end-' + kind + '-' + b.id + '-' + b.ends_at + '-' + user,
                user,
                kind,
                b.id,
                now,
              );
        }
        const delta = b.starts_at - now;
        let stage =
          delta > 3600000
            ? '24h'
            : delta > 900000
              ? '1h'
              : delta >= 0
                ? '15m'
                : b.status === 'accepted' && delta <= -900000 && now <= b.ends_at
                  ? 'overdue'
                  : null;
        if (!stage || (delta < 0 && stage !== 'overdue')) continue;
        for (const user of [b.customer_id, b.worker_id]) {
          if (!this.preferences(user).reminders) continue;
          const nid = 'auto-' + stage + '-' + b.id + '-' + user;
          this.a.run(
            'INSERT OR IGNORE INTO market_notices VALUES(?,?,?,?,?,NULL)',
            nid,
            user,
            'reminder_' + stage,
            b.id,
            now,
          );
        }
      }
    });
    return { checked: jobs.length };
  }
}
