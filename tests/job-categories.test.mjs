import { categoryIds, jobCategories } from '../server/job-categories.mjs';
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

test('all real queue categories are valid in customer requests and partner availability', async (t) => {
  const f = await fixture(t);
  assert.equal(categoryIds.length, 11);
  assert.equal(new Set(categoryIds).size, 11);
  for (const [i, c] of jobCategories.entries()) {
    for (const lang of ['th', 'en', 'zh']) assert(c.name[lang]);
    assert(c.example.length > 10);
    const posted = f.market.create(i < 6 ? 'client' : 'other', f.post({ category: c.id })).post;
    assert.equal(posted.category, c.id);
    const slot = f.community.save('partner', {
      title: 'รับงาน ' + c.name.th,
      category: c.id,
      venue: 'Gate A',
      city: 'Bangkok',
      details: 'Only where queue handovers are explicitly allowed',
      startsAt: f.now() + 86400000,
      endsAt: f.now() + 90000000,
      amount: 45000,
    }).availability;
    assert.equal(slot.category, c.id);
  }
  fails(
    () => f.market.create('another', f.post({ category: 'unverified-new-category' })),
    'MARKET_INVALID',
  );
});
