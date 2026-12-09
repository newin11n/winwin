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
test('early cancellation is immediate; late cancellation is reviewed, versioned, private and preserves money', async (t) => {
  const f = await fixture(t),
    ops = f.operations,
    early = assigned(
      f,
      'partner',
      f.post({ startsAt: f.now() + 48 * 3600000, endsAt: f.now() + 49 * 3600000 }),
    );
  let d = ops.issue('partner', early.booking.id, {
    version: 1,
    kind: 'cancel',
    reason: 'schedule',
    details: 'Cannot attend this appointment',
  });
  assert.equal(d.booking.status, 'cancelled');
  assert.equal(d.booking.payment_status, 'not_collected');
  assert.equal(f.auth.get('SELECT count(*) n FROM support_tickets').n, 0);
  const later = assigned(f).booking;
  fails(
    () =>
      ops.issue('other', later.id, {
        version: 1,
        kind: 'cancel',
        reason: 'other',
        details: 'An unauthorized cancellation',
      }),
    'MARKET_NOT_FOUND',
  );
  d = ops.issue('client', later.id, {
    version: 1,
    kind: 'cancel',
    reason: 'venue',
    details: 'The event organizer has changed the rules',
  });
  assert.equal(d.booking.status, 'disputed');
  assert.equal(d.operations.issues[0].status, 'under_review');
  assert.equal(
    f.auth.get('SELECT status FROM job_assignments WHERE job_id=?', later.id).status,
    'disputed',
  );
  fails(
    () =>
      ops.issue('client', later.id, {
        version: 1,
        kind: 'cancel',
        reason: 'other',
        details: 'Duplicate request after submit',
      }),
    'MARKET_CHANGED',
  );
  f.auth.run("INSERT INTO admin_roles VALUES('another','staff',?)", f.now());
  const ticket = f.auth.get('SELECT * FROM support_tickets WHERE booking_id=?', later.id);
  fails(
    () =>
      f.admin.ticket('another', ticket.id, { status: 'resolved', note: 'Close without decision' }),
    'ADMIN_CASE_CHANGED',
  );
  const decision = f.admin.resolveCase('another', ticket.id, {
    outcome: 'cancel',
    publicNote: 'The event cannot continue. Cancel this booking.',
    updatedAt: ticket.updated_at,
  });
  assert.equal(decision.refundExecuted, false);
  d = f.market.getBooking('client', later.id);
  assert.equal(d.booking.status, 'cancelled');
  assert.equal(d.operations.issues[0].status, 'cancelled');
  assert.match(d.operations.issues[0].public_note, /cannot continue/);
});
test('delay keeps the job active; no-show uses start/end grace and staff resumes original stage', async (t) => {
  const f = await fixture(t),
    ops = f.operations,
    b = assigned(f).booking;
  let d = ops.issue('partner', b.id, {
    version: 1,
    kind: 'late',
    reason: 'travel',
    details: 'Traffic at the entrance. I will update again.',
    etaMinutes: 20,
  });
  assert.equal(d.booking.status, 'accepted');
  assert.equal(d.booking.version, 2);
  assert.equal(d.operations.issues[0].eta_minutes, 20);
  assert.equal(f.auth.get('SELECT count(*) n FROM job_location_shares').n, 0);
  fails(
    () =>
      ops.issue('client', b.id, {
        version: 2,
        kind: 'no_show',
        reason: 'unreachable',
        details: 'I cannot reach the queue partner',
      }),
    'NO_SHOW_TOO_EARLY',
  );
  f.tick(75 * 60000);
  d = ops.issue('client', b.id, {
    version: 2,
    kind: 'no_show',
    reason: 'unreachable',
    details: 'No arrival after the grace period',
  });
  assert.equal(d.booking.status, 'disputed');
  assert.equal(d.operations.issues[0].kind, 'worker_no_show');
  f.auth.run("INSERT INTO admin_roles VALUES('another','staff',?)", f.now());
  f.auth.run('UPDATE sessions SET reauth_at=? WHERE user_id=?', f.now(), 'another');
  let ticket = f.auth.get('SELECT * FROM support_tickets WHERE booking_id=?', b.id);
  f.admin.resolveCase('another', ticket.id, {
    outcome: 'resume',
    updatedAt: ticket.updated_at,
    publicNote: 'Both sides agree to continue this appointment.',
  });
  d = f.market.change('partner', b.id, {
    version: 4,
    action: 'waiting',
    note: 'Arrived and started queuing at Gate A',
  });
  assert.equal(d.booking.status, 'waiting');
  fails(
    () =>
      ops.issue('partner', b.id, {
        version: 5,
        kind: 'no_show',
        reason: 'unreachable',
        details: 'The customer has not reached the handover point',
      }),
    'NO_SHOW_TOO_EARLY',
  );
  f.tick(60 * 60000);
  d = ops.issue('partner', b.id, {
    version: 5,
    kind: 'no_show',
    reason: 'unreachable',
    details: 'The customer is absent after the scheduled end',
  });
  assert.equal(d.booking.status, 'disputed');
  ticket = f.auth.get(
    "SELECT * FROM support_tickets WHERE booking_id=? AND status!='resolved'",
    b.id,
  );
  f.auth.run('UPDATE sessions SET reauth_at=? WHERE user_id=?', f.now(), 'another');
  f.admin.resolveCase('another', ticket.id, {
    outcome: 'resume',
    updatedAt: ticket.updated_at,
    publicNote: 'The customer has arrived and both agree to continue.',
  });
  assert.equal(f.market.getBooking('partner', b.id).booking.status, 'waiting');
});
test('blocks hide discovery, prevent quotes/acceptance/rehire, but preserve an existing job and support', async (t) => {
  const f = await fixture(t),
    ops = f.operations,
    b = assigned(f).booking,
    p = f.market.create(
      'client',
      f.post({ startsAt: f.now() + 86400000, endsAt: f.now() + 90000000 }),
    ).post;
  f.community.relationship('client', 'partner', { kind: 'favorite', enabled: true });
  ops.block('client', 'partner', { enabled: true });
  assert.equal(f.community.people('client', 'favorite').people.length, 0);
  assert.equal(
    f.market.list('partner').posts.some((x) => x.id === p.id),
    false,
  );
  fails(
    () => f.market.offer('partner', p.id, { amount: 35000, note: 'A quote after a block' }),
    'USER_BLOCKED',
  );
  fails(
    () => f.market.create('client', { ...f.post(), targetWorkerId: 'partner' }),
    'USER_BLOCKED',
  );
  assert.equal(f.market.getBooking('partner', b.id).booking.status, 'accepted');
  f.collab.send('partner', b.id, {
    text: 'Please coordinate through this existing booking',
    nonce: 'n'.repeat(20),
  });
  assert.equal(f.market.getBooking('client', b.id).operations.blocked, true);
  assert.equal(ops.blocks('partner').blocked.length, 0);
  ops.block('client', 'partner', { enabled: false });
  assert.equal(ops.blocked('client', 'partner'), false);
  const pending = f.market.offer('partner', p.id, {
    amount: 35000,
    note: 'Quote before the next block',
  }).offers[0];
  ops.block('partner', 'client', { enabled: true });
  fails(() => f.market.accept('client', p.id, { offerId: pending.id, version: 1 }), 'USER_BLOCKED');
  const r = ops.report('client', 'partner', {
    bookingId: b.id,
    category: 'harassment',
    details: 'Unwanted messages in this booking conversation',
  });
  assert.equal(
    ops.report('client', 'partner', {
      bookingId: b.id,
      category: 'harassment',
      details: 'Unwanted messages in this booking conversation',
    }).ticketId,
    r.ticketId,
  );
  assert.equal(f.auth.get('SELECT count(*) n FROM user_reports').n, 1);
  fails(
    () =>
      ops.report('other', 'partner', {
        bookingId: b.id,
        category: 'fraud',
        details: 'A report from outside the booking',
      }),
    'MARKET_NOT_FOUND',
  );
});
test('scheduler generates durable notices without reading, respects per-user preferences and does not duplicate', async (t) => {
  const f = await fixture(t),
    ops = f.operations,
    b = assigned(
      f,
      'partner',
      f.post({ startsAt: f.now() + 2 * 3600000, endsAt: f.now() + 4 * 3600000 }),
    ).booking;
  ops.savePreferences('partner', { reminders: false, chat: false });
  ops.tick();
  ops.tick();
  let notices = f.auth.db
    .prepare('SELECT * FROM market_notices WHERE kind LIKE ?')
    .all('reminder_%');
  assert.equal(notices.length, 1);
  assert.equal(notices[0].user_id, 'client');
  assert.equal(notices[0].kind, 'reminder_24h');
  f.tick(61 * 60000);
  ops.tick();
  f.tick(45 * 60000);
  ops.tick();
  f.tick(30 * 60000);
  ops.tick();
  const kinds = f.market
    .notices('client')
    .notices.filter((n) => n.kind.startsWith('reminder_'))
    .map((n) => n.kind);
  assert.deepEqual(
    new Set(kinds),
    new Set(['reminder_24h', 'reminder_1h', 'reminder_15m', 'reminder_overdue']),
  );
  assert.equal(
    f.market.notices('partner').notices.filter((n) => n.kind.startsWith('reminder_')).length,
    0,
  );
  f.market.notice('partner', 'chat_message', b.id);
  assert.equal(
    f.market.notices('partner').notices.filter((n) => n.kind === 'chat_message').length,
    0,
  );
  f.market.notice('partner', 'case_updated', b.id);
  assert.equal(
    f.market.notices('partner').notices.filter((n) => n.kind === 'case_updated').length,
    1,
  );
  f.auth.run("UPDATE market_bookings SET status='cancelled' WHERE id=?", b.id);
  const count = f.auth.get('SELECT count(*) n FROM market_notices').n;
  ops.tick();
  assert.equal(f.auth.get('SELECT count(*) n FROM market_notices').n, count);
});
test('operations HTTP endpoints enforce authentication, CSRF, participants and persisted settings', async (t) => {
  const f = await fixture(t),
    b = assigned(f).booking;
  await new Promise((r) => f.server.listen(0, '127.0.0.1', r));
  const port = f.server.address().port;
  const req = (path, actor, body, origin = 'http://127.0.0.1:3000') =>
    new Promise((resolve, reject) => {
      const q = httpRequest(
        {
          hostname: '127.0.0.1',
          port,
          path: '/api/market/' + path,
          method: body === undefined ? 'GET' : 'POST',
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
      q.end(body === undefined ? undefined : JSON.stringify(body));
    });
  assert.equal((await req('blocked', null)).status, 401);
  assert.equal(
    (
      await req(
        'notification-preferences',
        'client',
        { reminders: true, chat: true },
        'https://foreign.example',
      )
    ).status,
    403,
  );
  assert.equal(
    (await req('notification-preferences', 'client', { reminders: false, chat: true })).status,
    200,
  );
  assert.equal((await req('notices', 'client')).data.preferences.reminders, 0);
  assert.equal(
    (
      await req('bookings/' + b.id + '/issue', 'other', {
        version: 1,
        kind: 'cancel',
        reason: 'other',
        details: 'Unauthorized cancellation attempt',
      })
    ).status,
    404,
  );
  assert.equal((await req('profiles/partner/block', 'client', { enabled: true })).status, 200);
  assert.equal((await req('blocked', 'client')).data.blocked[0].id, 'partner');
  assert.equal((await req('blocked', 'other')).data.blocked.length, 0);
  assert.equal(
    (
      await req('profiles/partner/report', 'client', {
        bookingId: b.id,
        category: 'unsafe',
        details: 'Please investigate safety around the handover area',
      })
    ).status,
    200,
  );
  let response = await req('bookings/' + b.id + '/issue', 'partner', {
    version: 1,
    kind: 'late',
    reason: 'travel',
    etaMinutes: 10,
    details: 'The entrance is congested. Will update again soon.',
  });
  assert.equal(response.status, 200);
  assert.equal(response.data.booking.status, 'accepted');
  assert.equal(response.data.operations.issues[0].eta_minutes, 10);
  response = await req('bookings/' + b.id + '/issue', 'client', {
    version: 2,
    kind: 'cancel',
    reason: 'venue',
    details: 'The venue has cancelled the event today',
  });
  assert.equal(response.status, 200);
  assert.equal(response.data.booking.status, 'disputed');
  assert.equal(response.data.booking.payment_status, 'not_collected');
});
