#!/usr/bin/env node
/**
 * Generates idempotent db/seeds/seed_reference_data.sql from the canonical
 * domain definitions (BUILTIN_LEARNING_GAMES + DEFAULT_APPROVED_CONTENT_SOURCES).
 * Never inserts fake users, fake progress, or synthetic analytics.
 */
import fs from 'node:fs';
import path from 'node:path';
import { BUILTIN_LEARNING_GAMES } from '../src/domain/learningGameEngine.ts';
import { DEFAULT_APPROVED_CONTENT_SOURCES } from '../src/domain/contentPipelineEngine.ts';

function sqlStr(value) {
  return `'${String(value ?? '').replace(/'/g, "''")}'`;
}

const lines = [
  '-- ============================================================================',
  '-- LINGUAVERSE AI — Production-Safe Idempotent Reference Baseline Seed',
  '-- ============================================================================',
  '-- Purpose: Populates non-secret baseline configuration and curated learning',
  '--          reference rows ONLY (prompt_versions, system_settings,',
  `--          ${BUILTIN_LEARNING_GAMES.length} curated learning_games, and approved content_sources).`,
  '-- Policy:  NEVER inserts fake users, fake learners, fake payments, fake',
  '--          subscriptions, fake achievements, or synthetic analytics.',
  '-- Safe to run repeatedly on empty or existing D1 databases (INSERT OR IGNORE).',
  '-- ============================================================================',
  '',
  'INSERT OR IGNORE INTO prompt_versions (',
  '  id, domain, version_tag, model_target, is_active, notes, created_at',
  ') VALUES',
  "  ('pv_speaking_v50', 'speaking_evaluate', 'speaking-eval-v5.0', 'gemini-4-hydrogen', 1, 'Bilingual EN/BN speaking coach with confidence-gated mistake memory', '2026-11-26T00:00:00Z'),",
  "  ('pv_transfer_v51', 'transfer_evaluate', 'transfer-rubric-v5.1', 'gemini-4-hydrogen', 1, '8-dimension evidence-based Transfer Lab evaluation rubric', '2026-11-26T00:00:00Z'),",
  "  ('pv_landing_v50', 'landing_analyze', 'landing-sandbox-v5.0', 'gemini-4-hydrogen', 1, 'Public landing sentence diagnostic sandbox with XML input isolation', '2026-11-26T00:00:00Z');",
  '',
  'INSERT OR IGNORE INTO system_settings (',
  '  setting_key, setting_value, updated_by, updated_at',
  ') VALUES',
  `  ('default_ui_language', '"en"', 'system_seed', '2026-11-26T00:00:00Z'),`,
  `  ('community_direct_messaging_enabled', 'false', 'system_seed', '2026-11-26T00:00:00Z'),`,
  `  ('maintenance_mode_enabled', 'false', 'system_seed', '2026-11-26T00:00:00Z'),`,
  `  ('public_registration_enabled', 'true', 'system_seed', '2026-11-26T00:00:00Z');`,
  '',
  '-- Approved Content Intelligence Sources (PRD v9.0 Part 9)',
];

for (const src of DEFAULT_APPROVED_CONTENT_SOURCES) {
  lines.push(
    `INSERT OR IGNORE INTO content_sources (id, name, source_type, source_url, license_name, attribution_text, enabled, last_checked_at, created_by, created_at, updated_at) VALUES (${[
      sqlStr(src.id),
      sqlStr(src.name),
      sqlStr(src.sourceType),
      sqlStr(src.sourceUrl),
      sqlStr(src.licenseName),
      sqlStr(src.attributionText),
      src.enabled ? 1 : 0,
      'NULL',
      sqlStr(src.createdBy),
      sqlStr('2026-11-29T00:00:00Z'),
      sqlStr('2026-11-29T00:00:00Z'),
    ].join(', ')});`
  );
}

lines.push('');
lines.push(`-- Curated Skill-Mapped Learning Games (${BUILTIN_LEARNING_GAMES.length} games across 7 categories)`);

for (const g of BUILTIN_LEARNING_GAMES) {
  lines.push(
    `INSERT OR IGNORE INTO learning_games (id, slug, title_en, title_bn, description_en, description_bn, skill, cefr_level, difficulty, realm_id, objectives_json, instructions_en, instructions_bn, questions_json, max_xp_reward, pass_threshold_percent, published_status, version, updated_by, created_at, updated_at) VALUES (${[
      sqlStr(g.id),
      sqlStr(g.slug),
      sqlStr(g.titleEn),
      sqlStr(g.titleBn),
      sqlStr(g.descriptionEn),
      sqlStr(g.descriptionBn),
      sqlStr(g.skill),
      sqlStr(g.cefrLevel),
      sqlStr(g.difficulty),
      sqlStr(g.realmId),
      sqlStr(JSON.stringify(g.learningObjectives)),
      sqlStr(g.instructionsEn),
      sqlStr(g.instructionsBn),
      sqlStr(JSON.stringify(g.questions)),
      Number(g.maxXpReward),
      Number(g.passThresholdPercent),
      sqlStr(g.publishedStatus),
      Number(g.version),
      sqlStr('system_seed'),
      sqlStr('2026-11-29T00:00:00Z'),
      sqlStr('2026-11-29T00:00:00Z'),
    ].join(', ')});`
  );
}

lines.push('');

const outPath = path.join(process.cwd(), 'db/seeds/seed_reference_data.sql');
fs.writeFileSync(outPath, lines.join('\n'), 'utf8');
console.log(`Generated ${outPath} with ${BUILTIN_LEARNING_GAMES.length} learning_games and ${DEFAULT_APPROVED_CONTENT_SOURCES.length} content_sources.`);
