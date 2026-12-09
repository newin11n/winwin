import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { AuthService } from '../server/auth.mjs';
import { LocationService } from '../server/location.mjs';

function fixture(t) {
  let now = 1800000000000;
  const auth = new AuthService({
    database: ':memory:',
    secret: 'loc-test-'.repeat(10),
    mail: async () => {},
    clock: () => now,
  });
  const locations = new LocationService(auth);
  for (const id of ['client', 'worker', 'stranger']) {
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
  auth.run(
    "INSERT INTO job_assignments VALUES('real-job','client','worker','accepted','not_departed')",
  );
  t.after(async () => {
    await auth.dummy;
    auth.close();
  });
  return {
    auth,
    locations,
    now: () => now,
    tick: (ms) => (now += ms),
    point: () => ({ latitude: 13.912, longitude: 100.548, accuracy: 15, capturedAt: now }),
  };
}
const denied = (fn, code) => assert.throws(fn, (e) => e.code === code);
test('acceptance does not start location; departure does not replace sharing consent', (t) => {
  const f = fixture(t),
    l = f.locations;
  assert(!l.read('client', 'real-job').sharing);
  denied(() => l.start('worker', 'real-job', { consent: true }), 'LOCATION_TRAVEL_REQUIRED');
  l.phase('worker', 'real-job', { phase: 'traveling' });
  assert(!l.read('client', 'real-job').sharing);
  denied(() => l.start('worker', 'real-job', {}), 'LOCATION_CONSENT_REQUIRED');
  l.start('worker', 'real-job', { consent: true });
  assert.equal(l.read('client', 'real-job').point, null);
  l.update('worker', 'real-job', f.point());
  assert.equal(l.read('client', 'real-job').point.latitude, 13.912);
});
test('only assigned worker writes and only the two participants read', (t) => {
  const f = fixture(t),
    l = f.locations;
  denied(() => l.read('stranger', 'real-job'), 'JOB_NOT_FOUND');
  denied(() => l.phase('client', 'real-job', { phase: 'arrived' }), 'WORKER_REQUIRED');
  l.phase('worker', 'real-job', { phase: 'traveling' });
  l.start('worker', 'real-job', { consent: true });
  denied(() => l.update('client', 'real-job', f.point()), 'WORKER_REQUIRED');
  denied(() => l.stop('client', 'real-job'), 'WORKER_REQUIRED');
  l.update('worker', 'real-job', f.point());
  l.stop('worker', 'real-job');
  assert(!l.read('client', 'real-job').sharing);
  assert.equal(l.read('client', 'real-job').point, null);
  denied(() => l.update('worker', 'real-job', f.point()), 'LOCATION_SHARING_OFF');
});
test('stale, replayed and invalid coordinates are not shown as current GPS', (t) => {
  const f = fixture(t),
    l = f.locations;
  l.phase('worker', 'real-job', { phase: 'arrived' });
  l.start('worker', 'real-job', { consent: true });
  denied(() => l.update('worker', 'real-job', { ...f.point(), latitude: 91 }), 'LOCATION_INVALID');
  denied(
    () => l.update('worker', 'real-job', { ...f.point(), capturedAt: f.now() + 60000 }),
    'LOCATION_INVALID',
  );
  l.update('worker', 'real-job', f.point());
  denied(() => l.update('worker', 'real-job', f.point()), 'LOCATION_INVALID');
  f.tick(120001);
  assert(l.read('client', 'real-job').stale);
  assert.equal(l.read('client', 'real-job').point, null);
  l.cleanup();
  assert.equal(f.auth.get('SELECT latitude FROM job_location_shares').latitude, null);
});
test('sharing expires, locks and logout remove access and precise stored coordinates', (t) => {
  const f = fixture(t),
    l = f.locations;
  l.phase('worker', 'real-job', { phase: 'traveling' });
  l.start('worker', 'real-job', { consent: true });
  l.update('worker', 'real-job', f.point());
  f.tick(1800001);
  l.cleanup();
  assert(!l.read('client', 'real-job').sharing);
  assert.equal(f.auth.get('SELECT count(*) n FROM job_location_shares').n, 0);
  l.start('worker', 'real-job', { consent: true });
  f.auth.run('UPDATE sessions SET locked=1 WHERE user_id=?', 'worker');
  assert(!l.read('client', 'real-job').sharing);
  f.auth.run('UPDATE sessions SET locked=0 WHERE user_id=?', 'worker');
  l.start('worker', 'real-job', { consent: true });
  f.auth.logout('worker');
  assert(!l.read('client', 'real-job').sharing);
});
test('completion and cancellation stop sharing; arrival is explicitly self-reported', (t) => {
  const f = fixture(t),
    l = f.locations;
  l.phase('worker', 'real-job', { phase: 'arrived' });
  assert(l.read('client', 'real-job').selfReported);
  l.start('worker', 'real-job', { consent: true });
  l.update('worker', 'real-job', f.point());
  f.auth.run("UPDATE job_assignments SET status='done'");
  l.cleanup();
  assert.equal(f.auth.get('SELECT count(*) n FROM job_location_shares').n, 0);
  denied(() => l.read('client', 'real-job'), 'LOCATION_JOB_INACTIVE');
});
test('menu hides on downward intent and reappears after five pixels up or at top', () => {
  const listeners = {},
    win = { addEventListener: (k, v) => (listeners[k] = v) },
    doc = { addEventListener() {} };
  vm.runInNewContext(
    readFileSync(new URL('../public/demo-experience.js', import.meta.url), 'utf8'),
    { window: win, document: doc },
  );
  const decide = win.WinwinExperience.helpers.scrollDecision;
  assert(decide({ delta: 20, y: 100 }).hidden);
  assert(!decide({ delta: -5, y: 95, hidden: true }).hidden);
  assert(!decide({ delta: 20, y: 10, hidden: true }).hidden);
  assert(
    win.WinwinExperience.helpers.distanceMeters(
      { latitude: 13.912, longitude: 100.548 },
      { latitude: 13.912, longitude: 100.548 },
    ) === 0,
  );
  for (const [key, row] of Object.entries(win.WinwinExperience.labels))
    assert.equal(row.length, 3, key);
  assert(!listeners.load?.toString().includes('getCurrentPosition'));
});
