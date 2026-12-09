import test from 'node:test';
import assert from 'node:assert/strict';
import { AuthService } from '../server/auth.mjs';
import { ReportArchive } from '../server/report-archive.mjs';
import { reportPeriod, reportSnapshot, renderReport } from '../server/reports.mjs';
test('archived statements are owner scoped, immutable, retry-safe and revisions keep the original data', async (t) => {
  let now = Date.parse('2026-10-29T10:00:00+07:00');
  const a = new AuthService({
    database: ':memory:',
    secret: 'archive-test-secret-'.repeat(8),
    clock: () => now,
    mail: async () => {},
  });
  t.after(async () => {
    await a.dummy;
    a.close();
  });
  const archives = new ReportArchive(a),
    doc = reportSnapshot(
      reportPeriod({ month: 9 }, now),
      'Owner',
      'owner',
      [
        {
          id: 'b1',
          title: 'Original job',
          date: now,
          status: 'completed',
          gross: 10000,
          fee: 1500,
          projectedNet: 8500,
        },
      ],
      now,
    );
  const first = archives.save('user:owner', doc);
  assert.equal(first.archive.revision, 1);
  assert.equal(first.archive.stage, 'closed_projection');
  assert.equal(
    archives.save('user:owner', { ...doc, generatedAt: now + 10000 }).archive.id,
    first.archive.id,
  );
  assert.equal(archives.list('user:other').archives.length, 0);
  assert.throws(
    () => archives.get('user:other', first.archive.id),
    (e) => e.code === 'REPORT_NOT_FOUND',
  );
  const changed = structuredClone(doc);
  changed.rows[0].gross = 12000;
  changed.projected.gross = 12000;
  assert.throws(
    () => archives.save('user:owner', changed),
    (e) => e.code === 'REPORT_REVISION_REASON_REQUIRED',
  );
  now += 1000;
  const second = archives.save('user:owner', changed, 'Corrected agreed extension amount');
  assert.equal(second.archive.revision, 2);
  assert.equal(archives.get('user:owner', first.archive.id).projected.gross, 10000);
  assert.equal(archives.get('user:owner', second.archive.id).projected.gross, 12000);
  assert.notEqual(first.archive.hash, second.archive.hash);
  assert(renderReport(second).includes('ฉบับเก็บถาวร R2'));
  assert.throws(
    () => a.run("UPDATE report_archives SET reason='changed' WHERE id=?", first.archive.id),
    /immutable/,
  );
  assert.throws(
    () => a.run('DELETE FROM report_archives WHERE id=?', first.archive.id),
    /immutable/,
  );
});
test('an interim statement stays interim; closing the period creates a separate explicit revision', async (t) => {
  let now = Date.parse('2026-10-29T10:00:00+07:00');
  const a = new AuthService({
    database: ':memory:',
    secret: 'archive-test-secret-'.repeat(8),
    clock: () => now,
    mail: async () => {},
  });
  t.after(async () => {
    await a.dummy;
    a.close();
  });
  const archive = new ReportArchive(a),
    doc = reportSnapshot(reportPeriod({ month: 10 }, now), 'Demo', 'demo', [], now, true),
    first = archive.save('demo:browser-a', doc);
  assert.equal(first.archive.stage, 'interim_projection');
  now = Date.parse('2026-11-01T00:00:00+07:00');
  assert.throws(
    () => archive.save('demo:browser-a', doc),
    (e) => e.code === 'REPORT_REVISION_REASON_REQUIRED',
  );
  const closed = archive.save('demo:browser-a', doc, 'ปิดงวดตรวจสอบตามแผน');
  assert.equal(closed.archive.stage, 'closed_projection');
  assert.equal(first.archive.stage, 'interim_projection');
  assert.equal(archive.list('demo:browser-b').archives.length, 0);
});
