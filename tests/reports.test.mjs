import test from 'node:test';
import assert from 'node:assert/strict';
import {
  reportPeriod,
  reportSnapshot,
  renderReport,
  reportCSV,
  ReportService,
} from '../server/reports.mjs';
const now = Date.parse('2026-10-29T01:00:00+07:00');
test('report periods use Bangkok calendar boundaries and reject invalid selectors', () => {
  const p = reportPeriod({ year: '2026', month: '12' }, now);
  assert.equal(p.start, Date.parse('2026-12-01T00:00:00+07:00'));
  assert.equal(p.end, Date.parse('2027-01-01T00:00:00+07:00'));
  const y = reportPeriod({ year: '2025' }, now);
  assert.equal(y.end - y.start, 365 * 86400000);
  for (const q of [
    { year: '2569' },
    { year: '2027' },
    { month: '13' },
    { month: 'NaN' },
    { role: 'admin' },
  ])
    assert.throws(
      () => reportPeriod(q, now),
      (e) => e.code === 'REPORT_INVALID',
    );
});
test('reports separate agreements from receipts, exclude cancelled totals and neutralize CSV formulas', () => {
  const p = reportPeriod({}, now),
    d = reportSnapshot(
      p,
      '<script>',
      'user',
      [
        {
          id: 'a',
          title: '=HYPERLINK("bad")',
          date: now,
          status: 'completed',
          gross: 120000,
          fee: 18000,
          projectedNet: 102000,
        },
        {
          id: 'b',
          title: 'cancel',
          date: now,
          status: 'cancelled',
          gross: 50000,
          fee: 7500,
          projectedNet: 42500,
        },
      ],
      now,
    );
  assert.equal(d.actual.gross, null);
  assert.equal(d.actual.withholding, null);
  assert.equal(d.certificate50Tawi.available, false);
  assert.deepEqual(d.projected, { gross: 120000, fee: 18000, net: 102000, count: 1 });
  const html = renderReport(d);
  assert(!html.includes('<script>'));
  assert(html.includes('&lt;script&gt;'));
  assert(html.includes('ยังไม่ใช่หลักฐานรับเงินจริง'));
  assert(reportCSV(d).includes("'=HYPERLINK"));
  const customer = { ...d, period: { ...p, role: 'customer' } };
  assert(!reportCSV(customer).includes('180.00'));
  assert(!renderReport(customer).includes('ค่าบริการตามแผน</th>'));
});
test('report service scopes every query to signed-in owner and includes all agreement rows without a 500-row cap', () => {
  let sql, args;
  const a = {
    clock: () => now,
    session: (raw) => {
      assert.equal(raw, 'owner-session');
      return { user_id: 'owner' };
    },
    get: () => ({ name: 'Owner' }),
    db: {
      prepare: (q) => {
        sql = q;
        return {
          all: (...v) => {
            args = v;
            return Array.from({ length: 501 }, (_, i) => ({
              id: String(i),
              title: 'job',
              starts_at: now,
              updated_at: now,
              status: 'completed',
              amount: 10000,
            }));
          },
        };
      },
    },
  };
  const service = new ReportService(a, {
      time: {
        aggregateFees: () => ({ gross: 11000, feeGross: 1650, workerBeforeWithholding: 9350 }),
      },
    }),
    d = service.build('owner-session', { year: '2026', role: 'worker' });
  assert(sql.includes('b.worker_id=?'));
  assert.equal(args[0], 'owner');
  assert.equal(d.rows.length, 501);
  assert.equal(d.projected.gross, 5511000);
  assert.equal(d.actual.net, null);
  service.build('owner-session', { role: 'customer' });
  assert(sql.includes('b.customer_id=?'));
});

test('HTTP reports require owner login and protect exports; sample reports remain clearly marked', async (t) => {
  const { createApp } = await import('../server/main.mjs'),
    { mkdtemp, rm } = await import('node:fs/promises'),
    { tmpdir } = await import('node:os'),
    { join } = await import('node:path');
  const dir = await mkdtemp(join(tmpdir(), 'ww-reports-'));
  const app = await createApp({
    env: { WINWIN_DATA: dir, WINWIN_ORIGIN: 'http://127.0.0.1:3000' },
    database: join(dir, 'test.sqlite'),
    clock: () => now,
    mail: async () => {},
  });
  t.after(async () => {
    if (app.server.listening) await new Promise((r) => app.server.close(r));
    else app.auth.close();
    await app.auth.dummy;
    await rm(dir, { recursive: true, force: true });
  });
  for (const u of ['owner', 'other']) {
    app.auth.run(
      'INSERT INTO users VALUES(?,?,?,?,?,?)',
      u,
      u + '@example.test',
      u,
      'disabled',
      'client',
      now,
    );
    app.auth.run(
      'INSERT INTO sessions(token_hash,user_id,created_at,expires_at,last_seen,reauth_at) VALUES(?,?,?,?,?,?)',
      app.auth.digest(u),
      u,
      now,
      now + 86400000,
      now,
      now,
    );
  }
  await new Promise((r) => app.server.listen(0, '127.0.0.1', r));
  const port = app.server.address().port,
    { request } = await import('node:http');
  const get = (path, cookie = '') =>
    new Promise((resolve, reject) => {
      const q = request(
        {
          hostname: '127.0.0.1',
          port,
          path,
          headers: { Host: '127.0.0.1:3000', Cookie: cookie ? 'winwin_dev=' + cookie : '' },
        },
        (r) => {
          let body = '';
          r.on('data', (v) => (body += v));
          r.on('end', () => resolve({ status: r.statusCode, headers: r.headers, body }));
        },
      );
      q.on('error', reject);
      q.end();
    });
  for (const format of ['', '&format=csv', '&format=html'])
    assert.equal((await get('/api/reports?year=2026' + format)).status, 401);
  const real = await get('/api/reports?year=2026', 'owner');
  assert.equal(real.status, 200);
  assert.equal(JSON.parse(real.body).name, 'owner');
  assert.equal(real.headers['cache-control'], 'no-store');
  const csv = await get('/api/reports?year=2026&format=csv', 'other');
  assert.equal(csv.status, 200);
  assert(csv.headers['content-disposition'].startsWith('attachment;'));
  assert(csv.body.includes('other'));
  assert(!csv.body.includes('owner'));
  assert.equal((await get('/api/reports?role=admin', 'owner')).status, 400);
  const demo = await get('/api/demo/reports?year=2026');
  assert.equal(demo.status, 200);
  assert.equal(JSON.parse(demo.body).demo, true);
  const post = (path, actor, body, origin = 'http://127.0.0.1:3000') =>
    new Promise((resolve, reject) => {
      const q = request(
        {
          hostname: '127.0.0.1',
          port,
          path,
          method: 'POST',
          headers: {
            Host: '127.0.0.1:3000',
            Cookie: 'winwin_dev=' + actor,
            Origin: origin,
            'Content-Type': 'application/json',
            'X-Winwin-Request': '1',
          },
        },
        (r) => {
          let text = '';
          r.on('data', (v) => (text += v));
          r.on('end', () => resolve({ status: r.statusCode, data: JSON.parse(text) }));
        },
      );
      q.on('error', reject);
      q.end(JSON.stringify(body));
    });
  const saved = await post('/api/reports/archive', 'owner', { query: { year: 2026 } });
  assert.equal(saved.status, 200);
  const archiveId = saved.data.archive.id;
  assert.equal((await get('/api/reports/archive/' + archiveId, 'other')).status, 404);
  assert.equal((await get('/api/reports/archive/' + archiveId)).status, 401);
  const same = await post('/api/reports/archive', 'owner', { query: { year: 2026 } });
  assert.equal(same.data.archive.id, archiveId);
  assert.equal(
    (
      await post(
        '/api/reports/archive',
        'owner',
        { query: { year: 2026 } },
        'https://foreign.example',
      )
    ).status,
    403,
  );
  app.auth.run("UPDATE users SET name='Updated owner' WHERE id='owner'");
  assert.equal(
    (await post('/api/reports/archive', 'owner', { query: { year: 2026 } })).status,
    409,
  );
  const revised = await post('/api/reports/archive', 'owner', {
    query: { year: 2026 },
    reason: 'แก้ไขชื่อเจ้าของบัญชีให้ถูกต้อง',
  });
  assert.equal(revised.data.archive.revision, 2);
  const previous = await get('/api/reports/archive/' + archiveId + '?format=csv', 'owner');
  assert(previous.body.includes('owner'));
  assert(!previous.body.includes('Updated owner'));
  assert.equal(JSON.parse((await get('/api/reports/archive', 'other')).body).archives.length, 0);
  const html = await get('/api/demo/reports?year=2026&format=html');
  assert.equal(html.status, 200);
  assert(html.body.includes('ข้อมูลสมมติ'));
});

test('weekly report boundaries are Monday to Sunday in Bangkok, including cross-year weeks', () => {
  const p = reportPeriod({ week: '2025-12-29' }, now);
  assert.equal(p.kind, 'week');
  assert.equal(p.start, Date.parse('2025-12-29T00:00:00+07:00'));
  assert.equal(p.end, Date.parse('2026-01-05T00:00:00+07:00'));
  for (const week of ['2026-10-27', '2026-02-30', 'nonsense', '2027-01-04'])
    assert.throws(
      () => reportPeriod({ week }, now),
      (e) => e.code === 'REPORT_INVALID',
    );
  assert.throws(() => reportPeriod({ week: '2026-10-26', month: '10' }, now));
  const doc = reportSnapshot(p, 'Worker', 'worker', [], now);
  assert(doc.number.includes('-W-2025-12-29'));
  assert(renderReport(doc).includes('สรุปรายรับประจำสัปดาห์'));
});
test('worker report selects projected payout dates rather than job dates and totals reconcile across periods', () => {
  const rows = [
    {
      id: 'oct',
      title: 'Job in October, proposed pay November',
      starts_at: Date.parse('2026-10-30T12:00:00+07:00'),
      updated_at: Date.parse('2026-10-30T13:00:00+07:00'),
      status: 'completed',
      amount: 10000,
    },
    {
      id: 'dec',
      title: 'Job in December, proposed pay January',
      starts_at: Date.parse('2025-12-31T12:00:00+07:00'),
      updated_at: Date.parse('2025-12-31T13:00:00+07:00'),
      status: 'completed',
      amount: 10000,
    },
  ];
  const a = {
      clock: () => now,
      session: () => ({ user_id: 'worker' }),
      get: () => ({ name: 'Worker' }),
      db: { prepare: () => ({ all: () => rows }) },
    },
    service = new ReportService(a, {
      time: {
        aggregateFees: () => ({ gross: 10000, feeGross: 1500, workerBeforeWithholding: 8500 }),
      },
    });
  assert.equal(service.build('s', { year: 2026, month: 10 }).rows.length, 0);
  const month = service.build('s', { year: 2026, month: 11 }),
    week = service.build('s', { week: '2026-11-02' }),
    year = service.build('s', { year: 2026 });
  assert.equal(month.rows[0].date, Date.parse('2026-11-04T00:00:00+07:00'));
  assert.equal(week.projected.net, month.projected.net);
  assert.equal(year.projected.net, 17000);
});
