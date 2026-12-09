// Run locally by the service owner. No HTTP endpoint can create the first super admin.
import { readFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { AuthService } from '../server/auth.mjs';
const email = process.argv[2]?.trim().toLowerCase();
if (!email) {
  console.error(
    'Usage: node --env-file-if-exists=.env scripts/bootstrap-admin.mjs <verified-account-email>',
  );
  process.exit(1);
}
const data = resolve(process.env.WINWIN_DATA || '.data'),
  secret = process.env.WINWIN_SECRET || (await readFile(join(data, 'dev-secret'), 'utf8'));
const a = new AuthService({
  database: join(data, 'winwin.sqlite'),
  secret,
  mail: async () => {},
  production: process.env.NODE_ENV === 'production',
});
try {
  a.transaction(() => {
    if (a.get("SELECT count(*) n FROM admin_roles WHERE role='super'").n)
      throw new Error('A super admin already exists. Use authorized role management.');
    const user = a.get('SELECT * FROM users WHERE email=?', email);
    if (!user) throw new Error('Account not found. Register and verify contacts first.');
    const profile = a.publicUser(user);
    const phoneOk = profile.phoneVerified || process.env.WINWIN_PHONE_POLICY === 'deferred';
    if (
      !phoneOk ||
      !profile.emailVerified ||
      a.get('SELECT user_id FROM account_restrictions WHERE user_id=?', user.id)
    )
      throw new Error(
        process.env.WINWIN_PHONE_POLICY === 'deferred'
          ? 'An active account with a verified email is required.'
          : 'An active account with verified phone and email is required.',
      );
    a.run("INSERT INTO admin_roles VALUES(?,'super',?)", user.id, a.clock());
    a.run(
      "INSERT INTO admin_events(actor_id,action,target,at) VALUES(?,'super_bootstrap',?,?)",
      user.id,
      user.id,
      a.clock(),
    );
  });
  console.log('First super admin created. Sign in at /admin.');
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
} finally {
  await a.dummy;
  a.close();
}
