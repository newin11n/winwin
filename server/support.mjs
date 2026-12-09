import { AuthError } from './auth.mjs';
export class SupportService {
  constructor(a, admin, market) {
    this.a = a;
    this.admin = admin;
    this.m = market;
    a.db.exec(
      `CREATE TABLE IF NOT EXISTS support_messages(id INTEGER PRIMARY KEY,ticket_id TEXT NOT NULL REFERENCES support_tickets(id),author_id TEXT NOT NULL REFERENCES users(id),sender_role TEXT NOT NULL,text TEXT NOT NULL,nonce TEXT NOT NULL,created_at INTEGER NOT NULL,UNIQUE(ticket_id,author_id,nonce));CREATE TABLE IF NOT EXISTS support_reads(ticket_id TEXT NOT NULL REFERENCES support_tickets(id),user_id TEXT NOT NULL REFERENCES users(id),last_id INTEGER NOT NULL,PRIMARY KEY(ticket_id,user_id));CREATE INDEX IF NOT EXISTS support_message_ticket ON support_messages(ticket_id,id);`,
    );
  }
  access(raw, id, staff = false, write = false) {
    const user = staff ? this.admin.access(raw, false, write).user : this.a.session(raw).user_id,
      t = this.a.get('SELECT * FROM support_tickets WHERE id=?', id);
    if (!t || (!staff && t.user_id !== user)) throw new AuthError(404, 'SUPPORT_NOT_FOUND');
    return { user, t };
  }
  list(raw) {
    const user = this.a.session(raw).user_id;
    return {
      tickets: this.a.db
        .prepare(
          `SELECT t.id,t.subject,t.details,t.booking_id,t.status,t.updated_at,r.public_note,(SELECT count(*) FROM support_messages m WHERE m.ticket_id=t.id AND m.sender_role!='customer' AND m.id>COALESCE((SELECT last_id FROM support_reads q WHERE q.ticket_id=t.id AND q.user_id=?),0)) unread FROM support_tickets t LEFT JOIN ticket_resolutions r ON r.ticket_id=t.id WHERE t.user_id=? ORDER BY t.updated_at DESC LIMIT 100`,
        )
        .all(user, user),
    };
  }
  thread(raw, id, staff = false, before) {
    const { user, t } = this.access(raw, id, staff);
    if (before !== undefined && !/^\d{1,15}$/.test(String(before)))
      throw new AuthError(400, 'SUPPORT_INVALID');
    const rows = this.a.db
      .prepare(
        'SELECT id,author_id,sender_role,text,created_at FROM support_messages WHERE ticket_id=? AND (? IS NULL OR id<?) ORDER BY id DESC LIMIT 100',
      )
      .all(id, before ? Number(before) : null, before ? Number(before) : null)
      .reverse();
    return {
      ticket: {
        id: t.id,
        subject: t.subject,
        details: t.details,
        bookingId: t.booking_id,
        status: t.status,
        updatedAt: t.updated_at,
        publicNote:
          this.a.get('SELECT public_note FROM ticket_resolutions WHERE ticket_id=?', id)
            ?.public_note || null,
      },
      messages: rows.map((m) => ({
        id: m.id,
        sender: m.sender_role === 'customer' ? 'customer' : 'staff',
        mine: m.author_id === user,
        text: m.text,
        createdAt: m.created_at,
      })),
      hasOlder:
        !!rows[0] &&
        !!this.a.get('SELECT id FROM support_messages WHERE ticket_id=? AND id<?', id, rows[0].id),
    };
  }
  send(raw, id, body, staff = false) {
    const { user, t } = this.access(raw, id, staff, true);
    if (
      typeof body.text !== 'string' ||
      !body.text.trim() ||
      body.text.length > 2000 ||
      typeof body.nonce !== 'string' ||
      !/^[A-Za-z0-9_-]{16,80}$/.test(body.nonce)
    )
      throw new AuthError(400, 'SUPPORT_INVALID');
    const old = this.a.get(
      'SELECT id FROM support_messages WHERE ticket_id=? AND author_id=? AND nonce=?',
      id,
      user,
      body.nonce,
    );
    if (old) return { id: old.id };
    if (t.status === 'resolved' && body.reopen !== true)
      throw new AuthError(409, 'SUPPORT_RESOLVED');
    this.a.rate('support-chat:' + user, 30, 60000);
    return this.a.transaction(() => {
      const now = this.a.clock(),
        r = this.a.run(
          'INSERT INTO support_messages(ticket_id,author_id,sender_role,text,nonce,created_at) VALUES(?,?,?,?,?,?)',
          id,
          user,
          staff ? 'staff' : 'customer',
          body.text.trim(),
          body.nonce,
          now,
        );
      this.a.run(
        'UPDATE support_tickets SET updated_at=?,status=?,assigned_to=COALESCE(assigned_to,?) WHERE id=?',
        now,
        t.status === 'resolved' ? 'open' : staff ? 'in_progress' : t.status,
        staff ? user : null,
        id,
      );
      if (staff) {
        this.admin.log(user, 'support_replied', id);
        this.m.notice(t.user_id, 'support_reply', id);
      } else this.a.audit('support_message_sent', user);
      return { id: Number(r.lastInsertRowid) };
    });
  }
  read(raw, id, body, staff = false) {
    const { user } = this.access(raw, id, staff);
    if (
      !Number.isSafeInteger(body.lastId) ||
      !this.a.get('SELECT id FROM support_messages WHERE ticket_id=? AND id=?', id, body.lastId)
    )
      throw new AuthError(400, 'SUPPORT_INVALID');
    this.a.run(
      'INSERT INTO support_reads VALUES(?,?,?) ON CONFLICT(ticket_id,user_id) DO UPDATE SET last_id=MAX(last_id,excluded.last_id)',
      id,
      user,
      body.lastId,
    );
    return { ok: true };
  }
}
