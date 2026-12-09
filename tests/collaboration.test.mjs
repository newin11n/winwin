import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { Readable } from 'node:stream';
import { deflateSync } from 'node:zlib';
import { createApp } from '../server/main.mjs';
import { sanitizePng } from '../server/collaboration.mjs';
const fails = (fn, code) => assert.throws(fn, (e) => e.code === code);
function png({ metadata = false, width = 1 } = {}) {
  const part = (name, data) => {
    const type = Buffer.from(name),
      out = Buffer.alloc(data.length + 12);
    out.writeUInt32BE(data.length);
    type.copy(out, 4);
    data.copy(out, 8);
    let crc = 0xffffffff;
    for (const b of Buffer.concat([type, data])) {
      crc ^= b;
      for (let n = 0; n < 8; n++) crc = crc & 1 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1;
    }
    out.writeUInt32BE((crc ^ 0xffffffff) >>> 0, data.length + 8);
    return out;
  };
  const h = Buffer.alloc(13);
  h.writeUInt32BE(width);
  h.writeUInt32BE(1, 4);
  h[8] = 8;
  h[9] = 6;
  return Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    part('IHDR', h),
    ...(metadata ? [part('tEXt', Buffer.from('GPS SECRET LOCATION'))] : []),
    part('IDAT', deflateSync(Buffer.from([0, 255, 210, 0, 255]))),
    part('IEND', Buffer.alloc(0)),
  ]);
}
const data = (b) => 'data:image/png;base64,' + b.toString('base64');
async function fixture(t) {
  const dir = await mkdtemp(join(tmpdir(), 'winwin-collab-'));
  let now = Date.now();
  const options = {
      env: { WINWIN_DATA: dir },
      database: join(dir, 'db.sqlite'),
      clock: () => now,
      mail: async () => {},
    },
    f = await createApp(options),
    a = f.auth;
  for (const [i, user] of ['customer', 'worker', 'other', 'staff', 'owner'].entries()) {
    a.run(
      'INSERT INTO users VALUES(?,?,?,?,?,?)',
      user,
      user + '@example.test',
      user,
      'disabled',
      'client',
      now,
    );
    a.run(
      'INSERT INTO account_details VALUES(?,?,1,?,1,0)',
      user,
      user + '@example.test',
      '+668' + String(11111111 + i),
    );
    a.run(
      'INSERT INTO sessions(token_hash,user_id,created_at,expires_at,last_seen,reauth_at) VALUES(?,?,?,?,?,?)',
      a.digest(user),
      user,
      now,
      now + 86400000,
      now,
      now,
    );
  }
  a.run("INSERT INTO admin_roles VALUES('staff','staff',?)", now);
  a.run("INSERT INTO admin_roles VALUES('owner','super',?)", now);
  for (const job of ['job', 'otherjob']) {
    a.run(
      "INSERT INTO market_posts VALUES(?,?,?,?,?,?,?,?,?,?,?,'assigned',?)",
      'post' + job,
      'customer',
      'Test queue',
      'concert',
      'Venue',
      'City',
      'Sample test request',
      now,
      now + 3600000,
      100,
      100000,
      now,
    );
    a.run(
      "INSERT INTO market_offers VALUES(?,?,?,?,?,'accepted',1,?)",
      'offer' + job,
      'post' + job,
      'worker',
      10000,
      'Test quote',
      now,
    );
    a.run(
      "INSERT INTO market_bookings VALUES(?,?,?,?,?,?,'accepted','not_collected',1,?,?)",
      job,
      'post' + job,
      'offer' + job,
      'customer',
      'worker',
      10000,
      now,
      now,
    );
    a.run(
      "INSERT INTO job_assignments(job_id,customer_id,worker_id,status) VALUES(?,?,?,'accepted')",
      job,
      'customer',
      'worker',
    );
  }
  t.after(async () => {
    await a.dummy;
    a.close();
    await rm(dir, { recursive: true, force: true });
  });
  async function request(path, actor, body, headers = {}) {
    const req = Readable.from(body === undefined ? [] : [Buffer.from(JSON.stringify(body))]);
    Object.assign(req, {
      method: body === undefined ? 'GET' : 'POST',
      url: path,
      headers: {
        host: '127.0.0.1:3000',
        origin: 'http://127.0.0.1:3000',
        'content-type': 'application/json',
        'x-winwin-request': '1',
        cookie: actor ? 'winwin_dev=' + actor : '',
        ...headers,
      },
      socket: { remoteAddress: 'test' },
    });
    return new Promise((resolve) => {
      const res = {
        destroyed: false,
        writeHead(status, headers) {
          this.status = status;
          this.headers = headers;
        },
        end(value) {
          resolve({
            status: this.status,
            headers: this.headers,
            value: this.headers['Content-Type'].startsWith('application/json')
              ? JSON.parse(value)
              : value,
          });
        },
      };
      f.server.emit('request', req, res);
    });
  }
  return { ...f, options, request, tick: (ms) => (now += ms) };
}
test('private booking chat is durable, idempotent, paginated and read receipts are participant scoped', async (t) => {
  const f = await fixture(t),
    c = f.collab;
  fails(() => c.messages('other', 'job'), 'MARKET_NOT_FOUND');
  fails(() => c.send('staff', 'job', { text: 'x', nonce: 'x'.repeat(16) }), 'ADMIN_FORBIDDEN');
  const first = c.send('customer', 'job', {
    text: 'Meet at gate A <script>alert(1)</script>',
    nonce: 'nonce_customer_0001',
  });
  assert.equal(
    c.send('customer', 'job', { text: 'same retry', nonce: 'nonce_customer_0001' }).id,
    first.id,
  );
  assert.equal(c.messages('worker', 'job').unread, 1);
  fails(() => c.send('worker', 'job', { text: '  ', nonce: 'x'.repeat(16) }), 'CHAT_INVALID');
  fails(() => c.send('worker', 'job', { text: 'x', nonce: 'short' }), 'CHAT_INVALID');
  const foreign = c.send('worker', 'otherjob', {
    text: 'Another booking',
    nonce: 'nonce_worker_0002',
  });
  fails(() => c.read('worker', 'job', { lastId: foreign.id }), 'CHAT_INVALID');
  c.read('worker', 'job', { lastId: first.id });
  assert.equal(c.messages('worker', 'job').unread, 0);
  assert.equal(c.messages('customer', 'job').otherReadThrough, first.id);
  for (let i = 0; i < 28; i++)
    c.send('customer', 'job', {
      text: 'Earlier message ' + i,
      nonce: 'message_number_' + String(i).padStart(4, '0'),
    });
  f.tick(60001);
  for (let i = 28; i < 55; i++)
    c.send('customer', 'job', {
      text: 'More messages ' + i,
      nonce: 'message_number_' + String(i).padStart(4, '0'),
    });
  const latest = c.messages('worker', 'job');
  assert.equal(latest.messages.length, 50);
  assert(latest.hasOlder);
  assert(c.messages('worker', 'job', latest.messages[0].id).messages.length > 0);
  const restarted = await createApp(f.options);
  assert.equal(restarted.collab.messages('worker', 'job').messages.length, 50);
  await restarted.auth.dummy;
  restarted.auth.close();
});
test('uploaded PNG is bounded, sanitized, encrypted and available only for its booking', async (t) => {
  const f = await fixture(t),
    raw = png({ metadata: true }),
    clean = sanitizePng(data(raw));
  assert(!clean.bytes.includes(Buffer.from('GPS SECRET')));
  assert.equal(clean.width, 1);
  const upload = f.collab.upload('worker', 'job', {
    kind: 'evidence',
    category: 'arrival',
    caption: 'Arrived at gate A',
    data: data(raw),
    nonce: 'evidence_nonce_0001',
  });
  assert.equal(
    f.collab.upload('worker', 'job', {
      kind: 'evidence',
      category: 'arrival',
      caption: 'Retry same photo',
      data: data(raw),
      nonce: 'evidence_nonce_0001',
    }).mediaId,
    upload.mediaId,
  );
  assert.equal(f.collab.evidence('customer', 'job').evidence[0].id, upload.mediaId);
  assert(f.collab.media('customer', 'job', upload.mediaId).equals(clean.bytes));
  fails(() => f.collab.media('other', 'job', upload.mediaId), 'MARKET_NOT_FOUND');
  fails(() => f.collab.media('customer', 'otherjob', upload.mediaId), 'MEDIA_NOT_FOUND');
  const stored = f.auth.get('SELECT * FROM booking_media');
  assert(!stored.box.includes(clean.bytes.toString('base64')));
  assert(!JSON.stringify(f.auth.db.prepare('SELECT * FROM audit').all()).includes('GPS SECRET'));
  fails(
    () => sanitizePng('data:image/svg+xml;base64,' + Buffer.from('<svg/>').toString('base64')),
    'MEDIA_INVALID',
  );
  const bad = Buffer.from(raw);
  bad[bad.length - 1] ^= 1;
  fails(() => sanitizePng(data(bad)), 'MEDIA_INVALID');
  fails(() => sanitizePng(data(png({ width: 90000 }))), 'MEDIA_INVALID');
  f.auth.run("UPDATE market_bookings SET status='completed' WHERE id='job'");
  fails(
    () => f.collab.send('worker', 'job', { text: 'Late message', nonce: 'late_nonce_00001' }),
    'CHAT_READ_ONLY',
  );
  assert(f.collab.media('customer', 'job', upload.mediaId));
});
test('HTTP media routes do not leak to outsiders; staff evidence access needs an open case and cannot read chat images', async (t) => {
  const f = await fixture(t);
  const payload = {
    kind: 'evidence',
    category: 'queue',
    caption: 'Queue at gate A',
    data: data(png()),
    nonce: 'http_image_nonce_001',
  };
  assert.equal((await f.request('/api/jobs/job/upload', 'other', payload)).status, 404);
  assert.equal(
    (
      await f.request('/api/jobs/job/upload', 'worker', payload, {
        origin: 'https://foreign.example',
      })
    ).status,
    403,
  );
  let r = await f.request('/api/jobs/job/upload', 'worker', payload);
  assert.equal(r.status, 200);
  const mediaId = r.value.mediaId;
  r = await f.request('/api/jobs/job/media/' + mediaId, 'customer');
  assert.equal(r.headers['Content-Type'], 'image/png');
  assert.equal(r.headers['Cache-Control'], 'no-store');
  assert(Buffer.isBuffer(r.value));
  assert.equal((await f.request('/api/jobs/job/media/' + mediaId, 'other')).status, 404);
  assert.equal((await f.request('/api/admin/evidence/job', 'staff')).status, 403);
  f.admin.createTicket('customer', {
    bookingId: 'job',
    subject: 'Please check the queue',
    details: 'Need help finding the meeting point',
  });
  r = await f.request('/api/admin/evidence/job', 'staff');
  assert.equal(r.value.evidence.length, 1);
  assert(!JSON.stringify(r.value).includes('amount'));
  assert.equal(
    (await f.request('/api/admin/evidence/job?media=' + mediaId, 'staff')).headers['Content-Type'],
    'image/png',
  );
  const chat = f.collab.upload('customer', 'job', {
    ...payload,
    kind: 'chat',
    nonce: 'chat_image_nonce_0001',
  });
  assert.equal(
    (await f.request('/api/admin/evidence/job?media=' + chat.mediaId, 'staff')).status,
    404,
  );
  f.auth.run("UPDATE sessions SET locked=1 WHERE user_id='worker'");
  assert.equal((await f.request('/api/jobs/job/messages', 'worker')).status, 423);
  assert.equal((await f.request('/api/jobs/job/messages')).status, 401);
});

test('GPS client asks app consent before device location, stops on hidden, and ignores late callbacks', async () => {
  const { readFile } = await import('node:fs/promises'),
    { default: vm } = await import('node:vm'),
    source = await readFile(new URL('../public/booking-live.js', import.meta.url), 'utf8');
  const events = {},
    listeners = {},
    elements = new Map(),
    host = {
      isConnected: true,
      dataset: {},
      innerHTML: '',
      querySelector(selector) {
        if (!elements.has(selector))
          elements.set(selector, {
            innerHTML: '',
            textContent: '',
            hidden: false,
            disabled: false,
            value: '',
          });
        return elements.get(selector);
      },
      addEventListener: (name, fn) => (listeners[name] = fn),
    };
  const doc = { hidden: false, addEventListener: (name, fn) => (events[name] = fn) },
    win = { addEventListener: (name, fn) => (events[name] = fn) };
  let reads = 0,
    watches = 0,
    clears = 0,
    callback,
    sharing = false,
    point = null,
    phase = 'not_departed';
  const calls = [];
  const navigator = {
    geolocation: {
      getCurrentPosition(fn) {
        reads++;
        fn({ coords: { latitude: 13.7, longitude: 100.5, accuracy: 12 }, timestamp: Date.now() });
      },
      watchPosition(fn) {
        watches++;
        callback = fn;
        return 42;
      },
      clearWatch() {
        clears++;
      },
    },
  };
  const booking = { booking: { id: 'test', role: 'worker', status: 'accepted' } };
  const api = async (path, body) => {
    calls.push({ path, body });
    if (path.endsWith('/messages')) return { messages: [], unread: 0, hasOlder: false };
    if (path.endsWith('/evidence')) return { evidence: [] };
    if (path === 'market/bookings/test') return booking;
    if (path.endsWith('/phase')) {
      phase = body.phase;
      return {};
    }
    if (path.endsWith('/start')) {
      sharing = true;
      return { expiresAt: Date.now() + 1800000 };
    }
    if (path.endsWith('/stop')) {
      sharing = false;
      point = null;
      return {};
    }
    if (path.endsWith('/update')) {
      point = { ...body };
      return {};
    }
    return { phase, sharing, point, expiresAt: Date.now() + 1800000 };
  };
  vm.runInNewContext(source, {
    window: win,
    document: doc,
    navigator,
    Intl,
    Date,
    setInterval: () => 1,
    clearInterval: () => {},
    fetch: () => Promise.resolve(),
    crypto: { randomUUID: () => 'test-nonce-123456' },
  });
  const ui = win.WinwinLive;
  await ui.mount({ el: host, api, data: booking, userId: 'worker', lang: 'th' });
  assert.equal(reads, 0);
  assert.equal(watches, 0);
  assert(!calls.some((c) => c.path.endsWith('/start')));
  const settle = async () => {
    for (let i = 0; i < 15; i++) await new Promise((r) => setImmediate(r));
  };
  const click = async (action) => {
    listeners.click({ target: { closest: () => ({ dataset: { liveAction: action } }) } });
    await settle();
  };
  await click('phase-traveling');
  assert.equal(reads, 0);
  await click('consent');
  assert.equal(reads, 0);
  assert(elements.get('[data-live-geo]').innerHTML.includes('อนุญาตและเริ่มแชร์'));
  await click('start');
  assert.equal(reads, 1);
  assert.equal(watches, 1);
  assert(calls.some((c) => c.path.endsWith('/start') && c.body.consent === true));
  assert(sharing);
  doc.hidden = true;
  events.visibilitychange();
  await settle();
  assert(clears > 0);
  assert(!sharing);
  const updates = calls.filter((c) => c.path.endsWith('/update')).length;
  await callback({
    coords: { latitude: 12, longitude: 99, accuracy: 10 },
    timestamp: Date.now() + 10000,
  });
  assert.equal(calls.filter((c) => c.path.endsWith('/update')).length, updates);
  doc.hidden = false;
  for (const lang of ['en', 'zh']) {
    await ui.mount({ el: host, api, data: booking, userId: 'worker', lang });
    assert(!/[\u0E00-\u0E7F]/.test(host.innerHTML));
  }
  await ui.unmount();
  assert(!/localStorage|sessionStorage|document.cookie/.test(source));
});
