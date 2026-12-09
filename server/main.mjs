import { VenueService } from './venues.mjs';
import { renderSop } from './sop.mjs';
import { RefundReview } from './refund-review.mjs';
import { ReportArchive } from './report-archive.mjs';
import { SupportService } from './support.mjs';
import {
  ReportService,
  reportPeriod,
  reportSnapshot,
  renderReport,
  reportCSV,
} from './reports.mjs';
import { DemoSupport } from './demo-support.mjs';
import { BookingTimeService, timePolicy } from './booking-time.mjs';
import { jobCategories } from './job-categories.mjs';
import { OperationsService } from './operations.mjs';
import { ProfilePhotoService } from './profile-photo.mjs';
import { createServer } from 'node:http';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { resolve, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes } from 'node:crypto';
import { AuthService, AuthError } from './auth.mjs';
import { Providers } from './providers.mjs';
import { smtpConfig, sendSmtp } from './smtp.mjs';
import { AccountDeletionService } from './account-deletion.mjs';
import { TrustService } from './trust.mjs';
import { countries } from './phone.mjs';
import { DemoService } from './demo.mjs';
import { LocationService } from './location.mjs';
import { paymentNoticeSnapshot, renderPaymentNotice } from './payment-notice.mjs';
import { WorkerService } from './worker.mjs';
import { MarketService } from './market.mjs';
import { CommunityService } from './community.mjs';
import { weeklyPayoutProjection } from './payout-schedule.mjs';
import { AdminService } from './admin.mjs';
import { FeeService } from './fees.mjs';
import { CollaborationService } from './collaboration.mjs';

const project = dirname(dirname(fileURLToPath(import.meta.url)));
export async function createApp(options = {}) {
  const env = options.env || process.env;
  const production = env.NODE_ENV === 'production';
  const data = resolve(project, env.WINWIN_DATA || '.data');
  const origin = env.WINWIN_ORIGIN || 'http://127.0.0.1:3000';
  const originUrl = new URL(origin);
  if (originUrl.origin !== origin)
    throw new Error('WINWIN_ORIGIN must be an origin without a path');
  const mailMode = env.WINWIN_MAIL_MODE || 'outbox';
  if (!['outbox', 'resend', 'smtp'].includes(mailMode)) throw new Error('Unsupported mail mode');
  const smtp = mailMode === 'smtp' ? smtpConfig(env) : null;
  const phonePolicy = env.WINWIN_PHONE_POLICY || 'required';
  if (!['required', 'deferred'].includes(phonePolicy))
    throw new Error('WINWIN_PHONE_POLICY must be required or deferred');
  const liveVenues = env.WINWIN_LIVE_VENUES === '1';
  const trustProxy = env.WINWIN_TRUST_PROXY === '1';
  if (
    production &&
    (originUrl.protocol !== 'https:' ||
      mailMode === 'outbox' ||
      !env.WINWIN_SECRET ||
      env.WINWIN_SECRET.length < 64)
  ) {
    throw new Error(
      'Production requires HTTPS origin, live mail and WINWIN_SECRET with at least 64 characters',
    );
  }
  if (production && !/^[^\s<>@]+@[^\s<>@]+$/.test(env.WINWIN_CONTACT_EMAIL || ''))
    throw new Error('Production requires WINWIN_CONTACT_EMAIL for the privacy/terms pages');
  if (mailMode === 'resend' && (!env.WINWIN_RESEND_KEY || !env.WINWIN_MAIL_FROM))
    throw new Error('Live email configuration is missing');
  await mkdir(data, { recursive: true, mode: 0o700 });
  let secret = env.WINWIN_SECRET;
  if (!secret) {
    const secretPath = join(data, 'dev-secret');
    try {
      secret = await readFile(secretPath, 'utf8');
    } catch (e) {
      if (e.code !== 'ENOENT') throw e;
      secret = randomBytes(32).toString('hex');
      try {
        await writeFile(secretPath, secret, { mode: 0o600, flag: 'wx' });
      } catch (e) {
        if (e.code !== 'EEXIST') throw e;
        secret = await readFile(secretPath, 'utf8');
      }
    }
  }
  const mail =
    options.mail ||
    (async ({ email, code, purpose }) => {
      const text = `Winwin: รหัสยืนยันของคุณคือ ${code}\nใช้ได้ 5 นาที สำหรับ ${purpose === 'signup' ? 'สมัครสมาชิก' : purpose === 'link' ? 'ยืนยันอีเมลของบัญชี' : 'กู้รหัสผ่าน'}\nหากไม่ได้เป็นผู้ขอ กรุณาเพิกเฉยต่อข้อความนี้`;
      if (mailMode === 'outbox') {
        const box = join(data, 'mail');
        await mkdir(box, { recursive: true, mode: 0o700 });
        await writeFile(
          join(box, `${Date.now()}-${randomBytes(6).toString('hex')}.json`),
          JSON.stringify({ to: email, text, createdAt: Date.now() }),
          { mode: 0o600, flag: 'wx' },
        );
        return;
      }
      if (mailMode === 'smtp') {
        try {
          await sendSmtp(smtp, { to: email, subject: 'Winwin — รหัสยืนยันบัญชี', text });
        } catch {
          throw new Error('Mail delivery failed');
        }
        return;
      }
      const result = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${env.WINWIN_RESEND_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: env.WINWIN_MAIL_FROM,
          to: [email],
          subject: 'Winwin — รหัสยืนยันบัญชี',
          text,
        }),
        signal: AbortSignal.timeout(10000),
      });
      if (!result.ok) throw new Error('Mail delivery failed');
    });
  const auth = new AuthService({
    database: options.database || join(data, 'winwin.sqlite'),
    secret,
    mail,
    clock: options.clock,
    production,
  });
  const locations = new LocationService(auth);
  const demo = production ? null : new DemoService(auth);
  const providers = new Providers(env, origin, options.providerRequest);
  const trust = new TrustService(auth, providers, {
    smsOutbox:
      options.smsOutbox ||
      (async (message) => {
        if (production) throw new Error('Local SMS is disabled');
        const box = join(data, 'sms');
        await mkdir(box, { recursive: true, mode: 0o700 });
        await writeFile(
          join(box, `${Date.now()}-${randomBytes(6).toString('hex')}.json`),
          JSON.stringify({ ...message, createdAt: Date.now() }),
          { mode: 0o600, flag: 'wx' },
        );
      }),
  });
  const worker = new WorkerService(auth, providers, trust);
  trust.worker = worker;
  // Deferred phone policy: customers/merchants may use non-money features with a verified email only.
  // Worker eligibility (status/statusForUser) still requires a verified phone.
  worker.phoneDeferred = phonePolicy === 'deferred';
  const accountDeletion = new AccountDeletionService(auth, trust);
  const market = new MarketService(auth, worker, {
    production,
    liveScopes: liveVenues ? ['venue', 'safety', 'notice'] : [],
  });
  const fees = new FeeService(auth);
  market.fees = fees;
  if (demo) demo.fees = fees;
  const photos = new ProfilePhotoService(auth);
  const community = new CommunityService(auth, market, worker);
  market.community = community;
  const admin = new AdminService(auth, worker, trust);
  admin.fees = fees;
  admin.market = market;
  market.admin = admin;
  const bookingTime = new BookingTimeService(auth, market);
  market.time = bookingTime;
  fees.time = bookingTime;
  const reports = new ReportService(auth, market),
    reportArchive = new ReportArchive(auth);
  const venues = new VenueService(auth, market, admin);
  const refundReview = new RefundReview(auth, market, admin);
  const operations = new OperationsService(auth, market);
  market.operations = operations;
  const supportService = new SupportService(auth, admin, market),
    demoSupport = demo ? new DemoSupport(auth) : null;
  const collab = new CollaborationService(auth, worker);
  collab.market = market;
  const cookieName = production ? '__Host-winwin' : 'winwin_dev';
  const cookie = (value, clear = false) =>
    `${cookieName}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${clear ? 0 : 604800}${production ? '; Secure' : ''}`;
  const flowCookieName = production ? '__Host-winwin_flow' : 'winwin_flow_dev';
  const flowCookie = (value, clear = false) =>
    `${flowCookieName}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${clear ? 0 : 300}${production ? '; Secure' : ''}`;
  const assets = {
    '/privacy': ['privacy.html', 'text/html; charset=utf-8'],
    '/terms': ['terms.html', 'text/html; charset=utf-8'],
    '/legal.css': ['legal.css', 'text/css; charset=utf-8'],
    '/merchant': ['venue-merchant.html', 'text/html; charset=utf-8'],
    '/demo/merchant': ['venue-merchant.html', 'text/html; charset=utf-8'],
    '/admin/venues': ['venue-merchant.html', 'text/html; charset=utf-8'],
    '/demo/admin/venues': ['venue-merchant.html', 'text/html; charset=utf-8'],
    '/venue-merchant.js': ['venue-merchant.js', 'text/javascript; charset=utf-8'],
    '/venue-client.mjs': ['venue-client.mjs', 'text/javascript; charset=utf-8'],
    '/venue-map.mjs': ['venue-map.mjs', 'text/javascript; charset=utf-8'],
    '/venue-geo.mjs': ['venue-geo.mjs', 'text/javascript; charset=utf-8'],
    '/venue-discovery.css': ['venue-discovery.css', 'text/css; charset=utf-8'],
    '/venues': ['venue-customer.html', 'text/html; charset=utf-8'],
    '/demo/venues': ['venue-customer.html', 'text/html; charset=utf-8'],
    '/venues-ui.js': ['venues-ui.js', 'text/javascript; charset=utf-8'],
    '/cases': ['cases.html', 'text/html; charset=utf-8'],
    '/demo/cases': ['cases.html', 'text/html; charset=utf-8'],
    '/cases-ui.js': ['cases-ui.js', 'text/javascript; charset=utf-8'],
    '/reports': ['reports.html', 'text/html; charset=utf-8'],
    '/demo/reports': ['reports.html', 'text/html; charset=utf-8'],
    '/reports-ui.js': ['reports-ui.js', 'text/javascript; charset=utf-8'],
    '/reports.css': ['reports.css', 'text/css; charset=utf-8'],
    '/support-entry.js': ['support-entry.js', 'text/javascript; charset=utf-8'],
    '/demo/support': ['support.html', 'text/html; charset=utf-8'],
    '/support-ui.js': ['support-ui.js', 'text/javascript; charset=utf-8'],
    '/support-ui.css': ['support-ui.css', 'text/css; charset=utf-8'],
    '/print-brand.css': ['print-brand.css', 'text/css; charset=utf-8'],
    '/time-ui.js': ['time-ui.js', 'text/javascript; charset=utf-8'],
    '/time-ui.css': ['time-ui.css', 'text/css; charset=utf-8'],
    '/operations-ui.js': ['operations-ui.js', 'text/javascript; charset=utf-8'],
    '/operations-ui.css': ['operations-ui.css', 'text/css; charset=utf-8'],
    '/profile-ui.js': ['profile-ui.js', 'text/javascript; charset=utf-8'],
    '/profile-ui.css': ['profile-ui.css', 'text/css; charset=utf-8'],
    '/winwin-app-icon.png': ['winwin-app-icon.png', 'image/png'],
    '/manifest.webmanifest': ['manifest.webmanifest', 'application/manifest+json'],
    '/winwin-logo.jpg': ['winwin-logo.jpg', 'image/jpeg'],
    '/quick-replies.js': ['quick-replies.js', 'text/javascript; charset=utf-8'],
    '/navigation.js': ['navigation.js', 'text/javascript; charset=utf-8'],
    '/navigation.css': ['navigation.css', 'text/css; charset=utf-8'],
    '/market-community.js': ['market-community.js', 'text/javascript; charset=utf-8'],
    '/payment-notice.css': ['payment-notice.css', 'text/css; charset=utf-8'],
    '/payment-notice.js': ['payment-notice.js', 'text/javascript; charset=utf-8'],
    '/demo-evidence.svg': ['demo-evidence.svg', 'image/svg+xml'],
    '/booking-live.js': ['booking-live.js', 'text/javascript; charset=utf-8'],
    '/support': ['support.html', 'text/html; charset=utf-8'],
    '/admin': ['admin.html', 'text/html; charset=utf-8'],
    '/demo/admin': ['admin.html', 'text/html; charset=utf-8'],
    '/admin-fees.js': ['admin-fees.js', 'text/javascript; charset=utf-8'],
    '/admin.js': ['admin.js', 'text/javascript; charset=utf-8'],
    '/demo/market': ['market-preview.html', 'text/html; charset=utf-8'],
    '/market-preview.js': ['market-preview.js', 'text/javascript; charset=utf-8'],
    '/market': ['index.html', 'text/html; charset=utf-8'],
    '/market.js': ['market.js', 'text/javascript; charset=utf-8'],
    '/': ['index.html', 'text/html; charset=utf-8'],
    '/app.js': ['app.js', 'text/javascript; charset=utf-8'],
    '/app.css': ['app.css', 'text/css; charset=utf-8'],
    '/demo-experience.js': ['demo-experience.js', 'text/javascript; charset=utf-8'],
    '/demo-experience.css': ['demo-experience.css', 'text/css; charset=utf-8'],
    '/demo-onboarding.js': ['demo-onboarding.js', 'text/javascript; charset=utf-8'],
    '/demo-onboarding.css': ['demo-onboarding.css', 'text/css; charset=utf-8'],
  };
  const securityHeaders = {
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    'Content-Security-Policy':
      "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=(self)',
    'X-Frame-Options': 'DENY',
    ...(production ? { 'Strict-Transport-Security': 'max-age=31536000' } : {}),
  };
  // Operator details shown on /privacy and /terms (HTML-escaped). Production requires a contact address.
  const htmlEscape = (v) =>
    String(v).replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
    );
  const legalPage = (html) =>
    html
      .replaceAll(
        '{{OPERATOR}}',
        htmlEscape(
          env.WINWIN_OPERATOR_NAME || 'Winwin (ผู้ให้บริการยังไม่ได้ระบุชื่อ / operator name not set)',
        ),
      )
      .replaceAll(
        '{{CONTACT_EMAIL}}',
        htmlEscape(env.WINWIN_CONTACT_EMAIL || 'not-configured@example.invalid'),
      )
      .replaceAll('{{UPDATED}}', htmlEscape(env.WINWIN_LEGAL_UPDATED || '2026-12-09'));
  let busy = 0;
  const server = createServer(async (req, res) => {
    const send = (status, body, extra = {}) => {
      if (res.destroyed) return;
      res.writeHead(status, {
        ...securityHeaders,
        'Content-Type': 'application/json; charset=utf-8',
        ...extra,
      });
      res.end(JSON.stringify(body));
    };
    // Reject DNS rebinding and foreign Host values; proxy must preserve the public Host.
    // WINWIN_TRUST_PROXY=1: only a reverse proxy on this machine (Caddy, Tailscale Funnel, cloudflared) may supply
    // X-Forwarded-Host/For. Remote peers' forwarded headers are never trusted.
    const viaLocalProxy =
      trustProxy && ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress);
    const publicHost =
      viaLocalProxy && req.headers['x-forwarded-host']
        ? String(req.headers['x-forwarded-host']).split(',')[0].trim()
        : req.headers.host;
    if (publicHost !== originUrl.host) return send(403, { error: 'ORIGIN_DENIED' });
    const requestUrl = new URL(req.url, origin),
      path = requestUrl.pathname;
    const readCookie = (name) =>
      (req.headers.cookie || '')
        .split(';')
        .map((v) => v.trim())
        .find((v) => v.startsWith(name + '='))
        ?.slice(name.length + 1) || '';
    if (req.method === 'GET' && demo && ['/demo'].includes(path)) {
      const existing = readCookie('winwin_demo'),
        raw = /^[A-Za-z0-9_-]{43}$/.test(existing)
          ? existing
          : randomBytes(32).toString('base64url'),
        nonce = randomBytes(18).toString('base64');
      const html = demo.page(
        raw,
        path === '/demo/admin' ? 'admin' : 'mobile',
        nonce,
        requestUrl.searchParams.get('screen'),
      );
      res.writeHead(200, {
        ...securityHeaders,
        'Content-Type': 'text/html; charset=utf-8',
        'Content-Security-Policy': `default-src 'self'; script-src 'self' 'nonce-${nonce}'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'`,
        'Set-Cookie': `winwin_demo=${raw}; Path=/; HttpOnly; SameSite=Strict; Max-Age=604800`,
      });
      res.end(html);
      return;
    }
    if (req.method === 'GET' && path === '/job-categories.js') {
      res.writeHead(200, { ...securityHeaders, 'Content-Type': 'text/javascript; charset=utf-8' });
      res.end(
        'window.WinwinJobCategories=' +
          JSON.stringify(jobCategories).replace(/</g, '\\u003c') +
          ';',
      );
      return;
    }
    if (req.method === 'GET' && path === '/demo-fee-policy.js') {
      if (!demo) {
        res.writeHead(200, {
          ...securityHeaders,
          'Content-Type': 'text/javascript; charset=utf-8',
        });
        res.end('window.WinwinDemoQuotes=null;');
        return;
      }
      const p = fees.policy(),
        policy = {
          version: p.version,
          feeBps: p.feeBps,
          vatBps: p.vatBps,
          vatStatus: p.vatStatus,
          vatReviewAt: p.vatReviewAt,
        };
      res.writeHead(200, { ...securityHeaders, 'Content-Type': 'text/javascript; charset=utf-8' });
      res.end(
        'window.WinwinDemoQuotes=' +
          JSON.stringify({
            policy,
            small: fees.quote(45000),
            large: fees.quote(100000),
            payoutExample: weeklyPayoutProjection(auth.clock()),
          }) +
          ';',
      );
      return;
    }
    if (req.method === 'GET' && demo && path === '/vendor/lucide.js') {
      try {
        const bytes = await readFile(join(project, 'node_modules/lucide/dist/umd/lucide.min.js'));
        res.writeHead(200, {
          ...securityHeaders,
          'Content-Type': 'text/javascript; charset=utf-8',
        });
        res.end(bytes);
      } catch {
        send(500, { error: 'INTERNAL_ERROR' });
      }
      return;
    }
    if (
      !demo &&
      [
        '/demo/merchant',
        '/demo/admin/venues',
        '/demo/venues',
        '/demo/cases',
        '/demo/reports',
        '/demo/support',
        '/demo/admin',
        '/demo/market',
        '/market-preview.js',
        '/demo-evidence.svg',
      ].includes(path)
    )
      return send(404, { error: 'NOT_FOUND' });
    if (
      req.method === 'GET' &&
      ['/venues', '/demo/venues'].includes(path) &&
      (requestUrl.searchParams.get('mode') === 'owner' ||
        requestUrl.searchParams.get('role') === 'merchant' ||
        requestUrl.searchParams.get('staff') === '1' ||
        requestUrl.searchParams.get('role') === 'super')
    ) {
      res.writeHead(303, {
        ...securityHeaders,
        Location:
          (path.startsWith('/demo') ? '/demo' : '') +
          (requestUrl.searchParams.get('staff') === '1' ||
          requestUrl.searchParams.get('role') === 'super'
            ? '/admin/venues'
            : '/merchant'),
      });
      res.end();
      return;
    }
    if (req.method === 'GET' && assets[path]) {
      try {
        const [file, type] = assets[path];
        let content = await readFile(join(project, 'public', file));
        if (path === '/privacy' || path === '/terms') content = legalPage(content.toString('utf8'));
        res.writeHead(200, {
          ...securityHeaders,
          ...(['/venues', '/demo/venues'].includes(path)
            ? {
                'Content-Security-Policy': securityHeaders['Content-Security-Policy'].replace(
                  "img-src 'self' data:",
                  "img-src 'self' data: https://tile.openstreetmap.org",
                ),
                'Referrer-Policy': 'strict-origin-when-cross-origin',
              }
            : {}),
          'Content-Type': type,
        });
        res.end(content);
      } catch {
        send(500, { error: 'INTERNAL_ERROR' });
      }
      return;
    }
    if (!path.startsWith('/api/')) return send(404, { error: 'NOT_FOUND' });
    if (req.method !== 'POST' && req.method !== 'GET')
      return send(405, { error: 'METHOD_NOT_ALLOWED' });
    if (
      req.method === 'POST' &&
      (req.headers.origin !== origin ||
        req.headers['x-winwin-request'] !== '1' ||
        !/^application\/json(?:;|$)/i.test(req.headers['content-type'] || ''))
    ) {
      return send(403, { error: 'ORIGIN_DENIED' });
    }
    if (busy >= 2) return send(429, { error: 'SERVER_BUSY' }, { 'Retry-After': '2' });
    busy++;
    try {
      const rawCookie = (req.headers.cookie || '')
        .split(';')
        .map((v) => v.trim())
        .find((v) => v.startsWith(`${cookieName}=`));
      const sessionToken = rawCookie?.slice(cookieName.length + 1) || '';
      const uploadRoute = path.match(/^\/api\/jobs\/([A-Za-z0-9_-]{1,80})\/upload$/);
      const photoUpload = path === '/api/account/photo';
      if (photoUpload) auth.session(sessionToken);
      const photoRead = path.match(/^\/api\/profiles\/([A-Za-z0-9_-]{1,80})\/photo$/);
      if (photoRead && req.method === 'GET') {
        const bytes = photos.read(sessionToken, photoRead[1]);
        res.writeHead(200, { ...securityHeaders, 'Content-Type': 'image/png' });
        res.end(bytes);
        return;
      }
      if (uploadRoute && req.method === 'POST')
        collab.participant(sessionToken, uploadRoute[1], true);
      let body = {};
      if (req.method === 'POST') {
        let length = 0,
          chunks = [];
        for await (const chunk of req) {
          length += chunk.length;
          if (
            length >
            (uploadRoute || photoUpload
              ? 3000000
              : demo && path === '/api/demo/state'
                ? 96000
                : 8192)
          )
            throw new AuthError(413, 'BODY_TOO_LARGE');
          chunks.push(chunk);
        }
        try {
          body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        } catch {
          throw new AuthError(400, 'INVALID_JSON');
        }
        if (!body || typeof body !== 'object' || Array.isArray(body))
          throw new AuthError(400, 'INVALID_JSON');
      }

      // X-Forwarded-For is used only from a trusted local proxy (rightmost entry = address the proxy saw).
      const forwarded = viaLocalProxy
        ? String(req.headers['x-forwarded-for'] || '')
            .split(',')
            .map((v) => v.trim())
            .filter(Boolean)
            .pop()
        : '';
      const ip =
        (forwarded && /^[0-9a-fA-F:.]{2,45}$/.test(forwarded)
          ? forwarded
          : req.socket.remoteAddress) || 'unknown';
      let result,
        extra = {};
      if (
        req.method === 'GET' &&
        (path === '/api/admin/sop' || (demo && path === '/api/demo/sop'))
      ) {
        const preview = path === '/api/demo/sop';
        if (!preview) admin.access(sessionToken);
        const source = await readFile(join(project, 'docs/WINWIN-SOP.md'), 'utf8'),
          format = requestUrl.searchParams.get('format') || 'html';
        if (!['html', 'markdown'].includes(format)) throw new AuthError(400, 'ADMIN_INVALID');
        res.writeHead(200, {
          ...securityHeaders,
          'Content-Type':
            format === 'html' ? 'text/html; charset=utf-8' : 'text/markdown; charset=utf-8',
          ...(format === 'markdown'
            ? { 'Content-Disposition': 'attachment; filename="Winwin-SOP-v1.0.md"' }
            : {}),
        });
        res.end(format === 'html' ? renderSop(source, preview) : source);
        return;
      }
      if (path === '/api/venues' || (demo && path === '/api/demo/venues')) {
        let scope = null;
        if (path.includes('/demo/')) {
          let raw = readCookie('winwin_demo');
          if (!/^[A-Za-z0-9_-]{43}$/.test(raw)) {
            raw = randomBytes(32).toString('base64url');
            res.setHeader(
              'Set-Cookie',
              'winwin_demo=' + raw + '; Path=/; HttpOnly; SameSite=Strict; Max-Age=604800',
            );
          }
          scope = auth.digest(raw);
        }
        const c = venues.context(
          sessionToken,
          req.method === 'POST',
          scope,
          requestUrl.searchParams.get('role') || 'customer',
          requestUrl.searchParams.get('staff') === '1',
        );
        c.audience = ['customer', 'merchant', 'staff'].includes(
          requestUrl.searchParams.get('audience'),
        )
          ? requestUrl.searchParams.get('audience')
          : 'all';
        send(200, req.method === 'POST' ? venues.act(c, body) : venues.view(c));
        return;
      }
      const caseRoute = path.match(/^\/api\/(demo\/|admin\/)?cases\/([A-Za-z0-9_-]{1,80})$/);
      if (caseRoute && (!caseRoute[1] || caseRoute[1] !== 'demo/' || demo)) {
        const mode = caseRoute[1],
          id = caseRoute[2];
        let scope = null;
        if (mode === 'demo/') {
          let raw = readCookie('winwin_demo');
          if (!/^[A-Za-z0-9_-]{43}$/.test(raw)) {
            raw = randomBytes(32).toString('base64url');
            res.setHeader(
              'Set-Cookie',
              'winwin_demo=' + raw + '; Path=/; HttpOnly; SameSite=Strict; Max-Age=604800',
            );
          }
          scope = auth.digest(raw);
        }
        const c = refundReview.context(
          sessionToken,
          id,
          mode === 'admin/',
          req.method === 'POST',
          scope,
          requestUrl.searchParams.get('role') || 'customer',
        );
        send(200, req.method === 'POST' ? refundReview.act(c, id, body) : refundReview.read(c, id));
        return;
      }
      const reportRoute = path.match(
        /^\/api\/(demo\/)?reports(?:\/archive(?:\/([A-Za-z0-9_-]{24}))?)?$/,
      );
      if (reportRoute && (!reportRoute[1] || demo)) {
        const isDemo = !!reportRoute[1],
          archiving = path.includes('/archive'),
          archiveId = reportRoute[2],
          query =
            req.method === 'POST' ? body.query || {} : Object.fromEntries(requestUrl.searchParams);
        let owner, doc;
        if (!query || typeof query !== 'object' || Array.isArray(query))
          throw new AuthError(400, 'REPORT_INVALID');
        if (isDemo) {
          let raw = readCookie('winwin_demo');
          if (!/^[A-Za-z0-9_-]{43}$/.test(raw)) {
            raw = randomBytes(32).toString('base64url');
            res.setHeader(
              'Set-Cookie',
              'winwin_demo=' + raw + '; Path=/; HttpOnly; SameSite=Strict; Max-Age=604800',
            );
          }
          owner = 'demo:' + auth.digest(raw);
        } else owner = 'user:' + auth.session(sessionToken).user_id;
        if (req.method === 'GET' && archiving && !archiveId) {
          send(200, reportArchive.list(owner));
          return;
        }
        if (req.method === 'POST' && (!archiving || archiveId))
          throw new AuthError(405, 'METHOD_NOT_ALLOWED');
        if (archiveId) doc = reportArchive.get(owner, archiveId);
        else {
          if (isDemo) {
            const p = reportPeriod(query, auth.clock()),
              today = new Date(auth.clock() + 7 * 3600000),
              monday =
                Date.UTC(
                  today.getUTCFullYear(),
                  today.getUTCMonth(),
                  today.getUTCDate() - ((today.getUTCDay() + 6) % 7),
                ) -
                7 * 3600000;
            const all = Array.from({ length: 8 }, (_, i) =>
              [0, 1].map((j) => {
                const gross = (1200 + i * 100 - j * 400) * 100,
                  fee = Math.round(gross * 0.15);
                return {
                  id: 'DEMO-R' + i + '-' + j,
                  title: (j ? 'ต่อคิวซื้อสินค้าลิมิเต็ด' : 'ต่อคิวคอนเสิร์ต') + ' · ข้อมูลสมมติ',
                  date: monday - i * 7 * 86400000 + 2 * 86400000,
                  status: 'completed',
                  gross,
                  fee,
                  projectedNet: gross - fee,
                };
              }),
            ).flat();
            doc = reportSnapshot(
              p,
              p.role === 'worker' ? 'ผู้รับงานตัวอย่าง' : 'ผู้จ้างตัวอย่าง',
              'demo',
              all.filter((r) => r.date >= p.start && r.date < p.end),
              auth.clock(),
              true,
            );
          } else doc = reports.build(sessionToken, query);
        }
        if (isDemo && !archiveId && doc.period.role === 'worker') {
          doc.payout.bank = { code: 'ธนาคารตัวอย่าง', lastDigits: '1234', status: 'sample' };
          doc.payout.held = [
            { id: 'DEMO-HOLD1', title: 'ต่อคิวงานฟุตบอล · ตัวอย่าง', reason: 'unfinished' },
            { id: 'DEMO-HOLD2', title: 'ต่อคิวร้านอาหาร · ตัวอย่าง', reason: 'disputed' },
          ];
        }
        if (req.method === 'POST') {
          doc = reportArchive.save(owner, doc, body.reason || '');
          send(200, doc);
          return;
        }
        if (query.format === 'html') {
          res.writeHead(200, {
            ...securityHeaders,
            'Content-Type': 'text/html; charset=utf-8',
            'Cache-Control': 'no-store',
          });
          res.end(renderReport(doc));
        } else if (query.format === 'csv') {
          res.writeHead(200, {
            ...securityHeaders,
            'Content-Type': 'text/csv; charset=utf-8',
            'Content-Disposition': `attachment; filename="${doc.number}.csv"`,
            'Cache-Control': 'no-store',
          });
          res.end(reportCSV(doc));
        } else if (query.format) throw new AuthError(400, 'REPORT_INVALID');
        else send(200, doc, { 'Cache-Control': 'no-store' });
        return;
      }
      const demoNotice = path.match(/^\/api\/demo\/payment-notice\/([A-Za-z0-9_-]{1,80})$/),
        noticePreview = path === '/api/demo/payment-notice-preview';
      if (req.method === 'GET' && demo && (demoNotice || noticePreview)) {
        const raw = readCookie('winwin_demo');
        if (!noticePreview && !/^[A-Za-z0-9_-]{43}$/.test(raw))
          throw new AuthError(404, 'MARKET_NOT_FOUND');
        const state = noticePreview ? demo.seed : demo.load(raw),
          job = noticePreview
            ? demo.normalize(JSON.parse(JSON.stringify(demo.seed))).job
            : [state.job, ...(state.bookingHistory || [])].find((j) => j?.id === demoNotice[1]);
        if (!job) throw new AuthError(404, 'MARKET_NOT_FOUND');
        const doc = paymentNoticeSnapshot(
          {
            id: job.id,
            customer_id: 'demo-client',
            worker_id: 'demo-worker',
            amount: job.total * 100,
          },
          {
            title: job.details.event,
            venue: job.details.place,
            starts_at: Date.parse(
              job.details.date + 'T' + (job.details.time || '00:00') + ':00+07:00',
            ),
          },
          [
            { id: 'demo-client', name: 'Demo customer' },
            { id: 'demo-worker', name: 'Demo partner' },
          ],
          Number.isFinite(Date.parse(job.createdAt)) ? Date.parse(job.createdAt) : auth.clock(),
        );
        if (
          Number.isFinite(job.fee) &&
          job.fee > 0 &&
          Number.isFinite(job.laborPrice) &&
          job.total === job.laborPrice + job.fee
        )
          doc.demoCustomerFee = Math.round(job.fee * 100);
        const extensionId = requestUrl.searchParams.get('extension');
        if (extensionId) {
          const e = job.timeTerms?.extensions?.find(
            (e) => e.id === extensionId && e.status === 'accepted',
          );
          if (!e) throw new AuthError(404, 'MARKET_NOT_FOUND');
          Object.assign(doc, {
            number: 'WE-' + e.id,
            originalNumber: 'WN-' + job.id,
            kind: 'extension_notice',
            extensionId: e.id,
            amount: e.amount,
            minutes: e.minutes,
            startsAt: e.base_end,
            endsAt: e.new_end,
            issuedAt: e.responded_at || e.created_at,
            demoCustomerFee: 0,
          });
        }
        doc.bookingStatus =
          job.status === 'cancelled'
            ? 'cancelled'
            : job.status === 'disputed'
              ? 'disputed'
              : 'accepted';
        const html = renderPaymentNotice(doc, requestUrl.searchParams.get('lang'));
        res.writeHead(200, { ...securityHeaders, 'Content-Type': 'text/html; charset=utf-8' });
        res.end(html);
        return;
      }
      const collaborationRoute = path.match(
        /^\/api\/jobs\/([A-Za-z0-9_-]{1,80})\/(messages|read|upload|evidence|media)(?:\/([A-Za-z0-9_-]{1,80}))?$/,
      );
      if (collaborationRoute) {
        const [, id, action, mediaId] = collaborationRoute;
        if (req.method === 'GET' && action === 'media' && mediaId) {
          const bytes = collab.media(sessionToken, id, mediaId);
          res.writeHead(200, {
            ...securityHeaders,
            'Content-Type': 'image/png',
            'Content-Disposition': 'inline; filename="booking-image.png"',
          });
          res.end(bytes);
          return;
        }
        if (req.method === 'GET' && action === 'messages' && !mediaId)
          result = collab.messages(
            sessionToken,
            id,
            requestUrl.searchParams.get('before') || undefined,
          );
        else if (req.method === 'GET' && action === 'evidence' && !mediaId)
          result = collab.evidence(sessionToken, id);
        else if (req.method === 'POST' && action === 'messages' && !mediaId)
          result = collab.send(sessionToken, id, body);
        else if (req.method === 'POST' && action === 'read' && !mediaId)
          result = collab.read(sessionToken, id, body);
        else if (req.method === 'POST' && action === 'upload' && !mediaId)
          result = collab.upload(sessionToken, id, body);
        else throw new AuthError(405, 'METHOD_NOT_ALLOWED');
        send(200, result);
        return;
      }
      const locationRoute = path.match(
        /^\/api\/jobs\/([A-Za-z0-9_-]{1,100})\/location(?:\/(phase|start|stop|update))?$/,
      );
      if (locationRoute) {
        worker.requirePhone(sessionToken);
        const [, id, action] = locationRoute;
        if (req.method === 'GET' && !action) result = locations.read(sessionToken, id);
        else if (req.method === 'POST' && ['phase', 'start', 'stop', 'update'].includes(action))
          result = locations[action](sessionToken, id, body);
        else throw new AuthError(405, 'METHOD_NOT_ALLOWED');
        send(200, result);
        return;
      }
      if (path === '/api/announcements' && req.method === 'GET') {
        send(200, admin.publicAnnouncements());
        return;
      }
      const demoHelp = path.match(/^\/api\/demo\/support(?:\/([A-Za-z0-9_-]{1,80}))?$/);
      if (demoHelp && demoSupport) {
        if (!['GET', 'POST'].includes(req.method)) throw new AuthError(405, 'METHOD_NOT_ALLOWED');
        const old = readCookie('winwin_demo'),
          raw = /^[A-Za-z0-9_-]{43}$/.test(old) ? old : randomBytes(32).toString('base64url');
        const response = demoSupport.run(
          raw,
          req.method,
          demoHelp[1],
          body,
          requestUrl.searchParams.get('staff') === '1',
          requestUrl.searchParams.get('before'),
        );
        send(
          200,
          response,
          old === raw
            ? {}
            : {
                'Set-Cookie': `winwin_demo=${raw}; Path=/; HttpOnly; SameSite=Strict; Max-Age=604800`,
              },
        );
        return;
      }
      const helpThread = path.match(
        /^\/api\/(support|admin\/support)\/([A-Za-z0-9_-]{1,80})(?:\/(read))?$/,
      );
      if (helpThread) {
        const [, group, id, action] = helpThread,
          staff = group === 'admin/support';
        if (req.method === 'GET' && !action)
          result = supportService.thread(
            sessionToken,
            id,
            staff,
            requestUrl.searchParams.get('before') || undefined,
          );
        else if (req.method === 'POST')
          result =
            action === 'read'
              ? supportService.read(sessionToken, id, body, staff)
              : supportService.send(sessionToken, id, body, staff);
        else throw new AuthError(405, 'METHOD_NOT_ALLOWED');
        send(200, result);
        return;
      }
      if (path === '/api/support' && req.method === 'GET') {
        send(200, supportService.list(sessionToken));
        return;
      }
      if (path === '/api/support' && req.method === 'POST') {
        send(200, admin.createTicket(sessionToken, body));
        return;
      }
      if (path.startsWith('/api/admin/')) {
        const parts = path.slice('/api/admin'.length).split('/'),
          [, resource, id] = parts;
        if (parts.length > 3) {
          admin.access(sessionToken);
          throw new AuthError(404, 'ADMIN_NOT_FOUND');
        }
        if (req.method === 'GET' && resource === 'arrival' && id) {
          const who = admin.access(sessionToken);
          if (
            who.role !== 'super' &&
            !auth.get(
              "SELECT id FROM support_tickets WHERE booking_id=? AND status!='resolved'",
              id,
            )
          )
            throw new AuthError(403, 'ADMIN_FORBIDDEN');
          const b = auth.get('SELECT * FROM market_bookings WHERE id=?', id);
          if (!b) throw new AuthError(404, 'MARKET_NOT_FOUND');
          admin.log(who.user, 'arrival_viewed', id);
          send(200, { arrival: bookingTime.arrivalInfo(b) });
          return;
        }
        if (req.method === 'GET' && resource === 'evidence' && id) {
          const who = admin.access(sessionToken);
          if (
            who.role !== 'super' &&
            !auth.get(
              "SELECT id FROM support_tickets WHERE booking_id=? AND status!='resolved'",
              id,
            )
          )
            throw new AuthError(403, 'ADMIN_FORBIDDEN');
          const mediaId = requestUrl.searchParams.get('media');
          admin.log(who.user, 'evidence_viewed', id);
          if (mediaId) {
            const bytes = collab.mediaBytes(id, mediaId, true);
            res.writeHead(200, {
              ...securityHeaders,
              'Content-Type': 'image/png',
              'Content-Disposition': 'inline; filename="booking-evidence.png"',
            });
            res.end(bytes);
            return;
          }
          result = {
            evidence: auth.db
              .prepare(
                "SELECT id,category,caption,created_at FROM booking_media WHERE booking_id=? AND kind='evidence' ORDER BY created_at",
              )
              .all(id),
          };
        } else if (req.method === 'POST' && resource === 'ticket-ops' && id)
          result = admin.ticketOps(sessionToken, id, body);
        else if (req.method === 'GET' && resource === 'fee-policy' && !id) {
          admin.access(sessionToken, true);
          result = fees.policy();
        } else if (req.method === 'POST' && resource === 'fee-policy' && !id) {
          const who = admin.access(sessionToken, true, true);
          result = fees.savePolicy(who.user, body);
          admin.log(who.user, 'fee_policy_updated', String(result.version));
        } else if (
          req.method === 'GET' &&
          !id &&
          [
            'me',
            'overview',
            'users',
            'jobs',
            'tickets',
            'announcements',
            'roles',
            'finance',
            'audit',
          ].includes(resource)
        )
          result = admin[resource](
            sessionToken,
            resource === 'tickets' ? Object.fromEntries(requestUrl.searchParams) : undefined,
          );
        else if (req.method === 'POST' && resource === 'review-moderation' && id)
          result = admin.moderateReview(sessionToken, id, body);
        else if (req.method === 'POST' && resource === 'tickets' && id)
          result = body.outcome
            ? admin.resolveCase(sessionToken, id, body)
            : admin.ticket(sessionToken, id, body);
        else if (req.method === 'POST' && resource === 'announcements' && !id)
          result = admin.publish(sessionToken, body);
        else if (req.method === 'POST' && resource === 'users' && id)
          result = admin.suspend(sessionToken, id, body);
        else if (req.method === 'POST' && resource === 'roles' && id)
          result = admin.role(sessionToken, id, body);
        else {
          admin.access(sessionToken);
          throw new AuthError(404, 'ADMIN_NOT_FOUND');
        }
        send(200, result);
        return;
      }
      if (path.startsWith('/api/market/')) {
        const parts = path.slice('/api/market/'.length).split('/'),
          [resource, id, action] = parts;
        if (parts.length > 3 || (id && !/^[A-Za-z0-9_-]{1,80}$/.test(id)))
          throw new AuthError(404, 'MARKET_NOT_FOUND');
        if (req.method === 'POST' && resource === 'bookings' && id && action === 'arrive')
          result = bookingTime.arrive(sessionToken, id, body);
        else if (
          req.method === 'GET' &&
          resource === 'bookings' &&
          id &&
          action === 'extra-notice'
        ) {
          const docs = bookingTime.documents(sessionToken, id);
          const extensionId = requestUrl.searchParams.get('extension');
          if (extensionId) {
            const doc = docs.documents.find((d) => d.extensionId === extensionId);
            if (!doc) throw new AuthError(404, 'MARKET_NOT_FOUND');
            if (requestUrl.searchParams.get('format') === 'html') {
              res.writeHead(200, {
                ...securityHeaders,
                'Content-Type': 'text/html; charset=utf-8',
              });
              res.end(renderPaymentNotice(doc, requestUrl.searchParams.get('lang') || 'th'));
              return;
            }
            result = doc;
          } else result = docs;
        } else if (req.method === 'POST' && resource === 'bookings' && id && action === 'extend')
          result = bookingTime.propose(sessionToken, id, body);
        else if (
          req.method === 'POST' &&
          resource === 'bookings' &&
          id &&
          action === 'extension-response'
        )
          result = bookingTime.respond(sessionToken, id, body);
        else if (req.method === 'POST' && resource === 'bookings' && id && action === 'courtesy')
          result = bookingTime.courtesy(sessionToken, id, body);
        else if (
          req.method === 'POST' &&
          resource === 'bookings' &&
          id &&
          action === 'time-release'
        )
          result = bookingTime.release(sessionToken, id, body);
        else if (req.method === 'GET' && resource === 'blocked' && !id)
          result = operations.blocks(sessionToken);
        else if (req.method === 'POST' && resource === 'notification-preferences' && !id)
          result = operations.savePreferences(sessionToken, body);
        else if (req.method === 'POST' && resource === 'profiles' && id && action === 'block')
          result = operations.block(sessionToken, id, body);
        else if (req.method === 'POST' && resource === 'profiles' && id && action === 'report')
          result = operations.report(sessionToken, id, body);
        else if (req.method === 'POST' && resource === 'bookings' && id && action === 'issue')
          result = operations.issue(sessionToken, id, body);
        else if (req.method === 'GET' && resource === 'availability' && !id)
          result = community.list(sessionToken, Object.fromEntries(requestUrl.searchParams));
        else if (req.method === 'GET' && resource === 'availability' && id && !action)
          result = community.detail(sessionToken, id);
        else if (req.method === 'POST' && resource === 'availability' && !id)
          result = community.save(sessionToken, body);
        else if (req.method === 'POST' && resource === 'availability' && id && action === 'edit')
          result = community.save(sessionToken, body, id);
        else if (req.method === 'POST' && resource === 'availability' && id && action === 'close')
          result = community.close(sessionToken, id, body);
        else if (req.method === 'POST' && resource === 'availability' && id && action === 'request')
          result = community.request(sessionToken, id, body);
        else if (req.method === 'GET' && resource === 'people' && !id)
          result = community.people(sessionToken, requestUrl.searchParams.get('kind'));
        else if (req.method === 'GET' && resource === 'profiles' && id && !action)
          result = community.profile(sessionToken, id);
        else if (
          req.method === 'POST' &&
          resource === 'profiles' &&
          id &&
          action === 'relationship'
        )
          result = community.relationship(sessionToken, id, body);
        else if (req.method === 'POST' && resource === 'reviews' && id && action === 'report')
          result = community.report(sessionToken, id, body);
        else if (req.method === 'POST' && resource === 'bookings' && id && action === 'review')
          result = community.review(sessionToken, id, body);
        else if (req.method === 'GET' && resource === 'earnings' && !id)
          result = community.earnings(sessionToken);
        else if (req.method === 'POST' && resource === 'fee-preview' && !id) {
          market.actor(sessionToken);
          result = fees.quote(body.amount);
        } else if (req.method === 'GET' && resource === 'posts' && !id)
          result = market.list(sessionToken, Object.fromEntries(requestUrl.searchParams));
        else if (req.method === 'GET' && resource === 'posts' && id && !action)
          result = market.detail(sessionToken, id);
        else if (req.method === 'GET' && resource === 'mine' && !id)
          result = market.mine(sessionToken);
        else if (req.method === 'GET' && resource === 'notices' && !id)
          result = market.notices(sessionToken);
        else if (req.method === 'GET' && resource === 'bookings' && id && !action)
          result = market.getBooking(sessionToken, id);
        else if (
          req.method === 'GET' &&
          resource === 'bookings' &&
          id &&
          action === 'payment-notice'
        ) {
          result = market.paymentNotice(sessionToken, id);
          if (requestUrl.searchParams.get('format') === 'html') {
            const html = renderPaymentNotice(result, requestUrl.searchParams.get('lang'));
            res.writeHead(200, { ...securityHeaders, 'Content-Type': 'text/html; charset=utf-8' });
            res.end(html);
            return;
          }
        } else if (req.method === 'POST' && resource === 'posts' && !id)
          result = market.create(sessionToken, body);
        else if (req.method === 'POST' && resource === 'posts' && action === 'offer')
          result = market.offer(sessionToken, id, body);
        else if (req.method === 'POST' && resource === 'posts' && action === 'accept')
          result = market.accept(sessionToken, id, body);
        else if (req.method === 'POST' && resource === 'posts' && action === 'close')
          result = market.closePost(sessionToken, id);
        else if (req.method === 'POST' && resource === 'bookings' && action === 'change')
          result = market.change(sessionToken, id, body);
        else if (req.method === 'POST' && resource === 'bookings' && action === 'handover-code')
          result = market.handoverCode(sessionToken, id);
        else if (req.method === 'POST' && resource === 'bookings' && action === 'handover')
          result = market.handover(sessionToken, id, body);
        else if (req.method === 'POST' && resource === 'notices' && id && !action)
          result = market.readNotice(sessionToken, id);
        else throw new AuthError(404, 'MARKET_NOT_FOUND');
        send(200, result);
        return;
      }
      if (req.method === 'GET') {
        if (path === '/api/auth/me') result = auth.me(sessionToken);
        else if (path === '/api/auth/methods') result = providers.capabilities();
        else if (path === '/api/auth/countries') result = countries;
        else if (path === '/api/trust/status')
          result = {
            ...trust.status(sessionToken),
            workEligible: worker.status(sessionToken).workEligible,
          };
        else if (path === '/api/account/status') result = worker.status(sessionToken);
        else if (path === '/api/account/delete') result = accountDeletion.preview(sessionToken);
        else if (/^\/api\/auth\/oauth\/(google|facebook|thaid)\/callback$/.test(path)) {
          const provider = path.split('/')[4];
          let cookies = [flowCookie('', true)],
            target = '/?login_error=PROVIDER_INVALID';
          try {
            const login = await trust.oauthCallback(
              provider,
              requestUrl.searchParams.get('state'),
              readCookie(flowCookieName),
              requestUrl.searchParams.get('code'),
            );
            if (login.token) cookies.push(cookie(login.token));
            target = login.linked ? '/?linked=1' : '/?signed_in=1';
          } catch (error) {
            const allowed = [
              'PROVIDER_NOT_CONFIGURED',
              'OAUTH_STATE_INVALID',
              'ACCOUNT_LINK_CONFLICT',
              'ACCOUNT_LINK_REQUIRED',
              'PROVIDER_UNAVAILABLE',
              'REAUTH_REQUIRED',
            ];
            target =
              '/?login_error=' + (allowed.includes(error.code) ? error.code : 'PROVIDER_INVALID');
          }
          res.writeHead(303, { ...securityHeaders, Location: target, 'Set-Cookie': cookies });
          res.end();
          return;
        } else if (path === '/api/health')
          result = {
            ok: true,
            venueDiscoveryVersion: 2,
            recoveryChannel: 'email',
            smsRecoveryEnabled: false,
            emailDelivery: mailMode === 'outbox' ? 'local-outbox' : 'email',
            marketplace: 'database-pilot',
            paymentsEnabled: false,
            demoAvailable: !!demo,
          };
        else throw new AuthError(404, 'NOT_FOUND');
      } else
        switch (path) {
          case '/api/demo/state':
            if (!demo) throw new AuthError(404, 'NOT_FOUND');
            result = demo.save(readCookie('winwin_demo'), body);
            break;
          case '/api/auth/signup':
            result = await auth.challenge('signup', body, ip);
            break;
          case '/api/auth/forgot':
            result = await auth.challenge('reset', body, ip);
            break;
          case '/api/auth/verify':
            result = auth.verify(body, ip);
            break;
          case '/api/auth/oauth/start': {
            const start = await trust.oauthStart(body.provider, body, sessionToken, ip);
            result = { url: start.url };
            extra['Set-Cookie'] = flowCookie(start.browser);
            break;
          }
          case '/api/auth/email/start':
            result = await trust.emailStart(body, sessionToken, ip);
            break;
          case '/api/auth/email/verify':
            result = trust.emailVerify(body, sessionToken, ip);
            break;
          case '/api/auth/phone/start':
            result = await trust.phoneStart(body, sessionToken, ip);
            break;
          case '/api/auth/phone/verify': {
            const login = await trust.phoneVerify(body, ip);
            result = login.linked ? { linked: true } : { user: login.user };
            if (login.token) extra['Set-Cookie'] = cookie(login.token);
            break;
          }
          case '/api/trust/identity/start':
            result = await trust.identityStart(sessionToken, body);
            break;
          case '/api/trust/identity/refresh':
            result = {
              ...(await trust.identityRefresh(sessionToken)),
              workEligible: worker.status(sessionToken).workEligible,
            };
            break;
          case '/api/trust/work-access':
            result = worker.requireWork(sessionToken);
            break;
          case '/api/account/mode':
            result = worker.mode(sessionToken, body);
            break;
          case '/api/account/photo':
            result = photos.save(sessionToken, body);
            break;
          case '/api/account/worker-profile':
            result = worker.saveProfile(sessionToken, body);
            break;
          case '/api/account/bank':
            result = await worker.bankSubmit(sessionToken, body);
            break;
          case '/api/account/bank/refresh':
            result = await worker.bankRefresh(sessionToken);
            break;
          case '/api/account/delete':
            result = accountDeletion.delete(sessionToken, body);
            extra['Set-Cookie'] = cookie('', true);
            break;
          case '/api/account/use-service':
            worker.requirePhone(sessionToken);
            result = { allowed: true };
            break;
          case '/api/auth/resend':
            result = await auth.resend(body, ip);
            break;
          case '/api/auth/reset':
            result = await auth.reset(body, ip);
            extra['Set-Cookie'] = cookie('', true);
            break;
          case '/api/auth/login': {
            const login = await auth.login(body, ip);
            result = { user: login.user };
            extra['Set-Cookie'] = cookie(login.token);
            break;
          }
          case '/api/auth/logout':
            result = auth.logout(sessionToken);
            extra['Set-Cookie'] = cookie('', true);
            break;
          case '/api/auth/reauth': {
            const login = await auth.reauth(sessionToken, body);
            result = { ok: true };
            extra['Set-Cookie'] = cookie(login.token);
            break;
          }
          case '/api/auth/pin/set':
            result = await auth.setPin(sessionToken, body);
            break;
          case '/api/auth/pin/remove':
            result = auth.removePin(sessionToken);
            break;
          case '/api/auth/pin/lock':
            result = auth.lock(sessionToken);
            break;
          case '/api/auth/pin/unlock':
            result = await auth.unlock(sessionToken, body, ip);
            break;
          default:
            throw new AuthError(404, 'NOT_FOUND');
        }
      send(200, result, extra);
    } catch (error) {
      const status = error instanceof AuthError ? error.status : 500;
      send(
        status,
        {
          error: status === 500 ? 'INTERNAL_ERROR' : error.code,
          ...(status !== 500 && error.details ? error.details : {}),
        },
        status === 429 ? { 'Retry-After': '30' } : {},
      );
    } finally {
      busy--;
    }
  });
  server.headersTimeout = 10000;
  server.requestTimeout = 15000;
  server.keepAliveTimeout = 5000;
  const cleanup = setInterval(() => auth.clean(), 60 * 60 * 1000);
  cleanup.unref();
  const reminderTick = () => {
    try {
      bookingTime.expire();
      operations.tick();
    } catch (error) {
      console.error('Reminder scan failed:', error.code || error.name);
    }
  };
  reminderTick();
  const reminderTimer = setInterval(reminderTick, 30000);
  reminderTimer.unref();
  const locationCleanup = setInterval(() => locations.cleanup(), 30000);
  locationCleanup.unref();
  server.on('close', () => {
    clearInterval(cleanup);
    clearInterval(locationCleanup);
    clearInterval(reminderTimer);
    auth.close();
  });
  return {
    server,
    auth,
    trust,
    providers,
    locations,
    worker,
    market,
    admin,
    fees,
    collab,
    community,
    operations,
    bookingTime,
    supportService,
    reports,
    reportArchive,
    refundReview,
    venues,
    origin,
  };
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { server, origin } = await createApp();
  const port = Number(process.env.WINWIN_PORT || 3000),
    host = process.env.WINWIN_HOST || '127.0.0.1';
  server.listen(port, host, () => console.log(`Winwin: ${origin}`));
  server.on('error', (error) => {
    console.error(
      `Cannot start Winwin (${error.code || 'SERVER_ERROR'}). Check local network permission and port.`,
    );
    server.emit('close');
    process.exitCode = 1;
  });
  const stop = () => server.close(() => process.exit(0));
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
}
