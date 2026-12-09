import { createHash, createHmac, createPublicKey, verify, randomBytes } from 'node:crypto';
import { AuthError } from './auth.mjs';

export const randomToken = () => randomBytes(32).toString('base64url');
const denied = () => {
  throw new AuthError(400, 'PROVIDER_INVALID');
};
const httpsUrl = (value) => {
  const u = new URL(value);
  if (u.protocol !== 'https:' || u.username || u.password || u.hash)
    throw new Error('Provider endpoints require HTTPS');
  return u;
};
export class Providers {
  constructor(env, origin, request = fetch) {
    this.env = env;
    this.origin = origin;
    this.request = request;
    this.production = env.NODE_ENV === 'production';
    this.config = {
      google: {
        client: env.WINWIN_GOOGLE_CLIENT_ID,
        secret: env.WINWIN_GOOGLE_CLIENT_SECRET,
        issuer: 'https://accounts.google.com',
        discovery: 'https://accounts.google.com/.well-known/openid-configuration',
        scope: 'openid email profile',
      },
      facebook: {
        client: env.WINWIN_FACEBOOK_APP_ID,
        secret: env.WINWIN_FACEBOOK_APP_SECRET,
        version: env.WINWIN_FACEBOOK_API_VERSION,
      },
      thaid: {
        client: env.WINWIN_THAID_CLIENT_ID,
        secret: env.WINWIN_THAID_CLIENT_SECRET,
        issuer: env.WINWIN_THAID_ISSUER,
        discovery: env.WINWIN_THAID_DISCOVERY,
        scope: env.WINWIN_THAID_SCOPE || 'openid',
        approved: env.WINWIN_THAID_APPROVED === '1',
      },
    };
  }
  enabled(id) {
    const c = this.config[id];
    return !!(
      c?.client &&
      c.secret &&
      (id !== 'facebook' || /^v\d+\.\d+$/.test(c.version || '')) &&
      (id !== 'thaid' || (c.approved && c.issuer && c.discovery))
    );
  }
  capabilities() {
    return {
      google: this.enabled('google'),
      facebook: this.enabled('facebook'),
      thaid: this.enabled('thaid'),
      sms: !!(
        this.env.WINWIN_TWILIO_ACCOUNT_SID &&
        this.env.WINWIN_TWILIO_AUTH_TOKEN &&
        this.env.WINWIN_TWILIO_VERIFY_SID
      )
        ? 'live'
        : this.production
          ? 'unavailable'
          : 'local-outbox',
      phonePolicy: this.env.WINWIN_PHONE_POLICY === 'deferred' ? 'deferred' : 'required',
      liveVenues: !this.production || this.env.WINWIN_LIVE_VENUES === '1',
      marketWrites: !this.production,
      payments: false,
      identity: this.env.WINWIN_STRIPE_SECRET_KEY
        ? this.env.WINWIN_STRIPE_SECRET_KEY.startsWith('sk_live_')
          ? 'live'
          : 'test'
        : 'unavailable',
    };
  }
  async json(url, options = {}) {
    httpsUrl(url);
    let res;
    try {
      res = await this.request(url, {
        ...options,
        redirect: 'error',
        signal: AbortSignal.timeout(10000),
      });
    } catch {
      throw new AuthError(502, 'PROVIDER_UNAVAILABLE');
    }
    if (!res.ok) throw new AuthError(502, 'PROVIDER_UNAVAILABLE');
    try {
      return await res.json();
    } catch {
      throw new AuthError(502, 'PROVIDER_INVALID');
    }
  }
  async metadata(id) {
    const c = this.config[id];
    if (!this.enabled(id)) throw new AuthError(503, 'PROVIDER_NOT_CONFIGURED');
    const m = await this.json(c.discovery);
    if (m.issuer !== c.issuer) denied();
    for (const key of ['authorization_endpoint', 'token_endpoint', 'jwks_uri']) httpsUrl(m[key]);
    return m;
  }
  callback(id) {
    return `${this.origin}/api/auth/oauth/${id}/callback`;
  }
  async authorization(id, flow, state) {
    if (!this.enabled(id)) throw new AuthError(503, 'PROVIDER_NOT_CONFIGURED');
    const c = this.config[id];
    const u =
      id === 'facebook'
        ? new URL(`https://www.facebook.com/${c.version}/dialog/oauth`)
        : new URL((await this.metadata(id)).authorization_endpoint);
    u.search = new URLSearchParams({
      client_id: c.client,
      redirect_uri: this.callback(id),
      response_type: 'code',
      scope: id === 'facebook' ? 'public_profile,email' : c.scope,
      state,
    });
    if (id !== 'facebook') {
      u.searchParams.set('nonce', flow.nonce);
      u.searchParams.set(
        'code_challenge',
        createHash('sha256').update(flow.verifier).digest('base64url'),
      );
      u.searchParams.set('code_challenge_method', 'S256');
    }
    return u.toString();
  }
  async claims(id, code, flow, clock = Date.now) {
    if (!this.enabled(id)) throw new AuthError(503, 'PROVIDER_NOT_CONFIGURED');
    const c = this.config[id];
    if (typeof code !== 'string' || !code || code.length > 4096) denied();
    if (id === 'facebook') return this.facebook(code);
    const m = await this.metadata(id);
    const body = new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      redirect_uri: this.callback(id),
      client_id: c.client,
      code_verifier: flow.verifier,
    });
    const headers = { 'Content-Type': 'application/x-www-form-urlencoded' };
    // ThaID deployments must use the client auth method agreed in their RP contract.
    if (id === 'thaid' && this.env.WINWIN_THAID_TOKEN_AUTH !== 'client_secret_post')
      headers.Authorization =
        'Basic ' +
        Buffer.from(`${encodeURIComponent(c.client)}:${encodeURIComponent(c.secret)}`).toString(
          'base64',
        );
    else body.set('client_secret', c.secret);
    const result = await this.json(m.token_endpoint, { method: 'POST', headers, body });
    const parts = String(result.id_token || '').split('.');
    if (parts.length !== 3) denied();
    let header, claims;
    try {
      header = JSON.parse(Buffer.from(parts[0], 'base64url'));
      claims = JSON.parse(Buffer.from(parts[1], 'base64url'));
    } catch {
      denied();
    }
    if (header.alg !== 'RS256' || typeof header.kid !== 'string') denied();
    const keys = await this.json(m.jwks_uri),
      key = keys.keys?.find(
        (k) =>
          k.kid === header.kid &&
          k.kty === 'RSA' &&
          (!k.use || k.use === 'sig') &&
          (!k.alg || k.alg === 'RS256'),
      );
    if (!key) denied();
    let valid = false;
    try {
      valid = verify(
        'RSA-SHA256',
        Buffer.from(parts[0] + '.' + parts[1]),
        createPublicKey({ key, format: 'jwk' }),
        Buffer.from(parts[2], 'base64url'),
      );
    } catch {
      denied();
    }
    const now = Math.floor(clock() / 1000),
      aud = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
    if (
      !valid ||
      claims.iss !== c.issuer ||
      !aud.includes(c.client) ||
      (aud.length > 1 && claims.azp !== c.client) ||
      (claims.azp && claims.azp !== c.client) ||
      claims.nonce !== flow.nonce ||
      typeof claims.exp !== 'number' ||
      claims.exp <= now ||
      typeof claims.iat !== 'number' ||
      claims.iat > now + 60 ||
      (claims.nbf && claims.nbf > now + 60) ||
      typeof claims.sub !== 'string' ||
      !claims.sub ||
      claims.sub.length > 512
    )
      denied();
    // Login assurance is not automatically a legal identity/KYC verdict, including ThaID.
    return {
      subject: claims.sub,
      name:
        typeof claims.name === 'string'
          ? claims.name.slice(0, 60)
          : id === 'thaid'
            ? 'สมาชิก ThaID'
            : 'สมาชิก Google',
      email:
        claims.email_verified === true && typeof claims.email === 'string' ? claims.email : null,
      emailVerified: claims.email_verified === true,
    };
  }
  async facebook(code) {
    const c = this.config.facebook,
      base = `https://graph.facebook.com/${c.version}`;
    const result = await this.json(`${base}/oauth/access_token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: c.client,
        client_secret: c.secret,
        code,
        redirect_uri: this.callback('facebook'),
      }),
    });
    if (typeof result.access_token !== 'string') denied();
    const debug = new URL(`${base}/debug_token`);
    debug.searchParams.set('input_token', result.access_token);
    const { data } = await this.json(debug.toString(), {
      headers: { Authorization: `Bearer ${c.client}|${c.secret}` },
    });
    if (
      !data?.is_valid ||
      String(data.app_id) !== c.client ||
      data.type !== 'USER' ||
      typeof data.user_id !== 'string' ||
      typeof data.expires_at !== 'number' ||
      data.expires_at <= Date.now() / 1000 ||
      (data.data_access_expires_at && data.data_access_expires_at < Date.now() / 1000)
    )
      denied();
    const me = new URL(`${base}/me`);
    me.search = new URLSearchParams({
      fields: 'id,name',
      appsecret_proof: createHmac('sha256', c.secret).update(result.access_token).digest('hex'),
    });
    const profile = await this.json(me.toString(), {
      headers: { Authorization: `Bearer ${result.access_token}` },
    });
    if (profile.id !== data.user_id) denied();
    return {
      subject: profile.id,
      name: typeof profile.name === 'string' ? profile.name.slice(0, 60) : 'สมาชิก Facebook',
      email: null,
      emailVerified: false,
    };
  }
  async smsStart(phone) {
    const e = this.env;
    return this.json(
      `https://verify.twilio.com/v2/Services/${e.WINWIN_TWILIO_VERIFY_SID}/Verifications`,
      {
        method: 'POST',
        headers: {
          Authorization:
            'Basic ' +
            Buffer.from(`${e.WINWIN_TWILIO_ACCOUNT_SID}:${e.WINWIN_TWILIO_AUTH_TOKEN}`).toString(
              'base64',
            ),
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({ To: phone, Channel: 'sms' }),
      },
    );
  }
  async smsCheck(ref, code) {
    const e = this.env;
    const result = await this.json(
      `https://verify.twilio.com/v2/Services/${e.WINWIN_TWILIO_VERIFY_SID}/VerificationCheck`,
      {
        method: 'POST',
        headers: {
          Authorization:
            'Basic ' +
            Buffer.from(`${e.WINWIN_TWILIO_ACCOUNT_SID}:${e.WINWIN_TWILIO_AUTH_TOKEN}`).toString(
              'base64',
            ),
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({ VerificationSid: ref, Code: code }),
      },
    );
    return result.status === 'approved' && result.sid === ref;
  }
  async stripe(path, body, idem) {
    if (!this.env.WINWIN_STRIPE_SECRET_KEY) throw new AuthError(503, 'IDENTITY_NOT_CONFIGURED');
    return this.json(`https://api.stripe.com/v1/identity/verification_sessions${path}`, {
      method: body ? 'POST' : 'GET',
      headers: {
        Authorization: 'Bearer ' + this.env.WINWIN_STRIPE_SECRET_KEY,
        ...(body ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}),
        ...(idem ? { 'Idempotency-Key': idem } : {}),
      },
      ...(body ? { body: new URLSearchParams(body) } : {}),
    });
  }
  bankMode() {
    const key = this.env.WINWIN_OMISE_SECRET_KEY;
    return key?.startsWith('skey_live_')
      ? 'live'
      : key?.startsWith('skey_test_')
        ? 'test'
        : 'unavailable';
  }
  async recipient(path, body, idem) {
    if (this.bankMode() === 'unavailable') throw new AuthError(503, 'BANK_PROVIDER_UNAVAILABLE');
    return this.json('https://api.omise.co/recipients' + path, {
      method: body ? 'POST' : 'GET',
      headers: {
        Authorization:
          'Basic ' + Buffer.from(this.env.WINWIN_OMISE_SECRET_KEY + ':').toString('base64'),
        ...(body ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}),
        ...(idem ? { 'Idempotency-Key': idem } : {}),
      },
      ...(body ? { body: new URLSearchParams(body) } : {}),
    });
  }
}
