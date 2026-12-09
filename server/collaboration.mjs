import { createHash, randomBytes } from 'node:crypto';
import { deflateSync, inflateSync } from 'node:zlib';
import { AuthError } from './auth.mjs';
const fail = (code, status = 400) => {
  throw new AuthError(status, code);
};
const crcTable = Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n >>> 0;
});
const crc = (b) => {
  let c = 0xffffffff;
  for (const v of b) c = crcTable[(c ^ v) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const chunk = (type, body) => {
  const t = Buffer.from(type),
    out = Buffer.alloc(body.length + 12);
  out.writeUInt32BE(body.length);
  t.copy(out, 4);
  body.copy(out, 8);
  out.writeUInt32BE(crc(Buffer.concat([t, body])), body.length + 8);
  return out;
};
// Canvas uploads only. Decode the bounded PNG scanlines, verify CRC and strip all metadata.
export function sanitizePng(data) {
  if (
    typeof data !== 'string' ||
    data.length > 2800000 ||
    !/^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(data)
  )
    fail('MEDIA_INVALID');
  const encoded = data.slice(22),
    b = Buffer.from(encoded, 'base64');
  if (
    b.toString('base64') !== encoded ||
    b.length > 2 * 1024 * 1024 ||
    !b.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))
  )
    fail('MEDIA_INVALID');
  let offset = 8,
    header = null,
    width,
    height,
    colors,
    ended = false,
    parts = [],
    bytes = 0;
  while (offset < b.length) {
    if (offset + 12 > b.length) fail('MEDIA_INVALID');
    const n = b.readUInt32BE(offset);
    if (n > b.length - offset - 12) fail('MEDIA_INVALID');
    const type = b.toString('ascii', offset + 4, offset + 8),
      body = b.subarray(offset + 8, offset + 8 + n);
    if (crc(b.subarray(offset + 4, offset + 8 + n)) !== b.readUInt32BE(offset + 8 + n))
      fail('MEDIA_INVALID');
    if (!header && type !== 'IHDR') fail('MEDIA_INVALID');
    if (type === 'IHDR') {
      if (header || n !== 13) fail('MEDIA_INVALID');
      header = body;
      width = body.readUInt32BE(0);
      height = body.readUInt32BE(4);
      colors = body[9] === 6 ? 4 : body[9] === 2 ? 3 : 0;
      if (
        !width ||
        !height ||
        width > 1280 ||
        height > 1280 ||
        body[8] !== 8 ||
        !colors ||
        body[10] ||
        body[11] ||
        body[12]
      )
        fail('MEDIA_INVALID');
    } else if (type === 'IDAT') {
      parts.push(body);
      bytes += body.length;
      if (bytes > 2 * 1024 * 1024) fail('MEDIA_INVALID');
    } else if (type === 'IEND') {
      if (n || offset + n + 12 !== b.length) fail('MEDIA_INVALID');
      ended = true;
      break;
    } else if (
      type === 'acTL' ||
      type === 'fcTL' ||
      type === 'fdAT' ||
      type === 'PLTE' ||
      /^[A-Z]/.test(type)
    )
      fail('MEDIA_INVALID');
    offset += n + 12;
  }
  if (!header || !ended || !parts.length) fail('MEDIA_INVALID');
  const stride = width * colors + 1,
    expected = stride * height;
  let decoded;
  try {
    decoded = inflateSync(Buffer.concat(parts), { maxOutputLength: expected });
  } catch {
    fail('MEDIA_INVALID');
  }
  if (decoded.length !== expected) fail('MEDIA_INVALID');
  for (let y = 0; y < height; y++) if (decoded[y * stride] > 4) fail('MEDIA_INVALID');
  const clean = Buffer.concat([
    b.subarray(0, 8),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(decoded)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
  return { bytes: clean, width, height, hash: createHash('sha256').update(clean).digest('hex') };
}
export class CollaborationService {
  constructor(auth, worker) {
    this.a = auth;
    this.w = worker;
    auth.db.exec(`
    CREATE TABLE IF NOT EXISTS booking_media(id TEXT PRIMARY KEY,booking_id TEXT NOT NULL REFERENCES market_bookings(id),author_id TEXT NOT NULL REFERENCES users(id),kind TEXT NOT NULL,category TEXT,caption TEXT NOT NULL,width INTEGER NOT NULL,height INTEGER NOT NULL,hash TEXT NOT NULL,box TEXT NOT NULL,created_at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS booking_messages(id INTEGER PRIMARY KEY,booking_id TEXT NOT NULL REFERENCES market_bookings(id),author_id TEXT NOT NULL REFERENCES users(id),kind TEXT NOT NULL,text TEXT NOT NULL,media_id TEXT REFERENCES booking_media(id),nonce TEXT NOT NULL,created_at INTEGER NOT NULL,UNIQUE(booking_id,author_id,nonce));
    CREATE TABLE IF NOT EXISTS booking_reads(booking_id TEXT NOT NULL REFERENCES market_bookings(id),user_id TEXT NOT NULL REFERENCES users(id),last_id INTEGER NOT NULL,PRIMARY KEY(booking_id,user_id));
    CREATE INDEX IF NOT EXISTS booking_chat ON booking_messages(booking_id,id);
  `);
  }
  participant(raw, id, write = false) {
    const s = this.w.requirePhone(raw);
    if (this.a.get('SELECT role FROM admin_roles WHERE user_id=?', s.user_id)?.role === 'staff')
      fail('ADMIN_FORBIDDEN', 403);
    const b = this.a.get('SELECT * FROM market_bookings WHERE id=?', id);
    if (!b || ![b.customer_id, b.worker_id].includes(s.user_id)) fail('MARKET_NOT_FOUND', 404);
    if (write && !['accepted', 'waiting', 'near', 'handoff', 'disputed'].includes(b.status))
      fail('CHAT_READ_ONLY', 409);
    return { user: s.user_id, b };
  }
  messages(raw, id, before) {
    const { user, b } = this.participant(raw, id);
    if (before !== undefined && (!/^\d{1,15}$/.test(String(before)) || Number(before) <= 0))
      fail('CHAT_INVALID');
    const rows = this.a.db
      .prepare(
        `SELECT m.id,m.author_id,m.kind,m.text,m.media_id,m.created_at FROM booking_messages m WHERE m.booking_id=? AND (? IS NULL OR m.id<?) ORDER BY m.id DESC LIMIT 50`,
      )
      .all(id, before ? Number(before) : null, before ? Number(before) : null)
      .reverse();
    const other = b.customer_id === user ? b.worker_id : b.customer_id,
      read =
        this.a.get('SELECT last_id FROM booking_reads WHERE booking_id=? AND user_id=?', id, other)
          ?.last_id || 0;
    const own =
      this.a.get('SELECT last_id FROM booking_reads WHERE booking_id=? AND user_id=?', id, user)
        ?.last_id || 0;
    return {
      messages: rows,
      otherReadThrough: read,
      unread: this.a.get(
        'SELECT count(*) n FROM booking_messages WHERE booking_id=? AND author_id!=? AND id>?',
        id,
        user,
        own,
      ).n,
      hasOlder:
        !!rows[0] &&
        !!this.a.get('SELECT id FROM booking_messages WHERE booking_id=? AND id<?', id, rows[0].id),
      readOnly: !['accepted', 'waiting', 'near', 'handoff', 'disputed'].includes(b.status),
    };
  }
  send(raw, id, body) {
    const { user, b } = this.participant(raw, id, true);
    if (
      typeof body.text !== 'string' ||
      body.text.trim().length < 1 ||
      body.text.length > 2000 ||
      !this.nonce(body.nonce)
    )
      fail('CHAT_INVALID');
    const existing = this.a.get(
      'SELECT id FROM booking_messages WHERE booking_id=? AND author_id=? AND nonce=?',
      id,
      user,
      body.nonce,
    );
    if (existing) return { id: existing.id };
    this.a.rate('chat:' + user, 30, 60000);
    const result = this.a.run(
      "INSERT INTO booking_messages(booking_id,author_id,kind,text,nonce,created_at) VALUES(?,?,'text',?,?,?)",
      id,
      user,
      body.text.trim(),
      body.nonce,
      this.a.clock(),
    );
    this.market?.notice(b.customer_id === user ? b.worker_id : b.customer_id, 'chat_message', id);
    return { id: Number(result.lastInsertRowid) };
  }
  nonce(v) {
    return typeof v === 'string' && /^[A-Za-z0-9_-]{16,80}$/.test(v);
  }
  read(raw, id, body) {
    const { user } = this.participant(raw, id);
    if (
      !Number.isSafeInteger(body.lastId) ||
      !this.a.get('SELECT id FROM booking_messages WHERE booking_id=? AND id=?', id, body.lastId)
    )
      fail('CHAT_INVALID');
    this.a.run(
      'INSERT INTO booking_reads VALUES(?,?,?) ON CONFLICT(booking_id,user_id) DO UPDATE SET last_id=MAX(last_id,excluded.last_id)',
      id,
      user,
      body.lastId,
    );
    return { ok: true };
  }
  upload(raw, id, body) {
    const { user, b } = this.participant(raw, id, true);
    if (
      !['chat', 'evidence'].includes(body.kind) ||
      typeof body.caption !== 'string' ||
      body.caption.length > 600 ||
      (body.kind === 'evidence' && body.caption.trim().length < 5) ||
      !this.nonce(body.nonce) ||
      (body.kind === 'evidence' &&
        !['arrival', 'queue', 'handover', 'issue'].includes(body.category))
    )
      fail('CHAT_INVALID');
    const old = this.a.get(
      'SELECT id,media_id FROM booking_messages WHERE booking_id=? AND author_id=? AND nonce=?',
      id,
      user,
      body.nonce,
    );
    if (old) return { id: old.id, mediaId: old.media_id };
    this.a.rate('media:' + user, 10, 3600000);
    if (this.a.get('SELECT count(*) n FROM booking_media WHERE booking_id=?', id).n >= 50)
      fail('MEDIA_LIMIT', 409);
    const clean = sanitizePng(body.data),
      mediaId = randomBytes(18).toString('base64url'),
      now = this.a.clock();
    return this.a.transaction(() => {
      this.a.run(
        'INSERT INTO booking_media VALUES(?,?,?,?,?,?,?,?,?,?,?)',
        mediaId,
        id,
        user,
        body.kind,
        body.kind === 'evidence' ? body.category : null,
        body.caption.trim(),
        clean.width,
        clean.height,
        clean.hash,
        this.w.seal(user, 'media:' + mediaId, { data: clean.bytes.toString('base64') }),
        now,
      );
      const result = this.a.run(
        'INSERT INTO booking_messages(booking_id,author_id,kind,text,media_id,nonce,created_at) VALUES(?,?,?,?,?,?,?)',
        id,
        user,
        body.kind === 'evidence' ? 'evidence' : 'image',
        body.caption.trim(),
        mediaId,
        body.nonce,
        now,
      );
      this.a.audit('booking_media_added', user);
      this.market?.notice(b.customer_id === user ? b.worker_id : b.customer_id, 'chat_message', id);
      return { id: Number(result.lastInsertRowid), mediaId };
    });
  }
  evidence(raw, id) {
    this.participant(raw, id);
    return {
      evidence: this.a.db
        .prepare(
          "SELECT id,author_id,category,caption,width,height,created_at FROM booking_media WHERE booking_id=? AND kind='evidence' ORDER BY created_at,id",
        )
        .all(id),
    };
  }
  media(raw, id, mediaId) {
    this.participant(raw, id);
    return this.mediaBytes(id, mediaId);
  }
  mediaBytes(id, mediaId, evidenceOnly = false) {
    const row = this.a.get('SELECT * FROM booking_media WHERE id=? AND booking_id=?', mediaId, id);
    if (!row || (evidenceOnly && row.kind !== 'evidence')) fail('MEDIA_NOT_FOUND', 404);
    return Buffer.from(this.w.open(row.author_id, 'media:' + mediaId, row.box).data, 'base64');
  }
}
