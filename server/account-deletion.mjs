// Self-service account deletion: erases personal/contact/credential data and anonymizes the account row.
// Records that other people rely on (bookings, chat, reviews, support tickets, audit events) are kept but
// now point to an anonymous "Deleted user". Provider-side data (Google/Facebook/Stripe/Opn) and existing
// encrypted backups are NOT erased by this code; the privacy page explains this honestly.
import { AuthError } from './auth.mjs';
import { randomBytes } from 'node:crypto';
const fail = (code, status = 400) => {
  throw new AuthError(status, code);
};
export const DELETE_CONFIRMATION = 'DELETE';

export class AccountDeletionService {
  constructor(auth, trust) {
    this.a = auth;
    this.t = trust;
    auth.db.exec(
      'CREATE TABLE IF NOT EXISTS account_deletions(user_id TEXT PRIMARY KEY REFERENCES users(id),deleted_at INTEGER NOT NULL)',
    );
  }
  // Obligations that must be finished, cancelled or handed to support before an account can disappear.
  blockers(id) {
    const now = this.a.clock(),
      has = (sql, ...args) => {
        try {
          return !!this.a.get(sql, ...args);
        } catch (e) {
          if (/no such table/.test(e.message)) return false;
          throw e;
        }
      };
    const list = [];
    if (has('SELECT 1 FROM admin_roles WHERE user_id=?', id)) list.push('ADMIN_ROLE');
    if (
      has(
        "SELECT 1 FROM market_bookings WHERE (customer_id=? OR worker_id=?) AND status NOT IN ('completed','cancelled','no_show')",
        id,
        id,
      )
    )
      list.push('ACTIVE_JOB_BOOKING');
    if (
      has(
        "SELECT 1 FROM venue_reservations r JOIN venue_slots s ON s.scope=r.scope AND s.id=r.slot_id WHERE r.scope='live' AND r.customer_id=? AND ((r.status='requested' AND r.expires_at>?) OR (r.status='confirmed' AND s.ends_at>?))",
        id,
        now,
        now,
      )
    )
      list.push('ACTIVE_RESERVATION');
    if (has("SELECT 1 FROM venue_shops WHERE scope='live' AND owner_id=?", id))
      list.push('OWNS_VENUE');
    return list;
  }
  preview(raw) {
    const id = this.a.session(raw).user_id;
    return { confirmation: DELETE_CONFIRMATION, blockers: this.blockers(id) };
  }
  delete(raw, body) {
    const session = this.t.recent(raw),
      id = session.user_id;
    if (body?.confirm !== DELETE_CONFIRMATION) fail('DELETE_CONFIRMATION_REQUIRED');
    const blockers = this.blockers(id);
    if (blockers.length) {
      const e = new AuthError(409, 'ACCOUNT_DELETE_BLOCKED');
      e.details = { blockers };
      throw e;
    }
    const run = (sql, ...args) => {
      try {
        this.a.run(sql, ...args);
      } catch (e) {
        if (!/no such table/.test(e.message)) throw e;
      }
    };
    this.a.transaction(() => {
      for (const table of [
        'sessions',
        'reset_grants',
        'challenges',
        'email_links',
        'identities',
        'phone_proofs',
        'identity_checks',
        'legal_identity',
        'worker_profiles',
        'worker_banks',
        'account_modes',
        'user_profile_photos',
        'account_intents',
        'notification_preferences',
        'market_notices',
      ])
        run(`DELETE FROM ${table} WHERE user_id=?`, id);
      run(
        'UPDATE account_details SET contact_email=NULL,email_verified=0,phone=NULL,phone_verified=0,password_enabled=0 WHERE user_id=?',
        id,
      );
      run('DELETE FROM user_relationships WHERE owner_id=? OR target_id=?', id, id);
      run('DELETE FROM user_blocks WHERE owner_id=?', id);
      run("DELETE FROM venue_favorites WHERE scope='live' AND user_id=?", id);
      run('DELETE FROM job_location_shares WHERE worker_id=?', id);
      run("UPDATE market_posts SET status='closed' WHERE customer_id=? AND status='open'", id);
      run("UPDATE availability_posts SET status='closed' WHERE worker_id=? AND status='open'", id);
      // A random well-formed scrypt record whose password nobody knows, plus a non-routable placeholder
      // address (.invalid is reserved by RFC 2606), so later login attempts fail normally with LOGIN_INVALID.
      const unusable = `scrypt$${randomBytes(16).toString('hex')}$${randomBytes(64).toString('hex')}`;
      this.a.run(
        "UPDATE users SET name='Deleted user',email=?,password_hash=? WHERE id=?",
        `deleted-${id}@deleted.invalid`,
        unusable,
        id,
      );
      this.a.run('INSERT OR REPLACE INTO account_deletions VALUES(?,?)', id, this.a.clock());
    });
    this.a.audit('account_deleted', id);
    return { deleted: true };
  }
}
