// Prints which Winwin features are really live with the current environment. Never prints secret values.
// Usage: npm run doctor
import { Providers } from '../server/providers.mjs';
import { smtpConfig } from '../server/smtp.mjs';
const env = process.env,
  production = env.NODE_ENV === 'production',
  origin = env.WINWIN_ORIGIN || 'http://127.0.0.1:3000';
const p = new Providers(env, origin, () => {
    throw new Error('offline');
  }),
  c = p.capabilities();
const rows = [];
const row = (name, state, note = '') => rows.push([name, state, note]);
row('Mode', production ? 'production' : 'development', origin);
let mail = env.WINWIN_MAIL_MODE || 'outbox';
if (mail === 'smtp') {
  try {
    const s = smtpConfig(env);
    row('Email OTP', 'LIVE', `SMTP ${s.host}:${s.port} (${s.secure})`);
  } catch (e) {
    row('Email OTP', 'MISCONFIGURED', e.message);
  }
} else if (mail === 'resend')
  row(
    'Email OTP',
    env.WINWIN_RESEND_KEY && env.WINWIN_MAIL_FROM ? 'LIVE' : 'MISCONFIGURED',
    'Resend API',
  );
else
  row('Email OTP', production ? 'BLOCKED' : 'local outbox', 'npm run mail — no real email is sent');
row('Google login', c.google ? 'LIVE' : 'Setup pending');
row('Facebook login', c.facebook ? 'LIVE' : 'Setup pending');
row('ThaID login', c.thaid ? 'LIVE' : 'Setup pending', 'needs DOPA approval');
row(
  'Phone SMS OTP',
  c.sms === 'live'
    ? 'LIVE (paid)'
    : c.sms === 'local-outbox'
      ? 'local outbox'
      : 'Setup pending (paid)',
  c.phonePolicy === 'deferred'
    ? 'phone not required for customers/merchants'
    : 'phone required for service use',
);
row(
  'Venue reservations',
  !production || env.WINWIN_LIVE_VENUES === '1' ? 'OPEN' : 'closed',
  'no money involved',
);
row(
  'Queue-job marketplace',
  production ? 'closed in production' : 'dev pilot',
  'workers need paid ID + bank checks',
);
row(
  'Identity (Stripe)',
  c.identity === 'live'
    ? 'LIVE (paid)'
    : c.identity === 'test'
      ? 'test mode only'
      : 'Setup pending (paid)',
);
row('Bank check (Opn)', p.bankMode?.() === 'live' ? 'LIVE (paid)' : 'Setup pending (paid)');
row('Payments / payouts', 'NOT IMPLEMENTED', 'no money is collected or transferred');
row(
  'Privacy/terms contact',
  env.WINWIN_CONTACT_EMAIL ? 'set' : production ? 'MISSING (required)' : 'not set',
);
row('Trusted local proxy', env.WINWIN_TRUST_PROXY === '1' ? 'on' : 'off');
const w = Math.max(...rows.map((r) => r[0].length));
for (const [a, b, n] of rows) console.log(`${a.padEnd(w)}  ${b}${n ? '  — ' + n : ''}`);
