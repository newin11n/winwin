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

test('profile photo upload is authenticated, owner scoped, metadata stripped, durable and removable', async (t) => {
  const f = await fixture(t);
  assert.equal((await f.request('/api/account/photo', null, { data: data(png()) })).status, 401);
  const uploaded = await f.request('/api/account/photo', 'customer', {
    data: data(png({ metadata: true })),
    userId: 'worker',
  });
  assert.equal(uploaded.status, 200);
  assert.match(uploaded.value.photoUrl, /profiles\/customer\/photo/);
  assert.equal(f.auth.get('SELECT count(*) n FROM user_profile_photos').n, 1);
  assert.equal(f.auth.get('SELECT user_id FROM user_profile_photos').user_id, 'customer');
  const read = await f.request('/api/profiles/customer/photo', 'worker');
  assert.equal(read.status, 200);
  assert.equal(Buffer.from(read.value).includes(Buffer.from('GPS SECRET')), false);
  assert.equal((await f.request('/api/profiles/customer/photo', null)).status, 401);
  assert.equal(
    (await f.request('/api/account/photo', 'worker', { data: 'data:image/png;base64,AAAA' }))
      .status,
    400,
  );
  assert.equal(
    (
      await f.request(
        '/api/account/photo',
        'customer',
        { data: data(png()) },
        { origin: 'https://foreign.example' },
      )
    ).status,
    403,
  );
  assert.equal(f.auth.me('customer').user.photoUrl, '/api/profiles/customer/photo');
  await f.request('/api/account/photo', 'worker', { remove: true });
  assert.equal((await f.request('/api/profiles/customer/photo', 'customer')).status, 200);
  await f.request('/api/account/photo', 'customer', { remove: true });
  assert.equal((await f.request('/api/profiles/customer/photo', 'worker')).status, 404);
  assert.equal(f.auth.me('customer').user.photoUrl, null);
});
