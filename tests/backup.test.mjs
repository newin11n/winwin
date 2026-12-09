import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { mkdtemp, mkdir, writeFile, readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createBackup, restoreBackup } from '../scripts/backup.mjs';
test('encrypted backup restores SQLite blobs and secret, rejects tampering and never overwrites existing data', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'ww-restore-test-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const source = join(root, 'source'),
    file = join(root, 'snapshot.wwbackup'),
    target = join(root, 'restored'),
    password = 'test-only-backup-password-123';
  await mkdir(source);
  const db = new DatabaseSync(join(source, 'winwin.sqlite'));
  db.exec(
    "PRAGMA journal_mode=WAL; CREATE TABLE evidence(id INTEGER PRIMARY KEY, image BLOB); CREATE TABLE sessions(id TEXT); INSERT INTO sessions VALUES('old-session')",
  );
  db.prepare('INSERT INTO evidence VALUES(?,?)').run(1, Buffer.from('sample-private-evidence'));
  await writeFile(join(source, 'dev-secret'), 'sample-test-key');
  await createBackup(source, file, password);
  db.close();
  const bytes = await readFile(file);
  assert(!bytes.includes(Buffer.from('sample-private-evidence')));
  await restoreBackup(file, target, password);
  const restored = new DatabaseSync(join(target, 'winwin.sqlite'));
  assert.equal(
    Buffer.from(restored.prepare('SELECT image FROM evidence').get().image).toString(),
    'sample-private-evidence',
  );
  assert.equal(restored.prepare('SELECT count(*) n FROM sessions').get().n, 0);
  restored.close();
  assert.equal(await readFile(join(target, 'dev-secret'), 'utf8'), 'sample-test-key');
  await assert.rejects(restoreBackup(file, target, password), /EEXIST/);
  await assert.rejects(createBackup(source, file, password), /EEXIST/);
  await assert.rejects(restoreBackup(file, join(root, 'wrong'), 'wrong-password-long-enough'));
  bytes[bytes.length - 1] ^= 1;
  const tampered = join(root, 'tampered');
  await writeFile(tampered, bytes);
  await assert.rejects(restoreBackup(tampered, join(root, 'corrupt'), password));
});
