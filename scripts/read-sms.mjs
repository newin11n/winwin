// Development operator utility only. Never served by HTTP.
import { readdir, readFile, unlink } from 'node:fs/promises';
import { resolve, join } from 'node:path';
if (process.env.NODE_ENV === 'production')
  throw new Error('Test SMS reader is disabled in production');
const dir = resolve(process.env.WINWIN_DATA || '.data', 'sms');
const files = await readdir(dir).catch(() => []);
let shown = 0;
for (const file of files.sort().reverse()) {
  if (!file.endsWith('.json')) continue;
  const path = join(dir, file),
    sms = JSON.parse(await readFile(path, 'utf8'));
  if (Date.now() - sms.createdAt > 300000) {
    await unlink(path);
    continue;
  }
  if (shown++ < 5) console.log(`To: ••••••${sms.phone.slice(-4)}\nWinwin OTP: ${sms.code}\n`);
}
if (!shown) console.log('ยังไม่มี SMS ทดสอบที่ใช้ได้');
