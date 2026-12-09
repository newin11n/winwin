// Local operator utility. Never exposed through HTTP.
import { readdir, readFile, unlink } from 'node:fs/promises';
import { resolve, join } from 'node:path';
if (process.env.NODE_ENV === 'production')
  throw new Error('Local mail reader is disabled in production');
const dir = resolve(process.env.WINWIN_DATA || '.data', 'mail');
const files = await readdir(dir).catch(() => []);
let shown = 0;
for (const file of files.sort().reverse()) {
  if (!file.endsWith('.json')) continue;
  const path = join(dir, file),
    mail = JSON.parse(await readFile(path, 'utf8'));
  if (Date.now() - mail.createdAt > 10 * 60_000) {
    await unlink(path);
    continue;
  }
  if (shown++ < 5) console.log(`To: ${mail.to}\n${mail.text}\n`);
}
if (!shown) console.log('ยังไม่มีอีเมลทดสอบที่ใช้ได้');
