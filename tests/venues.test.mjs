import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../server/main.mjs';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const fail = (f, c) => assert.throws(f, (e) => e.code === c);
async function fixture(t) {
  const dir = await mkdtemp(join(tmpdir(), 'ww-venues-'));
  let now = Date.parse('2026-10-29T10:00:00+07:00');
  const mails = [];
  const f = await createApp({
    env: { WINWIN_DATA: dir },
    database: ':memory:',
    clock: () => now,
    mail: async (m) => mails.push(m),
  });
  for (const u of ['customer', 'merchant', 'other', 'super', 'staff']) {
    f.auth.run(
      'INSERT INTO users VALUES(?,?,?,?,?,?)',
      u,
      u + '@example.test',
      u,
      'disabled',
      'client',
      now,
    );
    f.auth.run(
      'INSERT INTO account_details VALUES(?,?,1,?,1,0)',
      u,
      u + '@example.test',
      '+668' +
        {
          customer: '11111111',
          merchant: '22222222',
          other: '33333333',
          super: '44444444',
          staff: '55555555',
        }[u],
    );
    f.auth.run(
      'INSERT INTO sessions(token_hash,user_id,created_at,expires_at,last_seen,reauth_at) VALUES(?,?,?,?,?,?)',
      f.auth.digest(u),
      u,
      now,
      now + 86400000,
      now,
      now,
    );
  }
  for (const role of ['super', 'staff'])
    f.auth.run('INSERT INTO admin_roles VALUES(?,?,?)', role, role, now);
  t.after(async () => {
    await f.auth.dummy;
    f.auth.close();
    await rm(dir, { recursive: true, force: true });
  });
  return { ...f, mails, tick: (ms) => (now += ms), now: () => now };
}
function setup(f) {
  const v = f.venues,
    merchant = v.context('merchant', true);
  let d = v.act(merchant, {
    action: 'apply',
    name: 'Test restaurant',
    kind: 'restaurant',
    city: 'Bangkok',
    address: 'Test meeting address',
    details: 'Reservations and cancellation details for testing',
    authorized: true,
  });
  const shop = d.shops[0];
  v.act(v.context('super', true, null, 'customer', true), {
    action: 'moderate',
    shopId: shop.id,
    status: 'approved',
    reason: 'Business authorization inspected for test',
  });
  d = v.act(merchant, {
    action: 'slot',
    shopId: shop.id,
    startsAt: f.now() + 3600000,
    endsAt: f.now() + 7200000,
    capacity: 4,
  });
  return { merchant, shop, slot: d.shops[0].slots[0] };
}
test('merchant capability is ownership scoped and publishing requires admin review', async (t) => {
  const f = await fixture(t),
    v = f.venues,
    c = v.context('merchant', true);
  let d = v.act(c, {
    action: 'apply',
    name: 'Private bar',
    kind: 'bar',
    city: 'Bangkok',
    address: 'Test bar address',
    details: 'Seating only, entry restrictions and cancellation rules',
    authorized: true,
  });
  const shop = d.shops[0];
  assert.equal(v.view(v.context('customer')).shops.length, 0);
  fail(
    () =>
      v.act(v.context('other', true), {
        action: 'moderate',
        shopId: shop.id,
        status: 'approved',
        reason: 'User cannot publish another business',
      }),
    'VENUE_FORBIDDEN',
  );
  fail(
    () =>
      v.act(c, {
        action: 'slot',
        shopId: shop.id,
        startsAt: f.now() + 3600000,
        endsAt: f.now() + 7200000,
        capacity: 4,
      }),
    'VENUE_INVALID',
  );
  fail(
    () =>
      v.act(v.context('staff', true, null, 'customer', true), {
        action: 'moderate',
        shopId: shop.id,
        status: 'approved',
        reason: 'General staff must not approve',
      }),
    'VENUE_FORBIDDEN',
  );
});
test('reservations hold capacity temporarily, reject overbooking, deduplicate and require owner confirmation', async (t) => {
  const f = await fixture(t),
    v = f.venues,
    { merchant, slot } = setup(f),
    customer = v.context('customer', true),
    other = v.context('other', true),
    request = {
      action: 'reserve',
      slotId: slot.id,
      party: 3,
      note: 'Seat near entrance',
      nonce: 'reservation-test-00001',
    };
  let d = v.act(customer, request),
    booking = d.reservations[0];
  assert.equal(v.view(merchant).shops[0].slots[0].remaining, 1);
  v.act(customer, request);
  assert.equal(v.view(customer).reservations.length, 1);
  fail(() => v.act(other, { ...request, nonce: 'reservation-test-00002', party: 2 }), 'VENUE_FULL');
  fail(
    () =>
      v.act(other, {
        action: 'change',
        bookingId: booking.id,
        version: 1,
        status: 'confirmed',
        reason: 'Must not access another customer request',
      }),
    'VENUE_NOT_FOUND',
  );
  d = v.act(merchant, {
    action: 'change',
    bookingId: booking.id,
    version: 1,
    status: 'confirmed',
    reason: 'Confirmed seating as requested',
  });
  assert.equal(d.reservations[0].status, 'confirmed');
  fail(
    () =>
      v.act(customer, {
        action: 'change',
        bookingId: booking.id,
        version: 1,
        status: 'cancelled',
        reason: 'Stale cancellation version',
      }),
    'VENUE_CHANGED',
  );
  v.act(customer, {
    action: 'change',
    bookingId: booking.id,
    version: 2,
    status: 'cancelled',
    reason: 'Customer no longer needs the reservation',
  });
  assert.equal(v.view(merchant).shops[0].slots[0].remaining, 4);
  assert.equal(v.view(merchant).paymentsEnabled, false);
});
test('expired holds release seats, private chat is scoped, reviews require completed visits', async (t) => {
  const f = await fixture(t),
    v = f.venues,
    { merchant, slot } = setup(f),
    customer = v.context('customer', true);
  let d = v.act(customer, {
      action: 'reserve',
      slotId: slot.id,
      party: 4,
      note: 'Quiet seating please',
      nonce: 'reservation-test-00001',
    }),
    b = d.reservations[0];
  v.act(customer, {
    action: 'chat',
    bookingId: b.id,
    text: 'Please confirm the agreed table area',
    nonce: 'chat-test-00000001',
  });
  assert.equal(v.view(merchant).reservations[0].messages.length, 1);
  assert.equal(
    v.view(v.context('super', false, null, 'customer', true)).reservations[0].messages.length,
    0,
  );
  fail(
    () =>
      v.act(customer, {
        action: 'review',
        bookingId: b.id,
        stars: 5,
        body: 'Cannot review before actual visit',
      }),
    'VENUE_INVALID',
  );
  f.tick(900000);
  assert.equal(v.view(customer).reservations[0].status, 'expired');
  assert.equal(v.view(merchant).shops[0].slots[0].remaining, 4);
  fail(
    () =>
      v.act(merchant, {
        action: 'change',
        bookingId: b.id,
        version: 1,
        status: 'confirmed',
        reason: 'Expired request cannot be confirmed',
      }),
    'VENUE_EXPIRED',
  );
});
test('demo venues stay isolated by browser and never create real accounts or reservations', async (t) => {
  const f = await fixture(t),
    v = f.venues,
    a = v.context('', true, 'browser-a', 'customer'),
    b = v.context('', false, 'browser-b', 'customer');
  v.act(a, {
    action: 'reserve',
    slotId: 'SLOT1',
    zoneId: 'ZONE1A',
    party: 2,
    note: 'Sample table request',
    nonce: 'demo-reservation-00001',
  });
  assert.equal(v.view(b).reservations.length, 0);
  assert.equal(f.auth.get("SELECT count(*) n FROM venue_reservations WHERE scope='live'").n, 0);
  assert.equal(f.auth.get('SELECT count(*) n FROM users').n, 5);
});

test('completed venue visits allow one review, with historical messages preserved', async (t) => {
  const f = await fixture(t),
    v = f.venues,
    { merchant, slot } = setup(f),
    customer = v.context('customer', true);
  let b = v.act(customer, {
    action: 'reserve',
    slotId: slot.id,
    party: 2,
    note: 'Table near window',
    nonce: 'review-booking-00001',
  }).reservations[0];
  v.act(merchant, {
    action: 'change',
    bookingId: b.id,
    status: 'confirmed',
    version: 1,
    reason: 'Table confirmed for your party',
  });
  f.tick(3600000);
  v.act(merchant, {
    action: 'change',
    bookingId: b.id,
    status: 'completed',
    version: 2,
    reason: 'Guest attended and completed reservation',
  });
  v.act(customer, {
    action: 'review',
    bookingId: b.id,
    stars: 5,
    body: 'Table was ready and the staff helped well',
  });
  fail(
    () =>
      v.act(customer, {
        action: 'review',
        bookingId: b.id,
        stars: 1,
        body: 'Duplicate review must not be accepted',
      }),
    'VENUE_REVIEW_EXISTS',
  );
  assert.equal(v.view(customer).shops[0].reviews.length, 1);
});
test('venue HTTP routes enforce authentication, CSRF and capability scope; password recovery only calls email', async (t) => {
  const f = await fixture(t),
    { Readable } = await import('node:stream');
  const req = (path, user, body, origin = 'http://127.0.0.1:3000') =>
    new Promise((resolve) => {
      const request = Readable.from(body === undefined ? [] : [Buffer.from(JSON.stringify(body))]);
      Object.assign(request, {
        method: body === undefined ? 'GET' : 'POST',
        url: path,
        headers: {
          host: '127.0.0.1:3000',
          origin,
          'content-type': 'application/json',
          'x-winwin-request': '1',
          cookie: user ? 'winwin_dev=' + user : '',
        },
        socket: { remoteAddress: 'test' },
      });
      const response = {
        destroyed: false,
        headers: {},
        setHeader(k, v) {
          this.headers[k] = v;
        },
        writeHead(status, headers) {
          this.status = status;
          Object.assign(this.headers, headers);
        },
        end(text) {
          resolve({ status: this.status, data: JSON.parse(text), headers: this.headers });
        },
      };
      f.server.emit('request', request, response);
    });
  assert.equal((await req('/api/venues')).status, 401);
  assert.equal((await req('/api/venues?staff=1', 'customer')).status, 403);
  const body = {
    action: 'apply',
    name: 'My new restaurant',
    kind: 'restaurant',
    city: 'Bangkok',
    address: 'Test business address',
    details: 'Business rules and cancellation information',
    authorized: true,
  };
  assert.equal((await req('/api/venues', 'merchant', body, 'https://foreign.test')).status, 403);
  const created = await req('/api/venues?role=super', 'merchant', body);
  assert.equal(created.status, 200);
  assert.equal(created.data.canModerate, false);
  const shop = created.data.shops[0];
  assert.equal(
    (
      await req('/api/venues', 'merchant', {
        action: 'moderate',
        shopId: shop.id,
        status: 'approved',
        reason: 'Cannot elevate with query parameter',
      })
    ).status,
    403,
  );
  const recovery = await req('/api/auth/forgot', '', { email: 'customer@example.test' });
  assert.equal(recovery.status, 200);
  assert.equal(f.mails.length, 1);
  assert.equal(f.mails[0].purpose, 'reset');
  assert.equal(f.mails[0].email, 'customer@example.test');
  assert.equal(f.auth.get('SELECT count(*) n FROM phone_challenges').n, 0);
  const health = await req('/api/health');
  assert.equal(health.data.smsRecoveryEnabled, false);
  assert.equal(health.data.recoveryChannel, 'email');
});

test('merchant signup records intent without granting shop ownership, staff or worker powers', async (t) => {
  const f = await fixture(t),
    email = 'newmerchant@example.test';
  const challenge = await f.auth.challenge(
    'signup',
    {
      email,
      name: 'New merchant',
      password: 'Long merchant test password 2026!',
      role: 'merchant',
      terms: true,
    },
    'test',
  );
  const message = f.mails.at(-1);
  f.auth.verify({ challengeId: challenge.challengeId, code: message.code }, 'test');
  const user = f.auth.get('SELECT * FROM users WHERE email=?', email);
  assert.equal(user.role, 'client');
  assert.equal(f.auth.publicUser(user).preferredService, 'merchant');
  assert.equal(f.auth.get('SELECT count(*) n FROM venue_shops WHERE owner_id=?', user.id).n, 0);
  assert.equal(f.auth.get('SELECT count(*) n FROM admin_roles WHERE user_id=?', user.id).n, 0);
});

test('venue location is versioned, owner scoped, validated and re-reviewed after real publication changes', async (t) => {
  const f = await fixture(t),
    v = f.venues,
    { merchant, shop } = setup(f),
    profile = {
      action: 'profile',
      shopId: shop.id,
      version: 0,
      province: 'กรุงเทพมหานคร',
      zone: 'อารีย์',
      latitude: 13.78,
      longitude: 100.54,
      cuisine: 'อาหารไทย',
      features: ['parking'],
      openingHours: '18:00–22:00',
      publicContact: 'Business contact',
    };
  fail(() => v.act(v.context('other', true), profile), 'VENUE_FORBIDDEN');
  fail(() => v.act(merchant, { ...profile, latitude: 999 }), 'VENUE_INVALID');
  let d = v.act(merchant, profile);
  assert.equal(d.shops[0].province, 'กรุงเทพมหานคร');
  assert.equal(d.shops[0].status, 'pending');
  fail(() => v.act(merchant, profile), 'VENUE_CHANGED');
  const customer = v.context('customer');
  customer.audience = 'customer';
  assert.equal(v.view(customer).shops.length, 0);
  v.act(v.context('super', true, null, 'customer', true), {
    action: 'moderate',
    shopId: shop.id,
    status: 'approved',
    reason: 'Rechecked venue coordinates and authorization',
  });
  assert.equal(v.view(customer).shops[0].latitude, 13.78);
  const ownerAudience = v.context('other');
  ownerAudience.audience = 'merchant';
  assert.equal(v.view(ownerAudience).shops.length, 0);
});
test('seating area capacity and closed slots are enforced independently of slot total', async (t) => {
  const f = await fixture(t),
    v = f.venues,
    { merchant, shop, slot } = setup(f),
    customer = v.context('customer', true),
    other = v.context('other', true);
  let d = v.act(merchant, {
    action: 'seating',
    shopId: shop.id,
    name: 'Indoor seating',
    capacity: 2,
  });
  const zone = d.shops[0].seating[0];
  fail(
    () =>
      v.act(customer, {
        action: 'reserve',
        slotId: slot.id,
        party: 1,
        note: 'Missing requested seating area',
        nonce: 'missing-area-0000001',
      }),
    'VENUE_ZONE_REQUIRED',
  );
  d = v.act(customer, {
    action: 'reserve',
    slotId: slot.id,
    zoneId: zone.id,
    party: 2,
    note: 'Reserve indoor seating',
    nonce: 'indoor-area-00000001',
  });
  const booking = d.reservations[0];
  assert.equal(booking.seatingZone, 'Indoor seating');
  fail(
    () =>
      v.act(other, {
        action: 'reserve',
        slotId: slot.id,
        zoneId: zone.id,
        party: 1,
        note: 'Area is full but slot has seats',
        nonce: 'indoor-area-00000002',
      }),
    'VENUE_FULL',
  );
  v.act(merchant, {
    action: 'slot-status',
    shopId: shop.id,
    slotId: slot.id,
    version: 0,
    closed: true,
    reason: 'Kitchen temporarily cannot accept new requests',
  });
  assert.equal(v.view(customer).reservations[0].status, 'requested');
  fail(
    () =>
      v.act(other, {
        action: 'reserve',
        slotId: slot.id,
        zoneId: zone.id,
        party: 1,
        note: 'Closed slot request',
        nonce: 'closed-slot-00000001',
      }),
    'VENUE_CLOSED',
  );
  fail(
    () =>
      v.act(merchant, {
        action: 'slot-status',
        shopId: shop.id,
        slotId: slot.id,
        version: 0,
        closed: false,
        reason: 'Cannot overwrite newer closure version',
      }),
    'VENUE_CHANGED',
  );
  v.act(merchant, {
    action: 'slot-status',
    shopId: shop.id,
    slotId: slot.id,
    version: 1,
    closed: false,
    reason: 'Kitchen can now accept reservations again',
  });
  fail(
    () =>
      v.act(merchant, {
        action: 'seating',
        shopId: shop.id,
        name: 'New seating area',
        capacity: 2,
      }),
    'VENUE_ZONE_BOOKED',
  );
  f.tick(900000);
  v.act(merchant, { action: 'seating', shopId: shop.id, name: 'Terrace seating', capacity: 2 });
  assert.equal(v.view(merchant).shops[0].seating.length, 2);
});
test('customer favorites are account scoped and demo locations span real province choices without real reservations', async (t) => {
  const f = await fixture(t),
    v = f.venues,
    c = v.context('', true, 'map-browser', 'customer');
  c.audience = 'customer';
  const d = v.view(c);
  assert.equal(d.provinces.length, 77);
  assert(d.shops.some((s) => s.province === 'เชียงใหม่'));
  assert(d.shops.some((s) => s.province === 'ภูเก็ต'));
  v.act(c, { action: 'favorite', shopId: 'SHOP1', enabled: true });
  assert(v.view(c).shops.find((s) => s.id === 'SHOP1').favorite);
  const other = v.context('', false, 'other-browser', 'customer');
  assert(!v.view(other).shops.find((s) => s.id === 'SHOP1').favorite);
  assert.equal(f.auth.get("SELECT count(*) n FROM venue_profiles WHERE scope='live'").n, 0);
});

test('discovery and merchant pages serve separate controllers with scoped map policy and legacy redirects', async (t) => {
  const f = await fixture(t),
    { Readable } = await import('node:stream');
  const request = (path) =>
    new Promise((resolve) => {
      const req = Readable.from([]);
      Object.assign(req, {
        method: 'GET',
        url: path,
        headers: { host: '127.0.0.1:3000' },
        socket: { remoteAddress: 'test' },
      });
      const res = {
        destroyed: false,
        headers: {},
        setHeader(k, v) {
          this.headers[k] = v;
        },
        writeHead(status, headers) {
          this.status = status;
          Object.assign(this.headers, headers);
        },
        end(body) {
          resolve({ status: this.status, headers: this.headers, text: body?.toString() || '' });
        },
      };
      f.server.emit('request', req, res);
    });
  const customer = await request('/demo/venues'),
    merchant = await request('/demo/merchant'),
    staff = await request('/admin/venues');
  assert.equal(customer.status, 200);
  assert.match(customer.text, /src="\/venue-client.mjs"/);
  assert.doesNotMatch(customer.text, /src="\/venue-merchant.js"/);
  assert.equal(merchant.status, 200);
  assert.match(merchant.text, /src="\/venue-merchant.js"/);
  assert.equal(staff.status, 200);
  assert.match(
    customer.headers['Content-Security-Policy'],
    /img-src[^;]*https:\/\/tile.openstreetmap.org/,
  );
  assert.equal(customer.headers['Referrer-Policy'], 'strict-origin-when-cross-origin');
  assert.doesNotMatch(merchant.headers['Content-Security-Policy'], /tile.openstreetmap.org/);
  for (const path of [
    '/venue-client.mjs',
    '/venue-geo.mjs',
    '/venue-map.mjs',
    '/venue-merchant.js',
    '/venue-discovery.css',
  ])
    assert.equal((await request(path)).status, 200);
  const owner = await request('/demo/venues?mode=owner'),
    admin = await request('/venues?staff=1');
  assert.equal(owner.status, 303);
  assert.equal(owner.headers.Location, '/demo/merchant');
  assert.equal(admin.headers.Location, '/admin/venues');
});
