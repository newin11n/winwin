import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import vm from 'node:vm';
import { request as httpRequest } from 'node:http';
import { createApp } from '../server/main.mjs';
const fails = (fn, code) => assert.throws(fn, (e) => e.code === code);
async function fixture(t) {
  const dir = await mkdtemp(join(tmpdir(), 'winwin-market-'));
  let now = Date.now();
  const options = {
    env: {
      WINWIN_DATA: dir,
      WINWIN_ORIGIN: 'http://127.0.0.1:3000',
      WINWIN_STRIPE_SECRET_KEY: 'sk_live_fake',
      WINWIN_OMISE_SECRET_KEY: 'skey_live_fake',
    },
    database: join(dir, 'test.sqlite'),
    clock: () => now,
    mail: async () => {},
  };
  const app = await createApp(options),
    { auth, worker, trust } = app;
  for (const user of ['client', 'partner', 'other', 'another']) {
    auth.run(
      'INSERT INTO users VALUES(?,?,?,?,?,?)',
      user,
      user + '@example.test',
      user,
      'disabled',
      'client',
      now,
    );
    auth.run(
      'INSERT INTO account_details VALUES(?,?,1,?,1,0)',
      user,
      user + '@example.test',
      '+668' +
        { client: '11111111', partner: '22222222', other: '33333333', another: '44444444' }[user],
    );
    auth.run(
      'INSERT INTO sessions(token_hash,user_id,created_at,expires_at,last_seen,reauth_at) VALUES(?,?,?,?,?,?)',
      auth.digest(user),
      user,
      now,
      now + 86400000,
      now,
      now,
    );
  }
  const approve = (user) => {
    const ref = 'vs_' + user;
    auth.run(
      "INSERT INTO identity_checks VALUES(?,?,'stripe',?,'verified',1,?,?,?)",
      'id_' + user,
      user,
      ref,
      now,
      now,
      now,
    );
    worker.recordIdentity(user, {
      id: ref,
      status: 'verified',
      livemode: true,
      verified_outputs: { first_name: 'สมชาย', last_name: 'ตัวอย่าง' },
    });
    const identity = auth.get('SELECT * FROM legal_identity WHERE user_id=?', user);
    auth.run(
      'INSERT INTO worker_banks VALUES(?,?,?,?,?,?,?,?,? ,?,1,?,?)',
      user,
      'application_' + user,
      'kbank',
      auth.digest(user),
      '1234',
      worker.seal(user, 'bank', { accountNumber: '0000001234' }),
      identity.name_hash,
      ref,
      'verified',
      'recp_' + user,
      now,
      now,
    );
    worker.saveProfile(user, {
      areas: ['กรุงเทพฯ'],
      categories: ['คอนเสิร์ต'],
      languages: ['th'],
      bio: 'ข้อมูลผู้รับงานสำหรับทดสอบเท่านั้น',
      experience: 1,
      rulesAccepted: true,
    });
  };
  approve('partner');
  approve('another');
  t.after(async () => {
    if (app.server.listening) await new Promise((r) => app.server.close(r));
    else auth.close();
    await auth.dummy;
    await rm(dir, { recursive: true, force: true });
  });
  return {
    ...app,
    options,
    now: () => now,
    tick: (ms) => (now += ms),
    post: (overrides = {}) => ({
      title: 'งานต่อคิวสำหรับทดสอบ',
      category: 'concert',
      venue: 'สถานที่ทดสอบ ประตู A',
      city: 'กรุงเทพฯ',
      details: 'ต่อคิวและส่งต่อ ณ จุดนัดพบที่ได้รับอนุญาต',
      startsAt: now + 3600000,
      endsAt: now + 7200000,
      budgetMin: 20000,
      budgetMax: 60000,
      queueAllowed: true,
      ...overrides,
    }),
  };
}
function assigned(f, worker = 'partner', post = f.post()) {
  const p = f.market.create('client', post).post,
    o = f.market.offer(worker, p.id, { amount: 35000, note: 'รับงานตามเวลาพร้อมอัปเดตคิว' }).offers[0];
  return f.market.accept('client', p.id, { offerId: o.id, version: o.version });
}
test('time terms snapshot the booked window; customer lateness never shifts the deadline', async (t) => {
  const f = await fixture(t),
    d = assigned(f),
    b = d.booking,
    x = d.timing;
  assert.equal(x.starts_at, d.post.starts_at);
  assert.equal(x.extended_end, d.post.ends_at);
  assert(x.customer_confirmed_at && x.worker_confirmed_at);
  assert.equal(x.automaticCharges, false);
  f.operations.issue('client', b.id, {
    kind: 'late',
    reason: 'travel',
    details: 'I will arrive later than our appointment',
    etaMinutes: 30,
    version: 1,
  });
  const current = f.market.getBooking('partner', b.id);
  assert.equal(current.timing.extended_end, x.extended_end);
  assert.equal(current.booking.amount, b.amount);
});
test('extension is pending until the other participant accepts its exact end and price', async (t) => {
  const f = await fixture(t),
    time = f.bookingTime,
    d = assigned(f),
    b = d.booking;
  let proposed = time.propose('client', b.id, { minutes: 30, version: 1, confirmed: true }),
    e = proposed.timing.extensions[0];
  assert.equal(proposed.timing.extended_end, d.post.ends_at);
  assert.equal(e.amount, 17500);
  assert.equal(e.new_end, d.post.ends_at + 1800000);
  fails(
    () =>
      time.respond('client', b.id, {
        extensionId: e.id,
        action: 'accept',
        version: 1,
        confirmed: true,
      }),
    'TIME_OTHER_PARTY',
  );
  fails(
    () =>
      time.respond('other', b.id, {
        extensionId: e.id,
        action: 'accept',
        version: 1,
        confirmed: true,
      }),
    'MARKET_NOT_FOUND',
  );
  fails(
    () =>
      time.respond('partner', b.id, {
        extensionId: e.id,
        action: 'accept',
        version: 1,
        confirmed: false,
      }),
    'TIME_INVALID',
  );
  let accepted = time.respond('partner', b.id, {
    extensionId: e.id,
    action: 'accept',
    version: 1,
    confirmed: true,
  });
  assert.equal(accepted.timing.extended_end, d.post.ends_at + 1800000);
  assert.equal(accepted.timing.agreedTotal, 52500);
  assert.equal(accepted.booking.amount, 35000);
  assert.equal(accepted.booking.payment_status, 'not_collected');
  assert.equal(f.market.paymentNotice('client', b.id).amount, 35000);
  assert.equal(accepted.booking.version, 2);
  fails(
    () =>
      time.respond('partner', b.id, {
        extensionId: e.id,
        action: 'accept',
        version: 2,
        confirmed: true,
      }),
    'TIME_CHANGED',
  );
  assert.equal(f.auth.get('SELECT count(*) n FROM booking_extensions').n, 1);
});
test('declined, withdrawn and expired requests do not add time; conflicts prevent acceptance', async (t) => {
  const f = await fixture(t),
    time = f.bookingTime,
    d = assigned(f),
    bid = d.booking.id;
  let p = time.propose('partner', bid, { minutes: 15, version: 1, confirmed: true }),
    e = p.timing.extensions[0];
  time.respond('client', bid, { extensionId: e.id, action: 'decline', version: 1 });
  assert.equal(f.market.getBooking('client', bid).timing.extended_end, d.post.ends_at);
  p = time.propose('client', bid, { minutes: 15, version: 1, confirmed: true });
  e = p.timing.extensions[0];
  time.respond('client', bid, { extensionId: e.id, action: 'withdraw', version: 1 });
  assert.equal(f.market.getBooking('client', bid).timing.extensionAmount, 0);
  p = time.propose('client', bid, { minutes: 15, version: 1, confirmed: true });
  e = p.timing.extensions[0];
  f.tick(600001);
  fails(
    () =>
      time.respond('partner', bid, {
        extensionId: e.id,
        action: 'accept',
        version: 1,
        confirmed: true,
      }),
    'TIME_CHANGED',
  );
  assert.equal(f.market.getBooking('client', bid).timing.extensionAmount, 0);
  assigned(
    f,
    'partner',
    f.post({ startsAt: d.post.ends_at + 300000, endsAt: d.post.ends_at + 3600000 }),
  );
  p = time.propose('client', bid, { minutes: 30, version: 1, confirmed: true });
  e = p.timing.extensions.find((e) => e.status === 'pending');
  fails(
    () =>
      time.respond('partner', bid, {
        extensionId: e.id,
        action: 'accept',
        version: 1,
        confirmed: true,
      }),
    'TIME_SCHEDULE_CONFLICT',
  );
  assert.equal(f.market.getBooking('client', bid).timing.extended_end, d.post.ends_at);
});
test('accepted extension prevents a later overlapping booking and shifts no-show/report thresholds', async (t) => {
  const f = await fixture(t),
    time = f.bookingTime,
    d = assigned(f),
    bid = d.booking.id,
    p = time.propose('client', bid, { minutes: 60, version: 1, confirmed: true }),
    e = p.timing.extensions[0];
  time.respond('partner', bid, {
    extensionId: e.id,
    action: 'accept',
    version: 1,
    confirmed: true,
  });
  const second = f.market.create(
      'client',
      f.post({ startsAt: d.post.ends_at + 1800000, endsAt: d.post.ends_at + 5400000 }),
    ).post,
    o = f.market.offer('partner', second.id, {
      amount: 20000,
      note: 'Offer for the overlapping extended period',
    }).offers[0];
  fails(
    () => f.market.accept('client', second.id, { offerId: o.id, version: 1 }),
    'MARKET_SCHEDULE_CONFLICT',
  );
  const b = f.market.getBooking('partner', bid);
  assert.equal(b.operations.noShowAfter, d.post.ends_at + 3600000 + 900000);
  f.tick(d.post.ends_at - f.now() + 1000);
  fails(
    () =>
      f.operations.issue('partner', bid, {
        kind: 'no_show',
        reason: 'unreachable',
        details: 'Customer is not here yet',
        version: 2,
      }),
    'NO_SHOW_TOO_EARLY',
  );
});
test('free courtesy is voluntary, once only, does not add money and cannot reset the deadline', async (t) => {
  const f = await fixture(t),
    time = f.bookingTime,
    d = assigned(f),
    bid = d.booking.id;
  fails(() => time.courtesy('client', bid, { confirmed: true, version: 1 }), 'WORKER_REQUIRED');
  fails(() => time.courtesy('partner', bid, { confirmed: true, version: 1 }), 'TIME_CHANGED');
  f.tick(d.post.ends_at - f.now() - 600000);
  const extra = time.courtesy('partner', bid, { confirmed: true, version: 1 });
  assert.equal(extra.timing.serviceDeadline, d.post.ends_at + 600000);
  assert.equal(extra.timing.extensionAmount, 0);
  fails(() => time.courtesy('partner', bid, { confirmed: true, version: 2 }), 'TIME_CHANGED');
  f.tick(900000);
  time.assertHandover(f.auth.get('SELECT * FROM market_bookings WHERE id=?', bid));
  fails(
    () =>
      time.release('partner', bid, {
        version: 2,
        confirmed: true,
        details: 'Time ended but the customer is not here',
      }),
    'TIME_NOT_ENDED',
  );
  f.tick(300001);
  fails(
    () => time.assertHandover(f.auth.get('SELECT * FROM market_bookings WHERE id=?', bid)),
    'TIME_ENDED',
  );
  const review = time.release('partner', bid, {
    version: 2,
    confirmed: true,
    details: 'The deadline passed with no customer handover',
  });
  assert.equal(review.booking.status, 'disputed');
  assert.equal(review.booking.payment_status, 'not_collected');
  assert.equal(f.auth.get('SELECT count(*) n FROM support_tickets').n, 1);
  assert.equal(f.auth.get('SELECT count(*) n FROM job_location_shares').n, 0);
});
test('late check-in is recorded without automatically shifting the contract or declaring fault', async (t) => {
  const f = await fixture(t),
    d = assigned(f),
    bid = d.booking.id;
  f.tick(80 * 60000);
  const b = f.market.change('partner', bid, {
    action: 'waiting',
    version: 1,
    note: 'Arrived now; please review actual waiting time.',
  });
  assert.equal(b.timing.lateCheckInMinutes, 20);
  assert.equal(b.timing.extended_end, d.post.ends_at);
  assert.equal(b.timing.agreedTotal, 35000);
  assert.equal(b.booking.status, 'waiting');
});
test('courtesy cannot collide with another job and reserves its free window against new bookings', async (t) => {
  const f = await fixture(t),
    d = assigned(f),
    bid = d.booking.id;
  f.tick(d.post.ends_at - f.now() - 600000);
  const next = f.market.create(
      'client',
      f.post({ startsAt: d.post.ends_at + 300000, endsAt: d.post.ends_at + 1800000 }),
    ).post,
    o = f.market.offer('partner', next.id, {
      amount: 10000,
      note: 'Next job begins five minutes after the first',
    }).offers[0];
  f.bookingTime.courtesy('partner', bid, { version: 1, confirmed: true });
  fails(
    () => f.market.accept('client', next.id, { offerId: o.id, version: 1 }),
    'MARKET_SCHEDULE_CONFLICT',
  );
  const g = await fixture(t),
    current = assigned(g),
    later = assigned(
      g,
      'partner',
      g.post({ startsAt: current.post.ends_at + 300000, endsAt: current.post.ends_at + 1800000 }),
    );
  g.tick(current.post.ends_at - g.now() - 600000);
  fails(
    () => g.bookingTime.courtesy('partner', current.booking.id, { version: 1, confirmed: true }),
    'TIME_SCHEDULE_CONFLICT',
  );
});
test('time agreement endpoints require participant identity, matching versions and explicit consent', async (t) => {
  const f = await fixture(t),
    b = assigned(f).booking;
  await new Promise((r) => f.server.listen(0, '127.0.0.1', r));
  const port = f.server.address().port;
  const req = (action, actor, body, origin = 'http://127.0.0.1:3000') =>
    new Promise((resolve, reject) => {
      const q = httpRequest(
        {
          hostname: '127.0.0.1',
          port,
          path: '/api/market/bookings/' + b.id + '/' + action,
          method: 'POST',
          headers: {
            Host: '127.0.0.1:3000',
            Origin: origin,
            Cookie: actor ? 'winwin_dev=' + actor : '',
            'Content-Type': 'application/json',
            'X-Winwin-Request': '1',
          },
        },
        (res) => {
          let s = '';
          res.on('data', (v) => (s += v));
          res.on('end', () => resolve({ status: res.statusCode, data: JSON.parse(s) }));
        },
      );
      q.on('error', reject);
      q.end(JSON.stringify(body));
    });
  assert.equal(
    (await req('extend', null, { minutes: 30, version: 1, confirmed: true })).status,
    401,
  );
  assert.equal(
    (await req('extend', 'other', { minutes: 30, version: 1, confirmed: true })).status,
    404,
  );
  assert.equal(
    (
      await req(
        'extend',
        'client',
        { minutes: 30, version: 1, confirmed: true },
        'https://foreign.example',
      )
    ).status,
    403,
  );
  assert.equal((await req('extend', 'client', { minutes: 30, version: 1 })).status, 400);
  let r = await req('extend', 'client', { minutes: 30, version: 1, confirmed: true });
  assert.equal(r.status, 200);
  const extensionId = r.data.timing.extensions[0].id;
  assert.equal(
    (
      await req('extension-response', 'client', {
        extensionId,
        action: 'accept',
        version: 1,
        confirmed: true,
      })
    ).status,
    403,
  );
  r = await req('extension-response', 'partner', {
    extensionId,
    action: 'accept',
    version: 1,
    confirmed: true,
  });
  assert.equal(r.status, 200);
  assert.equal(r.data.timing.extensionAmount, 17500);
  assert.equal(r.data.booking.amount, 35000);
  assert.equal(r.data.timing.automaticCharges, false);
});
