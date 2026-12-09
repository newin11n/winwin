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
test('booking creates one private immutable payment notice and one customer notification', async (t) => {
  const f = await fixture(t),
    d = assigned(f),
    b = d.booking;
  assert.equal(f.auth.get('SELECT count(*) n FROM market_payment_notices').n, 1);
  const first = f.market.paymentNotice('client', b.id);
  assert.equal(first.amount, b.amount);
  assert.equal(first.kind, 'payment_notice');
  assert.equal(first.receiptIssued, false);
  assert.equal(first.paymentsEnabled, false);
  assert.equal(f.market.paymentNotice('partner', b.id).number, first.number);
  fails(() => f.market.paymentNotice('other', b.id), 'MARKET_NOT_FOUND');
  f.auth.run('UPDATE users SET name=? WHERE id=?', 'Changed after booking', 'client');
  f.tick(60000);
  assert.equal(f.market.paymentNotice('client', b.id).customer, first.customer);
  assert.equal(f.market.paymentNotice('client', b.id).issuedAt, first.issuedAt);
  f.market.accept('client', d.post.id, { offerId: b.offer_id, version: 1 });
  assert.equal(f.auth.get('SELECT count(*) n FROM market_payment_notices').n, 1);
  assert.equal(
    f.market.notices('client').notices.filter((n) => n.kind === 'payment_notice').length,
    1,
  );
  f.auth.run("UPDATE market_bookings SET status='cancelled' WHERE id=?", b.id);
  assert.equal(f.market.paymentNotice('client', b.id).bookingStatus, 'cancelled');
});
test('durable job lifecycle: offers, locked price, arrival, one-use handover and customer completion', async (t) => {
  const f = await fixture(t),
    m = f.market,
    p = m.create('client', f.post()).post;
  assert.equal(m.list('partner').posts.length, 1);
  assert.equal(m.list('partner', { q: 'ไม่พบ' }).posts.length, 0);
  const d = m.offer('partner', p.id, { amount: 35000, note: 'พร้อมรับงานตรงเวลาและอัปเดตคิว' }),
    offer = d.offers[0];
  assert.equal(m.detail('other', p.id).offers.length, 0);
  assert.equal(m.detail('client', p.id).offers.length, 1);
  let b = m.accept('client', p.id, { offerId: offer.id, version: offer.version }).booking;
  assert.equal(b.amount, 35000);
  assert.equal(b.payment_status, 'not_collected');
  assert.equal(
    m.accept('client', p.id, { offerId: offer.id, version: offer.version }).booking.id,
    b.id,
  );
  assert.equal(
    f.auth.get('SELECT worker_id FROM job_assignments WHERE job_id=?', b.id).worker_id,
    'partner',
  );
  assert.equal(f.locations.read('client', b.id).sharing, false);
  fails(() => m.offer('partner', p.id, { amount: 1, note: 'เปลี่ยนราคางานไม่ได้' }), 'MARKET_CLOSED');
  fails(
    () => m.change('partner', b.id, { action: 'completed', version: b.version }),
    'MARKET_INVALID_TRANSITION',
  );
  b = m.change('partner', b.id, {
    action: 'waiting',
    note: 'อยู่จุดนัดพบประตู A แล้ว',
    version: b.version,
  }).booking;
  fails(
    () => m.change('partner', b.id, { action: 'near', note: 'รออีกสามคิว', version: 1 }),
    'MARKET_CHANGED',
  );
  b = m.change('partner', b.id, {
    action: 'near',
    note: 'อีกสามคิว กรุณามาที่ประตู A',
    version: b.version,
  }).booking;
  fails(() => m.handoverCode('partner', b.id), 'MARKET_INVALID_TRANSITION');
  const code = m.handoverCode('client', b.id);
  assert(!JSON.stringify(m.getBooking('partner', b.id)).includes(code.code));
  assert(!JSON.stringify(f.auth.get('SELECT * FROM market_handover')).includes(code.code));
  fails(() => m.handover('partner', b.id, { code: 'invalid' }), 'MARKET_HANDOVER_INVALID');
  b = m.handover('partner', b.id, { code: code.code }).booking;
  assert.equal(b.status, 'handoff');
  fails(() => m.handover('partner', b.id, { code: code.code }), 'MARKET_INVALID_TRANSITION');
  b = m.change('client', b.id, {
    action: 'completed',
    note: 'รับคิวเรียบร้อยแล้ว',
    version: b.version,
  }).booking;
  assert.equal(b.status, 'completed');
  assert.equal(m.mine('client').bookings.length, 1);
  assert.equal(m.mine('partner').offers.length, 1);
  assert.equal(m.notices('client').notices.length, 5);
  const n = m.notices('client').notices[0];
  m.readNotice('partner', n.id);
  assert.equal(m.notices('client').notices[0].read_at, null);
  m.readNotice('client', n.id);
  assert(m.notices('client').notices[0].read_at);
  // A separate service instance reads persisted records without seeding browser state.
  const restarted = await createApp(f.options);
  assert.equal(restarted.market.getBooking('client', b.id).booking.status, 'completed');
  await restarted.auth.dummy;
  restarted.auth.close();
});
test('server authorization, eligibility revocation, stale offers and schedule conflicts', async (t) => {
  const f = await fixture(t),
    m = f.market,
    slot = f.post({ startsAt: f.now() + 48 * 3600000, endsAt: f.now() + 49 * 3600000 }),
    p = m.create('client', slot).post;
  fails(() => m.create('client', { ...f.post(), budgetMax: 5 }), 'MARKET_INVALID');
  fails(
    () => m.offer('client', p.id, { amount: 35000, note: 'ทำงานให้ตัวเองไม่ได้' }),
    'WORKER_ONBOARDING_REQUIRED',
  );
  fails(
    () => m.offer('other', p.id, { amount: 35000, note: 'ยังไม่ผ่านการยืนยัน' }),
    'WORKER_ONBOARDING_REQUIRED',
  );
  let o = m.offer('partner', p.id, { amount: 35000, note: 'รายละเอียดข้อเสนอรอบแรก' }).offers[0];
  fails(() => m.accept('other', p.id, { offerId: o.id, version: 1 }), 'MARKET_NOT_FOUND');
  o = m.offer('partner', p.id, { amount: 40000, note: 'แก้ไขราคาก่อนเลือกงาน', version: o.version })
    .offers[0];
  fails(() => m.accept('client', p.id, { offerId: o.id, version: 1 }), 'MARKET_CHANGED');
  f.auth.run("UPDATE worker_banks SET live=0 WHERE user_id='partner'");
  fails(
    () => m.accept('client', p.id, { offerId: o.id, version: o.version }),
    'MARKET_WORKER_UNAVAILABLE',
  );
  f.auth.run("UPDATE worker_banks SET live=1 WHERE user_id='partner'");
  const b = m.accept('client', p.id, { offerId: o.id, version: o.version }).booking;
  fails(() => m.getBooking('other', b.id), 'MARKET_NOT_FOUND');
  fails(
    () => m.change('other', b.id, { action: 'cancelled', note: 'ไม่มีสิทธิ์แก้ไขงาน', version: 1 }),
    'MARKET_NOT_FOUND',
  );
  const second = m.create('client', slot).post,
    so = m.offer('partner', second.id, { amount: 35000, note: 'ข้อเสนองานช่วงเวลาซ้อนกัน' }).offers[0];
  fails(
    () => m.accept('client', second.id, { offerId: so.id, version: 1 }),
    'MARKET_SCHEDULE_CONFLICT',
  );
  assert.equal(f.auth.get('SELECT count(*) n FROM market_bookings').n, 1);
  m.change('client', b.id, { action: 'cancelled', note: 'ยกเลิกก่อนเริ่มงาน', version: b.version });
  assert.equal(
    m.accept('client', second.id, { offerId: so.id, version: 1 }).booking.status,
    'accepted',
  );
  f.auth.run("UPDATE account_details SET email_verified=0 WHERE user_id='client'");
  fails(() => m.list('client'), 'EMAIL_REQUIRED');
});
test('handover expiry, attempts, early work and disputes do not claim payment or leak GPS', async (t) => {
  const f = await fixture(t),
    m = f.market;
  const early = assigned(
    f,
    'partner',
    f.post({ startsAt: f.now() + 86400000, endsAt: f.now() + 90000000 }),
  ).booking;
  fails(
    () =>
      m.change('partner', early.id, {
        action: 'waiting',
        version: early.version,
        note: 'ยังไม่ถึงเวลานัดหมาย',
      }),
    'MARKET_TOO_EARLY',
  );
  let b = assigned(f, 'another').booking;
  b = m.change('another', b.id, {
    action: 'waiting',
    version: b.version,
    note: 'เริ่มต่อคิวหน้าประตูแล้ว',
  }).booking;
  b = m.change('another', b.id, {
    action: 'near',
    version: b.version,
    note: 'อีกสองคิวจะถึงแล้ว',
  }).booking;
  let code = m.handoverCode('client', b.id);
  f.tick(900001);
  fails(() => m.handover('another', b.id, { code: code.code }), 'MARKET_HANDOVER_INVALID');
  code = m.handoverCode('client', b.id);
  for (let i = 0; i < 5; i++)
    fails(() => m.handover('another', b.id, { code: 'bad' }), 'MARKET_HANDOVER_INVALID');
  fails(() => m.handover('another', b.id, { code: code.code }), 'MARKET_HANDOVER_INVALID');
  f.locations.phase('another', b.id, { phase: 'arrived' });
  f.locations.start('another', b.id, { consent: true });
  assert(f.auth.get('SELECT * FROM job_location_shares WHERE job_id=?', b.id));
  b = m.change('client', b.id, {
    action: 'disputed',
    version: b.version,
    note: 'มีปัญหาเรื่องจุดส่งต่อคิว',
  }).booking;
  assert.equal(b.status, 'disputed');
  assert.equal(b.payment_status, 'not_collected');
  assert(!f.auth.get('SELECT * FROM job_location_shares WHERE job_id=?', b.id));
  assert(!f.auth.get('SELECT * FROM market_handover WHERE booking_id=?', b.id));
  m.production = true;
  fails(() => m.create('client', f.post()), 'MARKET_PILOT_ONLY');
});
test('market UI translates every screen, escapes content and does not store sensitive state in browser storage', async () => {
  const source = await readFile(new URL('../public/market.js', import.meta.url), 'utf8'),
    window = {};
  vm.runInNewContext(source, { window, Intl, URLSearchParams, Date });
  const ui = window.WinwinMarket;
  const post = {
    id: 'post',
    title: '<img src=x onerror=alert(1)>',
    category: 'concert',
    venue: 'Venue',
    city: 'City',
    details: 'Details',
    customer_name: 'Customer',
    status: 'open',
    starts_at: Date.now() + 3600000,
    ends_at: Date.now() + 7200000,
    budget_min: 10000,
    budget_max: 20000,
    mine: true,
  };
  const offer = {
    id: 'offer',
    worker_name: '<script>bad</script>',
    amount: 12000,
    note: 'Offer details',
    status: 'pending',
    version: 1,
  };
  const fake = async (path) =>
    path.includes('bookings')
      ? {
          post,
          booking: { id: 'booking', status: 'near', amount: 12000, role: 'client' },
          events: [{ kind: 'near', note: '<img onerror=x>', created_at: Date.now() }],
          participants: [],
        }
      : path.endsWith('mine')
        ? { posts: [post], offers: [], bookings: [] }
        : path.endsWith('notices')
          ? { notices: [] }
          : { post, offers: [offer], posts: [post] };
  for (const lang of ['th', 'en', 'zh'])
    for (const view of ['feed', 'create', 'post', 'mine', 'booking', 'notices']) {
      await ui.load(fake, view, 'id');
      const html = ui.render({ lang, user: { id: 'client' }, worker: { workEligible: true } });
      assert(!html.includes('<img src=x'));
      assert(!html.includes('<script>bad'));
      assert(!html.includes('undefined'));
      if (lang !== 'th') assert(!/[\u0E00-\u0E7F]/.test(html), view + ' ' + lang);
    }
  assert(!/localStorage|sessionStorage|document.cookie/.test(source));
  ui.clear();
});

test('HTTP routes enforce cookies and CSRF, persist offers/bookings, and reject forged payment fields', async (t) => {
  const f = await fixture(t);
  await new Promise((r) => f.server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + f.server.address().port;
  async function request(path, actor, body, overrides = {}) {
    return new Promise((resolve, reject) => {
      const req = httpRequest(
        base + path,
        {
          method: body === undefined ? 'GET' : 'POST',
          headers: {
            Host: '127.0.0.1:3000',
            Origin: 'http://127.0.0.1:3000',
            Cookie: actor ? 'winwin_dev=' + actor : '',
            'Content-Type': 'application/json',
            'X-Winwin-Request': '1',
            ...overrides,
          },
        },
        (res) => {
          let value = '';
          res.on('data', (chunk) => (value += chunk));
          res.on('end', () =>
            resolve({
              status: res.statusCode,
              value: res.headers['content-type']?.includes('application/json')
                ? JSON.parse(value)
                : value,
              headers: res.headers,
            }),
          );
        },
      );
      req.on('error', reject);
      req.end(body === undefined ? undefined : JSON.stringify(body));
    });
  }
  assert.equal((await request('/api/market/posts')).status, 401);
  assert.equal(
    (await request('/api/market/posts', 'client', f.post(), { Origin: 'https://foreign.example' }))
      .status,
    403,
  );
  let r = await request('/api/market/posts', 'client', f.post());
  assert.equal(r.status, 200);
  const post = r.value.post;
  r = await request('/api/market/posts/' + post.id + '/offer', 'partner', {
    amount: 30000,
    note: 'พร้อมต่อคิวตามเวลานัดหมาย',
  });
  assert.equal(r.status, 200);
  const offer = r.value.offers[0];
  r = await request('/api/market/posts/' + post.id + '/accept', 'client', {
    offerId: offer.id,
    version: offer.version,
    paid: true,
    worker_id: 'other',
    amount: 1,
  });
  assert.equal(r.status, 200);
  const b = r.value.booking;
  assert.equal(r.value.fees.feeGross, 4500);
  assert.equal(r.value.fees.workerBeforeWithholding, 25500);
  assert.equal(r.value.fees.feeVat, null);
  assert.equal(b.worker_id, 'partner');
  assert.equal(b.amount, 30000);
  assert.equal(b.payment_status, 'not_collected');
  assert.equal((await request('/api/market/bookings/' + b.id, 'other')).status, 404);
  const noticePath = '/api/market/bookings/' + b.id + '/payment-notice';
  assert.equal((await request(noticePath)).status, 401);
  assert.equal((await request(noticePath, 'other')).status, 404);
  const notice = await request(noticePath, 'client');
  assert.equal(notice.status, 200);
  assert.equal(notice.value.amount, 30000);
  assert.equal(notice.value.receiptIssued, false);
  const printed = await request(noticePath + '?format=html&lang=en', 'partner');
  assert.equal(printed.status, 200);
  assert(printed.value.includes('Payment notice'));
  assert(printed.value.includes('not a receipt'));
  assert(printed.value.includes('300.00'));
  assert.equal(printed.headers['cache-control'], 'no-store');

  assert.equal(
    (
      await request('/api/market/bookings/' + b.id + '/change', 'partner', {
        action: 'completed',
        version: 1,
      })
    ).status,
    409,
  );
  assert.equal((await request('/api/jobs/' + b.id + '/location', 'client')).value.sharing, false);
  assert.equal((await request('/api/market/mine', 'client')).value.bookings.length, 1);
  assert.equal(
    (await request('/api/market/bookings/' + b.id + '/pay', 'client', { paid: true })).status,
    404,
  );
});

test('availability is owner-scoped, creates a private targeted request and hides booked slots', async (t) => {
  const f = await fixture(t),
    c = f.community,
    payload = {
      title: 'Concert queue availability',
      category: 'concert',
      venue: 'Gate A',
      city: 'Bangkok',
      details: 'Queue service and handover at gate A',
      startsAt: f.now() + 3600000,
      endsAt: f.now() + 7200000,
      amount: 45000,
    };
  fails(() => c.save('client', payload), 'WORKER_ONBOARDING_REQUIRED');
  const p = c.save('partner', payload).availability;
  assert.equal(c.list('client').availability.length, 1);
  assert.equal(c.detail('client', p.id).fees.feeGross, 6750);
  fails(() => c.close('another', p.id, { version: 1 }), 'MARKET_NOT_FOUND');
  const updated = c.save(
    'partner',
    { ...payload, title: 'Updated concert availability', version: 1 },
    p.id,
  ).availability;
  assert.equal(updated.version, 2);
  fails(() => c.close('partner', p.id, { version: 1 }), 'MARKET_CHANGED');
  const post = c.request('client', p.id, {
    details: 'Please queue for one person and hand over at gate A',
    queueAllowed: true,
  }).post;
  assert(!f.market.list('other').posts.some((p) => p.id === post.id));
  assert(f.market.list('partner').posts.some((p) => p.id === post.id));
  fails(() => f.market.detail('other', post.id), 'MARKET_NOT_FOUND');
  fails(
    () => f.market.offer('another', post.id, { amount: 45000, note: 'I can do this queue job' }),
    'MARKET_NOT_FOUND',
  );
  const o = f.market.offer('partner', post.id, {
    amount: 45000,
    note: 'I confirm this slot and the handover',
  }).offers[0];
  f.market.accept('client', post.id, { offerId: o.id, version: o.version });
  assert.equal(c.list('client').availability.length, 0);
  assert.equal(c.detail('client', p.id).availability.available, false);
});

test('follow and favorites are independent, private to their owner and never expose banking or contact fields', async (t) => {
  const f = await fixture(t),
    c = f.community;
  c.relationship('client', 'partner', { kind: 'favorite', enabled: true });
  let p = c.profile('client', 'partner');
  assert.equal(p.favorite, true);
  assert.equal(p.following, false);
  assert.equal(c.people('other', 'favorite').people.length, 0);
  c.relationship('client', 'partner', { kind: 'follow', enabled: true });
  c.relationship('client', 'partner', { kind: 'follow', enabled: true });
  p = c.profile('client', 'partner');
  assert.equal(p.followers, 1);
  c.relationship('client', 'partner', { kind: 'favorite', enabled: false });
  assert.equal(c.profile('client', 'partner').following, true);
  const json = JSON.stringify(p);
  for (const secret of ['contact_email', 'phone', 'legalName', 'bank', '0000001234', '@example'])
    assert(!json.includes(secret));
  fails(
    () => c.relationship('client', 'client', { kind: 'follow', enabled: true }),
    'COMMUNITY_INVALID',
  );
});

test('reviews require completed jobs, are bilateral one-time records, and abuse reports reach support', async (t) => {
  const f = await fixture(t),
    b = assigned(f).booking,
    c = f.community;
  fails(
    () => c.review('client', b.id, { stars: 5, body: 'Very clear handover' }),
    'REVIEW_COMPLETED_ONLY',
  );
  fails(() => c.review('other', b.id, { stars: 5, body: 'Fake review' }), 'MARKET_NOT_FOUND');
  f.auth.run("UPDATE market_bookings SET status='completed' WHERE id=?", b.id);
  assert.equal(c.earnings('partner').rounds.length, 1);
  assert.equal(c.earnings('partner').projected.completed, 29750);
  c.review('client', b.id, { stars: 5, body: 'Very clear handover' });
  c.review('partner', b.id, { stars: 4, body: 'Customer arrived on time' });
  fails(() => c.review('client', b.id, { stars: 1, body: 'Duplicate review' }), 'REVIEW_EXISTS');
  const p = c.profile('client', 'partner');
  assert.equal(p.stats.count, 1);
  assert.equal(p.stats.rating, 5);
  c.report('other', p.reviews[0].id, {
    reason: 'Please review this potentially misleading content',
  });
  c.report('other', p.reviews[0].id, {
    reason: 'Please review this potentially misleading content',
  });
  assert.equal(f.auth.get('SELECT count(*) n FROM review_reports').n, 1);
  assert.equal(f.auth.get('SELECT count(*) n FROM support_tickets').n, 1);
  f.auth.run("INSERT INTO admin_roles VALUES('another','staff',?)", f.now());
  f.admin.moderateReview('another', p.reviews[0].id, {
    hidden: true,
    reason: 'Moderation test after reviewing this report',
  });
  assert.equal(c.profile('client', 'partner').stats.count, 0);
  assert.equal(c.profile('client', 'partner').reviews.length, 0);
  assert.equal(f.auth.get('SELECT count(*) n FROM booking_reviews').n, 2);
  f.admin.moderateReview('another', p.reviews[0].id, {
    hidden: false,
    reason: 'Restore after moderation review of evidence',
  });
  assert.equal(c.profile('client', 'partner').stats.count, 1);
});

test('weekly earnings and reminders are scoped; staff resolves disputes without money or location side effects', async (t) => {
  const f = await fixture(t),
    b = assigned(f).booking,
    c = f.community;
  assert.equal(c.earnings('other').rows.length, 0);
  assert.equal(c.earnings('partner').rows[0].fees.workerPayable, null);
  assert.equal(c.earnings('partner').payable, null);
  f.operations.tick();
  f.operations.tick();
  assert.equal(
    f.market.notices('client').notices.filter((n) => n.kind === 'reminder_1h').length,
    1,
  );
  f.market.change('client', b.id, {
    version: 1,
    action: 'disputed',
    note: 'The venue does not allow queue handover today',
  });
  let ticket = f.auth.get('SELECT * FROM support_tickets WHERE booking_id=?', b.id);
  assert(ticket);
  f.auth.run("INSERT INTO admin_roles VALUES('another','staff',?)", f.now());
  fails(() => c.earnings('another'), 'ADMIN_FORBIDDEN');
  fails(
    () =>
      f.admin.resolveCase('other', ticket.id, {
        outcome: 'cancel',
        publicNote: 'Venue rules prohibit this service',
        updatedAt: ticket.updated_at,
      }),
    'ADMIN_FORBIDDEN',
  );
  const done = f.admin.resolveCase('another', ticket.id, {
    outcome: 'cancel',
    publicNote: 'Venue rules prohibit this service. Booking cancelled.',
    updatedAt: ticket.updated_at,
  });
  assert.equal(done.refundExecuted, false);
  assert.equal(f.market.getBooking('client', b.id).booking.status, 'cancelled');
  assert.equal(f.market.getBooking('client', b.id).booking.payment_status, 'not_collected');
  assert.equal(f.auth.get('SELECT count(*) n FROM job_location_shares WHERE job_id=?', b.id).n, 0);
  assert.equal(c.earnings('partner').rows[0].plannedPayoutAt, null);
  fails(
    () =>
      f.admin.resolveCase('another', ticket.id, {
        outcome: 'resume',
        publicNote: 'Attempted stale decision',
        updatedAt: ticket.updated_at,
      }),
    'ADMIN_CASE_CHANGED',
  );
});

test('community HTTP routes enforce login and persist availability, relationships and projections', async (t) => {
  const f = await fixture(t);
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
          res.on('end', () => resolve({ status: res.statusCode, data: JSON.parse(s) }));
        },
      );
      q.on('error', reject);
      q.end(body === undefined ? undefined : JSON.stringify(body));
    });
  assert.equal((await req('market/people')).status, 401);
  let r = await req('market/availability', 'partner', {
    title: 'Private queue availability',
    venue: 'Gate A',
    city: 'Bangkok',
    category: 'concert',
    details: 'A careful queue service with a clear handover',
    startsAt: f.now() + 3600000,
    endsAt: f.now() + 7200000,
    amount: 45000,
  });
  assert.equal(r.status, 200);
  const slot = r.data.availability;
  r = await req('market/availability/' + slot.id + '/request', 'client', {
    queueAllowed: true,
    details: 'Please queue for one person, handover at gate A',
  });
  assert.equal(r.status, 200);
  const pid = r.data.post.id;
  assert.equal((await req('market/posts/' + pid, 'other')).status, 404);
  r = await req('market/profiles/partner/relationship', 'client', {
    kind: 'favorite',
    enabled: true,
  });
  assert.equal(r.status, 200);
  assert.equal(r.data.favorite, true);
  assert.equal((await req('market/people?kind=favorite', 'client')).data.people.length, 1);
  assert.equal((await req('market/people?kind=favorite', 'other')).data.people.length, 0);
  assert.equal((await req('market/earnings', 'partner')).data.payable, null);
});

test('new community screens translate, escape user content and route follow actions to persisted API', async (t) => {
  const f = await fixture(t),
    slot = f.community.save('partner', {
      title: 'Queue slot <script>bad()</script>',
      category: 'concert',
      venue: 'Gate A',
      city: 'Bangkok',
      details: 'A careful queue service with a clear handover',
      startsAt: f.now() + 3600000,
      endsAt: f.now() + 7200000,
      amount: 45000,
    }).availability;
  f.auth.run(
    'UPDATE worker_profiles SET bio=?,areas=? WHERE user_id=?',
    'Test partner biography',
    JSON.stringify(['Bangkok']),
    'partner',
  );
  const window = {},
    ctx = { window, Intl, Date, URLSearchParams };
  vm.runInNewContext(
    await readFile(new URL('../public/market-community.js', import.meta.url), 'utf8'),
    ctx,
  );
  vm.runInNewContext(await readFile(new URL('../public/market.js', import.meta.url), 'utf8'), ctx);
  const ui = window.WinwinMarket;
  const api = async (path, body) => {
    if (path.startsWith('market/availability?')) return f.community.list('client');
    if (path === 'market/availability/' + slot.id) return f.community.detail('client', slot.id);
    if (path === 'market/profiles/partner/relationship')
      return f.community.relationship('client', 'partner', body);
    if (path === 'market/profiles/partner') return f.community.profile('client', 'partner');
    if (path.startsWith('market/people')) return f.community.people('client');
    if (path === 'market/earnings') return f.community.earnings('client');
    if (path === 'support') return { tickets: [] };
    return {};
  };
  for (const lang of ['th', 'en', 'zh'])
    for (const [view, id] of [
      ['availability'],
      ['availability-new'],
      ['availability-detail', slot.id],
      ['availability-edit', slot.id],
      ['people'],
      ['profile', 'partner'],
      ['earnings'],
      ['support-case'],
    ]) {
      await ui.load(api, view, id);
      const html = ui.render({ lang, user: { id: 'client' }, worker: { workEligible: true } });
      assert(!html.includes('<script>bad()'));
      assert(!html.includes('undefined'));
      if (lang !== 'th') assert(!/[\u0E00-\u0E7F]/.test(html), view + ' ' + lang);
    }
  await ui.load(api, 'profile', 'partner');
  await ui.click('community-follow:partner', api);
  assert.equal(f.community.profile('client', 'partner').following, true);
  await ui.click('community-favorite:partner', api);
  assert.equal(f.community.people('client', 'favorite').people.length, 1);
  ui.clear();
});
