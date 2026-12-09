import { randomInt, timingSafeEqual } from 'node:crypto';
import { AuthError, passwordHash } from './auth.mjs';
import { randomToken } from './providers.mjs';
import { normalizePhone } from './phone.mjs';
export { normalizePhone } from './phone.mjs';

const fail = (code, status = 400) => {
  throw new AuthError(status, code);
};
export class TrustService {
  constructor(auth, providers, { smsOutbox }) {
    this.a = auth;
    this.p = providers;
    this.smsOutbox = smsOutbox;
  }
  recent(raw) {
    const session = this.a.session(raw);
    if (this.a.clock() - session.reauth_at >= 300000) fail('REAUTH_REQUIRED', 403);
    return session;
  }
  linkedSession(hash) {
    const session = this.a.get('SELECT * FROM sessions WHERE token_hash=?', hash);
    if (
      !session ||
      session.locked ||
      session.expires_at <= this.a.clock() ||
      this.a.clock() - session.reauth_at >= 300000
    )
      fail('REAUTH_REQUIRED', 403);
    return session;
  }
  attach(userId, provider, subject) {
    const digest = this.a.digest(`${provider}:${subject}`),
      existing = this.a.get(
        'SELECT * FROM identities WHERE provider=? AND subject_hash=?',
        provider,
        digest,
      );
    if (existing && existing.user_id !== userId) fail('ACCOUNT_LINK_CONFLICT', 409);
    const own = this.a.get(
      'SELECT * FROM identities WHERE user_id=? AND provider=?',
      userId,
      provider,
    );
    if (own && own.subject_hash !== digest) fail('ACCOUNT_LINK_CONFLICT', 409);
    this.a.run(
      'INSERT OR IGNORE INTO identities VALUES(?,?,?,?)',
      provider,
      digest,
      userId,
      this.a.clock(),
    );
  }
  newUser({ name, role, email, emailVerified, phone, hash }) {
    const id = randomToken(),
      usableEmail =
        !!emailVerified &&
        typeof email === 'string' &&
        email.length <= 254 &&
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    if (usableEmail && this.a.get('SELECT id FROM users WHERE email=?', email.toLowerCase()))
      fail('ACCOUNT_LINK_REQUIRED', 409);
    this.a.run(
      'INSERT INTO users VALUES(?,?,?,?,?,?)',
      id,
      usableEmail ? email.toLowerCase() : `${id}@accounts.invalid`,
      name || 'สมาชิก Winwin',
      hash,
      role === 'worker' ? 'worker' : 'client',
      this.a.clock(),
    );
    this.a.run(
      'INSERT INTO account_details VALUES(?,?,?,?,?,0)',
      id,
      usableEmail ? email.toLowerCase() : null,
      usableEmail ? 1 : 0,
      phone || null,
      phone ? 1 : 0,
    );
    return this.a.get('SELECT * FROM users WHERE id=?', id);
  }
  sessionFor(user) {
    const raw = randomToken(),
      now = this.a.clock();
    this.a.run(
      'INSERT INTO sessions(token_hash,user_id,created_at,expires_at,last_seen,reauth_at) VALUES(?,?,?,?,?,?)',
      this.a.digest(raw),
      user.id,
      now,
      now + 7 * 86400000,
      now,
      now,
    );
    this.a.audit('alternative_login', user.id);
    return { token: raw, user: this.a.publicUser(user) };
  }
  async oauthStart(provider, body, raw, ip) {
    if (!this.p.enabled(provider)) fail('PROVIDER_NOT_CONFIGURED', 503);
    this.a.rate(`oauth-start:${ip}`, 30, 900000);
    const link = body.intent === 'link' ? this.recent(raw).token_hash : null;
    if (!link && body.terms !== true) fail('TERMS_REQUIRED');
    const state = randomToken(),
      browser = randomToken(),
      nonce = randomToken(),
      verifier = randomToken(),
      flow = { nonce, verifier };
    const url = await this.p.authorization(provider, flow, state);
    this.a.run(
      'INSERT INTO oauth_flows VALUES(?,?,?,?,?,?,?,?,0)',
      this.a.digest(state),
      this.a.digest(browser),
      provider,
      nonce,
      verifier,
      this.a.clock() + 300000,
      body.role === 'worker' ? 'worker' : 'client',
      link,
    );
    return { url, browser };
  }
  async oauthCallback(provider, state, browser, code) {
    const flow = this.a.get(
      'SELECT * FROM oauth_flows WHERE state_hash=?',
      this.a.digest(state || ''),
    );
    if (
      !flow ||
      flow.used ||
      flow.provider !== provider ||
      flow.expires_at <= this.a.clock() ||
      flow.browser_hash !== this.a.digest(browser || '')
    )
      fail('OAUTH_STATE_INVALID');
    this.a.run('UPDATE oauth_flows SET used=1 WHERE state_hash=? AND used=0', flow.state_hash);
    const claims = await this.p.claims(provider, code, flow, this.a.clock);
    const subject = this.a.digest(`${provider}:${claims.subject}`);
    const known = this.a.get(
      'SELECT * FROM identities WHERE provider=? AND subject_hash=?',
      provider,
      subject,
    );
    const hash = !known && !flow.link_session_hash ? await passwordHash(randomToken()) : null;
    return this.a.transaction(() => {
      if (flow.link_session_hash) {
        const session = this.linkedSession(flow.link_session_hash);
        this.attach(session.user_id, provider, claims.subject);
        this.a.audit('provider_linked', session.user_id);
        return { linked: true };
      }
      const current = this.a.get(
        'SELECT * FROM identities WHERE provider=? AND subject_hash=?',
        provider,
        subject,
      );
      const user = current
        ? this.a.get('SELECT * FROM users WHERE id=?', current.user_id)
        : this.newUser({ ...claims, role: flow.role, hash });
      this.attach(user.id, provider, claims.subject);
      return this.sessionFor(user);
    });
  }
  async emailStart(body, raw, ip) {
    const session = this.a.session(raw),
      user = this.a.publicUser(this.a.get('SELECT * FROM users WHERE id=?', session.user_id));
    if (user.emailVerified) fail('EMAIL_ALREADY_VERIFIED', 409);
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    if (
      email.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      email.endsWith('@accounts.invalid')
    )
      fail('INVALID_EMAIL');
    this.a.rate('mail-ip:' + ip, 15, 3600000);
    this.a.rate('mail-identity:' + email, 5, 3600000);
    this.a.rate('mail-resend:' + email, 1, 30000);
    this.a.rate('email-link:' + session.user_id, 5, 3600000);
    const existing = this.a.get('SELECT id FROM users WHERE email=?', email),
      id = randomToken(),
      code = String(randomInt(1000000)).padStart(6, '0');
    this.a.run('UPDATE email_links SET used=1 WHERE user_id=?', session.user_id);
    this.a.run(
      'INSERT INTO email_links(id,user_id,session_hash,email,code_hash,expires_at) VALUES(?,?,?,?,?,?)',
      id,
      session.user_id,
      session.token_hash,
      email,
      this.a.digest(id + ':' + code),
      this.a.clock() + 300000,
    );
    try {
      if (!existing || existing.id === session.user_id)
        await this.a.mail({ email, code, purpose: 'link' });
    } catch {
      this.a.run('UPDATE email_links SET used=1 WHERE id=?', id);
      fail('EMAIL_DELIVERY_FAILED', 502);
    }
    return { challengeId: id, expiresIn: 300, resendAfter: 30 };
  }
  emailVerify(body, raw, ip) {
    const session = this.a.session(raw);
    this.a.rate('email-verify:' + ip, 40, 900000);
    const row = this.a.get('SELECT * FROM email_links WHERE id=?', String(body.challengeId || ''));
    if (
      !row ||
      row.used ||
      row.expires_at <= this.a.clock() ||
      row.attempts >= 5 ||
      row.user_id !== session.user_id ||
      row.session_hash !== session.token_hash
    )
      fail('OTP_INVALID');
    this.a.run('UPDATE email_links SET attempts=attempts+1 WHERE id=?', row.id);
    if (
      !timingSafeEqual(
        Buffer.from(row.code_hash, 'hex'),
        Buffer.from(this.a.digest(row.id + ':' + String(body.code || '')), 'hex'),
      )
    )
      fail('OTP_INVALID');
    return this.a.transaction(() => {
      const owner = this.a.get('SELECT id FROM users WHERE email=?', row.email);
      if (owner && owner.id !== session.user_id) fail('OTP_INVALID');
      if (
        this.a.publicUser(this.a.get('SELECT * FROM users WHERE id=?', session.user_id))
          .emailVerified
      )
        fail('EMAIL_ALREADY_VERIFIED', 409);
      this.a.run('UPDATE email_links SET used=1 WHERE user_id=?', session.user_id);
      this.a.run('UPDATE users SET email=? WHERE id=?', row.email, session.user_id);
      this.a.run(
        'UPDATE account_details SET contact_email=?,email_verified=1 WHERE user_id=?',
        row.email,
        session.user_id,
      );
      this.a.audit('email_linked', session.user_id);
      return { verified: true };
    });
  }
  async phoneStart(body, raw, ip) {
    const country = body.country || 'TH',
      phone = normalizePhone(body.phone, country),
      mode = this.p.capabilities().sms;
    if (mode === 'unavailable') fail('SMS_NOT_CONFIGURED', 503);
    const allowed = (this.p.env.WINWIN_SMS_ALLOWED_COUNTRIES || 'TH')
      .split(',')
      .map((v) => v.trim());
    if (mode === 'live' && !allowed.includes(country)) fail('SMS_COUNTRY_UNAVAILABLE', 503);
    const link = body.intent === 'link' ? this.recent(raw).token_hash : null;
    if (!link && body.terms !== true) fail('TERMS_REQUIRED');
    const name = typeof body.name === 'string' ? body.name.trim().slice(0, 60) : '';
    const known = this.a.get(
      'SELECT user_id FROM identities WHERE provider=? AND subject_hash=?',
      'phone',
      this.a.digest(`phone:${phone}`),
    );
    if (!known && !link && !name) fail('INVALID_NAME');
    this.a.rate(`sms-ip:${ip}`, 10, 1800000);
    this.a.rate(`sms-phone:${phone}`, 5, 3600000);
    this.a.rate(`sms-resend:${phone}`, 1, 30000);
    this.a.rate('sms-global', 100, 86400000);
    const id = randomToken(),
      code = String(randomInt(1000000)).padStart(6, '0'),
      now = this.a.clock();
    this.a.transaction(() => {
      this.a.run(
        'UPDATE phone_challenges SET used=1,code_hash=NULL WHERE phone=? AND used=0',
        phone,
      );
      this.a.run(
        'INSERT INTO phone_challenges VALUES(?,?,?,?,?,?,?,?,?,0,0)',
        id,
        phone,
        name,
        body.role === 'worker' ? 'worker' : 'client',
        mode === 'local-outbox' ? this.a.digest(`${id}:${code}`) : null,
        null,
        link,
        now,
        now + 300000,
      );
    });
    try {
      if (mode === 'local-outbox') await this.smsOutbox({ phone, code });
      else {
        const result = await this.p.smsStart(phone);
        if (!/^VE[A-Za-z0-9]+$/.test(result.sid || '') || result.status !== 'pending')
          fail('PROVIDER_INVALID');
        this.a.run('UPDATE phone_challenges SET provider_ref=? WHERE id=?', result.sid, id);
      }
    } catch {
      this.a.run('UPDATE phone_challenges SET used=1,code_hash=NULL WHERE id=?', id);
      fail('SMS_DELIVERY_FAILED', 502);
    }
    return { challengeId: id, expiresIn: 300, resendAfter: 30, delivery: mode };
  }
  async phoneVerify(body, ip) {
    this.a.rate(`sms-verify-ip:${ip}`, 30, 900000);
    const row = this.a.get(
      'SELECT * FROM phone_challenges WHERE id=?',
      String(body.challengeId || ''),
    );
    if (!row || row.used || row.expires_at <= this.a.clock() || row.attempts >= 5)
      fail('OTP_INVALID');
    if (
      !this.a.run(
        'UPDATE phone_challenges SET attempts=attempts+1 WHERE id=? AND used=0 AND attempts<5',
        row.id,
      ).changes
    )
      fail('OTP_INVALID');
    const code = String(body.code || '');
    if (!/^\d{6}$/.test(code)) fail('OTP_INVALID');
    const valid = row.provider_ref
      ? await this.p.smsCheck(row.provider_ref, code)
      : row.code_hash &&
        timingSafeEqual(
          Buffer.from(row.code_hash, 'hex'),
          Buffer.from(this.a.digest(`${row.id}:${code}`), 'hex'),
        );
    if (!valid) fail('OTP_INVALID');
    const known = this.a.get(
      'SELECT user_id FROM identities WHERE provider=? AND subject_hash=?',
      'phone',
      this.a.digest(`phone:${row.phone}`),
    );
    const hash = !known && !row.link_session_hash ? await passwordHash(randomToken()) : null;
    return this.a.transaction(() => {
      if (
        !this.a.run(
          'UPDATE phone_challenges SET used=1,code_hash=NULL WHERE id=? AND used=0 AND expires_at>?',
          row.id,
          this.a.clock(),
        ).changes
      )
        fail('OTP_INVALID');
      const current = this.a.get(
        'SELECT user_id FROM identities WHERE provider=? AND subject_hash=?',
        'phone',
        this.a.digest(`phone:${row.phone}`),
      );
      if (row.link_session_hash) {
        const session = this.linkedSession(row.link_session_hash),
          user = this.a.get('SELECT * FROM users WHERE id=?', session.user_id);
        this.attach(user.id, 'phone', row.phone);
        const details = this.a.get('SELECT * FROM account_details WHERE user_id=?', user.id);
        if (details)
          this.a.run(
            'UPDATE account_details SET phone=?,phone_verified=1 WHERE user_id=?',
            row.phone,
            user.id,
          );
        else
          this.a.run(
            'INSERT INTO account_details VALUES(?,?,1,?,1,1)',
            user.id,
            user.email,
            row.phone,
          );
        this.a.run(
          'INSERT OR REPLACE INTO phone_proofs VALUES(?,?,?)',
          user.id,
          row.provider_ref ? 1 : 0,
          this.a.clock(),
        );
        this.a.audit('phone_linked', user.id);
        return { linked: true };
      }
      const user = current
        ? this.a.get('SELECT * FROM users WHERE id=?', current.user_id)
        : this.newUser({ name: row.name, role: row.role, phone: row.phone, hash });
      this.attach(user.id, 'phone', row.phone);
      this.a.run(
        'INSERT OR REPLACE INTO phone_proofs VALUES(?,?,?)',
        user.id,
        row.provider_ref ? 1 : 0,
        this.a.clock(),
      );
      return this.sessionFor(user);
    });
  }
  status(raw) {
    const session = this.a.session(raw),
      user = this.a.get('SELECT * FROM users WHERE id=?', session.user_id),
      check = this.a.get('SELECT * FROM identity_checks WHERE user_id=?', user.id),
      profile = this.a.publicUser(user);
    const identityVerified =
      check?.status === 'verified' && !!check.live && this.p.capabilities().identity === 'live';
    return {
      emailVerified: profile.emailVerified,
      phoneVerified: profile.phoneVerified,
      methods: profile.methods,
      identity: {
        status: check?.status || 'not_started',
        provider: check?.provider || null,
        live: !!check?.live,
        verified: identityVerified,
      },
      workEligible: false,
      providers: this.p.capabilities(),
    }; // WorkerService adds bank/profile eligibility at the API boundary.
  }
  requireWorkAccess(raw) {
    const status = this.status(raw);
    if (!status.identity.verified || !status.phoneVerified) fail('IDENTITY_REQUIRED', 403);
    if (!this.worker) fail('WORKER_ONBOARDING_REQUIRED', 403);
    return this.worker.requireWork(raw);
  }
  async identityStart(raw, body) {
    const session = this.recent(raw);
    if (body.consent !== true) fail('IDENTITY_CONSENT_REQUIRED');
    if (this.p.capabilities().identity === 'unavailable') fail('IDENTITY_NOT_CONFIGURED', 503);
    const user = this.a.get('SELECT * FROM users WHERE id=?', session.user_id),
      details = this.a.publicUser(user);
    if (!details.phoneVerified) fail('PHONE_REQUIRED', 403);
    this.a.rate(`identity:${user.id}`, 5, 3600000);
    const now = this.a.clock(),
      id = randomToken();
    this.a.run(
      `INSERT OR IGNORE INTO identity_checks VALUES(?,?,'stripe',NULL,'not_started',0,?,?,?)`,
      id,
      user.id,
      now,
      now,
      now,
    );
    const check = this.a.get('SELECT * FROM identity_checks WHERE user_id=?', user.id);
    let result;
    if (check.provider_ref)
      result = await this.p.stripe(
        '/' + encodeURIComponent(check.provider_ref) + '?expand%5B%5D=verified_outputs',
      );
    else {
      result = await this.p.stripe(
        '',
        {
          type: 'document',
          'options[document][require_matching_selfie]': 'true',
          'metadata[winwin_user_id]': user.id,
          client_reference_id: user.id,
          return_url: this.p.origin + '/?identity_return=1',
        },
        'winwin-identity-' + check.id,
      );
      if (!/^vs_[A-Za-z0-9]+$/.test(result.id || '')) fail('PROVIDER_INVALID');
      this.a.run(
        'UPDATE identity_checks SET provider_ref=? WHERE id=? AND provider_ref IS NULL',
        result.id,
        check.id,
      );
    }
    this.identityResult(user.id, result);
    if (result.url) {
      const url = new URL(result.url);
      if (url.protocol !== 'https:' || url.hostname !== 'verify.stripe.com')
        fail('PROVIDER_INVALID');
      return { url: result.url };
    }
    return { status: this.status(raw).identity.status };
  }
  identityResult(userId, result) {
    const check = this.a.get('SELECT * FROM identity_checks WHERE user_id=?', userId);
    if (check && check.provider_ref === result.id && result.redaction) {
      this.a.run(
        "UPDATE identity_checks SET status='canceled',live=0,updated_at=? WHERE id=?",
        this.a.clock(),
        check.id,
      );
      this.worker?.recordIdentity(userId, result);
      return;
    }
    if (
      !check ||
      check.provider_ref !== result.id ||
      result.metadata?.winwin_user_id !== userId ||
      result.type !== 'document' ||
      result.options?.document?.require_matching_selfie !== true
    )
      fail('PROVIDER_INVALID');
    if (this.p.production && !result.livemode) fail('IDENTITY_TEST_MODE', 503);
    if (result.livemode && this.p.capabilities().identity !== 'live') fail('PROVIDER_INVALID');
    const status = ['verified', 'processing', 'requires_input', 'canceled'].includes(result.status)
      ? result.status
      : 'processing';
    this.a.run(
      'UPDATE identity_checks SET status=?,live=?,updated_at=? WHERE id=?',
      status,
      result.livemode ? 1 : 0,
      this.a.clock(),
      check.id,
    );
    this.worker?.recordIdentity(userId, result);
    this.a.audit('identity_' + status, userId);
  }
  async identityRefresh(raw) {
    const session = this.a.session(raw),
      check = this.a.get('SELECT * FROM identity_checks WHERE user_id=?', session.user_id);
    if (check?.provider_ref) {
      this.a.rate(`identity-refresh:${session.user_id}`, 20, 60000);
      const result = await this.p.stripe(
        '/' + encodeURIComponent(check.provider_ref) + '?expand%5B%5D=verified_outputs',
      );
      this.identityResult(session.user_id, result);
    }
    return this.status(raw);
  }
}
