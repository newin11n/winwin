import { AuthError } from './auth.mjs';
const fail = (code, status = 400) => {
  throw new AuthError(status, code);
};
// Real participant assignments are written by the trusted booking service, never by demo mode.
export class LocationService {
  constructor(auth) {
    this.a = auth;
    auth.db.exec(`
    CREATE TABLE IF NOT EXISTS job_assignments(job_id TEXT PRIMARY KEY,customer_id TEXT NOT NULL REFERENCES users(id),worker_id TEXT NOT NULL REFERENCES users(id),status TEXT NOT NULL,travel_phase TEXT NOT NULL DEFAULT 'not_departed');
    CREATE TABLE IF NOT EXISTS job_location_shares(job_id TEXT PRIMARY KEY REFERENCES job_assignments(job_id),worker_id TEXT NOT NULL REFERENCES users(id),session_hash TEXT NOT NULL,consent_at INTEGER NOT NULL,expires_at INTEGER NOT NULL,latitude REAL,longitude REAL,accuracy REAL,captured_at INTEGER,received_at INTEGER);
  `);
  }
  participant(raw, id, worker = false) {
    const session = this.a.session(raw),
      job = this.a.get('SELECT * FROM job_assignments WHERE job_id=?', id);
    if (!job || ![job.customer_id, job.worker_id].includes(session.user_id))
      fail('JOB_NOT_FOUND', 404);
    if (worker && session.user_id !== job.worker_id) fail('WORKER_REQUIRED', 403);
    if (!['accepted', 'waiting', 'near', 'handoff'].includes(job.status)) {
      this.a.run('DELETE FROM job_location_shares WHERE job_id=?', id);
      fail('LOCATION_JOB_INACTIVE', 409);
    }
    return { session, job };
  }
  phase(raw, id, body) {
    this.participant(raw, id, true);
    if (!['not_departed', 'traveling', 'arrived'].includes(body.phase)) fail('LOCATION_INVALID');
    this.a.run('UPDATE job_assignments SET travel_phase=? WHERE job_id=?', body.phase, id);
    if (body.phase === 'not_departed')
      this.a.run('DELETE FROM job_location_shares WHERE job_id=?', id);
    return { phase: body.phase, selfReported: true };
  }
  start(raw, id, body) {
    const { job, session } = this.participant(raw, id, true);
    if (!['traveling', 'arrived'].includes(job.travel_phase)) fail('LOCATION_TRAVEL_REQUIRED', 409);
    if (body.consent !== true) fail('LOCATION_CONSENT_REQUIRED');
    const now = this.a.clock();
    this.a.run(
      'INSERT OR REPLACE INTO job_location_shares(job_id,worker_id,session_hash,consent_at,expires_at) VALUES(?,?,?,?,?)',
      id,
      job.worker_id,
      session.token_hash,
      now,
      now + 30 * 60000,
    );
    this.a.audit('job_location_sharing_started', session.user_id);
    return { sharing: true, expiresAt: now + 30 * 60000 };
  }
  stop(raw, id) {
    const { session } = this.participant(raw, id, true);
    this.a.run('DELETE FROM job_location_shares WHERE job_id=?', id);
    this.a.audit('job_location_sharing_stopped', session.user_id);
    return { sharing: false };
  }
  validShare(id) {
    const share = this.a.get('SELECT * FROM job_location_shares WHERE job_id=?', id),
      now = this.a.clock();
    if (!share) return null;
    const session = this.a.get('SELECT * FROM sessions WHERE token_hash=?', share.session_hash);
    if (
      share.expires_at <= now ||
      !session ||
      session.locked ||
      session.expires_at <= now ||
      (session.pin_hash && now - session.last_seen >= 300000)
    ) {
      this.a.run('DELETE FROM job_location_shares WHERE job_id=?', id);
      return null;
    }
    return share;
  }
  update(raw, id, body) {
    const { session } = this.participant(raw, id, true),
      share = this.validShare(id),
      now = this.a.clock();
    if (!share || share.session_hash !== session.token_hash) fail('LOCATION_SHARING_OFF', 409);
    const { latitude, longitude, accuracy, capturedAt } = body;
    if (
      ![latitude, longitude, accuracy, capturedAt].every(
        (v) => typeof v === 'number' && Number.isFinite(v),
      ) ||
      Math.abs(latitude) > 90 ||
      Math.abs(longitude) > 180 ||
      accuracy < 0 ||
      accuracy > 5000 ||
      capturedAt > now + 30000 ||
      capturedAt < now - 120000 ||
      (share.captured_at && capturedAt <= share.captured_at)
    )
      fail('LOCATION_INVALID');
    this.a.rate('location-update:' + id, 30, 60000);
    this.a.run(
      'UPDATE job_location_shares SET latitude=?,longitude=?,accuracy=?,captured_at=?,received_at=? WHERE job_id=?',
      latitude,
      longitude,
      accuracy,
      capturedAt,
      now,
      id,
    );
    return { ok: true }; // No location coordinates in audit logs.
  }
  read(raw, id) {
    const { job } = this.participant(raw, id),
      share = this.validShare(id),
      now = this.a.clock();
    const fresh = share?.received_at && now - share.received_at <= 120000;
    return {
      phase: job.travel_phase,
      selfReported: true,
      sharing: !!share,
      stale: !!share && !fresh,
      point: fresh
        ? {
            latitude: share.latitude,
            longitude: share.longitude,
            accuracy: share.accuracy,
            capturedAt: share.captured_at,
          }
        : null,
      expiresAt: share?.expires_at || null,
    };
  }
  cleanup() {
    const now = this.a.clock();
    this.a.run(
      `DELETE FROM job_location_shares WHERE expires_at<=? OR NOT EXISTS(SELECT 1 FROM sessions WHERE sessions.token_hash=job_location_shares.session_hash AND sessions.locked=0 AND sessions.expires_at>?) OR NOT EXISTS(SELECT 1 FROM job_assignments WHERE job_assignments.job_id=job_location_shares.job_id AND status IN ('accepted','waiting','near','handoff'))`,
      now,
      now,
    );
    this.a.run(
      'UPDATE job_location_shares SET latitude=NULL,longitude=NULL,accuracy=NULL,captured_at=NULL,received_at=NULL WHERE received_at<?',
      now - 120000,
    );
  }
}
