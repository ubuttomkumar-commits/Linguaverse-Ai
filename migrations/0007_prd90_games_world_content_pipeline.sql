-- ============================================================================
-- Migration 0007: PRD v9.0 Learning Games, 3D World Progress & Content Intelligence Pipeline
-- Strictly additive migration — preserves all existing 63 tables and rows.
-- ============================================================================

-- 1. Admin-managed and catalog learning games (PRD v9.0 Part 6 & §14.5)
CREATE TABLE IF NOT EXISTS learning_games (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  title_en TEXT NOT NULL,
  title_bn TEXT NOT NULL DEFAULT '',
  description_en TEXT NOT NULL,
  description_bn TEXT NOT NULL DEFAULT '',
  skill TEXT NOT NULL CHECK (
    skill IN ('vocabulary', 'grammar', 'listening', 'reading', 'writing', 'speaking', 'mixed')
  ),
  cefr_level TEXT NOT NULL CHECK (
    cefr_level IN ('Pre-A1', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2')
  ),
  difficulty TEXT NOT NULL DEFAULT 'standard' CHECK (
    difficulty IN ('beginner', 'standard', 'challenge', 'boss')
  ),
  realm_id TEXT NOT NULL,
  objectives_json TEXT NOT NULL DEFAULT '[]',
  instructions_en TEXT NOT NULL DEFAULT '',
  instructions_bn TEXT NOT NULL DEFAULT '',
  questions_json TEXT NOT NULL DEFAULT '[]',
  max_xp_reward INTEGER NOT NULL DEFAULT 60 CHECK (max_xp_reward BETWEEN 5 AND 500),
  pass_threshold_percent INTEGER NOT NULL DEFAULT 60 CHECK (pass_threshold_percent BETWEEN 40 AND 100),
  published_status TEXT NOT NULL DEFAULT 'published' CHECK (
    published_status IN ('draft', 'published', 'paused', 'archived')
  ),
  version INTEGER NOT NULL DEFAULT 1,
  updated_by TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_learning_games_skill_status
  ON learning_games(skill, published_status, cefr_level);
CREATE INDEX IF NOT EXISTS idx_learning_games_realm
  ON learning_games(realm_id, published_status);

-- 2. Server-validated game sessions with anti-cheat replay lock (PRD v9.0 §6.8)
CREATE TABLE IF NOT EXISTS game_sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  game_id TEXT NOT NULL,
  realm_id TEXT NOT NULL,
  skill TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed', 'expired')),
  started_at TEXT NOT NULL DEFAULT (datetime('now')),
  completed_at TEXT,
  elapsed_ms INTEGER NOT NULL DEFAULT 0,
  correct_count INTEGER NOT NULL DEFAULT 0,
  total_questions INTEGER NOT NULL DEFAULT 0,
  accuracy_percent INTEGER NOT NULL DEFAULT 0,
  passed INTEGER NOT NULL DEFAULT 0,
  server_verified_xp INTEGER NOT NULL DEFAULT 0,
  anti_cheat_flags_json TEXT NOT NULL DEFAULT '[]',
  answers_json TEXT NOT NULL DEFAULT '[]',
  submission_hash TEXT,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_game_sessions_user_completed
  ON game_sessions(user_id, completed_at DESC);
CREATE INDEX IF NOT EXISTS idx_game_sessions_game_status
  ON game_sessions(game_id, status);

-- 3. Persistent 3D Learning Universe realm progress across the 8 realms (PRD v9.0 Part 7)
CREATE TABLE IF NOT EXISTS world_realm_progress (
  user_id TEXT NOT NULL,
  realm_id TEXT NOT NULL,
  missions_completed INTEGER NOT NULL DEFAULT 0,
  best_accuracy_percent INTEGER NOT NULL DEFAULT 0,
  stars_earned INTEGER NOT NULL DEFAULT 0 CHECK (stars_earned BETWEEN 0 AND 3),
  unlocked INTEGER NOT NULL DEFAULT 1,
  last_visited_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (user_id, realm_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_world_realm_progress_user
  ON world_realm_progress(user_id, updated_at DESC);

-- 4. Approved Content Source Registry with license & provenance metadata (PRD v9.0 §9.1)
CREATE TABLE IF NOT EXISTS content_sources (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  source_type TEXT NOT NULL CHECK (
    source_type IN ('original', 'public_domain', 'licensed', 'authorized_partner')
  ),
  source_url TEXT NOT NULL,
  license_name TEXT NOT NULL,
  attribution_text TEXT NOT NULL,
  enabled INTEGER NOT NULL DEFAULT 1,
  last_checked_at TEXT,
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_content_sources_enabled
  ON content_sources(enabled, source_type);

-- 5. Automatic Learning Content Intelligence Pipeline Items (PRD v9.0 Part 9 & §14.6)
CREATE TABLE IF NOT EXISTS content_pipeline_items (
  id TEXT PRIMARY KEY,
  source_id TEXT NOT NULL,
  title_en TEXT NOT NULL,
  title_bn TEXT NOT NULL DEFAULT '',
  skill TEXT NOT NULL CHECK (
    skill IN ('vocabulary', 'grammar', 'listening', 'reading', 'writing', 'speaking', 'mixed')
  ),
  cefr_level TEXT NOT NULL CHECK (
    cefr_level IN ('Pre-A1', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2')
  ),
  content_type TEXT NOT NULL CHECK (
    content_type IN ('lesson', 'exercise', 'vocabulary_pack', 'reading_passage', 'game_question_bank')
  ),
  body_json TEXT NOT NULL,
  fingerprint_sha256 TEXT NOT NULL,
  quality_score INTEGER NOT NULL DEFAULT 0 CHECK (quality_score BETWEEN 0 AND 100),
  validation_issues_json TEXT NOT NULL DEFAULT '[]',
  license_name TEXT NOT NULL,
  attribution_text TEXT NOT NULL,
  source_url TEXT NOT NULL,
  retrieved_at TEXT NOT NULL DEFAULT (datetime('now')),
  status TEXT NOT NULL DEFAULT 'pending_review' CHECK (
    status IN ('pending_review', 'approved', 'rejected', 'scheduled', 'published', 'paused', 'rolled_back')
  ),
  version INTEGER NOT NULL DEFAULT 1,
  scheduled_publish_at TEXT,
  published_at TEXT,
  reviewed_by TEXT,
  review_notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (source_id) REFERENCES content_sources(id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_content_pipeline_items_status_sched
  ON content_pipeline_items(status, scheduled_publish_at ASC);
CREATE INDEX IF NOT EXISTS idx_content_pipeline_items_fingerprint
  ON content_pipeline_items(fingerprint_sha256);

-- 6. Content Pipeline Version & Rollback History (PRD v9.0 §9.3)
CREATE TABLE IF NOT EXISTS content_pipeline_revisions (
  id TEXT PRIMARY KEY,
  item_id TEXT NOT NULL,
  version INTEGER NOT NULL,
  snapshot_json TEXT NOT NULL,
  action TEXT NOT NULL,
  actor_email TEXT NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (item_id) REFERENCES content_pipeline_items(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_content_pipeline_revisions_item
  ON content_pipeline_revisions(item_id, version DESC);

-- 7. Extended PRD v9.0 §14.8 RBAC roles (strictly additive — preserves users.role 0001 CHECK constraint)
CREATE TABLE IF NOT EXISTS user_extended_roles (
  user_id TEXT PRIMARY KEY,
  extended_role TEXT NOT NULL CHECK (
    extended_role IN ('learning_manager', 'support_agent', 'finance_manager', 'compliance_auditor')
  ),
  assigned_by TEXT,
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_user_extended_roles_role
  ON user_extended_roles(extended_role);

