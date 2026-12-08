PRAGMA foreign_keys = ON;
PRAGMA journal_mode = WAL;
CREATE TABLE IF NOT EXISTS users (
 id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE COLLATE NOCASE,
 name TEXT NOT NULL, password_hash TEXT NOT NULL,
 role TEXT NOT NULL CHECK(role IN ('client','worker')), created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS challenges (
 id TEXT PRIMARY KEY, purpose TEXT NOT NULL, email TEXT NOT NULL,
 user_id TEXT REFERENCES users(id), code_hash TEXT NOT NULL,
 pending_name TEXT, pending_hash TEXT, pending_role TEXT,
 created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL,
 attempts INTEGER NOT NULL DEFAULT 0, used INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS reset_grants (
 token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id),
 expires_at INTEGER NOT NULL, used INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS sessions (
 token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id),
 created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL, last_seen INTEGER NOT NULL,
 reauth_at INTEGER NOT NULL, locked INTEGER NOT NULL DEFAULT 0,
 pin_hash TEXT, pin_attempts INTEGER NOT NULL DEFAULT 0,
 auth_attempts INTEGER NOT NULL DEFAULT 0, auth_blocked_until INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS rate_limits (
 key TEXT PRIMARY KEY, count INTEGER NOT NULL, until_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS audit (
 id INTEGER PRIMARY KEY, at INTEGER NOT NULL, user_id TEXT, event TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS account_details (
 user_id TEXT PRIMARY KEY REFERENCES users(id), contact_email TEXT,
 email_verified INTEGER NOT NULL DEFAULT 0, phone TEXT UNIQUE,
 phone_verified INTEGER NOT NULL DEFAULT 0, password_enabled INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS identities (
 provider TEXT NOT NULL, subject_hash TEXT NOT NULL, user_id TEXT NOT NULL REFERENCES users(id),
 created_at INTEGER NOT NULL, PRIMARY KEY(provider,subject_hash), UNIQUE(user_id,provider)
);
CREATE TABLE IF NOT EXISTS oauth_flows (
 state_hash TEXT PRIMARY KEY, browser_hash TEXT NOT NULL, provider TEXT NOT NULL,
 nonce TEXT NOT NULL, verifier TEXT NOT NULL, expires_at INTEGER NOT NULL,
 role TEXT NOT NULL, link_session_hash TEXT, used INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS phone_challenges (
 id TEXT PRIMARY KEY, phone TEXT NOT NULL, name TEXT, role TEXT NOT NULL,
 code_hash TEXT, provider_ref TEXT, link_session_hash TEXT,
 created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL,
 attempts INTEGER NOT NULL DEFAULT 0, used INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS identity_checks (
 id TEXT PRIMARY KEY, user_id TEXT NOT NULL UNIQUE REFERENCES users(id),
 provider TEXT NOT NULL, provider_ref TEXT UNIQUE, status TEXT NOT NULL,
 live INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL,
 updated_at INTEGER NOT NULL, consent_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS phone_proofs(user_id TEXT PRIMARY KEY REFERENCES users(id),live INTEGER NOT NULL,verified_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS legal_identity(user_id TEXT PRIMARY KEY REFERENCES users(id),name_box TEXT NOT NULL,name_hash TEXT NOT NULL,proof_ref TEXT NOT NULL,live INTEGER NOT NULL,updated_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS worker_profiles(user_id TEXT PRIMARY KEY REFERENCES users(id),areas TEXT NOT NULL,categories TEXT NOT NULL,languages TEXT NOT NULL,bio TEXT NOT NULL,experience INTEGER NOT NULL,rules_version TEXT NOT NULL,updated_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS worker_banks(user_id TEXT PRIMARY KEY REFERENCES users(id),application_id TEXT NOT NULL UNIQUE,bank_code TEXT NOT NULL,account_hash TEXT NOT NULL UNIQUE,last_digits TEXT NOT NULL,details_box TEXT NOT NULL,name_hash TEXT NOT NULL,identity_ref TEXT NOT NULL,status TEXT NOT NULL,provider_ref TEXT UNIQUE,live INTEGER NOT NULL DEFAULT 0,consent_at INTEGER NOT NULL,updated_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS account_modes(user_id TEXT PRIMARY KEY REFERENCES users(id),mode TEXT NOT NULL CHECK(mode IN ('client','worker')));

CREATE TABLE IF NOT EXISTS email_links(id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id),session_hash TEXT NOT NULL,email TEXT NOT NULL,code_hash TEXT NOT NULL,expires_at INTEGER NOT NULL,attempts INTEGER NOT NULL DEFAULT 0,used INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS admin_roles(user_id TEXT PRIMARY KEY REFERENCES users(id),role TEXT NOT NULL CHECK(role IN ('staff','super')),updated_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS account_restrictions(user_id TEXT PRIMARY KEY REFERENCES users(id),reason TEXT NOT NULL,actor_id TEXT NOT NULL REFERENCES users(id),at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS support_tickets(id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id),booking_id TEXT,subject TEXT NOT NULL,details TEXT NOT NULL,status TEXT NOT NULL DEFAULT 'open',staff_note TEXT NOT NULL DEFAULT '',assigned_to TEXT REFERENCES users(id),created_at INTEGER NOT NULL,updated_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS app_announcements(id TEXT PRIMARY KEY,title TEXT NOT NULL,body TEXT NOT NULL,active INTEGER NOT NULL,actor_id TEXT NOT NULL REFERENCES users(id),updated_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS admin_events(id INTEGER PRIMARY KEY,actor_id TEXT NOT NULL,action TEXT NOT NULL,target TEXT NOT NULL,at INTEGER NOT NULL);

CREATE TABLE IF NOT EXISTS user_profile_photos(user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,data BLOB NOT NULL,updated_at INTEGER NOT NULL);

CREATE TABLE IF NOT EXISTS account_intents(user_id TEXT PRIMARY KEY REFERENCES users(id),preferred_service TEXT NOT NULL CHECK(preferred_service IN ('merchant')));
