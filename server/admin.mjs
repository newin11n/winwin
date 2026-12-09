import { randomBytes } from 'node:crypto';
import { AuthError } from './auth.mjs';
const fail = (code, status = 403) => {
  throw new AuthError(status, code);
};
const text = (v, min, max) => typeof v === 'string' && v.trim().length >= min && v.length <= max;
export class AdminService {
  constructor(auth, worker, trust) {
    this.a = auth;
    this.w = worker;
    this.t = trust;
    auth.db.exec(
      "CREATE TABLE IF NOT EXISTS support_ticket_ops(ticket_id TEXT PRIMARY KEY REFERENCES support_tickets(id),priority TEXT NOT NULL DEFAULT 'normal',version INTEGER NOT NULL DEFAULT 0); CREATE TABLE IF NOT EXISTS support_triage_history(ticket_id TEXT NOT NULL,actor_id TEXT NOT NULL,priority TEXT NOT NULL,assigned_to TEXT,reason TEXT NOT NULL,created_at INTEGER NOT NULL)",
    );
  }
  ticketOps(raw, id, body) {
    const who = this.access(raw, false, true);
    return this.a.transaction(() => {
      const t = this.a.get('SELECT * FROM support_tickets WHERE id=?', id),
        o = this.a.get('SELECT * FROM support_ticket_ops WHERE ticket_id=?', id);
      if (!t) fail('ADMIN_NOT_FOUND', 404);
      if (!Number.isInteger(body.version) || body.version !== (o?.version || 0))
        fail('ADMIN_CASE_CHANGED', 409);
      if (
        !['normal', 'high', 'urgent'].includes(body.priority) ||
        typeof body.claim !== 'boolean' ||
        typeof body.reason !== 'string' ||
        body.reason.trim().length < 10 ||
        body.reason.length > 500
      )
        fail('ADMIN_INVALID', 400);
      if (who.role !== 'super' && t.assigned_to && t.assigned_to !== who.user)
        fail('ADMIN_CASE_CHANGED', 409);
      this.a.run(
        'INSERT INTO support_ticket_ops VALUES(?,?,?) ON CONFLICT(ticket_id) DO UPDATE SET priority=excluded.priority,version=excluded.version',
        id,
        body.priority,
        body.version + 1,
      );
      this.a.run(
        "UPDATE support_tickets SET assigned_to=?,status=CASE WHEN ?=1 AND status='open' THEN 'in_progress' ELSE status END,updated_at=? WHERE id=?",
        body.claim ? who.user : null,
        +body.claim,
        Math.max(this.a.clock(), t.updated_at + 1),
        id,
      );
      this.log(who.user, 'ticket_triaged', id);
      this.a.run(
        'INSERT INTO support_triage_history VALUES(?,?,?,?,?,?)',
        id,
        who.user,
        body.priority,
        body.claim ? who.user : null,
        body.reason.trim(),
        this.a.clock(),
      );
      return { ok: true };
    });
  }
  access(raw, superOnly = false, write = false) {
    const s = this.w.requirePhone(raw),
      role = this.a.get('SELECT role FROM admin_roles WHERE user_id=?', s.user_id)?.role;
    if (!role || (superOnly && role !== 'super')) fail('ADMIN_FORBIDDEN');
    if (write) this.t.recent(raw);
    return { user: s.user_id, role };
  }
  log(user, action, target) {
    this.a.run(
      'INSERT INTO admin_events(actor_id,action,target,at) VALUES(?,?,?,?)',
      user,
      action,
      target,
      this.a.clock(),
    );
  }
  me(raw) {
    const who = this.access(raw);
    return { role: who.role, userId: who.user, finance: who.role === 'super' };
  }
  overview(raw) {
    this.access(raw);
    return {
      users: this.a.get('SELECT count(*) n FROM users').n,
      openTickets: this.a.get("SELECT count(*) n FROM support_tickets WHERE status!='resolved'").n,
      activeJobs: this.a.get(
        "SELECT count(*) n FROM market_bookings WHERE status NOT IN ('completed','cancelled')",
      ).n,
    };
  }
  users(raw) {
    const who = this.access(raw);
    return {
      users: this.a.db
        .prepare(
          `SELECT u.id,u.name,d.contact_email email,d.phone_verified phoneVerified,d.email_verified emailVerified,r.role adminRole,CASE WHEN x.user_id IS NULL THEN 0 ELSE 1 END suspended FROM users u LEFT JOIN account_details d ON d.user_id=u.id LEFT JOIN admin_roles r ON r.user_id=u.id LEFT JOIN account_restrictions x ON x.user_id=u.id ORDER BY u.created_at DESC LIMIT 200`,
        )
        .all(),
      role: who.role,
    };
  }
  jobs(raw) {
    this.access(raw);
    return {
      jobs: this.a.db
        .prepare(
          'SELECT b.id,b.post_id,b.customer_id,b.worker_id,b.status,b.created_at,p.title,p.venue FROM market_bookings b JOIN market_posts p ON p.id=b.post_id ORDER BY b.created_at DESC LIMIT 200',
        )
        .all(),
    };
  }
  tickets(raw, query = {}) {
    const who = this.access(raw),
      q = typeof query.q === 'string' ? query.q.trim().slice(0, 100) : '',
      status = ['open', 'in_progress', 'resolved'].includes(query.status) ? query.status : '',
      mine = query.owner === 'mine',
      unassigned = query.owner === 'unassigned';
    return {
      tickets: this.a.db
        .prepare(
          `SELECT t.id,t.user_id,t.booking_id,t.subject,t.details,t.status,t.staff_note,t.assigned_to,t.created_at,t.updated_at,i.kind issue_kind,i.reason issue_reason,i.eta_minutes,ur.target_id report_target_id,ur.category report_category,bt.starts_at time_start,bt.original_end time_original_end,bt.extended_end time_end,bt.checked_in_at,bt.courtesy_end,ca.arrived_at customer_arrived_at,ca.note customer_arrival_note,ca.media_id customer_arrival_media,b.status booking_status,r.id review_id,r.body review_body,COALESCE(v.hidden,0) review_hidden,COALESCE(o.priority,'normal') priority,COALESCE(o.version,0) ops_version FROM support_tickets t LEFT JOIN support_ticket_ops o ON o.ticket_id=t.id LEFT JOIN booking_issues i ON i.ticket_id=t.id LEFT JOIN user_reports ur ON ur.ticket_id=t.id LEFT JOIN market_bookings b ON b.id=t.booking_id LEFT JOIN booking_time_terms bt ON bt.booking_id=b.id LEFT JOIN customer_arrivals ca ON ca.booking_id=b.id LEFT JOIN booking_reviews r ON t.subject='Review report: '||r.id LEFT JOIN review_moderation v ON v.review_id=r.id WHERE (?='' OR instr(lower(t.id||' '||t.subject||' '||COALESCE(t.booking_id,'')),lower(?))>0) AND (?='' OR t.status=?) AND (?=0 OR t.assigned_to=?) AND (?=0 OR t.assigned_to IS NULL) ORDER BY CASE o.priority WHEN 'urgent' THEN 0 WHEN 'high' THEN 1 ELSE 2 END,t.updated_at DESC LIMIT 200`,
        )
        .all(q, q, status, status, +mine, who.user, +unassigned)
        .map((t) => ({
          ...t,
          triage: this.a.db
            .prepare(
              'SELECT actor_id,priority,assigned_to,reason,created_at FROM support_triage_history WHERE ticket_id=? ORDER BY created_at DESC LIMIT 20',
            )
            .all(t.id),
          unread: this.a.get(
            "SELECT count(*) n FROM support_messages m WHERE m.ticket_id=? AND m.sender_role='customer' AND m.id>COALESCE((SELECT last_id FROM support_reads WHERE ticket_id=? AND user_id=?),0)",
            t.id,
            t.id,
            who.user,
          ).n,
        })),
    };
  }
  createTicket(raw, body) {
    const user = this.a.session(raw).user_id;
    if (body.bookingId) this.w.requirePhone(raw);
    if (!text(body.subject, 5, 120) || !text(body.details, 10, 1500)) fail('ADMIN_INVALID', 400);
    if (
      body.bookingId &&
      !this.a.get(
        'SELECT id FROM market_bookings WHERE id=? AND (customer_id=? OR worker_id=?)',
        body.bookingId,
        user,
        user,
      )
    )
      fail('MARKET_NOT_FOUND', 404);
    this.a.rate('support:' + user, 10, 3600000);
    const id = randomBytes(18).toString('base64url'),
      now = this.a.clock();
    this.a.run(
      "INSERT INTO support_tickets VALUES(?,?,?,?,?,'open','',NULL,?,?)",
      id,
      user,
      body.bookingId || null,
      body.subject.trim(),
      body.details.trim(),
      now,
      now,
    );
    return { id, status: 'open' };
  }
  ticket(raw, id, body) {
    const who = this.access(raw, false, true);
    if (!['open', 'in_progress', 'resolved'].includes(body.status) || !text(body.note, 5, 1000))
      fail('ADMIN_INVALID', 400);
    if (
      body.status === 'resolved' &&
      this.a.get("SELECT 1 FROM booking_issues WHERE ticket_id=? AND status='under_review'", id)
    )
      fail('ADMIN_CASE_CHANGED', 409);
    if (!this.a.get('SELECT id FROM support_tickets WHERE id=?', id)) fail('ADMIN_NOT_FOUND', 404);
    this.a.transaction(() => {
      this.a.run(
        'UPDATE support_tickets SET status=?,staff_note=?,assigned_to=COALESCE(assigned_to,?),updated_at=? WHERE id=?',
        body.status,
        body.note.trim(),
        who.user,
        this.a.clock(),
        id,
      );
      this.log(who.user, 'ticket_updated', id);
      const ticket = this.a.get('SELECT user_id,booking_id FROM support_tickets WHERE id=?', id);
      this.market?.notice(ticket.user_id, 'support_updated', ticket.booking_id || 'support');
    });
    return { ok: true };
  }
  resolveCase(raw, id, body) {
    const who = this.access(raw, false, true);
    if (!['resume', 'cancel'].includes(body.outcome) || !text(body.publicNote, 10, 1000))
      fail('ADMIN_INVALID', 400);
    return this.a.transaction(() => {
      const ticket = this.a.get('SELECT * FROM support_tickets WHERE id=?', id),
        b = ticket && this.a.get('SELECT * FROM market_bookings WHERE id=?', ticket.booking_id);
      if (!ticket || !b) fail('ADMIN_NOT_FOUND', 404);
      if (
        ticket.status === 'resolved' ||
        b.status !== 'disputed' ||
        body.updatedAt !== ticket.updated_at
      )
        fail('ADMIN_CASE_CHANGED', 409);
      const issue = this.a.get('SELECT original_status FROM booking_issues WHERE ticket_id=?', id),
        status = body.outcome === 'resume' ? issue?.original_status || 'accepted' : 'cancelled',
        now = this.a.clock();
      this.a.run(
        'UPDATE market_bookings SET status=?,version=version+1,updated_at=? WHERE id=?',
        status,
        now,
        b.id,
      );
      this.a.run('UPDATE job_assignments SET status=? WHERE job_id=?', status, b.id);
      this.a.run('DELETE FROM job_location_shares WHERE job_id=?', b.id);
      this.a.run('DELETE FROM market_handover WHERE booking_id=?', b.id);
      if (status === 'cancelled')
        this.a.run("UPDATE market_posts SET status='cancelled' WHERE id=?", b.post_id);
      this.a.run(
        'UPDATE booking_issues SET status=? WHERE ticket_id=?',
        body.outcome === 'resume' ? 'resumed' : 'cancelled',
        id,
      );
      this.a.run(
        'INSERT INTO ticket_resolutions VALUES(?,?,?,?,?,?)',
        id,
        b.id,
        body.outcome,
        body.publicNote.trim(),
        who.user,
        now,
      );
      this.a.run(
        "UPDATE support_tickets SET status='resolved',assigned_to=?,updated_at=? WHERE id=?",
        who.user,
        now,
        id,
      );
      this.market.event(b.id, who.user, status, body.publicNote.trim());
      for (const user of [b.customer_id, b.worker_id])
        this.market.notice(user, 'case_updated', b.id);
      this.log(who.user, 'case_' + body.outcome, id);
      return { ok: true, paymentsEnabled: false, refundExecuted: false };
    });
  }
  moderateReview(raw, id, body) {
    const who = this.access(raw, false, true);
    if (typeof body.hidden !== 'boolean' || !text(body.reason, 10, 1000))
      fail('ADMIN_INVALID', 400);
    if (!this.a.get('SELECT id FROM booking_reviews WHERE id=?', id)) fail('ADMIN_NOT_FOUND', 404);
    if (
      who.role !== 'super' &&
      !this.a.get(
        "SELECT id FROM support_tickets WHERE subject=? AND status!='resolved'",
        'Review report: ' + id,
      )
    )
      fail('ADMIN_FORBIDDEN');
    this.a.transaction(() => {
      this.a.run(
        'INSERT OR REPLACE INTO review_moderation VALUES(?,?,?,?,?)',
        id,
        body.hidden ? 1 : 0,
        body.reason.trim(),
        who.user,
        this.a.clock(),
      );
      this.log(who.user, body.hidden ? 'review_hidden' : 'review_restored', id);
    });
    return { ok: true };
  }
  announcements(raw) {
    this.access(raw);
    return {
      announcements: this.a.db
        .prepare(
          'SELECT id,title,body,active,updated_at FROM app_announcements ORDER BY updated_at DESC LIMIT 100',
        )
        .all(),
    };
  }
  publish(raw, body) {
    const who = this.access(raw, false, true);
    if (!text(body.title, 5, 120) || !text(body.body, 10, 1200) || typeof body.active !== 'boolean')
      fail('ADMIN_INVALID', 400);
    const id = body.id || randomBytes(18).toString('base64url');
    if (!/^[A-Za-z0-9_-]{1,80}$/.test(id)) fail('ADMIN_INVALID', 400);
    this.a.transaction(() => {
      this.a.run(
        'INSERT OR REPLACE INTO app_announcements VALUES(?,?,?,?,?,?)',
        id,
        body.title.trim(),
        body.body.trim(),
        body.active ? 1 : 0,
        who.user,
        this.a.clock(),
      );
      this.log(who.user, 'announcement_updated', id);
    });
    return { ok: true };
  }
  publicAnnouncements() {
    return {
      announcements: this.a.db
        .prepare(
          'SELECT id,title,body FROM app_announcements WHERE active=1 ORDER BY updated_at DESC LIMIT 20',
        )
        .all(),
    };
  }
  suspend(raw, id, body) {
    const who = this.access(raw, false, true),
      target = this.a.get('SELECT role FROM admin_roles WHERE user_id=?', id)?.role;
    if (id === who.user || target === 'super' || (target && who.role !== 'super'))
      fail('ADMIN_FORBIDDEN');
    if (!this.a.get('SELECT id FROM users WHERE id=?', id)) fail('ADMIN_NOT_FOUND', 404);
    if (typeof body.suspended !== 'boolean' || !text(body.reason, 5, 500))
      fail('ADMIN_INVALID', 400);
    this.a.transaction(() => {
      if (body.suspended) {
        this.a.run(
          'INSERT OR REPLACE INTO account_restrictions VALUES(?,?,?,?)',
          id,
          body.reason.trim(),
          who.user,
          this.a.clock(),
        );
        this.a.run('DELETE FROM sessions WHERE user_id=?', id);
        this.a.run('DELETE FROM job_location_shares WHERE worker_id=?', id);
      } else this.a.run('DELETE FROM account_restrictions WHERE user_id=?', id);
      this.log(who.user, body.suspended ? 'user_suspended' : 'user_restored', id);
    });
    return { ok: true };
  }
  roles(raw) {
    this.access(raw, true);
    return {
      roles: this.a.db
        .prepare('SELECT r.user_id,r.role,u.name FROM admin_roles r JOIN users u ON u.id=r.user_id')
        .all(),
    };
  }
  role(raw, id, body) {
    const who = this.access(raw, true, true);
    if (!['staff', 'super', 'none'].includes(body.role)) fail('ADMIN_INVALID', 400);
    this.a.transaction(() => {
      const old = this.a.get('SELECT role FROM admin_roles WHERE user_id=?', id)?.role;
      if (
        old === 'super' &&
        body.role !== 'super' &&
        this.a.get("SELECT count(*) n FROM admin_roles WHERE role='super'").n <= 1
      )
        fail('ADMIN_LAST_SUPER', 409);
      const user = this.a.get('SELECT * FROM users WHERE id=?', id);
      if (!user) fail('ADMIN_NOT_FOUND', 404);
      const profile = this.a.publicUser(user);
      if (
        body.role !== 'none' &&
        (!profile.phoneVerified ||
          !profile.emailVerified ||
          this.a.get('SELECT user_id FROM account_restrictions WHERE user_id=?', id))
      )
        fail('ADMIN_CONTACT_REQUIRED', 409);
      if (body.role === 'none') this.a.run('DELETE FROM admin_roles WHERE user_id=?', id);
      else
        this.a.run(
          'INSERT OR REPLACE INTO admin_roles VALUES(?,?,?)',
          id,
          body.role,
          this.a.clock(),
        );
      this.log(who.user, 'role_' + body.role, id);
    });
    return { ok: true };
  }
  finance(raw) {
    const who = this.access(raw, true);
    this.log(who.user, 'finance_viewed', 'bookings');
    const plan = this.fees?.summary() || null;
    return {
      feePlanning: plan,
      currency: 'THB',
      paymentsEnabled: false,
      agreedTotal:
        plan?.projectedTotals.gross ??
        this.a.get(
          "SELECT COALESCE(sum(amount),0) n FROM market_bookings WHERE status!='cancelled'",
        ).n,
      bookings: this.a.db
        .prepare(
          'SELECT id,amount,payment_status,status FROM market_bookings ORDER BY created_at DESC LIMIT 200',
        )
        .all()
        .map((b) => ({
          ...b,
          agreedTotal: this.market?.time?.aggregateFees(b.id)?.gross || b.amount,
        })),
    };
  }
  audit(raw) {
    this.access(raw, true);
    return {
      events: this.a.db
        .prepare('SELECT actor_id,action,target,at FROM admin_events ORDER BY id DESC LIMIT 200')
        .all(),
    };
  }
}
