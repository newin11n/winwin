import { AuthError } from './auth.mjs';
import { sanitizePng } from './collaboration.mjs';
export class ProfilePhotoService {
  constructor(auth) {
    this.a = auth;
    auth.db.exec(
      'CREATE TABLE IF NOT EXISTS user_profile_photos(user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,data BLOB NOT NULL,updated_at INTEGER NOT NULL)',
    );
  }
  save(raw, body) {
    const user = this.a.session(raw).user_id;
    this.a.rate('profile-photo:' + user, 20, 3600000);
    if (body.remove === true) {
      this.a.run('DELETE FROM user_profile_photos WHERE user_id=?', user);
      return { photoUrl: null };
    }
    const clean = sanitizePng(body.data);
    if (clean.width > 512 || clean.height > 512 || clean.bytes.length > 1100000)
      throw new AuthError(400, 'MEDIA_INVALID');
    this.a.run(
      'INSERT INTO user_profile_photos VALUES(?,?,?) ON CONFLICT(user_id) DO UPDATE SET data=excluded.data,updated_at=excluded.updated_at',
      user,
      clean.bytes,
      this.a.clock(),
    );
    this.a.audit('profile_photo_updated', user);
    return { photoUrl: '/api/profiles/' + user + '/photo?v=' + this.a.clock() };
  }
  read(raw, target) {
    const user = this.a.session(raw).user_id;
    if (
      user !== target &&
      !this.a.get(
        'SELECT u.id FROM users u JOIN account_details d ON d.user_id=u.id WHERE u.id=? AND d.phone_verified=1 AND d.email_verified=1 AND NOT EXISTS(SELECT 1 FROM account_restrictions r WHERE r.user_id=u.id)',
        target,
      )
    )
      throw new AuthError(404, 'MEDIA_NOT_FOUND');
    const row = this.a.get('SELECT data FROM user_profile_photos WHERE user_id=?', target);
    if (!row) throw new AuthError(404, 'MEDIA_NOT_FOUND');
    return Buffer.from(row.data);
  }
}
