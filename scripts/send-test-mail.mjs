// Sends one test email through the configured SMTP account so the owner can confirm delivery.
// Usage: npm run mail:test -- you@example.com   (prints no secrets)
import { smtpConfig, sendSmtp } from '../server/smtp.mjs';
const to = process.argv[2];
if (!to) {
  console.error('Usage: npm run mail:test -- you@example.com');
  process.exit(1);
}
if ((process.env.WINWIN_MAIL_MODE || 'outbox') !== 'smtp') {
  console.error('WINWIN_MAIL_MODE is not smtp. Set the SMTP values in .env first.');
  process.exit(1);
}
try {
  const config = smtpConfig(process.env);
  await sendSmtp(config, {
    to,
    subject: 'Winwin — ทดสอบการส่งอีเมล / test email',
    text: 'ถ้าคุณได้รับอีเมลนี้ แปลว่า Winwin ส่งรหัสยืนยันทางอีเมลได้แล้ว\nIf you received this, Winwin can deliver email OTP codes.',
  });
  console.log(
    `Sent via ${config.host}:${config.port}. Check the inbox (and spam folder) of ${to}.`,
  );
} catch (e) {
  console.error('Sending failed:', e.message);
  process.exit(1);
}
