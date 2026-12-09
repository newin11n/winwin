import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import vm from 'node:vm';
import { createApp } from '../server/main.mjs';
const fails = (fn, code) => assert.throws(fn, (e) => e.code === code);
async function fixture(t) {
  const dir = await mkdtemp(join(tmpdir(), 'winwin-admin-'));
  let now = Date.now();
  const f = await createApp({
      env: { WINWIN_DATA: dir },
      database: ':memory:',
      clock: () => now,
      mail: async () => {},
    }),
    a = f.auth;
  for (const id of ['owner', 'staff', 'user', 'second']) {
    a.run(
      'INSERT INTO users VALUES(?,?,?,?,?,?)',
      id,
      id + '@example.test',
      id,
      'disabled',
      'client',
      now,
    );
    a.run(
      'INSERT INTO account_details VALUES(?,?,1,?,1,0)',
      id,
      id + '@example.test',
      '+668' + { owner: '11111111', staff: '22222222', user: '33333333', second: '44444444' }[id],
    );
    a.run(
      'INSERT INTO sessions(token_hash,user_id,created_at,expires_at,last_seen,reauth_at) VALUES(?,?,?,?,?,?)',
      a.digest(id),
      id,
      now,
      now + 86400000,
      now,
      now,
    );
  }
  a.run("INSERT INTO admin_roles VALUES('owner','super',?)", now);
  a.run("INSERT INTO admin_roles VALUES('staff','staff',?)", now);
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
            value: this.headers['Content-Type']?.includes('application/json')
              ? JSON.parse(value)
              : String(value),
          });
        },
      };
      f.server.emit('request', req, res);
    });
  }
  return { ...f, request, tick: (n) => (now += n) };
}
test('staff cannot see finance or audit, escalate privileges or override roles using request inputs', async (t) => {
  const f = await fixture(t),
    ad = f.admin;
  assert.equal(ad.me('staff').role, 'staff');
  assert.equal(ad.me('staff').finance, false);
  fails(() => ad.finance('staff'), 'ADMIN_FORBIDDEN');
  fails(() => ad.roles('staff'), 'ADMIN_FORBIDDEN');
  fails(() => ad.audit('staff'), 'ADMIN_FORBIDDEN');
  fails(() => ad.role('staff', 'staff', { role: 'super' }), 'ADMIN_FORBIDDEN');
  fails(() => ad.overview('user'), 'ADMIN_FORBIDDEN');
  const all = JSON.stringify([
    ad.overview('staff'),
    ad.users('staff'),
    ad.jobs('staff'),
    ad.tickets('staff'),
  ]);
  assert(
    !/agreedTotal|amount|payment_status|password_hash|accountNumber|name_box|details_box/.test(all),
  );
  assert.equal((await f.request('/api/admin/finance', 'staff')).status, 403);
  assert.equal((await f.request('/api/admin/fee-policy', 'staff')).status, 403);
  assert.equal(
    (await f.request('/api/admin/fee-policy', 'staff', { feeBps: 1, vatStatus: 'registered' }))
      .status,
    403,
  );
  assert.equal((await f.request('/api/admin/fee-policy', 'owner')).value.feeBps, 1500);
  assert.equal((await f.request('/api/admin/roles/staff', 'staff', { role: 'super' })).status, 403);
  assert.equal(
    (await f.request('/api/admin/overview?role=super', 'staff')).value.agreedTotal,
    undefined,
  );
  assert.equal((await f.request('/api/market/posts', 'staff')).status, 403);
  assert.equal((await f.request('/api/market/mine', 'staff')).status, 403);
  assert.equal((await f.request('/api/admin/me', 'user')).status, 403);
  assert.equal((await f.request('/api/admin/me')).status, 401);
});
test('support requests reach staff, staff manages tickets and announcements without finance access', async (t) => {
  const f = await fixture(t),
    a = f.admin;
  const ticket = a.createTicket('user', {
    subject: 'หาจุดนัดพบไม่เจอ',
    details: 'ทางเข้าปิด ขอเจ้าหน้าที่ช่วยประสานผู้รับงาน',
  });
  assert.equal(a.tickets('staff').tickets[0].id, ticket.id);
  a.ticket('staff', ticket.id, { status: 'in_progress', note: 'ประสานผู้รับงานเพื่อนัดจุดใหม่' });
  assert.equal(a.tickets('owner').tickets[0].assigned_to, 'staff');
  const own = await f.request('/api/support', 'user');
  assert.equal(own.value.tickets[0].status, 'in_progress');
  assert(!JSON.stringify(own).includes('staff_note'));
  assert.equal((await f.request('/api/support', 'second')).value.tickets.length, 0);
  a.publish('staff', {
    title: 'ฝนตกหนัก โปรดเผื่อเวลา',
    body: 'นัดรับคิวในจุดที่ปลอดภัยจากฝนและตรวจสอบเส้นทาง',
    active: true,
  });
  assert.equal(a.publicAnnouncements().announcements.length, 1);
  const announcement = a.announcements('staff').announcements[0];
  a.publish('staff', { ...announcement, active: false });
  assert.equal(a.publicAnnouncements().announcements.length, 0);
  fails(
    () => a.suspend('staff', 'owner', { suspended: true, reason: 'ไม่สามารถระงับเจ้าของระบบได้' }),
    'ADMIN_FORBIDDEN',
  );
  a.suspend('staff', 'user', { suspended: true, reason: 'พบพฤติกรรมที่ต้องตรวจสอบ' });
  fails(() => f.auth.me('user'), 'LOGIN_REQUIRED');
  assert.equal(f.auth.get("SELECT count(*) n FROM account_restrictions WHERE user_id='user'").n, 1);
  a.suspend('staff', 'user', { suspended: false, reason: 'ตรวจสอบและแก้ไขเรียบร้อยแล้ว' });
  assert(!f.auth.get("SELECT * FROM account_restrictions WHERE user_id='user'"));
  assert(a.audit('owner').events.length >= 5);
});
test('super-only role management is immediate, preserves last super, and requires recent authentication', async (t) => {
  const f = await fixture(t),
    a = f.admin;
  assert.equal(a.me('owner').finance, true);
  assert.equal(a.finance('owner').paymentsEnabled, false);
  fails(() => a.role('owner', 'owner', { role: 'staff' }), 'ADMIN_LAST_SUPER');
  a.role('owner', 'staff', { role: 'none' });
  fails(() => a.overview('staff'), 'ADMIN_FORBIDDEN');
  a.role('owner', 'staff', { role: 'staff' });
  f.auth.run("UPDATE account_details SET email_verified=0 WHERE user_id='second'");
  fails(() => a.role('owner', 'second', { role: 'super' }), 'ADMIN_CONTACT_REQUIRED');
  f.auth.run("UPDATE account_details SET email_verified=1 WHERE user_id='second'");
  a.role('owner', 'second', { role: 'super' });
  assert.equal(a.me('second').finance, true);
  a.role('owner', 'owner', { role: 'staff' });
  fails(() => a.finance('owner'), 'ADMIN_FORBIDDEN');
  f.tick(300001);
  fails(() => a.role('second', 'staff', { role: 'none' }), 'REAUTH_REQUIRED');
  const r = await f.request(
    '/api/admin/announcements',
    'staff',
    { title: 'ข้อมูลทดสอบ', body: 'ข้อความประกาศทดสอบเท่านั้น', active: true },
    { origin: 'https://foreign.example' },
  );
  assert.equal(r.status, 403);
});
test('admin UI has no live role selector, renders money only after super access, and demo remains separate', async () => {
  const source = await readFile(new URL('../public/admin.js', import.meta.url), 'utf8');
  assert(source.includes("preview=location.pathname==='/demo/admin'"));
  assert(source.includes("page==='finance'&&role==='super'"));
  assert(source.includes("if(preview){error='demoSaved';return;}"));
  assert(!/localStorage|sessionStorage|document.cookie/.test(source));
});

test('rendered staff pages contain no finance menu or amounts, while super pages can render financial data', async () => {
  const source = await readFile(new URL('../public/admin.js', import.meta.url), 'utf8');
  for (const role of ['staff', 'super']) {
    const listeners = {},
      root = { innerHTML: '', addEventListener: (name, fn) => (listeners[name] = fn) },
      doc = { getElementById: () => root, documentElement: {} };
    const fetch = async (url) => ({
      ok: true,
      json: async () =>
        url.endsWith('/me')
          ? { role }
          : url.endsWith('/overview')
            ? { users: 10, openTickets: 2, activeJobs: 3 }
            : url.endsWith('/finance')
              ? {
                  agreedTotal: 123456,
                  bookings: [{ id: 'example', amount: 123456, status: 'near' }],
                }
              : {},
    });
    await vm.runInNewContext(source, {
      document: doc,
      location: { pathname: '/admin' },
      fetch,
      Intl,
      Date,
    });
    const click = async (key, value) => {
      listeners.click({
        target: {
          closest: (selector) =>
            selector === '[data-' + key + ']' ? { dataset: { [key]: value } } : null,
        },
      });
      for (let i = 0; i < 8; i++) await new Promise((r) => setImmediate(r));
    };
    assert(!root.innerHTML.includes('data-preview-role'));
    for (const lang of ['th', 'en', 'zh']) {
      await click('lang', lang);
      for (const page of [
        'overview',
        'users',
        'jobs',
        'tickets',
        'announcements',
        ...(role === 'super' ? ['finance', 'roles', 'audit'] : []),
      ]) {
        await click('page', page);
        assert(!root.innerHTML.includes('undefined'));
        if (lang !== 'th')
          assert(
            !/[\u0E00-\u0E7F]/.test(root.innerHTML.replace('ไทย', '')),
            role + ' ' + page + ' ' + lang,
          );
        if (role === 'staff') {
          assert(!root.innerHTML.includes('data-page="finance"'));
          assert(!root.innerHTML.includes('data-page="roles"'));
          assert(!root.innerHTML.includes('1,234.56'));
        } else if (page === 'finance') assert(root.innerHTML.includes('1,234.56'));
      }
    }
  }
});

test('ticket triage is versioned, keeps assignment ownership and supports real inbox filters', async (t) => {
  const f = await fixture(t),
    a = f.admin;
  f.auth.run("INSERT INTO admin_roles VALUES('second','staff',?)", Date.now());
  const first = a.createTicket('user', {
      subject: 'Queue meeting point request',
      details: 'Please help locate the agreed meeting entrance.',
    }),
    second = a.createTicket('user', {
      subject: 'Profile update assistance',
      details: 'Need help updating profile details.',
    });
  a.ticketOps('staff', first.id, {
    version: 0,
    priority: 'urgent',
    claim: true,
    reason: 'Active booking requires immediate assistance',
  });
  let row = a.tickets('staff', { owner: 'mine', status: 'in_progress' }).tickets[0];
  assert.equal(row.id, first.id);
  assert.equal(row.ops_version, 1);
  assert.equal(row.priority, 'urgent');
  fails(
    () =>
      a.ticketOps('second', first.id, {
        version: 1,
        priority: 'normal',
        claim: true,
        reason: 'Cannot take another staff assignment',
      }),
    'ADMIN_CASE_CHANGED',
  );
  fails(
    () =>
      a.ticketOps('staff', first.id, {
        version: 0,
        priority: 'high',
        claim: true,
        reason: 'Cannot overwrite a newer triage version',
      }),
    'ADMIN_CASE_CHANGED',
  );
  assert.equal(a.tickets('staff', { owner: 'unassigned' }).tickets[0].id, second.id);
  assert.equal(a.tickets('staff', { q: 'Profile' }).tickets.length, 1);
  assert.equal(a.tickets('staff', { q: "' OR 1=1 --" }).tickets.length, 0);
  a.ticket('second', first.id, {
    status: 'in_progress',
    note: 'Internal coordination without taking ownership',
  });
  assert.equal(a.tickets('owner', { q: first.id }).tickets[0].assigned_to, 'staff');
  assert.equal(
    (
      await f.request('/api/admin/ticket-ops/' + first.id, 'user', {
        version: 1,
        priority: 'urgent',
        claim: true,
        reason: 'Must not access administration',
      })
    ).status,
    403,
  );
  assert.equal((await f.request('/api/admin/tickets?owner=mine', 'staff')).value.tickets.length, 1);
  assert.equal(f.auth.get('SELECT count(*) n FROM support_triage_history').n, 1);
});
test('SOP is downloadable only for staff in live mode and sample access contains no customer records', async (t) => {
  const f = await fixture(t);
  assert.equal((await f.request('/api/admin/sop?format=html', 'user')).status, 403);
  assert.equal((await f.request('/api/admin/sop?format=markdown')).status, 401);
  const html = await f.request('/api/admin/sop?format=html', 'staff');
  assert.equal(html.status, 200);
  assert(html.value.includes('รับเรื่องและจัดลำดับ'));
  assert(html.value.includes('บันทึก PDF'));
  assert(html.value.includes('<table>'));
  const md = await f.request('/api/admin/sop?format=markdown', 'owner');
  assert.equal(md.status, 200);
  assert(md.headers['Content-Disposition'].includes('Winwin-SOP-v1.0.md'));
  assert(md.value.includes('## 17.'));
  assert.equal((await f.request('/api/admin/sop?format=unsupported', 'staff')).status, 400);
  const demo = await f.request('/api/demo/sop?format=html');
  assert.equal(demo.status, 200);
  assert(demo.value.includes('ไม่มีข้อมูลผู้ใช้จริง'));
});
