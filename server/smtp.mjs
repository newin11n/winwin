// Minimal SMTP client (no dependencies) for free providers such as Gmail (app password) or Brevo.
// Supports implicit TLS (port 465), STARTTLS (port 587) and, outside production only, plain TCP for tests.
import { connect as tcpConnect } from 'node:net';
import { connect as tlsConnect } from 'node:tls';
import { randomBytes } from 'node:crypto';

const b64 = (s) => Buffer.from(s, 'utf8').toString('base64');
const header = (s) => (/^[\x20-\x7e]*$/.test(s) ? s : `=?UTF-8?B?${b64(s)}?=`);
const clean = (s) => {
  if (typeof s !== 'string' || /[\r\n]/.test(s)) throw new Error('Invalid mail header');
  return s;
};
export const address = (from) => {
  const m = /<([^<>\s]+@[^<>\s]+)>\s*$/.exec(from);
  return m ? m[1] : from.trim();
};
const displayFrom = (from) => {
  const m = /^\s*(.*?)\s*<([^<>]+)>\s*$/.exec(from);
  return m && m[1] ? `${header(m[1].replace(/^"|"$/g, ''))} <${m[2]}>` : from;
};

export function smtpConfig(env) {
  const port = Number(env.WINWIN_SMTP_PORT || 465),
    secure = env.WINWIN_SMTP_SECURE || (port === 465 ? 'tls' : 'starttls');
  if (
    !env.WINWIN_SMTP_HOST ||
    !env.WINWIN_SMTP_USER ||
    !env.WINWIN_SMTP_PASS ||
    !env.WINWIN_MAIL_FROM
  )
    throw new Error('SMTP configuration is missing');
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid SMTP port');
  if (!['tls', 'starttls', 'plain'].includes(secure)) throw new Error('Invalid SMTP security mode');
  if (secure === 'plain' && env.NODE_ENV === 'production')
    throw new Error('Production SMTP must use TLS or STARTTLS');
  clean(env.WINWIN_MAIL_FROM);
  return {
    host: env.WINWIN_SMTP_HOST,
    port,
    secure,
    user: env.WINWIN_SMTP_USER,
    pass: env.WINWIN_SMTP_PASS,
    from: env.WINWIN_MAIL_FROM,
  };
}

export function buildMessage({ from, to, subject, text, date = new Date() }) {
  const domain = address(from).split('@')[1] || 'winwin.local';
  return [
    `From: ${displayFrom(clean(from))}`,
    `To: <${clean(to)}>`,
    `Subject: ${header(clean(subject))}`,
    `Date: ${date.toUTCString()}`,
    `Message-ID: <${randomBytes(12).toString('hex')}@${domain}>`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    '',
    b64(text)
      .replace(/.{1,76}/g, '$&\r\n')
      .trimEnd(),
  ].join('\r\n');
}

export async function sendSmtp(config, { to, subject, text }, { timeout = 10000 } = {}) {
  if (!/^[^\s<>@]+@[^\s<>@]+$/.test(to)) throw new Error('Invalid recipient');
  const message = buildMessage({ from: config.from, to, subject, text });
  let socket =
    config.secure === 'tls'
      ? tlsConnect({ host: config.host, port: config.port, servername: config.host })
      : tcpConnect({ host: config.host, port: config.port });
  let buffer = '',
    waiter = null,
    failure = null;
  const timer = setTimeout(() => {
    failure = new Error('SMTP timeout');
    socket.destroy();
    waiter?.();
  }, timeout);
  const attach = (s) => {
    s.setEncoding('utf8');
    s.on('data', (d) => {
      buffer += d;
      waiter?.();
    });
    s.on('error', (e) => {
      failure = e;
      waiter?.();
    });
    s.on('close', () => {
      failure ||= new Error('SMTP connection closed');
      waiter?.();
    });
  };
  attach(socket);
  // Read one complete (possibly multi-line) reply: lines "250-..." continue, "250 ..." ends.
  const reply = async () => {
    for (;;) {
      const lines = buffer.split('\r\n');
      for (let i = 0; i < lines.length - 1; i++) {
        if (/^\d{3} /.test(lines[i]) || /^\d{3}$/.test(lines[i])) {
          buffer = lines.slice(i + 1).join('\r\n');
          return { code: Number(lines[i].slice(0, 3)), text: lines.slice(0, i + 1).join('\n') };
        }
      }
      if (failure) throw failure;
      await new Promise((r) => {
        waiter = r;
      });
      waiter = null;
    }
  };
  const expect = async (codes, step) => {
    const r = await reply();
    if (!codes.includes(r.code)) throw new Error(`SMTP ${step} rejected (${r.code})`);
    return r;
  };
  const cmd = async (line, codes, step) => {
    socket.write(line + '\r\n');
    return expect(codes, step);
  };
  try {
    await expect([220], 'greeting');
    const ehlo = await cmd('EHLO winwin', [250], 'EHLO');
    if (config.secure === 'starttls') {
      if (!/STARTTLS/i.test(ehlo.text)) throw new Error('SMTP server does not offer STARTTLS');
      await cmd('STARTTLS', [220], 'STARTTLS');
      socket.removeAllListeners('data');
      socket.removeAllListeners('error');
      socket.removeAllListeners('close');
      socket = tlsConnect({ socket, servername: config.host });
      buffer = '';
      attach(socket);
      await new Promise((ok, bad) => {
        socket.once('secureConnect', ok);
        socket.once('error', bad);
      });
      await cmd('EHLO winwin', [250], 'EHLO');
    }
    await cmd(
      'AUTH PLAIN ' + Buffer.from(`\0${config.user}\0${config.pass}`, 'utf8').toString('base64'),
      [235],
      'AUTH',
    );
    await cmd(`MAIL FROM:<${address(config.from)}>`, [250], 'MAIL FROM');
    await cmd(`RCPT TO:<${to}>`, [250, 251], 'RCPT TO');
    await cmd('DATA', [354], 'DATA');
    await cmd(message + '\r\n.', [250], 'message');
    socket.write('QUIT\r\n');
  } finally {
    clearTimeout(timer);
    socket.end();
  }
}
