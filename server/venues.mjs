import { VenueDiscovery, provinces } from './venue-discovery.mjs';
import { randomBytes } from 'node:crypto';
import { AuthError } from './auth.mjs';
const id = () => randomBytes(18).toString('base64url'),
  fail = (c, s = 400) => {
    throw new AuthError(s, c);
  },
  text = (x, min, max) => typeof x === 'string' && x.trim().length >= min && x.length <= max;
export class VenueService {
  constructor(a, m, ad) {
    this.a = a;
    this.m = m;
    this.ad = ad;
    a.db.exec(
      `CREATE TABLE IF NOT EXISTS venue_shops(scope TEXT NOT NULL,id TEXT NOT NULL,owner_id TEXT NOT NULL,name TEXT NOT NULL,kind TEXT NOT NULL,city TEXT NOT NULL,address TEXT NOT NULL,details TEXT NOT NULL,status TEXT NOT NULL,PRIMARY KEY(scope,id));CREATE TABLE IF NOT EXISTS venue_slots(scope TEXT NOT NULL,id TEXT NOT NULL,shop_id TEXT NOT NULL,starts_at INTEGER NOT NULL,ends_at INTEGER NOT NULL,capacity INTEGER NOT NULL,PRIMARY KEY(scope,id),FOREIGN KEY(scope,shop_id) REFERENCES venue_shops(scope,id));CREATE TABLE IF NOT EXISTS venue_reservations(scope TEXT NOT NULL,id TEXT NOT NULL,slot_id TEXT NOT NULL,customer_id TEXT NOT NULL,party INTEGER NOT NULL,note TEXT NOT NULL,status TEXT NOT NULL,expires_at INTEGER NOT NULL,version INTEGER NOT NULL,nonce TEXT NOT NULL,response TEXT NOT NULL,created_at INTEGER NOT NULL,PRIMARY KEY(scope,id),UNIQUE(scope,customer_id,nonce),FOREIGN KEY(scope,slot_id) REFERENCES venue_slots(scope,id));CREATE TABLE IF NOT EXISTS venue_events(scope TEXT NOT NULL,booking_id TEXT NOT NULL,actor_id TEXT NOT NULL,kind TEXT NOT NULL,note TEXT NOT NULL,created_at INTEGER NOT NULL);CREATE TABLE IF NOT EXISTS venue_messages(scope TEXT NOT NULL,id TEXT NOT NULL,booking_id TEXT NOT NULL,author_id TEXT NOT NULL,body TEXT NOT NULL,nonce TEXT NOT NULL,created_at INTEGER NOT NULL,PRIMARY KEY(scope,id),UNIQUE(scope,booking_id,author_id,nonce));CREATE TABLE IF NOT EXISTS venue_reviews(scope TEXT NOT NULL,booking_id TEXT NOT NULL,shop_id TEXT NOT NULL,stars INTEGER NOT NULL,body TEXT NOT NULL,created_at INTEGER NOT NULL,PRIMARY KEY(scope,booking_id));`,
    );
    this.discovery = new VenueDiscovery(this);
  }
  context(raw, write = false, scope = null, role = 'customer', staff = false) {
    if (scope) {
      if (!['customer', 'merchant', 'super'].includes(role)) fail('VENUE_INVALID');
      this.seed(scope);
      this.discovery.seed(scope);
      return { scope, user: role, super: role === 'super', staff: role === 'super', demo: true };
    }
    if (staff) {
      const who = this.ad.access(raw, false, write);
      return {
        scope: 'live',
        user: who.user,
        super: who.role === 'super',
        staff: true,
        demo: false,
      };
    }
    return {
      scope: 'live',
      user: this.m.actor(raw, write, false, 'venue'),
      super: false,
      staff: false,
      demo: false,
    };
  }
  seed(scope) {
    if (this.a.get('SELECT id FROM venue_shops WHERE scope=? LIMIT 1', scope)) return;
    this.a.transaction(() => {
      for (const [i, name, kind, area] of [
        [1, 'บ้านสวนครัวไทย', 'restaurant', 'อารีย์'],
        [2, 'Sunset Table & Bar', 'bar', 'ทองหล่อ'],
        [3, 'Moonlight Music Pub', 'pub', 'ลาดพร้าว'],
      ]) {
        this.a.run(
          'INSERT INTO venue_shops VALUES(?,?,?,?,?,?,?,?,?)',
          scope,
          'SHOP' + i,
          'merchant',
          name,
          kind,
          area,
          'สถานที่ตัวอย่าง · ' + area,
          'ข้อมูลสมมติสำหรับทดลองจองโต๊ะ ไม่มีการขายหรือชำระค่าเครื่องดื่ม',
          'approved',
        );
        const d = new Date(this.a.clock() + 7 * 3600000),
          start =
            Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1, 18) - 7 * 3600000;
        this.a.run(
          'INSERT INTO venue_slots VALUES(?,?,?,?,?,?)',
          scope,
          'SLOT' + i,
          'SHOP' + i,
          start,
          start + 2 * 3600000,
          20,
        );
      }
    });
  }
  shop(c, shop) {
    const s = this.a.get('SELECT * FROM venue_shops WHERE scope=? AND id=?', c.scope, shop);
    if (!s) fail('VENUE_NOT_FOUND', 404);
    return s;
  }
  own(c, shop) {
    const s = this.shop(c, shop);
    if (s.owner_id !== c.user) fail('VENUE_FORBIDDEN', 403);
    return s;
  }
  booking(c, booking) {
    const b = this.a.get(
      'SELECT b.*,s.starts_at,s.ends_at,s.shop_id,p.owner_id,p.name shop_name FROM venue_reservations b JOIN venue_slots s ON s.scope=b.scope AND s.id=b.slot_id JOIN venue_shops p ON p.scope=s.scope AND p.id=s.shop_id WHERE b.scope=? AND b.id=?',
      c.scope,
      booking,
    );
    if (!b || (!c.staff && b.customer_id !== c.user && b.owner_id !== c.user))
      fail('VENUE_NOT_FOUND', 404);
    return b;
  }
  occupied(scope, slot) {
    return this.a.get(
      "SELECT COALESCE(sum(party),0) n FROM venue_reservations WHERE scope=? AND slot_id=? AND (status='confirmed' OR status='requested' AND expires_at>?)",
      scope,
      slot,
      this.a.clock(),
    ).n;
  }
  view(c) {
    const shops = this.a.db
      .prepare(
        "SELECT * FROM venue_shops WHERE scope=? AND (status='approved' OR owner_id=? OR ?=1) ORDER BY name",
      )
      .all(c.scope, c.user, +c.staff)
      .filter((p) =>
        c.audience === 'customer'
          ? p.status === 'approved'
          : c.audience === 'merchant'
            ? p.owner_id === c.user
            : true,
      )
      .map((p) => {
        const { owner_id, scope, ...pub } = p;
        return {
          ...pub,
          ...this.discovery.profile(c, p),
          mine: owner_id === c.user,
          slots: this.a.db
            .prepare(
              'SELECT * FROM venue_slots WHERE scope=? AND shop_id=? AND starts_at>? ORDER BY starts_at',
            )
            .all(c.scope, p.id, this.a.clock())
            .map((s) => ({
              id: s.id,
              startsAt: s.starts_at,
              endsAt: s.ends_at,
              capacity: s.capacity,
              remaining: s.capacity - this.occupied(c.scope, s.id),
              ...this.discovery.slots(c, s),
            })),
          reviews: this.a.db
            .prepare(
              'SELECT stars,body,created_at FROM venue_reviews WHERE scope=? AND shop_id=? ORDER BY created_at DESC LIMIT 30',
            )
            .all(c.scope, p.id),
        };
      });
    const rows = this.a.db
      .prepare(
        'SELECT b.id FROM venue_reservations b JOIN venue_slots s ON s.scope=b.scope AND s.id=b.slot_id JOIN venue_shops p ON p.scope=s.scope AND p.id=s.shop_id WHERE b.scope=? AND (b.customer_id=? OR p.owner_id=? OR ?=1) ORDER BY b.created_at DESC LIMIT 100',
      )
      .all(c.scope, c.user, c.user, +c.staff);
    return {
      demo: c.demo,
      staff: c.staff,
      canModerate: c.super,
      shops,
      reservations: rows
        .map((r) => {
          const b = this.booking(c, r.id);
          return {
            id: b.id,
            seatingZone:
              this.a.get(
                'SELECT z.name FROM venue_booking_seating b JOIN venue_seating z ON z.scope=b.scope AND z.id=b.zone_id WHERE b.scope=? AND b.booking_id=?',
                c.scope,
                b.id,
              )?.name || null,
            shopId: b.shop_id,
            shopName: b.shop_name,
            party: b.party,
            note: b.note,
            status:
              b.status === 'requested' && b.expires_at <= this.a.clock() ? 'expired' : b.status,
            version: b.version,
            response: b.response,
            expiresAt: b.expires_at,
            startsAt: b.starts_at,
            endsAt: b.ends_at,
            mine: b.customer_id === c.user,
            owner: b.owner_id === c.user,
            reviewed: !!this.a.get(
              'SELECT 1 FROM venue_reviews WHERE scope=? AND booking_id=?',
              c.scope,
              b.id,
            ),
            messages: c.staff
              ? []
              : this.a.db
                  .prepare(
                    'SELECT body,created_at,author_id FROM venue_messages WHERE scope=? AND booking_id=? ORDER BY created_at DESC LIMIT 50',
                  )
                  .all(c.scope, b.id)
                  .reverse()
                  .map((m) => ({ text: m.body, at: m.created_at, mine: m.author_id === c.user })),
            events: this.a.db
              .prepare(
                'SELECT kind,note,created_at FROM venue_events WHERE scope=? AND booking_id=? ORDER BY created_at DESC LIMIT 20',
              )
              .all(c.scope, b.id),
          };
        })
        .filter((b) =>
          c.audience === 'customer' ? b.mine : c.audience === 'merchant' ? b.owner : true,
        ),
      provinces,
      paymentsEnabled: false,
    };
  }
  act(c, b) {
    const now = this.a.clock();
    if (c.staff && !c.super) fail('VENUE_FORBIDDEN', 403);
    this.a.rate('venue:' + c.scope + ':' + c.user, 60, 3600000);
    return this.a.transaction(() => {
      if (this.discovery.act(c, b)) return this.view(c);
      if (b.action === 'apply') {
        if (
          !text(b.name, 3, 100) ||
          !['restaurant', 'bar', 'pub'].includes(b.kind) ||
          !text(b.city, 2, 80) ||
          !text(b.address, 5, 250) ||
          !text(b.details, 15, 1500) ||
          b.authorized !== true
        )
          fail('VENUE_INVALID');
        if (this.a.get('SELECT id FROM venue_shops WHERE scope=? AND owner_id=?', c.scope, c.user))
          fail('VENUE_EXISTS', 409);
        this.a.run(
          'INSERT INTO venue_shops VALUES(?,?,?,?,?,?,?,?,?)',
          c.scope,
          id(),
          c.user,
          b.name.trim(),
          b.kind,
          b.city.trim(),
          b.address.trim(),
          b.details.trim(),
          'pending',
        );
      } else if (b.action === 'moderate') {
        if (!c.super) fail('VENUE_FORBIDDEN', 403);
        this.shop(c, b.shopId);
        if (!['approved', 'suspended'].includes(b.status) || !text(b.reason, 10, 1000))
          fail('VENUE_INVALID');
        this.a.run(
          'UPDATE venue_shops SET status=? WHERE scope=? AND id=?',
          b.status,
          c.scope,
          b.shopId,
        );
        if (!c.demo) this.ad.log(c.user, 'venue_' + b.status, b.shopId);
      } else if (b.action === 'slot') {
        const s = this.own(c, b.shopId);
        if (
          s.status !== 'approved' ||
          !Number.isSafeInteger(b.startsAt) ||
          !Number.isSafeInteger(b.endsAt) ||
          b.startsAt < now + 300000 ||
          b.startsAt > now + 366 * 86400000 ||
          b.endsAt - b.startsAt < 1800000 ||
          b.endsAt - b.startsAt > 4 * 3600000 ||
          !Number.isInteger(b.capacity) ||
          b.capacity < 1 ||
          b.capacity > 200
        )
          fail('VENUE_INVALID');
        if (
          this.a.get(
            'SELECT id FROM venue_slots WHERE scope=? AND shop_id=? AND starts_at<? AND ends_at>?',
            c.scope,
            s.id,
            b.endsAt,
            b.startsAt,
          )
        )
          fail('VENUE_OVERLAP', 409);
        this.a.run(
          'INSERT INTO venue_slots VALUES(?,?,?,?,?,?)',
          c.scope,
          id(),
          s.id,
          b.startsAt,
          b.endsAt,
          b.capacity,
        );
      } else if (b.action === 'reserve') {
        if (
          !Number.isInteger(b.party) ||
          b.party < 1 ||
          b.party > 20 ||
          !text(b.note, 5, 600) ||
          !text(b.nonce, 16, 80)
        )
          fail('VENUE_INVALID');
        const duplicate = this.a.get(
          'SELECT id FROM venue_reservations WHERE scope=? AND customer_id=? AND nonce=?',
          c.scope,
          c.user,
          b.nonce,
        );
        if (duplicate) return this.view(c);
        const s = this.a.get(
          "SELECT s.*,p.owner_id FROM venue_slots s JOIN venue_shops p ON p.scope=s.scope AND p.id=s.shop_id WHERE s.scope=? AND s.id=? AND p.status='approved'",
          c.scope,
          b.slotId,
        );
        if (!s || s.starts_at <= now || s.owner_id === c.user || c.staff)
          fail('VENUE_NOT_FOUND', 404);
        this.discovery.reserve(c, s, b);
        if (this.occupied(c.scope, s.id) + b.party > s.capacity) fail('VENUE_FULL', 409);
        const booking = id();
        this.a.run(
          "INSERT INTO venue_reservations VALUES(?,?,?,?,?,?,'requested',?,1,?,'',?)",
          c.scope,
          booking,
          s.id,
          c.user,
          b.party,
          b.note.trim(),
          now + 900000,
          b.nonce,
          now,
        );
        if (b.zoneId)
          this.a.run('INSERT INTO venue_booking_seating VALUES(?,?,?)', c.scope, booking, b.zoneId);
        this.event(c, booking, 'requested', 'ส่งคำขอให้ร้าน · รอยืนยันภายใน 15 นาที');
        this.notify(c, s.owner_id, booking);
      } else if (b.action === 'change') {
        const r = this.booking(c, b.bookingId),
          owner = r.owner_id === c.user,
          mine = r.customer_id === c.user;
        if (b.version !== r.version) fail('VENUE_CHANGED', 409);
        if (!text(b.reason, 10, 1000)) fail('VENUE_INVALID');
        if (r.status === 'requested' && r.expires_at <= now) fail('VENUE_EXPIRED', 409);
        const allowed =
          (b.status === 'cancelled' &&
            (mine || owner) &&
            ['requested', 'confirmed'].includes(r.status)) ||
          (owner && r.status === 'requested' && ['confirmed', 'declined'].includes(b.status)) ||
          (owner &&
            r.status === 'confirmed' &&
            ((b.status === 'completed' && now >= r.starts_at) ||
              (b.status === 'no_show' && now >= r.ends_at + 900000)));
        if (!allowed) fail('VENUE_INVALID');
        if (b.status === 'confirmed' && this.shop(c, r.shop_id).status !== 'approved')
          fail('VENUE_INVALID');
        this.a.run(
          'UPDATE venue_reservations SET status=?,response=?,version=version+1 WHERE scope=? AND id=?',
          b.status,
          b.reason.trim(),
          c.scope,
          r.id,
        );
        this.event(c, r.id, b.status, b.reason.trim());
        this.notify(c, mine ? r.owner_id : r.customer_id, r.id);
      } else if (b.action === 'chat') {
        const r = this.booking(c, b.bookingId);
        if (
          c.staff ||
          !['requested', 'confirmed'].includes(r.status) ||
          (r.status === 'requested' && r.expires_at <= now) ||
          !text(b.text, 1, 2000) ||
          !text(b.nonce, 16, 80)
        )
          fail('VENUE_INVALID');
        this.a.run(
          'INSERT OR IGNORE INTO venue_messages VALUES(?,?,?,?,?,?,?)',
          c.scope,
          id(),
          r.id,
          c.user,
          b.text.trim(),
          b.nonce,
          now,
        );
        this.notify(c, c.user === r.customer_id ? r.owner_id : r.customer_id, r.id);
      } else if (b.action === 'review') {
        const r = this.booking(c, b.bookingId);
        if (
          r.customer_id !== c.user ||
          r.status !== 'completed' ||
          !Number.isInteger(b.stars) ||
          b.stars < 1 ||
          b.stars > 5 ||
          !text(b.body, 5, 1000)
        )
          fail('VENUE_INVALID');
        if (this.a.get('SELECT 1 FROM venue_reviews WHERE scope=? AND booking_id=?', c.scope, r.id))
          fail('VENUE_REVIEW_EXISTS', 409);
        this.a.run(
          'INSERT INTO venue_reviews VALUES(?,?,?,?,?,?)',
          c.scope,
          r.id,
          r.shop_id,
          b.stars,
          b.body.trim(),
          now,
        );
      } else fail('VENUE_INVALID');
      return this.view(c);
    });
  }
  event(c, booking, kind, note) {
    this.a.run(
      'INSERT INTO venue_events VALUES(?,?,?,?,?,?)',
      c.scope,
      booking,
      c.user,
      kind,
      note,
      this.a.clock(),
    );
  }
  notify(c, user, booking) {
    if (!c.demo) this.m.notice(user, 'venue_updated', booking);
  }
}
