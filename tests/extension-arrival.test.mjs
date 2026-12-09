import { renderPaymentNotice } from '../server/payment-notice.mjs';
import { deflateSync } from 'node:zlib';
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
function png({ metadata = false, width = 1 } = {}) {
  const part = (name, data) => {
    const type = Buffer.from(name),
      out = Buffer.alloc(data.length + 12);
    out.writeUInt32BE(data.length);
    type.copy(out, 4);
    data.copy(out, 8);
    let crc = 0xffffffff;
    for (const b of Buffer.concat([type, data])) {
      crc ^= b;
      for (let n = 0; n < 8; n++) crc = crc & 1 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1;
    }
    out.writeUInt32BE((crc ^ 0xffffffff) >>> 0, data.length + 8);
    return out;
  };
  const h = Buffer.alloc(13);
  h.writeUInt32BE(width);
  h.writeUInt32BE(1, 4);
  h[8] = 8;
  h[9] = 6;
  return Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    part('IHDR', h),
    ...(metadata ? [part('tEXt', Buffer.from('GPS SECRET LOCATION'))] : []),
    part('IDAT', deflateSync(Buffer.from([0, 255, 210, 0, 255]))),
    part('IEND', Buffer.alloc(0)),
  ]);
}
const data = (b) => 'data:image/png;base64,' + b.toString('base64');
test('accepted extensions reconcile earnings/history/finance and immutable supplemental notices; pending requests do not count', async (t) => {
  const f = await fixture(t),
    d = assigned(f),
    bid = d.booking.id,
    original = f.market.paymentNotice('client', bid),
    originalBytes = f.auth.get(
      'SELECT snapshot FROM market_payment_notices WHERE booking_id=?',
      bid,
    ).snapshot;
  const proposed = f.bookingTime.propose('client', bid, {
      minutes: 30,
      confirmed: true,
      version: 1,
    }),
    e = proposed.timing.extensions[0];
  assert.equal(f.community.earnings('partner').rows[0].fees.gross, 35000);
  assert.equal(f.bookingTime.documents('client', bid).documents.length, 0);
  f.bookingTime.respond('partner', bid, {
    extensionId: e.id,
    action: 'accept',
    confirmed: true,
    version: 1,
  });
  const fees = f.market.getBooking('client', bid).fees;
  assert.equal(fees.gross, 52500);
  assert.equal(fees.baseGross, 35000);
  assert.equal(fees.extensionGross, 17500);
  assert.equal(fees.feeGross, 7875);
  assert.equal(fees.workerBeforeWithholding, 44625);
  assert.equal(f.market.mine('client').bookings[0].agreedTotal, 52500);
  assert.equal(f.fees.summary().projectedTotals.gross, 52500);
  f.auth.run("UPDATE market_bookings SET status='completed' WHERE id=?", bid);
  const earned = f.community.earnings('partner');
  assert.equal(earned.projected.completed, 44625);
  assert.equal(earned.rows[0].extensionAmount, 17500);
  assert.equal(earned.payable, null);
  let docs = f.bookingTime.documents('client', bid);
  assert.equal(docs.totalAmount, 52500);
  assert.equal(docs.documents[0].amount, 17500);
  assert.equal(docs.documents[0].originalNumber, original.number);
  const copy = JSON.stringify(docs.documents[0]);
  f.auth.run("UPDATE users SET name='Changed display name' WHERE id='client'");
  assert.equal(JSON.stringify(f.bookingTime.documents('partner', bid).documents[0]), copy);
  assert.equal(
    f.auth.get('SELECT snapshot FROM market_payment_notices WHERE booking_id=?', bid).snapshot,
    originalBytes,
  );
  assert.equal(f.market.paymentNotice('client', bid).amount, 35000);
  for (const lang of ['th', 'en', 'zh']) {
    const html = renderPaymentNotice(docs.documents[0], lang);
    assert(html.includes(original.number));
    assert(html.includes('175.00'));
    assert(!/undefined|NaN/.test(html));
  }
  fails(() => f.bookingTime.documents('other', bid), 'MARKET_NOT_FOUND');
});
test('extension fee snapshots remain locked when the company policy changes', async (t) => {
  const f = await fixture(t),
    bid = assigned(f).booking.id;
  f.fees.savePolicy('client', {
    version: 1,
    feeBps: 2000,
    vatStatus: 'unknown',
    note: 'New fee for future agreements only',
  });
  let d = f.bookingTime.propose('client', bid, { minutes: 30, confirmed: true, version: 1 }),
    e = d.timing.extensions[0];
  f.fees.savePolicy('client', {
    version: 2,
    feeBps: 1000,
    vatStatus: 'unknown',
    note: 'Another future fee policy version',
  });
  f.bookingTime.respond('partner', bid, {
    extensionId: e.id,
    action: 'accept',
    confirmed: true,
    version: 1,
  });
  const fee = f.bookingTime.aggregateFees(bid);
  assert.equal(fee.feeGross, 8750);
  assert.equal(fee.workerBeforeWithholding, 43750);
  assert.equal(fee.mixedPolicy, true);
  assert.equal(fee.feeBps, null);
  assert.equal(fee.components[0].feeBps, 2000);
  assert.equal(fee.companyRevenue, null);
});
test('customer arrival is first-report-only, optional-proof, consent-bound, participant scoped and does not alter time or blame', async (t) => {
  const f = await fixture(t),
    d = assigned(f),
    bid = d.booking.id;
  fails(
    () => f.bookingTime.arrive('partner', bid, { confirmed: true, note: 'I arrived' }),
    'CUSTOMER_REQUIRED',
  );
  fails(
    () => f.bookingTime.arrive('other', bid, { confirmed: true, note: 'I arrived' }),
    'MARKET_NOT_FOUND',
  );
  fails(
    () =>
      f.bookingTime.arrive('client', bid, {
        confirmed: true,
        note: 'Here',
        version: 1,
        location: { latitude: 13.75, longitude: 100.5, accuracy: 20, capturedAt: f.now() },
      }),
    'ARRIVAL_INVALID',
  );
  const media = f.collab.upload('client', bid, {
    data: data(png()),
    kind: 'evidence',
    category: 'arrival',
    caption: 'At the agreed Gate A',
    nonce: 'a'.repeat(20),
  });
  const location = { latitude: 13.75, longitude: 100.5, accuracy: 20, capturedAt: f.now() };
  let state = f.bookingTime.arrive('client', bid, {
    confirmed: true,
    version: 1,
    note: 'I am beside the Gate A sign',
    mediaId: media.mediaId,
    location,
    locationConsent: true,
    arrivedAt: 1,
  });
  assert.equal(state.timing.arrival.arrivedAt, f.now());
  assert.equal(state.timing.arrival.claimed, true);
  assert.equal(state.timing.arrival.mediaId, media.mediaId);
  assert.equal(state.booking.status, 'accepted');
  assert.equal(state.timing.extended_end, d.post.ends_at);
  assert.equal(state.booking.payment_status, 'not_collected');
  assert(
    !f.auth
      .get('SELECT location_box FROM customer_arrivals WHERE booking_id=?', bid)
      .location_box.includes('13.75'),
  );
  const first = state.timing.arrival.arrivedAt;
  f.tick(300000);
  state = f.bookingTime.arrive('client', bid, {
    confirmed: true,
    version: 1,
    note: 'Another report',
  });
  assert.equal(state.timing.arrival.arrivedAt, first);
  assert.equal(f.auth.get('SELECT count(*) n FROM customer_arrivals').n, 1);
  assert.equal(
    f.market.notices('partner').notices.filter((n) => n.kind === 'customer_arrived').length,
    1,
  );
});
test('arrival rejects foreign evidence and works without GPS or an image', async (t) => {
  const f = await fixture(t),
    d = assigned(f),
    bid = d.booking.id;
  fails(
    () =>
      f.bookingTime.arrive('client', bid, {
        version: 1,
        confirmed: true,
        note: 'Here',
        mediaId: 'not-my-image',
      }),
    'MEDIA_NOT_FOUND',
  );
  const r = f.bookingTime.arrive('client', bid, { version: 1, confirmed: true, note: '' });
  assert.equal(r.timing.arrival.location, null);
  assert.equal(r.timing.arrival.mediaId, null);
  assert.equal(r.timing.extended_end, d.post.ends_at);
});
test('arrival/document HTTP routes protect participants and restrict staff evidence to active support cases', async (t) => {
  const f = await fixture(t),
    bid = assigned(f).booking.id;
  await new Promise((r) => f.server.listen(0, '127.0.0.1', r));
  const port = f.server.address().port;
  const req = (path, actor, body) =>
    new Promise((resolve, reject) => {
      const q = httpRequest(
        {
          hostname: '127.0.0.1',
          port,
          path: '/api/' + path,
          method: body === undefined ? 'GET' : 'POST',
          headers: {
            Host: '127.0.0.1:3000',
            Origin: 'http://127.0.0.1:3000',
            Cookie: actor ? 'winwin_dev=' + actor : '',
            'Content-Type': 'application/json',
            'X-Winwin-Request': '1',
          },
        },
        (res) => {
          let s = '';
          res.on('data', (v) => (s += v));
          res.on('end', () =>
            resolve({
              status: res.statusCode,
              data: res.headers['content-type'].startsWith('application/json') ? JSON.parse(s) : s,
            }),
          );
        },
      );
      q.on('error', reject);
      q.end(body === undefined ? undefined : JSON.stringify(body));
    });
  assert.equal(
    (
      await req('market/bookings/' + bid + '/arrive', null, {
        version: 1,
        confirmed: true,
        note: '',
      })
    ).status,
    401,
  );
  assert.equal(
    (
      await req('market/bookings/' + bid + '/arrive', 'partner', {
        version: 1,
        confirmed: true,
        note: '',
      })
    ).status,
    403,
  );
  assert.equal(
    (
      await req('market/bookings/' + bid + '/arrive', 'client', {
        version: 1,
        confirmed: true,
        note: 'At Gate A',
      })
    ).status,
    200,
  );
  f.auth.run("INSERT INTO admin_roles VALUES('another','staff',?)", f.now());
  assert.equal((await req('admin/arrival/' + bid, 'another')).status, 403);
  f.admin.createTicket('client', {
    bookingId: bid,
    subject: 'Please check the arrival',
    details: 'We cannot find each other at the meeting point',
  });
  let r = await req('admin/arrival/' + bid, 'another');
  assert.equal(r.status, 200);
  assert.equal(r.data.arrival.note, 'At Gate A');
  assert(!JSON.stringify(r.data).includes('amount'));
  const p = f.bookingTime.propose('client', bid, { minutes: 30, confirmed: true, version: 1 }),
    e = p.timing.extensions[0];
  f.bookingTime.respond('partner', bid, {
    extensionId: e.id,
    action: 'accept',
    confirmed: true,
    version: 1,
  });
  assert.equal((await req('market/bookings/' + bid + '/extra-notice', 'other')).status, 404);
  r = await req(
    'market/bookings/' + bid + '/extra-notice?extension=' + e.id + '&format=html&lang=en',
    'client',
  );
  assert.equal(r.status, 200);
  assert(r.data.includes('Extra-time payment notice'));
  assert(r.data.includes('175.00'));
});
test('agreement totals include every accepted extension beyond the history display limit', async (t) => {
  const f = await fixture(t),
    bid = assigned(f).booking.id,
    q = JSON.stringify(f.fees.quote(100)),
    end = f.market.getBooking('client', bid).timing.original_end;
  for (let i = 0; i < 101; i++)
    f.auth.run(
      "INSERT INTO booking_extensions VALUES(?,?,?,?,?,?,?,'accepted',?,?,?,?)",
      'historical-' + i,
      bid,
      'client',
      15,
      100,
      end + i * 900000,
      end + (i + 1) * 900000,
      f.now() + 600000,
      f.now() + i,
      f.now() + i,
      q,
    );
  const d = f.market.getBooking('client', bid);
  assert.equal(d.timing.extensions.length, 100);
  assert.equal(d.timing.extensionAmount, 10100);
  assert.equal(d.timing.agreedTotal, 45100);
  assert.equal(d.fees.gross, 45100);
  assert.equal(f.market.mine('partner').bookings[0].agreedTotal, 45100);
});
