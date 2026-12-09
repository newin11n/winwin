import { DatabaseSync } from 'node:sqlite';
import { randomBytes, randomInt, createHmac, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { readFileSync } from 'node:fs';

const derive = promisify(scrypt);
const MINUTE = 60_000;
export class AuthError extends Error {
  constructor(status, code) {
    super(code);
    this.status = status;
    this.code = code;
  }
}
const fail = (code, status = 400) => {
  throw new AuthError(status, code);
};
const token = () => randomBytes(32).toString('base64url');
const emailOf = (v) => (typeof v === 'string' ? v.trim().toLowerCase() : '');
const validEmail = (email) => email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
function passwordPolicy(v) {
  if (typeof v !== 'string' || [...v].length < 15 || [...v].length > 128) fail('PASSWORD_LENGTH');
  if (['123456789012345', 'passwordpassword', 'aaaaaaaaaaaaaaa'].includes(v.toLowerCase()))
    fail('PASSWORD_WEAK');
}
export async function passwordHash(secret) {
  const salt = randomBytes(16).toString('hex');
  const hash = await derive(secret, salt, 64, { N: 131072, r: 8, p: 1, maxmem: 192 * 1024 * 1024 });
  return `scrypt$${salt}$${hash.toString('hex')}`;
}
export async function passwordMatches(secret, record) {
  if (typeof secret !== 'string' || secret.length > 512) return false;
  const [, salt, expected] = record.split('$');
  const hash = await derive(secret, salt, 64, { N: 131072, r: 8, p: 1, maxmem: 192 * 1024 * 1024 });
  const bytes = Buffer.from(expected, 'hex');
  return bytes.length === hash.length && timingSafeEqual(bytes, hash);
}
export class AuthService {
  constructor({ database, secret, mail, clock = Date.now, production = false }) {
    this.db = new DatabaseSync(database);
    this.secret = secret;
    this.mail = mail;
    this.clock = clock;
    this.production = production;
    this.db.exec(readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'));
    this.dummy = passwordHash(token());
  }
  digest(v) {
    return createHmac('sha256', this.secret).update(v).digest('hex');
  }
  get(sql, ...args) {
    return this.db.prepare(sql).get(...args);
  }
  run(sql, ...args) {
    return this.db.prepare(sql).run(...args);
  }
  transaction(fn) {
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const result = fn();
      this.db.exec('COMMIT');
      return result;
    } catch (e) {
      this.db.exec('ROLLBACK');
      throw e;
    }
  }
  audit(event, id = null) {
    this.run('INSERT INTO audit(at,user_id,event) VALUES(?,?,?)', this.clock(), id, event);
  }
  rate(key, max, window) {
    const now = this.clock(),
      digest = this.digest(`rate:${key}`);
    const row = this.get('SELECT * FROM rate_limits WHERE key=?', digest);
    if (row && row.until_at > now && row.count >= max) fail('TOO_MANY_ATTEMPTS', 429);
    if (!row || row.until_at <= now)
      this.run('INSERT OR REPLACE INTO rate_limits VALUES(?,?,?)', digest, 1, now + window);
    else this.run('UPDATE rate_limits SET count=count+1 WHERE key=?', digest);
  }
  clean() {
    const now = this.clock();
    this.run('DELETE FROM challenges WHERE expires_at<?', now - 86400000);
    this.run('DELETE FROM reset_grants WHERE expires_at<?', now);
    this.run('DELETE FROM sessions WHERE expires_at<?', now);
    this.run('DELETE FROM rate_limits WHERE until_at<?', now);
    this.run('DELETE FROM audit WHERE at<?', now - 90 * 86400000);
    this.run('DELETE FROM oauth_flows WHERE expires_at<?', now);
    this.run('DELETE FROM phone_challenges WHERE expires_at<?', now);
    this.run('DELETE FROM email_links WHERE expires_at<?', now);
  }
  async challenge(purpose, data, ip) {
    const email = emailOf(data.email);
    if (!validEmail(email)) fail('INVALID_EMAIL');
    this.rate(`mail-ip:${ip}`, 15, 60 * MINUTE);
    this.rate(`mail-identity:${email}`, 5, 60 * MINUTE);
    this.rate(`mail-resend:${email}`, 1, 30_000);
    let pendingHash = null,
      name = null,
      role = null;
    if (purpose === 'signup') {
      passwordPolicy(data.password);
      name = typeof data.name === 'string' ? data.name.trim() : '';
      if (!name || name.length > 60) fail('INVALID_NAME');
      if (data.terms !== true) fail('TERMS_REQUIRED');
      role = ['worker', 'merchant'].includes(data.role) ? data.role : 'client';
      pendingHash = await passwordHash(data.password);
    } else await this.dummy;
    const user = this.get('SELECT id FROM users WHERE email=?', email);
    const deliver = purpose === 'signup' ? !user : !!user;
    const id = token(),
      code = String(randomInt(1_000_000)).padStart(6, '0'),
      now = this.clock();
    this.transaction(() => {
      this.run('UPDATE challenges SET used=1,pending_hash=NULL WHERE email=? AND used=0', email);
      this.run(
        `INSERT INTO challenges(id,purpose,email,user_id,code_hash,pending_name,pending_hash,pending_role,created_at,expires_at)
        VALUES(?,?,?,?,?,?,?,?,?,?)`,
        id,
        purpose,
        email,
        user?.id || null,
        this.digest(`${id}:${code}`),
        name,
        deliver ? pendingHash : null,
        role,
        now,
        now + 5 * MINUTE,
      );
    });
    // Never return or log the code. Delivery adapter receives it only for an eligible account.
    try {
      if (deliver) await this.mail({ email, code, purpose });
    } catch {
      this.run('UPDATE challenges SET used=1,pending_hash=NULL WHERE id=?', id);
      this.audit('mail_delivery_failed');
    }
    this.audit(`challenge_${purpose}`);
    return { challengeId: id, expiresIn: 300, resendAfter: 30, message: 'CHECK_EMAIL' };
  }
  verify(data, ip) {
    this.rate(`verify-ip:${ip}`, 40, 15 * MINUTE);
    const id = typeof data.challengeId === 'string' ? data.challengeId : '';
    const row = this.get('SELECT * FROM challenges WHERE id=?', id);
    const now = this.clock();
    if (!row || row.used || row.expires_at <= now || row.attempts >= 5) fail('OTP_INVALID');
    this.run('UPDATE challenges SET attempts=attempts+1 WHERE id=?', id);
    const expected = Buffer.from(row.code_hash, 'hex');
    const actual = Buffer.from(this.digest(`${id}:${String(data.code || '')}`), 'hex');
    if (!timingSafeEqual(expected, actual)) fail('OTP_INVALID');
    if (
      (row.purpose === 'signup' && !row.pending_hash) ||
      (row.purpose === 'reset' && !row.user_id)
    )
      fail('OTP_INVALID');
    return this.transaction(() => {
      const consumed = this.run(
        'UPDATE challenges SET used=1,pending_hash=NULL WHERE id=? AND used=0',
        id,
      );
      if (!consumed.changes) fail('OTP_INVALID');
      if (row.purpose === 'signup') {
        if (this.get('SELECT id FROM users WHERE email=?', row.email)) fail('OTP_INVALID');
        const userId = token();
        this.run(
          'INSERT INTO users VALUES(?,?,?,?,?,?)',
          userId,
          row.email,
          row.pending_name,
          row.pending_hash,
          row.pending_role === 'merchant' ? 'client' : row.pending_role,
          now,
        );
        if (row.pending_role === 'merchant')
          this.run("INSERT INTO account_intents VALUES(?,'merchant')", userId);
        this.audit('signup_verified', userId);
        return { verified: true }; // Password login follows; OTP is not a session.
      }
      const resetToken = token();
      this.run(
        'INSERT INTO reset_grants VALUES(?,?,?,0)',
        this.digest(resetToken),
        row.user_id,
        now + 5 * MINUTE,
      );
      return { resetToken };
    });
  }
  async resend(data, ip) {
    const old = this.get('SELECT * FROM challenges WHERE id=?', String(data.challengeId || ''));
    if (!old || old.used || this.clock() - old.created_at > 15 * MINUTE) fail('OTP_INVALID');
    this.rate(`mail-ip:${ip}`, 15, 60 * MINUTE);
    this.rate(`mail-identity:${old.email}`, 5, 60 * MINUTE);
    this.rate(`mail-resend:${old.email}`, 1, 30_000);
    const id = token(),
      code = String(randomInt(1_000_000)).padStart(6, '0'),
      now = this.clock();
    this.transaction(() => {
      const consumed = this.run(
        'UPDATE challenges SET used=1,pending_hash=NULL WHERE id=? AND used=0',
        old.id,
      );
      if (!consumed.changes) fail('OTP_INVALID');
      this.run(
        `INSERT INTO challenges(id,purpose,email,user_id,code_hash,pending_name,pending_hash,pending_role,created_at,expires_at)
        VALUES(?,?,?,?,?,?,?,?,?,?)`,
        id,
        old.purpose,
        old.email,
        old.user_id,
        this.digest(`${id}:${code}`),
        old.pending_name,
        old.pending_hash,
        old.pending_role,
        now,
        now + 5 * MINUTE,
      );
    });
    const eligible = old.purpose === 'signup' ? !!old.pending_hash : !!old.user_id;
    try {
      if (eligible) await this.mail({ email: old.email, code, purpose: old.purpose });
    } catch {
      this.run('UPDATE challenges SET used=1,pending_hash=NULL WHERE id=?', id);
      this.audit('mail_delivery_failed');
    }
    return { challengeId: id, expiresIn: 300, resendAfter: 30, message: 'CHECK_EMAIL' };
  }
  async login(data, ip) {
    const email = emailOf(data.email);
    this.rate(`login-ip:${ip}`, 30, 15 * MINUTE);
    this.rate(`login-account:${email}`, 8, 15 * MINUTE);
    const user = this.get('SELECT * FROM users WHERE email=?', email);
    const valid = await passwordMatches(data.password, user?.password_hash || (await this.dummy));
    // Re-read after hashing so concurrent reset cannot authorize an old password.
    if (
      !valid ||
      !user ||
      this.get('SELECT password_hash FROM users WHERE id=?', user.id)?.password_hash !==
        user.password_hash
    ) {
      this.audit('login_failed');
      fail('LOGIN_INVALID', 401);
    }
    const sessionToken = token(),
      now = this.clock();
    this.run(
      `INSERT INTO sessions(token_hash,user_id,created_at,expires_at,last_seen,reauth_at)
      VALUES(?,?,?,?,?,?)`,
      this.digest(sessionToken),
      user.id,
      now,
      now + 7 * 86400000,
      now,
      now,
    );
    this.audit('login', user.id);
    return { token: sessionToken, user: this.publicUser(user) };
  }
  publicUser(user) {
    const details = this.get('SELECT * FROM account_details WHERE user_id=?', user.id);
    const methods = this.db
      .prepare('SELECT provider FROM identities WHERE user_id=?')
      .all(user.id)
      .map((v) => v.provider);
    return {
      id: user.id,
      name: user.name,
      photoUrl: this.get('SELECT updated_at FROM user_profile_photos WHERE user_id=?', user.id)
        ? '/api/profiles/' + user.id + '/photo'
        : null,
      email: details ? details.contact_email : user.email,
      emailVerified: details ? !!details.email_verified : true,
      phoneVerified:
        !!details?.phone_verified &&
        (!this.production ||
          !!this.get('SELECT live FROM phone_proofs WHERE user_id=?', user.id)?.live),
      phoneMasked: details?.phone ? `••••••${details.phone.slice(-4)}` : null,
      adminRole: this.get('SELECT role FROM admin_roles WHERE user_id=?', user.id)?.role || null,
      passwordEnabled: details ? !!details.password_enabled : true,
      methods,
      preferredService:
        this.get('SELECT preferred_service FROM account_intents WHERE user_id=?', user.id)
          ?.preferred_service || null,
      role: user.role,
    };
  }
  session(rawToken, allowLocked = false) {
    const hash = this.digest(typeof rawToken === 'string' ? rawToken : '');
    const row = this.get('SELECT * FROM sessions WHERE token_hash=?', hash),
      now = this.clock();
    if (!row || row.expires_at <= now) fail('LOGIN_REQUIRED', 401);
    if (this.get('SELECT user_id FROM account_restrictions WHERE user_id=?', row.user_id))
      fail('ACCOUNT_SUSPENDED', 403);
    if (row.pin_hash && now - row.last_seen >= 5 * MINUTE && !row.locked) {
      this.run('UPDATE sessions SET locked=1 WHERE token_hash=?', hash);
      row.locked = 1;
    }
    if (row.locked && !allowLocked) fail('PIN_REQUIRED', 423);
    return row;
  }
  me(rawToken) {
    const session = this.session(rawToken, true);
    if (!session.locked)
      this.run(
        'UPDATE sessions SET last_seen=? WHERE token_hash=?',
        this.clock(),
        session.token_hash,
      );
    const user = this.get('SELECT * FROM users WHERE id=?', session.user_id);
    // A locked session does not disclose personal fields.
    return {
      user: session.locked ? null : this.publicUser(user),
      locked: !!session.locked,
      pinEnabled: !!session.pin_hash,
    };
  }
  logout(rawToken) {
    this.run('DELETE FROM sessions WHERE token_hash=?', this.digest(rawToken || ''));
    return { ok: true };
  }
  async reset(data, ip) {
    this.rate(`reset-ip:${ip}`, 20, 15 * MINUTE);
    passwordPolicy(data.password);
    const key = this.digest(String(data.resetToken || ''));
    const grant = this.get('SELECT * FROM reset_grants WHERE token_hash=?', key);
    if (!grant || grant.used || grant.expires_at <= this.clock()) fail('RESET_INVALID');
    const hash = await passwordHash(data.password);
    return this.transaction(() => {
      const consumed = this.run(
        'UPDATE reset_grants SET used=1 WHERE token_hash=? AND used=0 AND expires_at>?',
        key,
        this.clock(),
      );
      if (!consumed.changes) fail('RESET_INVALID');
      this.run('UPDATE users SET password_hash=? WHERE id=?', hash, grant.user_id);
      this.run('UPDATE account_details SET password_enabled=1 WHERE user_id=?', grant.user_id);
      this.run('DELETE FROM sessions WHERE user_id=?', grant.user_id);
      this.run('UPDATE reset_grants SET used=1 WHERE user_id=?', grant.user_id);
      this.run('UPDATE challenges SET used=1,pending_hash=NULL WHERE user_id=?', grant.user_id);
      this.audit('password_reset', grant.user_id);
      return { ok: true };
    });
  }
  async reauth(rawToken, data) {
    const session = this.session(rawToken, true),
      now = this.clock();
    this.rate(`reauth:${session.user_id}`, 8, 15 * MINUTE);
    const user = this.get('SELECT * FROM users WHERE id=?', session.user_id);
    if (!(await passwordMatches(data.password, user.password_hash))) fail('LOGIN_INVALID', 401);
    const current = this.session(rawToken, true);
    if (
      this.get('SELECT password_hash FROM users WHERE id=?', user.id).password_hash !==
      user.password_hash
    )
      fail('LOGIN_REQUIRED', 401);
    // Rotate the cookie after password reauthentication, preserving device PIN.
    const next = token();
    this.transaction(() => {
      this.run('DELETE FROM sessions WHERE token_hash=?', current.token_hash);
      this.run(
        `INSERT INTO sessions(token_hash,user_id,created_at,expires_at,last_seen,reauth_at,pin_hash)
        VALUES(?,?,?,?,?,?,?)`,
        this.digest(next),
        user.id,
        now,
        now + 7 * 86400000,
        now,
        now,
        current.pin_hash,
      );
    });
    this.audit('reauth', user.id);
    return { token: next, ok: true };
  }
  async setPin(rawToken, data) {
    const session = this.session(rawToken);
    if (this.clock() - session.reauth_at >= 5 * MINUTE) fail('REAUTH_REQUIRED', 403);
    const pin = data.pin;
    if (
      typeof pin !== 'string' ||
      !/^\d{6}$/.test(pin) ||
      /^(\d)\1{5}$/.test(pin) ||
      ['123456', '654321'].includes(pin)
    )
      fail('PIN_WEAK');
    const hash = await passwordHash(this.digest(`pin:${pin}`));
    const current = this.session(rawToken);
    if (this.clock() - current.reauth_at >= 5 * MINUTE) fail('REAUTH_REQUIRED', 403);
    this.run(
      'UPDATE sessions SET pin_hash=?,pin_attempts=0 WHERE token_hash=?',
      hash,
      session.token_hash,
    );
    this.audit('pin_set', session.user_id);
    return { ok: true };
  }
  removePin(rawToken) {
    const session = this.session(rawToken);
    if (this.clock() - session.reauth_at >= 5 * MINUTE) fail('REAUTH_REQUIRED', 403);
    this.run(
      'UPDATE sessions SET pin_hash=NULL,pin_attempts=0 WHERE token_hash=?',
      session.token_hash,
    );
    this.audit('pin_removed', session.user_id);
    return { ok: true };
  }
  lock(rawToken) {
    const session = this.session(rawToken, true);
    if (!session.pin_hash) fail('PIN_NOT_SET');
    this.run('UPDATE sessions SET locked=1 WHERE token_hash=?', session.token_hash);
    return { ok: true };
  }
  async unlock(rawToken, data, ip) {
    const session = this.session(rawToken, true);
    this.rate(`pin-ip:${ip}`, 30, 15 * MINUTE);
    if (!session.pin_hash || session.pin_attempts >= 5) fail('REAUTH_REQUIRED', 403);
    // Reserve attempts before expensive hashing to cap concurrent guesses too.
    const reserved = this.run(
      'UPDATE sessions SET pin_attempts=pin_attempts+1 WHERE token_hash=? AND pin_attempts<5',
      session.token_hash,
    );
    if (!reserved.changes) fail('REAUTH_REQUIRED', 403);
    if (!(await passwordMatches(this.digest(`pin:${String(data.pin || '')}`), session.pin_hash)))
      fail('PIN_INVALID', 401);
    const current = this.session(rawToken, true);
    if (current.pin_hash !== session.pin_hash) fail('REAUTH_REQUIRED', 403);
    this.run(
      'UPDATE sessions SET locked=0,pin_attempts=0,last_seen=? WHERE token_hash=?',
      this.clock(),
      session.token_hash,
    );
    return { ok: true };
  }
  close() {
    this.db.close();
  }
}
