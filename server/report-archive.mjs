import { createHash, randomBytes } from 'node:crypto';
import { AuthError } from './auth.mjs';
export class ReportArchive {
  constructor(a) {
    this.a = a;
    a.db
      .exec(`CREATE TABLE IF NOT EXISTS report_archives(id TEXT PRIMARY KEY,owner TEXT NOT NULL,period_key TEXT NOT NULL,revision INTEGER NOT NULL,content_hash TEXT NOT NULL,snapshot TEXT NOT NULL,reason TEXT NOT NULL,created_at INTEGER NOT NULL,UNIQUE(owner,period_key,revision),UNIQUE(owner,period_key,content_hash));
 CREATE TRIGGER IF NOT EXISTS report_archive_immutable_update BEFORE UPDATE ON report_archives BEGIN SELECT RAISE(ABORT,'Report archives are immutable'); END;
 CREATE TRIGGER IF NOT EXISTS report_archive_immutable_delete BEFORE DELETE ON report_archives BEGIN SELECT RAISE(ABORT,'Report archives are immutable'); END;`);
  }
  list(owner) {
    return {
      archives: this.a.db
        .prepare(
          'SELECT id,revision,content_hash,reason,created_at,snapshot FROM report_archives WHERE owner=? ORDER BY created_at DESC,id LIMIT 100',
        )
        .all(owner)
        .map((r) => {
          const d = JSON.parse(r.snapshot);
          return {
            id: r.id,
            number: d.number,
            period: d.period,
            revision: r.revision,
            hash: r.content_hash,
            reason: r.reason,
            createdAt: r.created_at,
            stage: d.archive.stage,
            projected: d.projected,
          };
        }),
      limit: 100,
    };
  }
  get(owner, id) {
    const r = this.a.get('SELECT snapshot FROM report_archives WHERE owner=? AND id=?', owner, id);
    if (!r) throw new AuthError(404, 'REPORT_NOT_FOUND');
    return JSON.parse(r.snapshot);
  }
  save(owner, doc, reason = '') {
    if (typeof reason !== 'string' || reason.length > 500)
      throw new AuthError(400, 'REPORT_INVALID');
    const key = JSON.stringify([doc.period.role, doc.period.start, doc.period.end]),
      { generatedAt, number, ...content } = doc,
      hash = createHash('sha256')
        .update(
          JSON.stringify({
            content,
            stage: this.a.clock() < doc.period.end ? 'interim_projection' : 'closed_projection',
          }),
        )
        .digest('hex');
    return this.a.transaction(() => {
      const old = this.a.get(
        'SELECT id FROM report_archives WHERE owner=? AND period_key=? AND content_hash=?',
        owner,
        key,
        hash,
      );
      if (old) return this.get(owner, old.id);
      const prev = this.a.get(
        'SELECT revision FROM report_archives WHERE owner=? AND period_key=? ORDER BY revision DESC LIMIT 1',
        owner,
        key,
      );
      if (prev && reason.trim().length < 10)
        throw new AuthError(409, 'REPORT_REVISION_REASON_REQUIRED');
      this.a.rate('report-archive:' + owner, 30, 3600000);
      const revision = (prev?.revision || 0) + 1,
        id = randomBytes(18).toString('base64url'),
        createdAt = this.a.clock(),
        snapshot = {
          ...doc,
          number: number + '-R' + revision,
          generatedAt: createdAt,
          archive: {
            id,
            revision,
            hash,
            createdAt,
            reason: reason.trim() || 'บันทึกฉบับแรก',
            stage: createdAt < doc.period.end ? 'interim_projection' : 'closed_projection',
          },
        };
      this.a.run(
        'INSERT INTO report_archives VALUES(?,?,?,?,?,?,?,?)',
        id,
        owner,
        key,
        revision,
        hash,
        JSON.stringify(snapshot),
        snapshot.archive.reason,
        createdAt,
      );
      return snapshot;
    });
  }
}
