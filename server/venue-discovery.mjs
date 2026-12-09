import { readFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { AuthError } from './auth.mjs';
export const provinces = JSON.parse(
  readFileSync(new URL('../shared/thai-provinces.json', import.meta.url)),
);
const fail = (code, status = 400) => {
    throw new AuthError(status, code);
  },
  text = (v, min, max) => typeof v === 'string' && v.trim().length >= min && v.length <= max;
export class VenueDiscovery {
  constructor(v) {
    this.v = v;
    this.a = v.a;
    v.a.db.exec(
      `CREATE TABLE IF NOT EXISTS venue_profiles(scope TEXT NOT NULL,shop_id TEXT NOT NULL,province TEXT NOT NULL,zone TEXT NOT NULL,latitude REAL,longitude REAL,cuisine TEXT NOT NULL,features TEXT NOT NULL,opening_hours TEXT NOT NULL,public_contact TEXT NOT NULL,version INTEGER NOT NULL,PRIMARY KEY(scope,shop_id),FOREIGN KEY(scope,shop_id) REFERENCES venue_shops(scope,id));CREATE TABLE IF NOT EXISTS venue_seating(scope TEXT NOT NULL,id TEXT NOT NULL,shop_id TEXT NOT NULL,name TEXT NOT NULL,capacity INTEGER NOT NULL,PRIMARY KEY(scope,id),FOREIGN KEY(scope,shop_id) REFERENCES venue_shops(scope,id));CREATE TABLE IF NOT EXISTS venue_booking_seating(scope TEXT NOT NULL,booking_id TEXT NOT NULL,zone_id TEXT NOT NULL,PRIMARY KEY(scope,booking_id));CREATE TABLE IF NOT EXISTS venue_slot_controls(scope TEXT NOT NULL,slot_id TEXT NOT NULL,closed INTEGER NOT NULL,version INTEGER NOT NULL,reason TEXT NOT NULL,PRIMARY KEY(scope,slot_id));CREATE TABLE IF NOT EXISTS venue_favorites(scope TEXT NOT NULL,user_id TEXT NOT NULL,shop_id TEXT NOT NULL,PRIMARY KEY(scope,user_id,shop_id));CREATE INDEX IF NOT EXISTS venue_capacity ON venue_reservations(scope,slot_id,status,expires_at);`,
    );
  }
  profile(c, s) {
    const p = this.a.get('SELECT * FROM venue_profiles WHERE scope=? AND shop_id=?', c.scope, s.id);
    return {
      province: p?.province || '',
      zone: p?.zone || s.city,
      latitude: p?.latitude ?? null,
      longitude: p?.longitude ?? null,
      cuisine: p?.cuisine || '',
      features: p ? JSON.parse(p.features) : [],
      openingHours: p?.opening_hours || '',
      publicContact: p?.public_contact || '',
      profileVersion: p?.version || 0,
      favorite: !!this.a.get(
        'SELECT 1 FROM venue_favorites WHERE scope=? AND user_id=? AND shop_id=?',
        c.scope,
        c.user,
        s.id,
      ),
      seating: this.a.db
        .prepare(
          'SELECT id,name,capacity FROM venue_seating WHERE scope=? AND shop_id=? ORDER BY name',
        )
        .all(c.scope, s.id),
    };
  }
  slots(c, s) {
    const ctl = this.a.get(
      'SELECT * FROM venue_slot_controls WHERE scope=? AND slot_id=?',
      c.scope,
      s.id,
    );
    return {
      closed: !!ctl?.closed,
      controlVersion: ctl?.version || 0,
      seating: this.a.db
        .prepare('SELECT id,name,capacity FROM venue_seating WHERE scope=? AND shop_id=?')
        .all(c.scope, s.shop_id)
        .map((z) => ({
          ...z,
          remaining:
            z.capacity -
            this.a.get(
              "SELECT COALESCE(sum(r.party),0) n FROM venue_reservations r JOIN venue_booking_seating b ON b.scope=r.scope AND b.booking_id=r.id WHERE r.scope=? AND r.slot_id=? AND b.zone_id=? AND (r.status='confirmed' OR r.status='requested' AND r.expires_at>?)",
              c.scope,
              s.id,
              z.id,
              this.a.clock(),
            ).n,
        })),
    };
  }
  reserve(c, slot, b) {
    if (
      this.a.get(
        'SELECT closed FROM venue_slot_controls WHERE scope=? AND slot_id=?',
        c.scope,
        slot.id,
      )?.closed
    )
      fail('VENUE_CLOSED', 409);
    const zones = this.slots(c, slot).seating;
    if (zones.length) {
      const z = zones.find((z) => z.id === b.zoneId);
      if (!z) fail('VENUE_ZONE_REQUIRED');
      if (z.remaining < b.party) fail('VENUE_FULL', 409);
    } else if (b.zoneId) fail('VENUE_INVALID');
  }
  act(c, b) {
    if (!['profile', 'seating', 'slot-status', 'favorite'].includes(b.action)) return false;
    const s = this.v.shop(c, b.shopId);
    if (b.action === 'favorite') {
      if (typeof b.enabled !== 'boolean' || s.status !== 'approved' || c.staff)
        fail('VENUE_INVALID');
      if (b.enabled)
        this.a.run('INSERT OR IGNORE INTO venue_favorites VALUES(?,?,?)', c.scope, c.user, s.id);
      else
        this.a.run(
          'DELETE FROM venue_favorites WHERE scope=? AND user_id=? AND shop_id=?',
          c.scope,
          c.user,
          s.id,
        );
      return true;
    }
    this.v.own(c, s.id);
    if (b.action === 'profile') {
      const old = this.a.get(
        'SELECT * FROM venue_profiles WHERE scope=? AND shop_id=?',
        c.scope,
        s.id,
      );
      if (b.version !== (old?.version || 0)) fail('VENUE_CHANGED', 409);
      if (
        (b.name !== undefined && !text(b.name, 3, 100)) ||
        (b.address !== undefined && !text(b.address, 5, 250)) ||
        (b.details !== undefined && !text(b.details, 15, 1500))
      )
        fail('VENUE_INVALID');
      if (
        !provinces.includes(b.province) ||
        !text(b.zone, 2, 80) ||
        !text(b.cuisine || '', 0, 150) ||
        !text(b.openingHours || '', 0, 500) ||
        !text(b.publicContact || '', 0, 100) ||
        !Array.isArray(b.features) ||
        b.features.some(
          (f) =>
            !['parking', 'outdoor', 'live_music', 'family', 'accessible', 'private_room'].includes(
              f,
            ),
        )
      )
        fail('VENUE_INVALID');
      const located = b.latitude !== null && b.latitude !== undefined;
      if (
        (located &&
          (!Number.isFinite(b.latitude) ||
            b.latitude < 5 ||
            b.latitude > 21 ||
            !Number.isFinite(b.longitude) ||
            b.longitude < 97 ||
            b.longitude > 106)) ||
        (!located && b.longitude !== null && b.longitude !== undefined)
      )
        fail('VENUE_INVALID');
      this.a.run(
        'INSERT INTO venue_profiles VALUES(?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(scope,shop_id) DO UPDATE SET province=excluded.province,zone=excluded.zone,latitude=excluded.latitude,longitude=excluded.longitude,cuisine=excluded.cuisine,features=excluded.features,opening_hours=excluded.opening_hours,public_contact=excluded.public_contact,version=excluded.version',
        c.scope,
        s.id,
        b.province,
        b.zone.trim(),
        located ? b.latitude : null,
        located ? b.longitude : null,
        (b.cuisine || '').trim(),
        JSON.stringify([...new Set(b.features)]),
        (b.openingHours || '').trim(),
        (b.publicContact || '').trim(),
        b.version + 1,
      );
      if (b.name !== undefined || b.address !== undefined || b.details !== undefined)
        this.a.run(
          'UPDATE venue_shops SET name=?,address=?,details=? WHERE scope=? AND id=?',
          b.name?.trim() || s.name,
          b.address?.trim() || s.address,
          b.details?.trim() || s.details,
          c.scope,
          s.id,
        );
      if (
        !c.demo &&
        s.status === 'approved' &&
        (!old ||
          old.province !== b.province ||
          old.zone !== b.zone ||
          old.latitude !== b.latitude ||
          old.longitude !== b.longitude ||
          (b.name !== undefined && b.name !== s.name) ||
          (b.address !== undefined && b.address !== s.address) ||
          (b.details !== undefined && b.details !== s.details))
      )
        this.a.run("UPDATE venue_shops SET status='pending' WHERE scope=? AND id=?", c.scope, s.id);
    }
    if (b.action === 'seating') {
      if (
        !text(b.name, 2, 80) ||
        !Number.isInteger(b.capacity) ||
        b.capacity < 1 ||
        b.capacity > 200
      )
        fail('VENUE_INVALID');
      if (
        this.a.get(
          'SELECT count(*) n FROM venue_seating WHERE scope=? AND shop_id=?',
          c.scope,
          s.id,
        ).n >= 12
      )
        fail('VENUE_INVALID');
      if (
        this.a.get(
          "SELECT r.id FROM venue_reservations r JOIN venue_slots t ON t.scope=r.scope AND t.id=r.slot_id WHERE t.scope=? AND t.shop_id=? AND t.ends_at>? AND (r.status='confirmed' OR r.status='requested' AND r.expires_at>?)",
          c.scope,
          s.id,
          this.a.clock(),
          this.a.clock(),
        )
      )
        fail('VENUE_ZONE_BOOKED', 409);
      this.a.run(
        'INSERT INTO venue_seating VALUES(?,?,?,?,?)',
        c.scope,
        randomBytes(18).toString('base64url'),
        s.id,
        b.name.trim(),
        b.capacity,
      );
    }
    if (b.action === 'slot-status') {
      const slot = this.a.get(
          'SELECT * FROM venue_slots WHERE scope=? AND id=? AND shop_id=?',
          c.scope,
          b.slotId,
          s.id,
        ),
        old = this.a.get(
          'SELECT * FROM venue_slot_controls WHERE scope=? AND slot_id=?',
          c.scope,
          b.slotId,
        );
      if (
        !slot ||
        slot.starts_at <= this.a.clock() ||
        typeof b.closed !== 'boolean' ||
        !text(b.reason, 10, 500)
      )
        fail('VENUE_INVALID');
      if (b.version !== (old?.version || 0)) fail('VENUE_CHANGED', 409);
      this.a.run(
        'INSERT INTO venue_slot_controls VALUES(?,?,?,?,?) ON CONFLICT(scope,slot_id) DO UPDATE SET closed=excluded.closed,version=excluded.version,reason=excluded.reason',
        c.scope,
        slot.id,
        +b.closed,
        b.version + 1,
        b.reason.trim(),
      );
    }
    return true;
  }
  seed(scope) {
    const extra = [
      [4, 'Riverlight Dining', 'restaurant', 'เจริญกรุง', 'กรุงเทพมหานคร', 13.723, 100.514],
      [5, 'North Garden Table', 'restaurant', 'นิมมาน', 'เชียงใหม่', 18.797, 98.968],
      [6, 'Seabreeze Terrace', 'bar', 'ป่าตอง', 'ภูเก็ต', 7.895, 98.299],
      [7, 'Marina Music Table', 'pub', 'พัทยา', 'ชลบุรี', 12.936, 100.884],
      [8, 'Canal Side Kitchen', 'restaurant', 'ปากเกร็ด', 'นนทบุรี', 13.913, 100.499],
    ];
    for (const [i, name, kind, zone, province, lat, lon] of extra)
      this.a.run(
        "INSERT OR IGNORE INTO venue_shops VALUES(?,?,'merchant',?,?,?,?,?,'approved')",
        scope,
        'SHOP' + i,
        name,
        kind,
        zone,
        'สถานที่สมมติ · ' + zone,
        'ร้านสมมติสำหรับทดลองระบบจองโต๊ะ ไม่ใช่ร้านที่เปิดรับจองจริง',
      );
    const coords = [
      [1, 'กรุงเทพมหานคร', 'อารีย์', 13.78, 100.544],
      [2, 'กรุงเทพมหานคร', 'ทองหล่อ', 13.733, 100.578],
      [3, 'กรุงเทพมหานคร', 'ลาดพร้าว', 13.816, 100.566],
      ...extra.map(([i, n, k, z, p, lat, lon]) => [i, p, z, lat, lon]),
    ];
    for (const [i, province, zone, lat, lon] of coords) {
      this.a.run(
        'INSERT OR IGNORE INTO venue_profiles VALUES(?,?,?,?,?,?,?,?,?,?,1)',
        scope,
        'SHOP' + i,
        province,
        zone,
        lat,
        lon,
        i === 6 ? 'อาหารทานเล่น' : 'อาหารไทย / ฟิวชัน',
        JSON.stringify(i % 2 ? ['parking', 'family'] : ['outdoor', 'live_music']),
        '18:00–22:00 · ตัวอย่าง',
        'ช่องทางติดต่อสมมติ',
      );
      if (
        !this.a.get(
          'SELECT 1 FROM venue_reservations r JOIN venue_slots t ON t.scope=r.scope AND t.id=r.slot_id WHERE t.scope=? AND t.shop_id=?',
          scope,
          'SHOP' + i,
        )
      )
        for (const [suffix, name, cap] of [
          ['A', 'โซนในร้าน', 12],
          ['B', 'โซนระเบียง', 8],
        ])
          this.a.run(
            'INSERT OR IGNORE INTO venue_seating VALUES(?,?,?,?,?)',
            scope,
            'ZONE' + i + suffix,
            'SHOP' + i,
            name,
            cap,
          );
      const d = new Date(this.a.clock() + 7 * 3600000);
      for (let day = 1; day <= 7; day++) {
        const start =
            Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + day, 18) - 7 * 3600000,
          end = start + 7200000;
        if (
          !this.a.get(
            'SELECT id FROM venue_slots WHERE scope=? AND shop_id=? AND starts_at<? AND ends_at>?',
            scope,
            'SHOP' + i,
            end,
            start,
          )
        )
          this.a.run(
            'INSERT INTO venue_slots VALUES(?,?,?,?,?,?)',
            scope,
            'S' + i + '-' + start,
            'SHOP' + i,
            start,
            end,
            20,
          );
      }
    }
  }
}
