-- TilikFakta PostgreSQL Schema (Neon)
-- Aturan Wajib Safe Migrate: Non-destruktif, idempoten, tanpa DROP TABLE / TRUNCATE

CREATE TABLE IF NOT EXISTS verified_repository (
  id SERIAL PRIMARY KEY,
  report_code VARCHAR(32) UNIQUE NOT NULL,
  platform VARCHAR(32) NOT NULL,
  source_account VARCHAR(120),
  source_url TEXT,
  claim_title VARCHAR(255) NOT NULL,
  claim_text TEXT NOT NULL,
  normalized_fingerprint VARCHAR(64) NOT NULL,
  category_status VARCHAR(32) NOT NULL,
  risk_score INTEGER NOT NULL DEFAULT 0,
  detected_triggers TEXT,
  verification_summary TEXT,
  evidence_links TEXT,
  check_count INTEGER NOT NULL DEFAULT 1,
  is_published BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE verified_repository ADD COLUMN IF NOT EXISTS report_code VARCHAR(32);
ALTER TABLE verified_repository ADD COLUMN IF NOT EXISTS platform VARCHAR(32) DEFAULT 'Lainnya';
ALTER TABLE verified_repository ADD COLUMN IF NOT EXISTS source_account VARCHAR(120);
ALTER TABLE verified_repository ADD COLUMN IF NOT EXISTS source_url TEXT;
ALTER TABLE verified_repository ADD COLUMN IF NOT EXISTS claim_title VARCHAR(255);
ALTER TABLE verified_repository ADD COLUMN IF NOT EXISTS claim_text TEXT;
ALTER TABLE verified_repository ADD COLUMN IF NOT EXISTS normalized_fingerprint VARCHAR(64);
ALTER TABLE verified_repository ADD COLUMN IF NOT EXISTS category_status VARCHAR(32) DEFAULT 'BELUM_TERVERIFIKASI';
ALTER TABLE verified_repository ADD COLUMN IF NOT EXISTS risk_score INTEGER NOT NULL DEFAULT 0;
ALTER TABLE verified_repository ADD COLUMN IF NOT EXISTS detected_triggers TEXT;
ALTER TABLE verified_repository ADD COLUMN IF NOT EXISTS verification_summary TEXT;
ALTER TABLE verified_repository ADD COLUMN IF NOT EXISTS evidence_links TEXT;
ALTER TABLE verified_repository ADD COLUMN IF NOT EXISTS check_count INTEGER NOT NULL DEFAULT 1;
ALTER TABLE verified_repository ADD COLUMN IF NOT EXISTS is_published BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE verified_repository ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
ALTER TABLE verified_repository ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

CREATE INDEX IF NOT EXISTS idx_verified_repository_fingerprint ON verified_repository (normalized_fingerprint);
CREATE INDEX IF NOT EXISTS idx_verified_repository_published_updated ON verified_repository (is_published, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_verified_repository_category ON verified_repository (category_status);
CREATE INDEX IF NOT EXISTS idx_verified_repository_platform ON verified_repository (platform);

CREATE TABLE IF NOT EXISTS user_checks (
  id SERIAL PRIMARY KEY,
  repository_id INTEGER REFERENCES verified_repository(id) ON DELETE SET NULL,
  submitted_text TEXT NOT NULL,
  submitted_url TEXT,
  submitted_account VARCHAR(120),
  platform VARCHAR(32) NOT NULL,
  initial_risk_score INTEGER NOT NULL,
  checked_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE user_checks ADD COLUMN IF NOT EXISTS repository_id INTEGER;
ALTER TABLE user_checks ADD COLUMN IF NOT EXISTS submitted_text TEXT;
ALTER TABLE user_checks ADD COLUMN IF NOT EXISTS submitted_url TEXT;
ALTER TABLE user_checks ADD COLUMN IF NOT EXISTS submitted_account VARCHAR(120);
ALTER TABLE user_checks ADD COLUMN IF NOT EXISTS platform VARCHAR(32);
ALTER TABLE user_checks ADD COLUMN IF NOT EXISTS initial_risk_score INTEGER DEFAULT 0;
ALTER TABLE user_checks ADD COLUMN IF NOT EXISTS checked_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

CREATE INDEX IF NOT EXISTS idx_user_checks_repo_checked_at ON user_checks (repository_id, checked_at DESC);
CREATE INDEX IF NOT EXISTS idx_user_checks_checked_at ON user_checks (checked_at DESC);

CREATE TABLE IF NOT EXISTS heuristic_patterns (
  id SERIAL PRIMARY KEY,
  keyword_or_pattern VARCHAR(120) UNIQUE NOT NULL,
  category_type VARCHAR(64) NOT NULL,
  weight_score INTEGER NOT NULL DEFAULT 15,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE heuristic_patterns ADD COLUMN IF NOT EXISTS keyword_or_pattern VARCHAR(120);
ALTER TABLE heuristic_patterns ADD COLUMN IF NOT EXISTS category_type VARCHAR(64);
ALTER TABLE heuristic_patterns ADD COLUMN IF NOT EXISTS weight_score INTEGER NOT NULL DEFAULT 15;
ALTER TABLE heuristic_patterns ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE heuristic_patterns ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

CREATE INDEX IF NOT EXISTS idx_heuristic_patterns_type_active ON heuristic_patterns (category_type, is_active);

CREATE TABLE IF NOT EXISTS official_accounts (
  id SERIAL PRIMARY KEY,
  entity_name VARCHAR(160) NOT NULL,
  entity_category VARCHAR(64) NOT NULL,
  platform VARCHAR(32) NOT NULL,
  official_handle VARCHAR(120) NOT NULL,
  official_url TEXT NOT NULL,
  description TEXT,
  is_verified BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE official_accounts ADD COLUMN IF NOT EXISTS entity_name VARCHAR(160);
ALTER TABLE official_accounts ADD COLUMN IF NOT EXISTS entity_category VARCHAR(64);
ALTER TABLE official_accounts ADD COLUMN IF NOT EXISTS platform VARCHAR(32);
ALTER TABLE official_accounts ADD COLUMN IF NOT EXISTS official_handle VARCHAR(120);
ALTER TABLE official_accounts ADD COLUMN IF NOT EXISTS official_url TEXT;
ALTER TABLE official_accounts ADD COLUMN IF NOT EXISTS description TEXT;
ALTER TABLE official_accounts ADD COLUMN IF NOT EXISTS is_verified BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE official_accounts ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

CREATE INDEX IF NOT EXISTS idx_official_accounts_category ON official_accounts (entity_category);
CREATE INDEX IF NOT EXISTS idx_official_accounts_platform ON official_accounts (platform);

CREATE TABLE IF NOT EXISTS right_of_reply (
  id SERIAL PRIMARY KEY,
  repository_id INTEGER NOT NULL REFERENCES verified_repository(id) ON DELETE CASCADE,
  sender_name VARCHAR(120) NOT NULL,
  sender_contact VARCHAR(120) NOT NULL,
  clarification_text TEXT NOT NULL,
  supporting_evidence_url TEXT NOT NULL,
  review_status VARCHAR(32) NOT NULL DEFAULT 'MENUNGGU',
  admin_note TEXT,
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE right_of_reply ADD COLUMN IF NOT EXISTS repository_id INTEGER;
ALTER TABLE right_of_reply ADD COLUMN IF NOT EXISTS sender_name VARCHAR(120);
ALTER TABLE right_of_reply ADD COLUMN IF NOT EXISTS sender_contact VARCHAR(120);
ALTER TABLE right_of_reply ADD COLUMN IF NOT EXISTS clarification_text TEXT;
ALTER TABLE right_of_reply ADD COLUMN IF NOT EXISTS supporting_evidence_url TEXT;
ALTER TABLE right_of_reply ADD COLUMN IF NOT EXISTS review_status VARCHAR(32) NOT NULL DEFAULT 'MENUNGGU';
ALTER TABLE right_of_reply ADD COLUMN IF NOT EXISTS admin_note TEXT;
ALTER TABLE right_of_reply ADD COLUMN IF NOT EXISTS submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

CREATE INDEX IF NOT EXISTS idx_right_of_reply_status ON right_of_reply (review_status, submitted_at DESC);

CREATE TABLE IF NOT EXISTS broken_link_reports (
  id SERIAL PRIMARY KEY,
  repository_id INTEGER NOT NULL REFERENCES verified_repository(id) ON DELETE CASCADE,
  broken_url TEXT NOT NULL,
  visitor_note VARCHAR(255),
  status VARCHAR(32) NOT NULL DEFAULT 'TERBUKA',
  reported_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE broken_link_reports ADD COLUMN IF NOT EXISTS repository_id INTEGER;
ALTER TABLE broken_link_reports ADD COLUMN IF NOT EXISTS broken_url TEXT;
ALTER TABLE broken_link_reports ADD COLUMN IF NOT EXISTS visitor_note VARCHAR(255);
ALTER TABLE broken_link_reports ADD COLUMN IF NOT EXISTS status VARCHAR(32) NOT NULL DEFAULT 'TERBUKA';
ALTER TABLE broken_link_reports ADD COLUMN IF NOT EXISTS reported_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

CREATE INDEX IF NOT EXISTS idx_broken_link_reports_status ON broken_link_reports (status, reported_at DESC);

CREATE TABLE IF NOT EXISTS admin_audit_logs (
  id SERIAL PRIMARY KEY,
  action_type VARCHAR(64) NOT NULL,
  target_entity VARCHAR(64) NOT NULL,
  target_id VARCHAR(64) NOT NULL,
  action_detail TEXT NOT NULL,
  ip_hash VARCHAR(64),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE admin_audit_logs ADD COLUMN IF NOT EXISTS action_type VARCHAR(64);
ALTER TABLE admin_audit_logs ADD COLUMN IF NOT EXISTS target_entity VARCHAR(64);
ALTER TABLE admin_audit_logs ADD COLUMN IF NOT EXISTS target_id VARCHAR(64);
ALTER TABLE admin_audit_logs ADD COLUMN IF NOT EXISTS action_detail TEXT;
ALTER TABLE admin_audit_logs ADD COLUMN IF NOT EXISTS ip_hash VARCHAR(64);
ALTER TABLE admin_audit_logs ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_created_at ON admin_audit_logs (created_at DESC);

