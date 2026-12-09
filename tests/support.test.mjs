import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import vm from 'node:vm';
import { request as httpRequest } from 'node:http';
import { createApp } from '../server/main.mjs';
import { DemoSupport } from '../server/demo-support.mjs';
const fails = (fn, code) => assert.throws(fn, (e) => e.code === code);
test('demo support preserves its seed across polls and isolates conversations by browser token', async (t) => {
  const f = await fixture(t),
    demo = new DemoSupport(f.auth);
  const first = demo.run('demo-a', 'GET', 'DEMO-T001', {}, false);
  f.tick(10000);
  assert.deepEqual(demo.run('demo-a', 'GET', 'DEMO-T001', {}, false), first);
  const body = { text: 'Demo customer needs assistance.', nonce: 'demo-message-12345678' };
  demo.run('demo-a', 'POST', 'DEMO-T001', body, false);
  demo.run('demo-a', 'POST', 'DEMO-T001', body, false);
  demo.run(
    'demo-a',
    'POST',
    'DEMO-T001',
    { text: 'Demo staff reply.', nonce: 'demo-reply-12345678' },
    true,
  );
  assert.equal(demo.run('demo-a', 'GET', 'DEMO-T001', {}, false).messages.length, 4);
  assert.equal(demo.run('demo-b', 'GET', 'DEMO-T001', {}, false).messages.length, 2);
});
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
test('support conversations are owner-scoped, public replies never expose internal staff notes', async (t) => {
  const f = await fixture(t);
  f.auth.run("INSERT INTO admin_roles VALUES('another','staff',?)", f.now());
  const ticket = f.admin.createTicket('client', {
    subject: 'Cannot find the meeting point',
    details: 'There are several entrances. Please help clarify the agreed gate.',
  });
  f.auth.run("UPDATE support_tickets SET staff_note='INTERNAL ONLY 99999' WHERE id=?", ticket.id);
  fails(() => f.supportService.thread('other', ticket.id), 'SUPPORT_NOT_FOUND');
  fails(() => f.supportService.thread('client', ticket.id, true), 'ADMIN_FORBIDDEN');
  f.supportService.send('client', ticket.id, {
    text: 'I am standing beside Gate A.',
    nonce: 'c'.repeat(20),
  });
  f.supportService.send(
    'another',
    ticket.id,
    {
      text: 'Please stay at the agreed gate. We are reviewing the details.',
      nonce: 's'.repeat(20),
    },
    true,
  );
  const data = f.supportService.thread('client', ticket.id);
  assert.equal(data.messages.length, 2);
  assert.equal(data.messages[1].sender, 'staff');
  assert(!JSON.stringify(data).includes('INTERNAL ONLY'));
  assert(!JSON.stringify(data).includes('another'));
  assert.equal(data.ticket.status, 'in_progress');
  assert.equal(f.supportService.list('other').tickets.length, 0);
  assert.equal(
    f.market.notices('client').notices.filter((n) => n.kind === 'support_reply').length,
    1,
  );
});
test('support messages are idempotent, read positions are scoped, and resolved cases need explicit reopening', async (t) => {
  const f = await fixture(t);
  f.auth.run("INSERT INTO admin_roles VALUES('another','staff',?)", f.now());
  const ticket = f.admin.createTicket('client', {
    subject: 'Account assistance request',
    details: 'Please help check my profile information.',
  });
  let r = f.supportService.send(
    'another',
    ticket.id,
    { text: 'Please describe the part that needs correction.', nonce: 's'.repeat(20) },
    true,
  );
  assert.equal(
    f.supportService.send(
      'another',
      ticket.id,
      { text: 'A repeated retry must not duplicate the reply.', nonce: 's'.repeat(20) },
      true,
    ).id,
    r.id,
  );
  assert.equal(f.supportService.list('client').tickets[0].unread, 1);
  f.supportService.read('client', ticket.id, { lastId: r.id });
  assert.equal(f.supportService.list('client').tickets[0].unread, 0);
  fails(() => f.supportService.read('other', ticket.id, { lastId: r.id }), 'SUPPORT_NOT_FOUND');
  f.admin.ticket('another', ticket.id, {
    status: 'resolved',
    note: 'Internal administrative note only',
  });
  fails(
    () =>
      f.supportService.send('client', ticket.id, {
        text: 'I have one more question.',
        nonce: 'q'.repeat(20),
      }),
    'SUPPORT_RESOLVED',
  );
  f.supportService.send('client', ticket.id, {
    text: 'I have one more question.',
    nonce: 'q'.repeat(20),
    reopen: true,
  });
  assert.equal(f.supportService.thread('client', ticket.id).ticket.status, 'open');
});
test('unverified signed-in accounts can ask for account help but cannot bypass booking gates or admin access', async (t) => {
  const f = await fixture(t);
  f.auth.run("UPDATE account_details SET phone_verified=0,email_verified=0 WHERE user_id='other'");
  const ticket = f.admin.createTicket('other', {
    subject: 'OTP is not arriving',
    details: 'I cannot finish verifying my contact information.',
  });
  assert.equal(f.supportService.list('other').tickets[0].id, ticket.id);
  f.supportService.send('other', ticket.id, {
    text: 'Please help me check the verification step.',
    nonce: 'u'.repeat(20),
  });
  fails(
    () =>
      f.admin.createTicket('other', {
        subject: 'Booking check request',
        details: 'Please check someone else’s booking',
        bookingId: assigned(f).booking.id,
      }),
    'PHONE_REQUIRED',
  );
  fails(
    () =>
      f.supportService.send(
        'other',
        ticket.id,
        { text: 'Trying to impersonate staff', nonce: 'f'.repeat(20) },
        true,
      ),
    'PHONE_REQUIRED',
  );
});
test('support HTTP routes enforce auth, CSRF, ownership and preserve a real two-way reply', async (t) => {
  const f = await fixture(t);
  f.auth.run("INSERT INTO admin_roles VALUES('another','staff',?)", f.now());
  await new Promise((r) => f.server.listen(0, '127.0.0.1', r));
  const port = f.server.address().port;
  const req = (path, actor, body, origin = 'http://127.0.0.1:3000') =>
    new Promise((resolve, reject) => {
      const q = httpRequest(
        {
          hostname: '127.0.0.1',
          port,
          path: '/api/' + path,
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
  assert.equal((await req('support', null)).status, 401);
  const created = await req('support', 'client', {
      subject: 'Need help with a queue',
      details: 'Please help check the meeting entrance for this queue.',
    }),
    id = created.data.id;
  assert.equal(created.status, 200);
  assert.equal((await req('support/' + id, 'other')).status, 404);
  assert.equal((await req('admin/support/' + id, 'client')).status, 403);
  assert.equal(
    (
      await req(
        'support/' + id,
        'client',
        { text: 'Test message', nonce: 'x'.repeat(20) },
        'https://foreign.example',
      )
    ).status,
    403,
  );
  assert.equal(
    (
      await req('support/' + id, 'client', {
        text: 'I am at the agreed entrance.',
        nonce: 'c'.repeat(20),
      })
    ).status,
    200,
  );
  assert.equal(
    (
      await req('admin/support/' + id, 'another', {
        text: 'We have received the issue and will check the booking.',
        nonce: 's'.repeat(20),
      })
    ).status,
    200,
  );
  const thread = (await req('support/' + id, 'client')).data;
  assert.equal(thread.messages.length, 2);
  assert.equal(thread.messages[1].sender, 'staff');
  assert.equal(
    (await req('support/' + id + '/read', 'client', { lastId: thread.messages[1].id })).status,
    200,
  );
});

test('refund review requires super admin, bounds proposals and records both parties without moving money', async (t) => {
  const f = await fixture(t),
    b = assigned(f).booking;
  f.auth.run("UPDATE market_bookings SET status='disputed' WHERE id=?", b.id);
  f.auth.run("INSERT INTO admin_roles VALUES('another','super',?)", f.now());
  f.auth.run("INSERT INTO admin_roles VALUES('other','staff',?)", f.now());
  fails(() => f.refundReview.context('other', b.id, true), 'ADMIN_FORBIDDEN');
  fails(() => f.refundReview.context('other', b.id), 'ADMIN_FORBIDDEN');
  const admin = f.refundReview.context('another', b.id, true, true),
    customer = f.refundReview.context('client', b.id),
    worker = f.refundReview.context('partner', b.id);
  fails(
    () =>
      f.refundReview.act(customer, b.id, {
        action: 'propose',
        version: 0,
        refund: 1000,
        reason: 'User must not propose admin amounts',
      }),
    'ADMIN_FORBIDDEN',
  );
  fails(
    () =>
      f.refundReview.act(admin, b.id, {
        action: 'propose',
        version: 0,
        refund: 999999,
        reason: 'Invalid amount beyond agreement',
      }),
    'REFUND_INVALID',
  );
  let d = f.refundReview.act(admin, b.id, {
    action: 'propose',
    version: 0,
    refund: 35000,
    reason: 'Full refund proposed after reviewing queue evidence',
  });
  assert.equal(d.current.workerBeforeWithholding, 0);
  assert.equal(d.current.remainingFee, 0);
  d = f.refundReview.act(customer, b.id, {
    action: 'respond',
    version: 1,
    accept: true,
    reason: 'I agree with this proposed full refund',
  });
  fails(
    () =>
      f.refundReview.act(worker, b.id, {
        action: 'respond',
        version: 1,
        accept: true,
        reason: 'Stale response must be rejected',
      }),
    'REFUND_CHANGED',
  );
  d = f.refundReview.act(worker, b.id, {
    action: 'respond',
    version: 2,
    accept: true,
    reason: 'I also agree with this proposed refund',
  });
  assert.equal(d.current.status, 'agreed_pending_verification');
  assert.equal(d.refundExecuted, false);
  assert.equal(d.history.length, 3);
  assert.equal(
    f.auth.get('SELECT payment_status FROM market_bookings WHERE id=?', b.id).payment_status,
    'not_collected',
  );
  assert.equal(
    f.auth.get('SELECT status FROM market_bookings WHERE id=?', b.id).status,
    'disputed',
  );
  d = f.refundReview.act(admin, b.id, {
    action: 'propose',
    version: 3,
    refund: 10000,
    reason: 'Revised proposal for further examination',
  });
  d = f.refundReview.act(worker, b.id, {
    action: 'respond',
    version: 4,
    accept: false,
    reason: 'I disagree and request evidence review',
  });
  assert.equal(d.current.status, 'contested');
});

test('refund HTTP endpoints reject staff, non-participants, role spoofing and cross-origin changes', async (t) => {
  const f = await fixture(t),
    b = assigned(f).booking;
  f.auth.run("UPDATE market_bookings SET status='disputed' WHERE id=?", b.id);
  f.auth.run("INSERT INTO admin_roles VALUES('another','super',?)", f.now());
  f.auth.run("INSERT INTO admin_roles VALUES('other','staff',?)", f.now());
  await new Promise((r) => f.server.listen(0, '127.0.0.1', r));
  const port = f.server.address().port;
  const req = (path, actor, body, origin = 'http://127.0.0.1:3000') =>
    new Promise((resolve, reject) => {
      const q = httpRequest(
        {
          hostname: '127.0.0.1',
          port,
          path,
          method: body ? 'POST' : 'GET',
          headers: {
            Host: '127.0.0.1:3000',
            Cookie: 'winwin_dev=' + actor,
            Origin: origin,
            'Content-Type': 'application/json',
            'X-Winwin-Request': '1',
          },
        },
        (r) => {
          let v = '';
          r.on('data', (x) => (v += x));
          r.on('end', () => resolve({ status: r.statusCode, data: JSON.parse(v) }));
        },
      );
      q.on('error', reject);
      q.end(body ? JSON.stringify(body) : undefined);
    });
  const path = '/api/admin/cases/' + b.id,
    body = {
      action: 'propose',
      version: 0,
      refund: 10000,
      reason: 'Evidence review proposes this partial refund',
    };
  assert.equal((await req(path, 'other')).status, 403);
  assert.equal((await req(path, 'client')).status, 403);
  assert.equal((await req('/api/cases/' + b.id + '?role=super', 'client', body)).status, 403);
  assert.equal((await req(path, 'another', body, 'https://foreign.example')).status, 403);
  const proposed = await req(path, 'another', body);
  assert.equal(proposed.status, 200);
  assert.equal((await req('/api/cases/' + b.id, 'client')).data.current.refund, 10000);
  assert.equal(
    f.auth.get("SELECT count(*) n FROM admin_events WHERE action='refund_review_propose'").n,
    1,
  );
});
