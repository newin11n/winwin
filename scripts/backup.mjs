import { DatabaseSync, backup } from 'node:sqlite';
import { mkdtemp, readFile, writeFile, mkdir, rm, chmod } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve, join } from 'node:path';
import { createCipheriv, createDecipheriv, randomBytes, scryptSync, createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
const hash = (b) => createHash('sha256').update(b).digest('hex');
function key(password, salt) {
  if (typeof password !== 'string' || password.length < 16)
    throw Error('Set WINWIN_BACKUP_PASSWORD with at least 16 characters');
  return scryptSync(password, salt, 32);
}
export async function createBackup(source, file, password) {
  const temp = await mkdtemp(join(tmpdir(), 'ww-backup-'));
  try {
    const db = new DatabaseSync(join(source, 'winwin.sqlite'), { readOnly: true });
    try {
      await backup(db, join(temp, 'winwin.sqlite'));
    } finally {
      db.close();
    }
    const bytes = await readFile(join(temp, 'winwin.sqlite'));
    let secret = null;
    try {
      secret = (await readFile(join(source, 'dev-secret'))).toString('base64');
    } catch (e) {
      if (e.code !== 'ENOENT') throw e;
    }
    const payload = Buffer.from(
      JSON.stringify({
        version: 1,
        createdAt: Date.now(),
        database: bytes.toString('base64'),
        sha256: hash(bytes),
        devSecret: secret,
        requiresExternalSecret: !secret,
      }),
    );
    const salt = randomBytes(16),
      iv = randomBytes(12),
      cipher = createCipheriv('aes-256-gcm', key(password, salt), iv),
      encrypted = Buffer.concat([cipher.update(payload), cipher.final()]);
    await writeFile(
      file,
      Buffer.concat([Buffer.from('WWBACK01'), salt, iv, cipher.getAuthTag(), encrypted]),
      { flag: 'wx', mode: 0o600 },
    );
    return { file, sha256: hash(bytes), requiresExternalSecret: !secret };
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
}
export async function restoreBackup(file, destination, password) {
  const bytes = await readFile(file);
  if (bytes.length < 53 || bytes.subarray(0, 8).toString() !== 'WWBACK01')
    throw Error('Unsupported backup');
  const decipher = createDecipheriv(
    'aes-256-gcm',
    key(password, bytes.subarray(8, 24)),
    bytes.subarray(24, 36),
  );
  decipher.setAuthTag(bytes.subarray(36, 52));
  const p = JSON.parse(
    Buffer.concat([decipher.update(bytes.subarray(52)), decipher.final()]).toString(),
  );
  const data = Buffer.from(p.database, 'base64');
  if (p.version !== 1 || hash(data) !== p.sha256) throw Error('Backup integrity mismatch');
  await mkdir(destination, { mode: 0o700 });
  try {
    await writeFile(join(destination, 'winwin.sqlite'), data, { flag: 'wx', mode: 0o600 });
    if (p.devSecret)
      await writeFile(join(destination, 'dev-secret'), Buffer.from(p.devSecret, 'base64'), {
        flag: 'wx',
        mode: 0o600,
      });
    const db = new DatabaseSync(join(destination, 'winwin.sqlite'));
    try {
      if (
        db.prepare('PRAGMA integrity_check').get().integrity_check !== 'ok' ||
        db.prepare('PRAGMA foreign_key_check').all().length
      )
        throw Error('Restored database integrity failed');
      for (const table of [
        'sessions',
        'challenges',
        'reset_grants',
        'oauth_flows',
        'phone_challenges',
        'email_links',
        'job_location_shares',
      ])
        if (db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(table))
          db.exec('DELETE FROM ' + table);
    } finally {
      db.close();
    }
    await chmod(destination, 0o700);
    return {
      destination,
      sourceSha256: p.sha256,
      restoredSha256: hash(await readFile(join(destination, 'winwin.sqlite'))),
      sessionsRevoked: true,
      requiresExternalSecret: p.requiresExternalSecret,
    };
  } catch (e) {
    await rm(destination, { recursive: true, force: true });
    throw e;
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    const [mode, first, second] = process.argv.slice(2);
    if (!['backup', 'restore'].includes(mode) || !first || !second)
      throw Error(
        'Usage: npm run backup -- backup <data-directory> <new-backup-file> OR restore <backup-file> <new-data-directory>',
      );
    const result = await (mode === 'backup'
      ? createBackup(resolve(first), resolve(second), process.env.WINWIN_BACKUP_PASSWORD)
      : restoreBackup(resolve(first), resolve(second), process.env.WINWIN_BACKUP_PASSWORD));
    console.log(JSON.stringify(result));
  } catch (e) {
    console.error('Backup operation failed:', e.message);
    process.exitCode = 1;
  }
}
