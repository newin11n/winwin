import test from 'node:test';
import assert from 'node:assert/strict';
import { AuthService } from '../server/auth.mjs';
import { Providers } from '../server/providers.mjs';
import { TrustService } from '../server/trust.mjs';
import { WorkerService, normalizedName } from '../server/worker.mjs';
const fails = (fn, code) => assert.throws(fn, (e) => e.code === code);
const rejects = (fn, code) => assert.rejects(fn, (e) => e.code === code);
function fixture(t) {
  const now = Date.now(),
    auth = new AuthService({
      database: ':memory:',
      secret: 'worker-secret-'.repeat(8),
      mail: async () => {},
    }),
    p = new Providers(
      { WINWIN_STRIPE_SECRET_KEY: 'sk_live_fake', WINWIN_OMISE_SECRET_KEY: 'skey_live_fake' },
      'http://127.0.0.1:3000',
    ),
    trust = new TrustService(auth, p, { smsOutbox: async () => {} }),
    worker = new WorkerService(auth, p, trust);
  trust.worker = worker;
  for (const id of ['customer', 'partner']) {
    auth.run(
      'INSERT INTO users VALUES(?,?,?,?,?,?)',
      id,
      id + '@example.test',
      id,
      'disabled',
      'client',
      now,
    );
    auth.run(
      'INSERT INTO sessions(token_hash,user_id,created_at,expires_at,last_seen,reauth_at) VALUES(?,?,?,?,?,?)',
      auth.digest(id),
      id,
      now,
      now + 86400000,
      now,
      now,
    );
  }
  t.after(async () => {
    await auth.dummy;
    auth.close();
  });
  const phone = (id) => {
    auth.run(
      'INSERT OR REPLACE INTO account_details VALUES(?,?,1,?,1,0)',
      id,
      id + '@example.test',
      id === 'partner' ? '+66812345678' : '+66898765432',
    );
    auth.run('INSERT OR REPLACE INTO phone_proofs VALUES(?,1,?)', id, now);
  };
  const identity = (id = 'partner', first = 'สมชาย', last = 'ใจดี', live = true) => {
    const ref = 'vs_' + id;
    auth.run(
      'INSERT OR REPLACE INTO identity_checks VALUES(?,?,?,?,?,?,?,?,?)',
      'check_' + id,
      id,
      'stripe',
      ref,
      'verified',
      live ? 1 : 0,
      now,
      now,
      now,
    );
    trust.identityResult(id, {
      id: ref,
      type: 'document',
      metadata: { winwin_user_id: id },
      options: { document: { require_matching_selfie: true } },
      status: 'verified',
      livemode: live,
      verified_outputs: { first_name: first, last_name: last },
    });
  };
  let outcome = 'pending';
  const calls = [];
  p.recipient = async (path, body) => {
    calls.push({ path, body });
    const row = auth.get('SELECT * FROM worker_banks ORDER BY rowid DESC LIMIT 1'),
      data = worker.open(row.user_id, 'bank', row.details_box);
    return {
      id: 'recp_' + row.user_id,
      livemode: outcome !== 'test',
      deleted: false,
      type: 'individual',
      metadata: { winwin_user_id: row.user_id, winwin_application_id: row.application_id },
      verified: outcome !== 'pending',
      failure_code: outcome === 'mismatch' ? 'name_mismatch' : null,
      bank_account: {
        livemode: outcome !== 'test',
        name: outcome === 'mismatch' ? 'คนอื่น คนละคน' : data.accountName,
        bank_code: row.bank_code,
        last_digits: row.last_digits,
      },
    };
  };
  return { auth, p, trust, worker, phone, identity, calls, setOutcome: (v) => (outcome = v) };
}
const details = {
  bankCode: 'kbank',
  accountName: 'สมชาย ใจดี',
  accountNumber: '0000001234',
  consent: true,
};
const profile = {
  areas: ['กรุงเทพฯ', 'นนทบุรี'],
  categories: ['คอนเสิร์ต', 'ฟุตบอล'],
  languages: ['th', 'en'],
  bio: 'รับต่อคิวและอัปเดตสถานะทุกสามสิบนาที',
  experience: 2,
  rulesAccepted: true,
};
test('all roles must verify phone, including after email or social sign-in', (t) => {
  const f = fixture(t);
  for (const id of ['customer', 'partner']) {
    fails(() => f.worker.requirePhone(id), 'PHONE_REQUIRED');
    fails(() => f.worker.mode(id, { mode: 'client' }), 'PHONE_REQUIRED');
  }
  f.phone('customer');
  assert(f.worker.requirePhone('customer'));
  assert.equal(f.worker.mode('customer', { mode: 'client' }).mode, 'client');
  f.auth.production = true;
  f.auth.run('UPDATE phone_proofs SET live=0');
  fails(() => f.worker.requirePhone('customer'), 'PHONE_REQUIRED');
});
test('bank requires a provider-verified name; display name and typed booleans cannot approve it', async (t) => {
  const f = fixture(t);
  await rejects(() => f.worker.bankSubmit('partner', details), 'PHONE_REQUIRED');
  f.phone('partner');
  await rejects(() => f.worker.bankSubmit('partner', details), 'VERIFIED_NAME_REQUIRED');
  f.identity();
  await rejects(
    () =>
      f.worker.bankSubmit('partner', { ...details, accountName: 'คนอื่น คนละคน', verified: true }),
    'BANK_NAME_MISMATCH',
  );
  const result = await f.worker.bankSubmit('partner', { ...details, verified: true, live: true });
  assert.equal(result.bank.status, 'pending');
  assert(!result.bank.verified);
  assert(!result.workEligible);
  const row = JSON.stringify(f.auth.get('SELECT * FROM worker_banks'));
  assert(!row.includes(details.accountNumber));
  assert(!row.includes(details.accountName));
  const audit = JSON.stringify(f.auth.db.prepare('SELECT * FROM audit').all());
  assert(!audit.includes(details.accountNumber));
  assert(!audit.includes(details.accountName));
});
test('identity, live bank check and profile all gate worker mode; the account ID stays the same', async (t) => {
  const f = fixture(t);
  f.phone('partner');
  f.identity();
  await f.worker.bankSubmit('partner', details);
  fails(() => f.worker.mode('partner', { mode: 'worker' }), 'WORKER_ONBOARDING_REQUIRED');
  f.setOutcome('verified');
  let status = await f.worker.bankRefresh('partner');
  assert(status.bank.verified);
  assert(!status.workEligible);
  status = f.worker.saveProfile('partner', profile);
  assert(status.workEligible);
  assert.equal(f.worker.mode('partner', { mode: 'worker' }).mode, 'worker');
  assert.equal(f.auth.me('partner').user.id, 'partner');
  assert.equal(f.worker.mode('partner', { mode: 'client' }).mode, 'client');
  assert.equal(f.auth.me('partner').user.id, 'partner');
  assert(!f.calls.some((c) => c.path.includes('/verify') || c.path.includes('/transfers')));
});
test('test-mode or mismatched bank verification never enables work', async (t) => {
  const f = fixture(t);
  f.phone('partner');
  f.identity();
  f.setOutcome('test');
  let s = await f.worker.bankSubmit('partner', details);
  assert.equal(s.bank.status, 'test_verified');
  assert(!s.bank.verified);
  f.setOutcome('mismatch');
  s = await f.worker.bankRefresh('partner');
  assert.equal(s.bank.status, 'rejected');
  assert(!s.workEligible);
});
test('bank changes and changed legal identity revoke worker eligibility immediately', async (t) => {
  const f = fixture(t);
  f.phone('partner');
  f.identity();
  f.setOutcome('verified');
  await f.worker.bankSubmit('partner', details);
  f.worker.saveProfile('partner', profile);
  f.worker.mode('partner', { mode: 'worker' });
  f.setOutcome('pending');
  let s = await f.worker.bankSubmit('partner', { ...details, accountNumber: '0000005678' });
  assert(!s.workEligible);
  assert.equal(s.mode, 'client');
  f.setOutcome('verified');
  await f.worker.bankRefresh('partner');
  assert(f.worker.status('partner').workEligible);
  f.identity('partner', 'สมหญิง', 'ใจดี');
  assert(!f.worker.status('partner').bank.verified);
  await rejects(() => f.worker.bankRefresh('partner'), 'BANK_RECHECK_REQUIRED');
});
test('encrypted records are bound to the user; another user cannot link an existing bank account', async (t) => {
  const f = fixture(t);
  f.phone('partner');
  f.phone('customer');
  f.identity('partner');
  f.identity('customer');
  await f.worker.bankSubmit('partner', details);
  const row = f.auth.get('SELECT * FROM worker_banks WHERE user_id=?', 'partner');
  assert.throws(() => f.worker.open('customer', 'bank', row.details_box));
  await rejects(() => f.worker.bankSubmit('customer', details), 'BANK_ALREADY_LINKED');
  assert.equal(normalizedName('นาย สมชาย   ใจดี'), normalizedName('สมชาย ใจดี'));
  assert.notEqual(normalizedName('John Smith'), normalizedName('Jon Smith'));
});
test('missing bank provider saves pending data, never auto-approves or exposes full account numbers', async (t) => {
  const f = fixture(t);
  f.phone('partner');
  f.identity();
  delete f.p.env.WINWIN_OMISE_SECRET_KEY;
  const s = await f.worker.bankSubmit('partner', details);
  assert.equal(s.bank.providerMode, 'unavailable');
  assert.equal(s.bank.status, 'pending');
  assert.equal(s.bank.lastDigits, '1234');
  assert(!JSON.stringify(s).includes(details.accountNumber));
  assert.equal(f.calls.length, 0);
});

test('a verified phone alone cannot unlock service or worker mode without email', (t) => {
  const f = fixture(t);
  f.phone('customer');
  f.auth.run('UPDATE account_details SET email_verified=0 WHERE user_id=?', 'customer');
  fails(() => f.worker.requirePhone('customer'), 'EMAIL_REQUIRED');
  assert.equal(f.worker.status('customer').checklist.email, false);
  assert(!f.worker.status('customer').workEligible);
});
