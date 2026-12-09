import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import { AuthError } from './auth.mjs';
export const banks = [
  ['bbl', 'ธนาคารกรุงเทพ', 'Bangkok Bank', '盘谷银行'],
  ['kbank', 'ธนาคารกสิกรไทย', 'Kasikornbank', '开泰银行'],
  ['ktb', 'ธนาคารกรุงไทย', 'Krungthai Bank', '泰京银行'],
  ['scb', 'ธนาคารไทยพาณิชย์', 'Siam Commercial Bank', '汇商银行'],
  ['bay', 'ธนาคารกรุงศรีอยุธยา', 'Bank of Ayudhya', '大城银行'],
];
const fail = (code, status = 400) => {
  throw new AuthError(status, code);
};
export function normalizedName(value) {
  return String(value || '')
    .normalize('NFKC')
    .trim()
    .toLocaleLowerCase('th')
    .replace(/^(?:นาย|นางสาว|นาง)\s*|^(?:mr|mrs|ms)\.?(?:\s+|$)/u, '')
    .replace(/\s+/gu, '');
}
export class WorkerService {
  constructor(auth, providers, trust) {
    this.a = auth;
    this.p = providers;
    this.t = trust;
    this.key = createHash('sha256')
      .update('winwin-private-v1:' + auth.secret)
      .digest();
    this.bankOperations = new Map();
  }
  seal(userId, purpose, value) {
    const iv = randomBytes(12),
      c = createCipheriv('aes-256-gcm', this.key, iv);
    c.setAAD(Buffer.from(userId + ':' + purpose));
    const body = Buffer.concat([c.update(JSON.stringify(value)), c.final()]);
    return Buffer.concat([iv, c.getAuthTag(), body]).toString('base64url');
  }
  open(userId, purpose, box) {
    const b = Buffer.from(box, 'base64url'),
      c = createDecipheriv('aes-256-gcm', this.key, b.subarray(0, 12));
    c.setAAD(Buffer.from(userId + ':' + purpose));
    c.setAuthTag(b.subarray(12, 28));
    return JSON.parse(Buffer.concat([c.update(b.subarray(28)), c.final()]).toString());
  }
  requirePhone(raw) {
    const session = this.a.session(raw),
      user = this.a.get('SELECT * FROM users WHERE id=?', session.user_id);
    const profile = this.a.publicUser(user);
    if (!profile.phoneVerified && !this.phoneDeferred) fail('PHONE_REQUIRED', 403);
    if (!profile.emailVerified) fail('EMAIL_REQUIRED', 403);
    return session;
  }
  recordIdentity(userId, result) {
    if (result.status !== 'verified' || result.redaction) {
      this.a.run('DELETE FROM legal_identity WHERE user_id=?', userId);
      return;
    }
    const outputs = result.verified_outputs,
      name = [outputs?.first_name, outputs?.last_name]
        .filter((v) => typeof v === 'string')
        .join(' ')
        .trim();
    if (!name || name.length > 200) {
      this.a.run('DELETE FROM legal_identity WHERE user_id=?', userId);
      return;
    }
    const hash = this.a.digest('legal:' + normalizedName(name));
    this.a.run(
      'INSERT OR REPLACE INTO legal_identity VALUES(?,?,?,?,?,?)',
      userId,
      this.seal(userId, 'identity', { name }),
      hash,
      result.id,
      result.livemode ? 1 : 0,
      this.a.clock(),
    );
  }
  status(raw) {
    const session = this.a.session(raw),
      id = session.user_id,
      trust = this.t.status(raw),
      identity = this.a.get('SELECT * FROM legal_identity WHERE user_id=?', id),
      profile = this.a.get('SELECT * FROM worker_profiles WHERE user_id=?', id),
      bank = this.a.get('SELECT * FROM worker_banks WHERE user_id=?', id);
    const nameVerified = !!(
      trust.identity.verified &&
      identity?.live &&
      identity.proof_ref ===
        this.a.get('SELECT provider_ref FROM identity_checks WHERE user_id=?', id)?.provider_ref
    );
    const bankVerified = !!(
      nameVerified &&
      bank?.status === 'verified' &&
      bank.live &&
      bank.name_hash === identity.name_hash &&
      bank.identity_ref === identity.proof_ref &&
      this.p.bankMode() === 'live'
    );
    const eligible =
      trust.phoneVerified && trust.emailVerified && nameVerified && bankVerified && !!profile;
    let mode = this.a.get('SELECT mode FROM account_modes WHERE user_id=?', id)?.mode || 'client';
    if (mode === 'worker' && !eligible) {
      mode = 'client';
      this.a.run("UPDATE account_modes SET mode='client' WHERE user_id=?", id);
    }
    return {
      emailVerified: trust.emailVerified,
      phoneVerified: trust.phoneVerified,
      identityVerified: trust.identity.verified,
      nameVerified,
      mode,
      workEligible: eligible,
      legalName:
        nameVerified && trust.phoneVerified
          ? this.open(id, 'identity', identity.name_box).name
          : null,
      bank: {
        status: bank?.status || 'not_started',
        verified: bankVerified,
        lastDigits: bank?.last_digits || null,
        bankCode: bank?.bank_code || null,
        providerMode: this.p.bankMode(),
      },
      profile: profile
        ? {
            areas: JSON.parse(profile.areas),
            categories: JSON.parse(profile.categories),
            languages: JSON.parse(profile.languages),
            bio: profile.bio,
            experience: profile.experience,
            rulesAccepted: true,
          }
        : null,
      checklist: {
        phone: trust.phoneVerified,
        email: trust.emailVerified,
        identity: nameVerified,
        bank: bankVerified,
        profile: !!profile,
      },
      banks,
    };
  }
  statusForUser(id) {
    const user = this.a.get('SELECT * FROM users WHERE id=?', id);
    if (!user) return { workEligible: false };
    const profile = this.a.publicUser(user),
      check = this.a.get('SELECT * FROM identity_checks WHERE user_id=?', id),
      identity = this.a.get('SELECT * FROM legal_identity WHERE user_id=?', id),
      bank = this.a.get('SELECT * FROM worker_banks WHERE user_id=?', id),
      partner = this.a.get('SELECT * FROM worker_profiles WHERE user_id=?', id);
    return {
      workEligible: !!(
        profile.phoneVerified &&
        profile.emailVerified &&
        check?.status === 'verified' &&
        check.live &&
        this.p.capabilities().identity === 'live' &&
        identity?.live &&
        identity.proof_ref === check.provider_ref &&
        bank?.status === 'verified' &&
        bank.live &&
        bank.name_hash === identity.name_hash &&
        bank.identity_ref === identity.proof_ref &&
        this.p.bankMode() === 'live' &&
        partner
      ),
    };
  }
  requireWork(raw) {
    this.requirePhone(raw);
    if (!this.status(raw).workEligible) fail('WORKER_ONBOARDING_REQUIRED', 403);
    return { eligible: true };
  }
  mode(raw, body) {
    const session = this.requirePhone(raw);
    if (!['client', 'worker'].includes(body.mode)) fail('INVALID_MODE');
    if (body.mode === 'worker') this.requireWork(raw);
    this.a.run('INSERT OR REPLACE INTO account_modes VALUES(?,?)', session.user_id, body.mode);
    return this.status(raw);
  }
  saveProfile(raw, body) {
    const session = this.requirePhone(raw),
      list = (value, max) =>
        Array.isArray(value) &&
        value.length > 0 &&
        value.length <= max &&
        value.every((v) => typeof v === 'string' && v.trim() && v.length <= 80);
    if (
      !list(body.areas, 10) ||
      !list(body.categories, 8) ||
      !list(body.languages, 5) ||
      body.languages.some((v) => !['th', 'en', 'zh'].includes(v)) ||
      typeof body.bio !== 'string' ||
      body.bio.trim().length < 10 ||
      body.bio.length > 600 ||
      !Number.isInteger(body.experience) ||
      body.experience < 0 ||
      body.experience > 50 ||
      body.rulesAccepted !== true
    )
      fail('WORKER_PROFILE_INVALID');
    this.a.run(
      'INSERT OR REPLACE INTO worker_profiles VALUES(?,?,?,?,?,?,?,?)',
      session.user_id,
      JSON.stringify(body.areas),
      JSON.stringify(body.categories),
      JSON.stringify(body.languages),
      body.bio.trim(),
      body.experience,
      'queue-partner-v1',
      this.a.clock(),
    );
    this.a.audit('worker_profile_saved', session.user_id);
    return this.status(raw);
  }
  async bankSubmit(raw, body) {
    const session = this.requirePhone(raw);
    this.t.recent(raw);
    const status = this.status(raw),
      id = session.user_id;
    if (!status.nameVerified) fail('VERIFIED_NAME_REQUIRED', 403);
    if (body.consent !== true) fail('BANK_CONSENT_REQUIRED');
    const account =
      typeof body.accountNumber === 'string' ? body.accountNumber.replace(/[\s-]/g, '') : '';
    if (
      !banks.some((b) => b[0] === body.bankCode) ||
      !/^\d{6,20}$/.test(account) ||
      typeof body.accountName !== 'string' ||
      body.accountName.length > 200
    )
      fail('BANK_INVALID');
    if (normalizedName(body.accountName) !== normalizedName(status.legalName))
      fail('BANK_NAME_MISMATCH', 409);
    const identity = this.a.get('SELECT * FROM legal_identity WHERE user_id=?', id),
      accountHash = this.a.digest('bank:' + body.bankCode + ':' + account),
      taken = this.a.get('SELECT user_id FROM worker_banks WHERE account_hash=?', accountHash);
    if (taken && taken.user_id !== id) fail('BANK_ALREADY_LINKED', 409);
    this.a.rate('bank-submit:' + id, 5, 3600000);
    const previous = this.a.get('SELECT * FROM worker_banks WHERE user_id=?', id);
    const same =
      previous?.account_hash === accountHash &&
      previous?.name_hash === identity.name_hash &&
      previous?.identity_ref === identity.proof_ref;
    const applicationId = same ? previous.application_id : randomBytes(24).toString('base64url');
    this.a.run(
      'INSERT OR REPLACE INTO worker_banks VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)',
      id,
      applicationId,
      body.bankCode,
      accountHash,
      account.slice(-4),
      this.seal(id, 'bank', { accountNumber: account, accountName: status.legalName }),
      identity.name_hash,
      identity.proof_ref,
      'pending',
      same ? previous.provider_ref : null,
      0,
      this.a.clock(),
      this.a.clock(),
    );
    this.a.audit('bank_verification_requested', id);
    if (this.p.bankMode() !== 'unavailable') await this.bankRefresh(raw);
    return this.status(raw);
  }
  async bankRefresh(raw) {
    const session = this.requirePhone(raw),
      id = session.user_id;
    if (this.bankOperations.has(id)) return this.bankOperations.get(id);
    const pending = this.refreshBank(raw);
    this.bankOperations.set(id, pending);
    try {
      return await pending;
    } finally {
      if (this.bankOperations.get(id) === pending) this.bankOperations.delete(id);
    }
  }
  async refreshBank(raw) {
    const session = this.requirePhone(raw),
      id = session.user_id,
      row = this.a.get('SELECT * FROM worker_banks WHERE user_id=?', id);
    if (!row) return this.status(raw);
    if (this.p.bankMode() === 'unavailable') return this.status(raw);
    this.a.rate('bank-refresh:' + id, 10, 60000);
    const details = this.open(id, 'bank', row.details_box);
    const result = row.provider_ref
      ? await this.p.recipient('/' + encodeURIComponent(row.provider_ref))
      : await this.p.recipient(
          '',
          {
            name: details.accountName,
            type: 'individual',
            'bank_account[brand]': row.bank_code,
            'bank_account[number]': details.accountNumber,
            'bank_account[name]': details.accountName,
            'metadata[winwin_user_id]': id,
            'metadata[winwin_application_id]': row.application_id,
          },
          'winwin-bank-' + row.application_id,
        );
    const current = this.a.get('SELECT * FROM worker_banks WHERE user_id=?', id),
      identity = this.a.get('SELECT * FROM legal_identity WHERE user_id=?', id);
    if (
      current?.application_id !== row.application_id ||
      !identity ||
      current.name_hash !== identity.name_hash ||
      current.identity_ref !== identity.proof_ref
    )
      fail('BANK_RECHECK_REQUIRED', 409);
    if (
      !/^recp_[A-Za-z0-9_]+$/.test(result.id || '') ||
      (row.provider_ref && result.id !== row.provider_ref) ||
      result.metadata?.winwin_user_id !== id ||
      result.metadata?.winwin_application_id !== row.application_id ||
      result.deleted ||
      result.type !== 'individual'
    )
      fail('PROVIDER_INVALID');
    const bank = result.bank_account,
      nameMatches = bank && normalizedName(bank.name) === normalizedName(details.accountName),
      accountMatches =
        bank?.bank_code === row.bank_code && String(bank.last_digits) === row.last_digits;
    const verified =
      result.verified === true &&
      result.livemode === true &&
      bank?.livemode === true &&
      nameMatches &&
      accountMatches &&
      !result.failure_code &&
      this.p.bankMode() === 'live';
    const state =
      result.failure_code || !nameMatches || !accountMatches
        ? 'rejected'
        : result.verified && !result.livemode
          ? 'test_verified'
          : verified
            ? 'verified'
            : 'pending';
    this.a.run(
      'UPDATE worker_banks SET status=?,provider_ref=?,live=?,updated_at=? WHERE user_id=? AND application_id=?',
      state,
      result.id,
      verified ? 1 : 0,
      this.a.clock(),
      id,
      row.application_id,
    );
    this.a.audit('bank_' + state, id);
    return this.status(raw);
  }
}
