-- ============================================================================
-- Non-Destructive Rollback for Migration 0007 (PRD v9.0 Games, World, Content Pipeline)
-- Preserves all 63 baseline tables (users, sessions, curriculum, analytics, etc.).
-- ============================================================================

DROP INDEX IF EXISTS idx_user_extended_roles_role;
DROP TABLE IF EXISTS user_extended_roles;

DROP INDEX IF EXISTS idx_content_pipeline_revisions_item;
DROP TABLE IF EXISTS content_pipeline_revisions;

DROP INDEX IF EXISTS idx_content_pipeline_items_fingerprint;
DROP INDEX IF EXISTS idx_content_pipeline_items_status_sched;
DROP TABLE IF EXISTS content_pipeline_items;

DROP INDEX IF EXISTS idx_content_sources_enabled;
DROP TABLE IF EXISTS content_sources;

DROP INDEX IF EXISTS idx_world_realm_progress_user;
DROP TABLE IF EXISTS world_realm_progress;

DROP INDEX IF EXISTS idx_game_sessions_game_status;
DROP INDEX IF EXISTS idx_game_sessions_user_completed;
DROP TABLE IF EXISTS game_sessions;

DROP INDEX IF EXISTS idx_learning_games_realm;
DROP INDEX IF EXISTS idx_learning_games_skill_status;
DROP TABLE IF EXISTS learning_games;
