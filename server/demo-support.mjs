import { randomBytes } from 'node:crypto';
import { AuthError } from './auth.mjs';
export class DemoSupport {
  constructor(a) {
    this.a = a;
    a.db.exec(
      'CREATE TABLE IF NOT EXISTS demo_support_threads(token_hash TEXT PRIMARY KEY,payload TEXT NOT NULL,updated_at INTEGER NOT NULL)',
    );
  }
  state(raw) {
    const row = this.a.get(
      'SELECT payload FROM demo_support_threads WHERE token_hash=?',
      this.a.digest(raw),
    );
    if (row) return JSON.parse(row.payload);
    const initial = {
      nextId: 3,
      tickets: [
        {
          id: 'DEMO-T001',
          subject: 'ขอความช่วยเหลือเรื่องจุดนัดพบ · ตัวอย่าง',
          details: 'ทางเข้ามีหลายประตู อยากให้ช่วยตรวจจุดนัดพบของงาน',
          status: 'in_progress',
          updatedAt: this.a.clock(),
          messages: [
            {
              id: 1,
              sender: 'customer',
              text: 'ไม่แน่ใจว่าต้องนัดรับคิวที่ประตูไหน · ข้อความตัวอย่าง',
              createdAt: this.a.clock() - 120000,
            },
            {
              id: 2,
              sender: 'staff',
              text: 'ตัวอย่างคำตอบจากทีมช่วยเหลือ: กรุณายืนยันชื่องานและประตูที่ตกลงไว้ในแชตงาน เพื่อให้ทีมตรวจสอบได้ถูกเรื่อง',
              createdAt: this.a.clock() - 60000,
            },
          ],
        },
      ],
    };
    this.a.run(
      'INSERT OR IGNORE INTO demo_support_threads VALUES(?,?,?)',
      this.a.digest(raw),
      JSON.stringify(initial),
      this.a.clock(),
    );
    return initial;
  }
  run(raw, method, id, body, staff, before) {
    const s = this.state(raw);
    if (method === 'GET' && !id)
      return { tickets: s.tickets.map(({ messages, ...t }) => ({ ...t, unread: 0 })) };
    let t = s.tickets.find((t) => t.id === id);
    if (method === 'GET') {
      if (!t) throw new AuthError(404, 'SUPPORT_NOT_FOUND');
      return {
        ticket: { ...t, messages: undefined },
        messages: t.messages
          .filter((m) => !before || m.id < Number(before))
          .slice(-100)
          .map((m) => ({ ...m, mine: m.sender === (staff ? 'staff' : 'customer') })),
        hasOlder: false,
      };
    }
    if (!id) {
      if (
        typeof body.subject !== 'string' ||
        body.subject.trim().length < 5 ||
        body.subject.length > 120 ||
        typeof body.details !== 'string' ||
        body.details.trim().length < 10 ||
        body.details.length > 1500
      )
        throw new AuthError(400, 'SUPPORT_INVALID');
      if (s.tickets.length >= 30) throw new AuthError(429, 'RATE_LIMITED');
      t = {
        id: 'DEMO-' + randomBytes(8).toString('hex'),
        subject: body.subject.trim(),
        details: body.details.trim(),
        status: 'open',
        updatedAt: this.a.clock(),
        messages: [],
      };
      s.tickets.unshift(t);
    } else {
      if (!t) throw new AuthError(404, 'SUPPORT_NOT_FOUND');
      if (
        typeof body.text !== 'string' ||
        !body.text.trim() ||
        body.text.length > 2000 ||
        typeof body.nonce !== 'string'
      )
        throw new AuthError(400, 'SUPPORT_INVALID');
      if (t.status === 'resolved' && !body.reopen) throw new AuthError(409, 'SUPPORT_RESOLVED');
      if (
        !t.messages.some(
          (m) => m.nonce === body.nonce && m.sender === (staff ? 'staff' : 'customer'),
        )
      ) {
        t.messages.push({
          id: s.nextId++,
          sender: staff ? 'staff' : 'customer',
          text: body.text.trim(),
          nonce: body.nonce,
          createdAt: this.a.clock(),
        });
        t.status = staff ? 'in_progress' : t.status === 'resolved' ? 'open' : t.status;
        t.updatedAt = this.a.clock();
      }
    }
    const payload = JSON.stringify(s);
    if (payload.length > 200000) throw new AuthError(413, 'BODY_TOO_LARGE');
    this.a.run(
      'INSERT OR REPLACE INTO demo_support_threads VALUES(?,?,?)',
      this.a.digest(raw),
      payload,
      this.a.clock(),
    );
    return { id: t.id, demo: true };
  }
}
