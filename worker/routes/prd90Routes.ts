import { generateRandomId, sha256Hex } from '../services/crypto';
import type { D1Database, WorkerAdminRole, WorkerEnv } from '../types';
import type { WorkerApp, WorkerRouteDeps } from './parts06To12Routes';
import {
  BUILTIN_LEARNING_GAMES,
  computeDailyQuestsState,
  computeWeeklyQuestsState,
  gradeGameSubmissionServerSide,
  toPublicLearningGameView,
  validateAdminGamePayload,
  type GameAnswerSubmission,
  type GameCefrLevel,
  type GameDifficulty,
  type GameQuestionItem,
  type GameRealmId,
  type GameSkillCategory,
  type LearningGameDefinition,
} from '../../src/domain/learningGameEngine';
import {
  hydrateWorldUniverseState,
  isValidWorldRealmId,
  type RealmProgressRecord,
} from '../../src/domain/learningWorldEngine';
import {
  DEFAULT_APPROVED_CONTENT_SOURCES,
  resolvePipelineStatusTransition,
  validateAndScoreContentCandidate,
  validateContentSourceInput,
  type ContentPipelineBody,
  type ContentPipelineItemRecord,
  type ContentSourceRecord,
  type ContentSourceType,
  type PipelineContentType,
  type PipelineItemStatus,
  type PipelineTransitionAction,
} from '../../src/domain/contentPipelineEngine';
import {
  buildDynamicPublicGameQuestions,
  buildFreshTodayFeed,
} from '../../src/domain/freshContentEngine';
import type { ZeroStartTargetLangCode } from '../../src/domain/multiLanguageZeroStartEngine';

const GAME_WRITE_ROLES: WorkerAdminRole[] = [
  'super_admin',
  'admin',
  'learning_manager',
  'content_manager',
];

const PIPELINE_READ_ROLES: WorkerAdminRole[] = [
  'super_admin',
  'admin',
  'learning_manager',
  'content_manager',
  'compliance_auditor',
];

function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

async function ensureDefaultContentSourcesSeeded(db: D1Database): Promise<void> {
  const now = new Date().toISOString();
  for (const src of DEFAULT_APPROVED_CONTENT_SOURCES) {
    await db
      .prepare(
        `INSERT OR IGNORE INTO content_sources (
          id, name, source_type, source_url, license_name, attribution_text, enabled,
          last_checked_at, created_by, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, ?)`
      )
      .bind(
        src.id,
        src.name,
        src.sourceType,
        src.sourceUrl,
        src.licenseName,
        src.attributionText,
        src.enabled ? 1 : 0,
        src.createdBy,
        now,
        now
      )
      .run();
  }
}

interface DbGameRow {
  id: string;
  slug: string;
  title_en: string;
  title_bn: string;
  description_en: string;
  description_bn: string;
  skill: string;
  cefr_level: string;
  difficulty: string;
  realm_id: string;
  objectives_json: string;
  instructions_en: string;
  instructions_bn: string;
  questions_json: string;
  max_xp_reward: number;
  pass_threshold_percent: number;
  published_status: string;
  version: number;
}

function mapDbGameRow(row: DbGameRow): LearningGameDefinition {
  return {
    id: row.id,
    slug: row.slug,
    titleEn: row.title_en,
    titleBn: row.title_bn,
    descriptionEn: row.description_en,
    descriptionBn: row.description_bn,
    skill: row.skill as GameSkillCategory,
    cefrLevel: row.cefr_level as GameCefrLevel,
    difficulty: row.difficulty as GameDifficulty,
    realmId: row.realm_id as GameRealmId,
    learningObjectives: safeJsonParse<string[]>(row.objectives_json, []),
    instructionsEn: row.instructions_en,
    instructionsBn: row.instructions_bn,
    questionSource: 'admin_managed',
    accessibilityNotes: 'Keyboard accessible with plain-text explanations.',
    maxXpReward: Number(row.max_xp_reward || 60),
    passThresholdPercent: Number(row.pass_threshold_percent || 60),
    publishedStatus: row.published_status as LearningGameDefinition['publishedStatus'],
    version: Number(row.version || 1),
    questions: safeJsonParse<GameQuestionItem[]>(row.questions_json, []),
  };
}

async function listMergedWorkerGames(db: D1Database): Promise<LearningGameDefinition[]> {
  const dbRows = await db
    .prepare(`SELECT * FROM learning_games ORDER BY created_at ASC`)
    .all<DbGameRow>();
  const dbById = new Map<string, LearningGameDefinition>();
  for (const row of dbRows.results) {
    dbById.set(row.id, mapDbGameRow(row));
  }
  const merged: LearningGameDefinition[] = BUILTIN_LEARNING_GAMES.map((builtin) => {
    const override = dbById.get(builtin.id);
    if (!override) return builtin;
    dbById.delete(builtin.id);
    return {
      ...builtin,
      ...override,
      questions: override.questions.length > 0 ? override.questions : builtin.questions,
    };
  });
  for (const custom of dbById.values()) {
    merged.push(custom);
  }
  return merged;
}

async function findWorkerGame(db: D1Database, gameId: string): Promise<LearningGameDefinition | null> {
  const all = await listMergedWorkerGames(db);
  return all.find((g) => g.id === gameId || g.slug === gameId) ?? null;
}

interface DbPipelineRow {
  id: string;
  source_id: string;
  title_en: string;
  title_bn: string;
  skill: string;
  cefr_level: string;
  content_type: string;
  body_json: string;
  fingerprint_sha256: string;
  quality_score: number;
  validation_issues_json: string;
  license_name: string;
  attribution_text: string;
  source_url: string;
  retrieved_at: string;
  status: string;
  version: number;
  scheduled_publish_at: string | null;
  published_at: string | null;
  reviewed_by: string | null;
  review_notes: string;
  created_at: string;
  updated_at: string;
}

function mapDbPipelineRow(row: DbPipelineRow): ContentPipelineItemRecord {
  return {
    id: row.id,
    sourceId: row.source_id,
    titleEn: row.title_en,
    titleBn: row.title_bn,
    skill: row.skill as GameSkillCategory,
    cefrLevel: row.cefr_level as GameCefrLevel,
    contentType: row.content_type as PipelineContentType,
    body: safeJsonParse<ContentPipelineBody>(row.body_json, { summaryEn: '' }),
    fingerprintSha256: row.fingerprint_sha256,
    qualityScore: Number(row.quality_score || 0),
    validationIssues: safeJsonParse<string[]>(row.validation_issues_json, []),
    licenseName: row.license_name,
    attributionText: row.attribution_text,
    sourceUrl: row.source_url,
    retrievedAt: row.retrieved_at,
    status: row.status as PipelineItemStatus,
    version: Number(row.version || 1),
    scheduledPublishAt: row.scheduled_publish_at,
    publishedAt: row.published_at,
    reviewedBy: row.reviewed_by,
    reviewNotes: row.review_notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/**
 * Scheduled Cloudflare Cron helper (PRD v9.0 §9.2 & §28):
 * Publishes ONLY pre-approved `scheduled` learning content items whose `scheduled_publish_at <= nowIso`.
 * Strictly data-only: never modifies code or binaries.
 */
export async function publishDueScheduledPipelineItems(
  env: WorkerEnv,
  nowIso: string
): Promise<number> {
  const due = await env.DB.prepare(
    `SELECT * FROM content_pipeline_items
     WHERE status = 'scheduled' AND scheduled_publish_at IS NOT NULL AND scheduled_publish_at <= ?
     ORDER BY scheduled_publish_at ASC
     LIMIT 50`
  )
    .bind(nowIso)
    .all<DbPipelineRow>();

  let publishedCount = 0;
  for (const row of due.results) {
    const nextVersion = Number(row.version || 1) + 1;
    await env.DB.prepare(
      `UPDATE content_pipeline_items
       SET status = 'published', version = ?, published_at = ?, updated_at = ?
       WHERE id = ? AND status = 'scheduled'`
    )
      .bind(nextVersion, nowIso, nowIso, row.id)
      .run();

    const mapped = mapDbPipelineRow({
      ...row,
      status: 'published',
      version: nextVersion,
      published_at: nowIso,
      updated_at: nowIso,
    });

    await env.DB.prepare(
      `INSERT INTO content_pipeline_revisions (
        id, item_id, version, snapshot_json, action, actor_email, notes, created_at
      ) VALUES (?, ?, ?, ?, 'cron_auto_publish', 'system-cron@linguaverse.ai', ?, ?)`
    )
      .bind(
        generateRandomId('cpr'),
        row.id,
        nextVersion,
        JSON.stringify(mapped),
        `Auto-published on schedule (${row.scheduled_publish_at}).`,
        nowIso
      )
      .run();

    await env.DB.prepare(
      `INSERT INTO audit_logs (
        id, correlation_id, actor_user_id, actor_email, actor_role,
        action, resource_type, resource_id, summary_en, summary_bn, metadata_json, created_at
      ) VALUES (?, ?, 'system_cron', 'system-cron@linguaverse.ai', 'super_admin',
        'content_pipeline.cron_published', 'content_pipeline_item', ?, ?, ?, ?, ?)`
    )
      .bind(
        generateRandomId('aud'),
        generateRandomId('corr'),
        row.id,
        `Scheduled cron published approved content "${row.title_en}" (v${nextVersion}).`,
        `নির্ধারিত সময়সূচি অনুযায়ী অনুমোদিত কন্টেন্ট "${row.title_bn || row.title_en}" প্রকাশিত হয়েছে।`,
        JSON.stringify({ version: nextVersion, scheduledPublishAt: row.scheduled_publish_at }),
        nowIso
      )
      .run();

    publishedCount += 1;
  }

  return publishedCount;
}

async function buildWorkerGameCatalogPayload(db: D1Database, userId: string | null) {
  const allGames = await listMergedWorkerGames(db);
  const published = allGames.filter((g) => g.publishedStatus === 'published');

  const categoryCounts: Record<GameSkillCategory, number> = {
    vocabulary: 0,
    grammar: 0,
    listening: 0,
    reading: 0,
    writing: 0,
    speaking: 0,
    mixed: 0,
  };
  for (const g of published) {
    categoryCounts[g.skill] = (categoryCounts[g.skill] || 0) + 1;
  }

  const sessionsResults: Array<{
    game_id: string;
    skill: string;
    accuracy_percent: number;
    passed: number;
    server_verified_xp: number;
    completed_at: string | null;
  }> = [];

  if (userId) {
    const sessions = await db
      .prepare(
        `SELECT game_id, skill, accuracy_percent, passed, server_verified_xp, completed_at
         FROM game_sessions
         WHERE user_id = ? AND status = 'completed'
         ORDER BY completed_at DESC
         LIMIT 300`
      )
      .bind(userId)
      .all<{
        game_id: string;
        skill: string;
        accuracy_percent: number;
        passed: number;
        server_verified_xp: number;
        completed_at: string | null;
      }>();
    sessionsResults.push(...sessions.results);
  }

  const personalBests: Record<
    string,
    { bestAccuracyPercent: number; bestStars: number; attempts: number; totalVerifiedXp: number }
  > = {};
  let totalVerifiedGameXp = 0;

  const nowMs = Date.now();
  const todayPrefix = new Date(nowMs).toISOString().slice(0, 10);
  const weekCutoffMs = nowMs - 7 * 24 * 60 * 60 * 1000;
  let todayCompletedGameSessions = 0;
  let todayHighAccuracySessions = 0;
  const todaySkills = new Set<string>();
  let weekCompletedGameSessions = 0;
  let weekHighAccuracySessions = 0;
  const weekSkills = new Set<string>();

  for (const s of sessionsResults) {
    const acc = Number(s.accuracy_percent || 0);
    const stars = acc >= 90 ? 3 : acc >= 75 ? 2 : Number(s.passed) === 1 ? 1 : 0;
    const xp = Number(s.server_verified_xp || 0);
    totalVerifiedGameXp += xp;
    const prev = personalBests[s.game_id] ?? {
      bestAccuracyPercent: 0,
      bestStars: 0,
      attempts: 0,
      totalVerifiedXp: 0,
    };
    personalBests[s.game_id] = {
      bestAccuracyPercent: Math.max(prev.bestAccuracyPercent, acc),
      bestStars: Math.max(prev.bestStars, stars),
      attempts: prev.attempts + 1,
      totalVerifiedXp: prev.totalVerifiedXp + xp,
    };
    if (s.completed_at) {
      if (s.completed_at.startsWith(todayPrefix)) {
        todayCompletedGameSessions += 1;
        if (acc >= 75) todayHighAccuracySessions += 1;
        todaySkills.add(s.skill);
      }
      const completedMs = Date.parse(s.completed_at);
      if (Number.isFinite(completedMs) && completedMs >= weekCutoffMs) {
        weekCompletedGameSessions += 1;
        if (acc >= 75) weekHighAccuracySessions += 1;
        weekSkills.add(s.skill);
      }
    }
  }

  return {
    ok: true,
    totalGames: published.length,
    categoryCounts,
    games: published.map((g) => ({
      ...toPublicLearningGameView(g),
      personalBest: personalBests[g.id] ?? {
        bestAccuracyPercent: 0,
        bestStars: 0,
        attempts: 0,
        totalVerifiedXp: 0,
      },
    })),
    totalVerifiedGameXp,
    completedSessionsCount: sessionsResults.length,
    dailyQuests: computeDailyQuestsState({
      todayCompletedGameSessions,
      todayHighAccuracySessions,
      todayUniqueSkillsPlayed: todaySkills.size,
    }),
    weeklyQuests: computeWeeklyQuestsState({
      weekCompletedGameSessions,
      weekHighAccuracySessions,
      weekUniqueSkillsPlayed: weekSkills.size,
    }),
  };
}

export function registerWorkerPrd90Routes(app: WorkerApp, deps: WorkerRouteDeps): void {
  const { requireAuth, requireAdmin, checkRateLimit, writeAuditLog } = deps;

  // ==========================================================================
  // 1. Learner Learning Games Engine (PRD v9.0 Part 6 — Server-Validated)
  // ==========================================================================
  app.get('/api/v1/games', async (c) => {
    const maybeAuth = await requireAuth(c, { requireVerified: false });
    const userId = maybeAuth instanceof Response ? null : maybeAuth.id;
    const payload = await buildWorkerGameCatalogPayload(c.env.DB, userId);
    return c.json(payload);
  });

  app.get('/api/v1/games/catalog', async (c) => {
    const auth = await requireAuth(c, { requireVerified: true });
    if (auth instanceof Response) return auth;
    const payload = await buildWorkerGameCatalogPayload(c.env.DB, auth.id);
    return c.json(payload);
  });

  app.post('/api/v1/games/:gameId/sessions', async (c) => {
    const auth = await requireAuth(c, { requireVerified: true });
    if (auth instanceof Response) return auth;

    const allowed = await checkRateLimit(c, 'game_start', 40);
    if (!allowed) {
      return c.json({ error: 'Too many game starts. Please pause briefly.' }, 429);
    }

    const game = await findWorkerGame(c.env.DB, c.req.param('gameId'));
    if (!game || game.publishedStatus !== 'published') {
      return c.json({ error: 'Learning game not found or unavailable.' }, 404);
    }

    const sessionId = generateRandomId('gs');
    const startedAt = new Date().toISOString();

    await c.env.DB.prepare(
      `INSERT INTO game_sessions (
        id, user_id, game_id, realm_id, skill, status, started_at, total_questions
      ) VALUES (?, ?, ?, ?, ?, 'active', ?, ?)`
    )
      .bind(sessionId, auth.id, game.id, game.realmId, game.skill, startedAt, game.questions.length)
      .run();

    const publicGame = toPublicLearningGameView(game);
    return c.json(
      {
        ok: true,
        session: { id: sessionId, gameId: game.id, realmId: game.realmId, startedAt },
        game: {
          ...publicGame,
          questions: buildDynamicPublicGameQuestions(publicGame.questions, sessionId),
        },
      },
      201
    );
  });

  async function finalizeWorkerGameSubmission(params: {
    db: D1Database;
    userId: string;
    sessionId: string;
    startedAtIso: string;
    game: LearningGameDefinition;
    answers: GameAnswerSubmission[];
  }) {
    const { db, userId, sessionId, startedAtIso, game, answers } = params;
    const nowIso = new Date().toISOString();

    const result = gradeGameSubmissionServerSide({
      game,
      answers,
      startedAtIso,
      submittedAtIso: nowIso,
    });

    const submissionHash = await sha256Hex(`${sessionId}:${userId}:${JSON.stringify(answers)}`);

    await db
      .prepare(
        `UPDATE game_sessions
         SET status = 'completed',
             completed_at = ?,
             elapsed_ms = ?,
             correct_count = ?,
             total_questions = ?,
             accuracy_percent = ?,
             passed = ?,
             server_verified_xp = ?,
             anti_cheat_flags_json = ?,
             answers_json = ?,
             submission_hash = ?
         WHERE id = ? AND user_id = ? AND status = 'active'`
      )
      .bind(
        nowIso,
        result.elapsedMs,
        result.correctCount,
        result.totalQuestions,
        result.accuracyPercent,
        result.passed ? 1 : 0,
        result.serverVerifiedXp,
        JSON.stringify(result.antiCheatFlags),
        JSON.stringify(answers),
        submissionHash,
        sessionId,
        userId
      )
      .run();

    // Update persistent 3D World realm progress
    const existingRealm = await db
      .prepare(
        `SELECT missions_completed, best_accuracy_percent, stars_earned
         FROM world_realm_progress WHERE user_id = ? AND realm_id = ? LIMIT 1`
      )
      .bind(userId, game.realmId)
      .first<{
        missions_completed: number;
        best_accuracy_percent: number;
        stars_earned: number;
      }>();

    const nextMissions = Number(existingRealm?.missions_completed || 0) + (result.passed ? 1 : 0);
    const nextBestAcc = Math.max(Number(existingRealm?.best_accuracy_percent || 0), result.accuracyPercent);
    const nextStars = Math.max(Number(existingRealm?.stars_earned || 0), result.starsEarned);

    await db
      .prepare(
        `INSERT INTO world_realm_progress (
          user_id, realm_id, missions_completed, best_accuracy_percent, stars_earned, unlocked, last_visited_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, 1, ?, ?)
        ON CONFLICT(user_id, realm_id) DO UPDATE SET
          missions_completed = excluded.missions_completed,
          best_accuracy_percent = excluded.best_accuracy_percent,
          stars_earned = excluded.stars_earned,
          last_visited_at = excluded.last_visited_at,
          updated_at = excluded.updated_at`
      )
      .bind(userId, game.realmId, nextMissions, nextBestAcc, nextStars, nowIso, nowIso)
      .run();

    // Record server-verified XP into canonical user_xp_events ledger (idempotent per sessionId)
    if (result.serverVerifiedXp > 0) {
      await db
        .prepare(
          `INSERT OR IGNORE INTO user_xp_events (
            id, user_id, idempotency_key, source_type, source_id, title_en, title_bn, detail_en, detail_bn, xp_earned, verified_at
          ) VALUES (?, ?, ?, 'lesson_completed', ?, ?, ?, ?, ?, ?, ?)`
        )
        .bind(
          generateRandomId('xp'),
          userId,
          `game_session:${sessionId}`,
          game.id,
          `Game: ${game.titleEn}`,
          `গেম: ${game.titleBn}`,
          `${result.correctCount}/${result.totalQuestions} verified (${result.accuracyPercent}%)`,
          `${result.correctCount}/${result.totalQuestions} সঠিক (${result.accuracyPercent}%)`,
          result.serverVerifiedXp,
          nowIso
        )
        .run()
        .catch(() => {
          // Non-blocking guard for schema compatibility
        });
    }

    // Record real evidence into Communication DNA skill_measurements
    await db
      .prepare(
        `INSERT INTO skill_measurements (
          id, user_id, domain, score_percent, sample_size, source_type, measured_at
        ) VALUES (?, ?, ?, ?, ?, 'learning_game', ?)`
      )
      .bind(
        generateRandomId('sm'),
        userId,
        game.skill,
        result.accuracyPercent,
        result.totalQuestions,
        nowIso
      )
      .run()
      .catch(() => {
        // Non-blocking guard if table unavailable in partial test fixtures
      });

    const realmProgress: RealmProgressRecord = {
      realmId: game.realmId,
      missionsCompleted: nextMissions,
      bestAccuracyPercent: nextBestAcc,
      starsEarned: nextStars,
      unlocked: true,
      lastVisitedAt: nowIso,
    };

    return {
      ok: true,
      sessionId,
      result,
      realmProgress,
      communicationDnaUpdated: true,
    };
  }

  app.post('/api/v1/games/:gameId/submit', async (c) => {
    const auth = await requireAuth(c, { requireVerified: true });
    if (auth instanceof Response) return auth;

    const allowed = await checkRateLimit(c, 'game_submit', 40);
    if (!allowed) {
      return c.json({ error: 'Too many game submissions. Please pause briefly.' }, 429);
    }

    const game = await findWorkerGame(c.env.DB, c.req.param('gameId'));
    if (!game || game.publishedStatus !== 'published') {
      return c.json({ error: 'Learning game not found or unavailable.' }, 404);
    }

    const body = (await c.req.json().catch(() => ({}))) as {
      sessionId?: string;
      answers?: GameAnswerSubmission[];
    };
    const answers = Array.isArray(body.answers) ? body.answers.slice(0, 40) : [];

    let sessionId = typeof body.sessionId === 'string' ? body.sessionId.trim() : '';
    let startedAtIso = '';

    if (sessionId) {
      const sessionRow = await c.env.DB.prepare(
        `SELECT id, user_id, game_id, status, started_at
         FROM game_sessions WHERE id = ? AND user_id = ? LIMIT 1`
      )
        .bind(sessionId, auth.id)
        .first<{
          id: string;
          user_id: string;
          game_id: string;
          status: string;
          started_at: string;
        }>();

      if (!sessionRow || sessionRow.game_id !== game.id) {
        return c.json({ error: 'Game session not found.', code: 'SESSION_NOT_FOUND' }, 404);
      }
      if (sessionRow.status !== 'active') {
        return c.json(
          {
            error: 'This game session has already been submitted and cannot be replayed.',
            code: 'SESSION_ALREADY_SUBMITTED',
          },
          409
        );
      }
      startedAtIso = sessionRow.started_at;
    } else {
      sessionId = generateRandomId('gs');
      startedAtIso = new Date(Date.now() - 8000).toISOString();
      await c.env.DB.prepare(
        `INSERT INTO game_sessions (
          id, user_id, game_id, realm_id, skill, status, started_at, total_questions
        ) VALUES (?, ?, ?, ?, ?, 'active', ?, ?)`
      )
        .bind(sessionId, auth.id, game.id, game.realmId, game.skill, startedAtIso, game.questions.length)
        .run();
    }

    const payload = await finalizeWorkerGameSubmission({
      db: c.env.DB,
      userId: auth.id,
      sessionId,
      startedAtIso,
      game,
      answers,
    });

    return c.json(payload);
  });

  app.post('/api/v1/games/sessions/:sessionId/submit', async (c) => {
    const auth = await requireAuth(c, { requireVerified: true });
    if (auth instanceof Response) return auth;

    const sessionId = c.req.param('sessionId');
    const sessionRow = await c.env.DB.prepare(
      `SELECT id, user_id, game_id, realm_id, skill, status, started_at
       FROM game_sessions WHERE id = ? AND user_id = ? LIMIT 1`
    )
      .bind(sessionId, auth.id)
      .first<{
        id: string;
        user_id: string;
        game_id: string;
        realm_id: string;
        skill: string;
        status: string;
        started_at: string;
      }>();

    if (!sessionRow) {
      return c.json({ error: 'Game session not found.', code: 'SESSION_NOT_FOUND' }, 404);
    }
    if (sessionRow.status !== 'active') {
      return c.json(
        {
          error: 'This game session has already been submitted and cannot be replayed.',
          code: 'SESSION_ALREADY_SUBMITTED',
        },
        409
      );
    }

    const game = await findWorkerGame(c.env.DB, sessionRow.game_id);
    if (!game) {
      return c.json({ error: 'Associated learning game no longer exists.' }, 404);
    }

    const body = (await c.req.json().catch(() => ({}))) as { answers?: GameAnswerSubmission[] };
    const answers = Array.isArray(body.answers) ? body.answers.slice(0, 40) : [];

    const payload = await finalizeWorkerGameSubmission({
      db: c.env.DB,
      userId: auth.id,
      sessionId,
      startedAtIso: sessionRow.started_at,
      game,
      answers,
    });

    return c.json(payload);
  });

  // ==========================================================================
  // 2. Hybrid 3D Learning Universe State (PRD v9.0 Part 7)
  // ==========================================================================
  app.get('/api/v1/world/state', async (c) => {
    const auth = await requireAuth(c, { requireVerified: true });
    if (auth instanceof Response) return auth;

    const rows = await c.env.DB.prepare(
      `SELECT realm_id, missions_completed, best_accuracy_percent, stars_earned, unlocked, last_visited_at
       FROM world_realm_progress WHERE user_id = ?`
    )
      .bind(auth.id)
      .all<{
        realm_id: string;
        missions_completed: number;
        best_accuracy_percent: number;
        stars_earned: number;
        unlocked: number;
        last_visited_at: string | null;
      }>();

    const records: RealmProgressRecord[] = rows.results
      .filter((r) => isValidWorldRealmId(r.realm_id))
      .map((r) => ({
        realmId: r.realm_id as GameRealmId,
        missionsCompleted: Number(r.missions_completed || 0),
        bestAccuracyPercent: Number(r.best_accuracy_percent || 0),
        starsEarned: Number(r.stars_earned || 0),
        unlocked: Number(r.unlocked) !== 0,
        lastVisitedAt: r.last_visited_at,
      }));

    return c.json({ ok: true, world: hydrateWorldUniverseState(records) });
  });

  app.post('/api/v1/world/realms/:realmId/visit', async (c) => {
    const auth = await requireAuth(c, { requireVerified: true });
    if (auth instanceof Response) return auth;

    const realmId = c.req.param('realmId');
    if (!isValidWorldRealmId(realmId)) {
      return c.json({ error: 'Invalid Learning World realm ID.' }, 400);
    }

    const nowIso = new Date().toISOString();
    await c.env.DB.prepare(
      `INSERT INTO world_realm_progress (
        user_id, realm_id, missions_completed, best_accuracy_percent, stars_earned, unlocked, last_visited_at, updated_at
      ) VALUES (?, ?, 0, 0, 0, 1, ?, ?)
      ON CONFLICT(user_id, realm_id) DO UPDATE SET
        last_visited_at = excluded.last_visited_at,
        updated_at = excluded.updated_at`
    )
      .bind(auth.id, realmId, nowIso, nowIso)
      .run();

    return c.json({ ok: true, realmId, visitedAt: nowIso });
  });

  // ==========================================================================
  // 3. Admin Games Management (PRD v9.0 §14.5)
  // ==========================================================================
  app.get('/api/v1/admin/games', async (c) => {
    const admin = await requireAdmin(c, PIPELINE_READ_ROLES);
    if (admin instanceof Response) return admin;
    const games = await listMergedWorkerGames(c.env.DB);
    return c.json({ ok: true, games });
  });

  app.post('/api/v1/admin/games', async (c) => {
    const admin = await requireAdmin(c, GAME_WRITE_ROLES);
    if (admin instanceof Response) return admin;

    const body = await c.req.json().catch(() => null);
    const validated = validateAdminGamePayload(body);
    if (!validated.ok) {
      return c.json({ error: validated.error }, 400);
    }

    const id = generateRandomId('game');
    const nowIso = new Date().toISOString();
    const d = validated.data;

    try {
      await c.env.DB.prepare(
        `INSERT INTO learning_games (
          id, slug, title_en, title_bn, description_en, description_bn,
          skill, cefr_level, difficulty, realm_id, objectives_json,
          instructions_en, instructions_bn, questions_json,
          max_xp_reward, pass_threshold_percent, published_status,
          version, updated_by, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?)`
      )
        .bind(
          id,
          d.slug,
          d.titleEn,
          d.titleBn,
          d.descriptionEn,
          d.descriptionBn,
          d.skill,
          d.cefrLevel,
          d.difficulty,
          d.realmId,
          JSON.stringify(d.learningObjectives),
          d.instructionsEn,
          d.instructionsBn,
          JSON.stringify(d.questions),
          d.maxXpReward,
          d.passThresholdPercent,
          d.publishedStatus,
          admin.email,
          nowIso,
          nowIso
        )
        .run();
    } catch {
      return c.json({ error: 'A game with that slug already exists.' }, 409);
    }

    const created: LearningGameDefinition = {
      ...d,
      id,
      version: 1,
      questionSource: 'admin_managed',
    };

    await writeAuditLog(c.env, {
      actorUserId: admin.id,
      actorEmail: admin.email,
      actorRole: admin.role,
      action: 'admin.game.created',
      resourceType: 'learning_game',
      resourceId: id,
      summaryEn: `Created learning game "${d.titleEn}" (${d.skill}, ${d.cefrLevel}).`,
      summaryBn: `নতুন লার্নিং গেম "${d.titleBn}" তৈরি করা হয়েছে।`,
      metadata: { skill: d.skill, cefrLevel: d.cefrLevel, status: d.publishedStatus },
    });

    return c.json({ ok: true, game: created }, 201);
  });

  app.patch('/api/v1/admin/games/:gameId', async (c) => {
    const admin = await requireAdmin(c, GAME_WRITE_ROLES);
    if (admin instanceof Response) return admin;

    const existing = await findWorkerGame(c.env.DB, c.req.param('gameId'));
    if (!existing) {
      return c.json({ error: 'Learning game not found.' }, 404);
    }

    const patch = (await c.req.json().catch(() => ({}))) as {
      titleEn?: string;
      titleBn?: string;
      descriptionEn?: string;
      descriptionBn?: string;
      skill?: GameSkillCategory;
      cefrLevel?: GameCefrLevel;
      realmId?: GameRealmId;
      publishedStatus?: LearningGameDefinition['publishedStatus'];
      maxXpReward?: number;
      passThresholdPercent?: number;
      difficulty?: GameDifficulty;
    };

    const nextTitleEn =
      typeof patch.titleEn === 'string' && patch.titleEn.trim().length >= 3
        ? patch.titleEn.trim().slice(0, 140)
        : existing.titleEn;
    const nextTitleBn =
      typeof patch.titleBn === 'string' && patch.titleBn.trim().length >= 2
        ? patch.titleBn.trim().slice(0, 140)
        : existing.titleBn;
    const nextDescEn =
      typeof patch.descriptionEn === 'string' && patch.descriptionEn.trim().length >= 8
        ? patch.descriptionEn.trim().slice(0, 400)
        : existing.descriptionEn;
    const nextDescBn =
      typeof patch.descriptionBn === 'string' && patch.descriptionBn.trim().length >= 4
        ? patch.descriptionBn.trim().slice(0, 400)
        : existing.descriptionBn;
    const nextSkill =
      patch.skill &&
      (['vocabulary', 'grammar', 'listening', 'reading', 'writing', 'speaking', 'mixed'] as const).includes(
        patch.skill
      )
        ? patch.skill
        : existing.skill;
    const nextCefr =
      patch.cefrLevel &&
      (['Pre-A1', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const).includes(patch.cefrLevel)
        ? patch.cefrLevel
        : existing.cefrLevel;
    const nextRealm =
      patch.realmId && isValidWorldRealmId(patch.realmId) ? patch.realmId : existing.realmId;
    const nextStatus =
      patch.publishedStatus &&
      (['draft', 'published', 'paused', 'archived'] as const).includes(patch.publishedStatus)
        ? patch.publishedStatus
        : existing.publishedStatus;
    const nextXp =
      typeof patch.maxXpReward === 'number' && patch.maxXpReward >= 5 && patch.maxXpReward <= 500
        ? Math.round(patch.maxXpReward)
        : existing.maxXpReward;
    const nextPass =
      typeof patch.passThresholdPercent === 'number' &&
      patch.passThresholdPercent >= 40 &&
      patch.passThresholdPercent <= 100
        ? Math.round(patch.passThresholdPercent)
        : existing.passThresholdPercent;
    const nextDiff =
      patch.difficulty && (['beginner', 'standard', 'challenge', 'boss'] as const).includes(patch.difficulty)
        ? patch.difficulty
        : existing.difficulty;
    const nextVersion = existing.version + 1;
    const nowIso = new Date().toISOString();

    await c.env.DB.prepare(
      `INSERT INTO learning_games (
        id, slug, title_en, title_bn, description_en, description_bn,
        skill, cefr_level, difficulty, realm_id, objectives_json,
        instructions_en, instructions_bn, questions_json,
        max_xp_reward, pass_threshold_percent, published_status,
        version, updated_by, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        title_en = excluded.title_en,
        title_bn = excluded.title_bn,
        description_en = excluded.description_en,
        description_bn = excluded.description_bn,
        skill = excluded.skill,
        cefr_level = excluded.cefr_level,
        difficulty = excluded.difficulty,
        realm_id = excluded.realm_id,
        max_xp_reward = excluded.max_xp_reward,
        pass_threshold_percent = excluded.pass_threshold_percent,
        published_status = excluded.published_status,
        version = excluded.version,
        updated_by = excluded.updated_by,
        updated_at = excluded.updated_at`
    )
      .bind(
        existing.id,
        existing.slug,
        nextTitleEn,
        nextTitleBn,
        nextDescEn,
        nextDescBn,
        nextSkill,
        nextCefr,
        nextDiff,
        nextRealm,
        JSON.stringify(existing.learningObjectives),
        existing.instructionsEn,
        existing.instructionsBn,
        JSON.stringify(existing.questions),
        nextXp,
        nextPass,
        nextStatus,
        nextVersion,
        admin.email,
        nowIso,
        nowIso
      )
      .run();

    const updated: LearningGameDefinition = {
      ...existing,
      titleEn: nextTitleEn,
      titleBn: nextTitleBn,
      descriptionEn: nextDescEn,
      descriptionBn: nextDescBn,
      skill: nextSkill,
      cefrLevel: nextCefr,
      difficulty: nextDiff,
      realmId: nextRealm,
      maxXpReward: nextXp,
      passThresholdPercent: nextPass,
      publishedStatus: nextStatus,
      version: nextVersion,
    };

    await writeAuditLog(c.env, {
      actorUserId: admin.id,
      actorEmail: admin.email,
      actorRole: admin.role,
      action: 'admin.game.updated',
      resourceType: 'learning_game',
      resourceId: existing.id,
      summaryEn: `Updated game "${nextTitleEn}" (status=${nextStatus}, maxXp=${nextXp}, v${nextVersion}).`,
      summaryBn: `গেম "${nextTitleBn}" আপডেট করা হয়েছে।`,
      metadata: { status: nextStatus, maxXpReward: nextXp, skill: nextSkill, cefrLevel: nextCefr, version: nextVersion },
    });

    return c.json({ ok: true, game: updated });
  });

  // ==========================================================================
  // 4. Admin Automatic Learning Content Intelligence Pipeline (PRD v9.0 Part 9)
  // ==========================================================================
  app.get('/api/v1/admin/content-pipeline/sources', async (c) => {
    const admin = await requireAdmin(c, PIPELINE_READ_ROLES);
    if (admin instanceof Response) return admin;

    await ensureDefaultContentSourcesSeeded(c.env.DB);
    const rows = await c.env.DB.prepare(
      `SELECT * FROM content_sources ORDER BY name ASC`
    ).all<{
      id: string;
      name: string;
      source_type: string;
      source_url: string;
      license_name: string;
      attribution_text: string;
      enabled: number;
      last_checked_at: string | null;
      created_by: string;
      created_at: string;
      updated_at: string;
    }>();

    const sources: ContentSourceRecord[] = rows.results.map((r) => ({
      id: r.id,
      name: r.name,
      sourceType: r.source_type as ContentSourceType,
      sourceUrl: r.source_url,
      licenseName: r.license_name,
      attributionText: r.attribution_text,
      enabled: Number(r.enabled) !== 0,
      lastCheckedAt: r.last_checked_at,
      createdBy: r.created_by,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    }));

    return c.json({ ok: true, sources });
  });

  app.post('/api/v1/admin/content-pipeline/sources', async (c) => {
    const admin = await requireAdmin(c, GAME_WRITE_ROLES);
    if (admin instanceof Response) return admin;

    await ensureDefaultContentSourcesSeeded(c.env.DB);
    const body = await c.req.json().catch(() => null);
    const validated = validateContentSourceInput(body);
    if (!validated.ok) {
      return c.json({ error: validated.error }, 400);
    }

    const id = generateRandomId('src');
    const nowIso = new Date().toISOString();
    const d = validated.data;

    await c.env.DB.prepare(
      `INSERT INTO content_sources (
        id, name, source_type, source_url, license_name, attribution_text,
        enabled, last_checked_at, created_by, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(
        id,
        d.name,
        d.sourceType,
        d.sourceUrl,
        d.licenseName,
        d.attributionText,
        d.enabled ? 1 : 0,
        nowIso,
        admin.email,
        nowIso,
        nowIso
      )
      .run();

    const source: ContentSourceRecord = {
      id,
      ...d,
      lastCheckedAt: nowIso,
      createdBy: admin.email,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    await writeAuditLog(c.env, {
      actorUserId: admin.id,
      actorEmail: admin.email,
      actorRole: admin.role,
      action: 'admin.content_source.created',
      resourceType: 'content_source',
      resourceId: id,
      summaryEn: `Registered approved content source "${d.name}" (${d.licenseName}).`,
      summaryBn: `অনুমোদিত কন্টেন্ট সোর্স "${d.name}" নিবন্ধিত হয়েছে।`,
      metadata: { sourceType: d.sourceType, licenseName: d.licenseName },
    });

    return c.json({ ok: true, source }, 201);
  });

  app.get('/api/v1/admin/content-pipeline/items', async (c) => {
    const admin = await requireAdmin(c, PIPELINE_READ_ROLES);
    if (admin instanceof Response) return admin;

    const rows = await c.env.DB.prepare(
      `SELECT * FROM content_pipeline_items ORDER BY updated_at DESC LIMIT 200`
    ).all<DbPipelineRow>();

    return c.json({ ok: true, items: rows.results.map(mapDbPipelineRow) });
  });

  app.post('/api/v1/admin/content-pipeline/ingest', async (c) => {
    const admin = await requireAdmin(c, GAME_WRITE_ROLES);
    if (admin instanceof Response) return admin;

    await ensureDefaultContentSourcesSeeded(c.env.DB);
    const body = (await c.req.json().catch(() => null)) as Record<string, unknown> | null;
    const sourceId = typeof body?.sourceId === 'string' ? body.sourceId.trim() : '';

    const srcRow = await c.env.DB.prepare(
      `SELECT * FROM content_sources WHERE id = ? LIMIT 1`
    )
      .bind(sourceId)
      .first<{
        id: string;
        name: string;
        source_type: string;
        source_url: string;
        license_name: string;
        attribution_text: string;
        enabled: number;
        last_checked_at: string | null;
        created_by: string;
        created_at: string;
        updated_at: string;
      }>();

    const source: ContentSourceRecord | null = srcRow
      ? {
          id: srcRow.id,
          name: srcRow.name,
          sourceType: srcRow.source_type as ContentSourceType,
          sourceUrl: srcRow.source_url,
          licenseName: srcRow.license_name,
          attributionText: srcRow.attribution_text,
          enabled: Number(srcRow.enabled) !== 0,
          lastCheckedAt: srcRow.last_checked_at,
          createdBy: srcRow.created_by,
          createdAt: srcRow.created_at,
          updatedAt: srcRow.updated_at,
        }
      : null;

    const fpRows = await c.env.DB.prepare(
      `SELECT fingerprint_sha256 FROM content_pipeline_items`
    ).all<{ fingerprint_sha256: string }>();
    const existingFingerprints = new Set(fpRows.results.map((r) => r.fingerprint_sha256));

    const validated = validateAndScoreContentCandidate(body, { source, existingFingerprints });
    if (!validated.ok) {
      return c.json({ error: validated.error }, 400);
    }

    const id = generateRandomId('cpi');
    const nowIso = new Date().toISOString();
    const cand = validated.candidate;

    await c.env.DB.prepare(
      `INSERT INTO content_pipeline_items (
        id, source_id, title_en, title_bn, skill, cefr_level, content_type,
        body_json, fingerprint_sha256, quality_score, validation_issues_json,
        license_name, attribution_text, source_url, retrieved_at,
        status, version, scheduled_publish_at, published_at, reviewed_by, review_notes,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, NULL, NULL, NULL, '', ?, ?)`
    )
      .bind(
        id,
        source!.id,
        cand.titleEn,
        cand.titleBn,
        cand.skill,
        cand.cefrLevel,
        cand.contentType,
        JSON.stringify(cand.body),
        cand.fingerprintSha256,
        cand.qualityScore,
        JSON.stringify(cand.validationIssues),
        source!.licenseName,
        source!.attributionText,
        source!.sourceUrl,
        nowIso,
        cand.recommendedStatus,
        nowIso,
        nowIso
      )
      .run();

    const item: ContentPipelineItemRecord = {
      id,
      sourceId: source!.id,
      titleEn: cand.titleEn,
      titleBn: cand.titleBn,
      skill: cand.skill,
      cefrLevel: cand.cefrLevel,
      contentType: cand.contentType,
      body: cand.body,
      fingerprintSha256: cand.fingerprintSha256,
      qualityScore: cand.qualityScore,
      validationIssues: cand.validationIssues,
      licenseName: source!.licenseName,
      attributionText: source!.attributionText,
      sourceUrl: source!.sourceUrl,
      retrievedAt: nowIso,
      status: cand.recommendedStatus,
      version: 1,
      scheduledPublishAt: null,
      publishedAt: null,
      reviewedBy: null,
      reviewNotes: '',
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    await c.env.DB.prepare(
      `INSERT INTO content_pipeline_revisions (
        id, item_id, version, snapshot_json, action, actor_email, notes, created_at
      ) VALUES (?, ?, 1, ?, 'ingested', ?, ?, ?)`
    )
      .bind(
        generateRandomId('cpr'),
        id,
        JSON.stringify(item),
        admin.email,
        cand.validationIssues.length > 0
          ? `Ingested with ${cand.validationIssues.length} validation warning(s).`
          : 'Ingested cleanly; awaiting human approval.',
        nowIso
      )
      .run();

    await writeAuditLog(c.env, {
      actorUserId: admin.id,
      actorEmail: admin.email,
      actorRole: admin.role,
      action: 'admin.content_pipeline.ingested',
      resourceType: 'content_pipeline_item',
      resourceId: id,
      summaryEn: `Ingested "${cand.titleEn}" (${cand.cefrLevel}, score=${cand.qualityScore}, status=${cand.recommendedStatus}).`,
      summaryBn: `কন্টেন্ট পাইপলাইনে "${cand.titleBn}" যুক্ত হয়েছে।`,
      metadata: { qualityScore: cand.qualityScore, status: cand.recommendedStatus },
    });

    return c.json({ ok: true, item }, 201);
  });

  app.post('/api/v1/admin/content-pipeline/items/:itemId/transition', async (c) => {
    const admin = await requireAdmin(c, GAME_WRITE_ROLES);
    if (admin instanceof Response) return admin;

    const itemId = c.req.param('itemId');
    const row = await c.env.DB.prepare(`SELECT * FROM content_pipeline_items WHERE id = ? LIMIT 1`)
      .bind(itemId)
      .first<DbPipelineRow>();
    if (!row) {
      return c.json({ error: 'Content pipeline item not found.' }, 404);
    }

    const body = (await c.req.json().catch(() => ({}))) as {
      action?: PipelineTransitionAction;
      notes?: string;
      scheduledPublishAt?: string;
    };

    const transition = resolvePipelineStatusTransition(
      row.status as PipelineItemStatus,
      body.action as PipelineTransitionAction
    );
    if (!transition.ok) {
      return c.json({ error: transition.error }, 400);
    }

    let scheduledPublishAt = row.scheduled_publish_at;
    if (body.action === 'schedule') {
      const sched = (body.scheduledPublishAt ?? '').trim();
      if (!sched || !Number.isFinite(Date.parse(sched))) {
        return c.json({ error: 'Valid ISO scheduledPublishAt timestamp is required.' }, 400);
      }
      scheduledPublishAt = new Date(sched).toISOString();
    }

    const nowIso = new Date().toISOString();
    const nextVersion = Number(row.version || 1) + 1;
    const notes = (body.notes ?? '').trim().slice(0, 400);
    const publishedAt = transition.nextStatus === 'published' ? nowIso : row.published_at;

    await c.env.DB.prepare(
      `UPDATE content_pipeline_items
       SET status = ?, version = ?, scheduled_publish_at = ?, published_at = ?,
           reviewed_by = ?, review_notes = ?, updated_at = ?
       WHERE id = ?`
    )
      .bind(
        transition.nextStatus,
        nextVersion,
        scheduledPublishAt,
        publishedAt,
        admin.email,
        notes,
        nowIso,
        itemId
      )
      .run();

    const updated = mapDbPipelineRow({
      ...row,
      status: transition.nextStatus,
      version: nextVersion,
      scheduled_publish_at: scheduledPublishAt,
      published_at: publishedAt,
      reviewed_by: admin.email,
      review_notes: notes,
      updated_at: nowIso,
    });

    await c.env.DB.prepare(
      `INSERT INTO content_pipeline_revisions (
        id, item_id, version, snapshot_json, action, actor_email, notes, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(
        generateRandomId('cpr'),
        itemId,
        nextVersion,
        JSON.stringify(updated),
        body.action ?? 'transition',
        admin.email,
        notes,
        nowIso
      )
      .run();

    await writeAuditLog(c.env, {
      actorUserId: admin.id,
      actorEmail: admin.email,
      actorRole: admin.role,
      action: `admin.content_pipeline.${body.action}`,
      resourceType: 'content_pipeline_item',
      resourceId: itemId,
      summaryEn: `Transitioned "${row.title_en}" via "${body.action}" -> ${transition.nextStatus} (v${nextVersion}).`,
      summaryBn: `"${row.title_bn || row.title_en}" কন্টেন্টটি ${transition.nextStatus} অবস্থায় পরিবর্তন করা হয়েছে।`,
      metadata: { action: String(body.action), nextStatus: transition.nextStatus, version: nextVersion },
    });

    return c.json({ ok: true, item: updated });
  });

  app.get('/api/v1/admin/content-pipeline/items/:itemId/revisions', async (c) => {
    const admin = await requireAdmin(c, PIPELINE_READ_ROLES);
    if (admin instanceof Response) return admin;

    const itemId = c.req.param('itemId');
    const rows = await c.env.DB.prepare(
      `SELECT id, item_id, version, snapshot_json, action, actor_email, notes, created_at
       FROM content_pipeline_revisions
       WHERE item_id = ?
       ORDER BY version DESC
       LIMIT 50`
    )
      .bind(itemId)
      .all<{
        id: string;
        item_id: string;
        version: number;
        snapshot_json: string;
        action: string;
        actor_email: string;
        notes: string;
        created_at: string;
      }>();

    return c.json({
      ok: true,
      revisions: rows.results.map((r) => ({
        id: r.id,
        itemId: r.item_id,
        version: Number(r.version),
        snapshot: safeJsonParse<ContentPipelineItemRecord | null>(r.snapshot_json, null),
        action: r.action,
        actorEmail: r.actor_email,
        notes: r.notes,
        createdAt: r.created_at,
      })),
    });
  });

  // ============================================================================
  // 5. Live "Fresh Today" Content Feed & 1-Click Admin Daily Drop
  // ============================================================================
  app.get('/api/v1/content/fresh-today', async (c) => {
    const rawTarget = (c.req.query('targetLang') || 'en').toLowerCase().slice(0, 2);
    const allowedTargets = new Set(['en', 'es', 'fr', 'de', 'ja', 'ko', 'ar']);
    const targetLang = (allowedTargets.has(rawTarget) ? rawTarget : 'en') as ZeroStartTargetLangCode;

    const rows = await c.env.DB.prepare(
      `SELECT id, title_en, content_type, cefr_level, body_json, attribution_text
       FROM content_pipeline_items
       WHERE status = 'published'
       ORDER BY COALESCE(published_at, updated_at) DESC
       LIMIT 10`
    )
      .all<{
        id: string;
        title_en: string;
        content_type: string;
        cefr_level: string;
        body_json: string;
        attribution_text: string;
      }>()
      .catch(() => ({ results: [] }));

    const publishedPipelineItems = rows.results.map((row) => {
      const parsedBody = safeJsonParse<ContentPipelineBody | null>(row.body_json, null);
      const bodyText =
        parsedBody?.passageEn ||
        parsedBody?.summaryEn ||
        '';
      return {
        id: row.id,
        title: row.title_en,
        contentType: row.content_type,
        cefrLevel: row.cefr_level,
        bodyText,
        attribution: row.attribution_text,
      };
    });

    const feed = buildFreshTodayFeed({
      dateKey: new Date().toISOString().slice(0, 10),
      targetLang,
      publishedPipelineItems,
    });

    return c.json({ ok: true, feed });
  });

  app.post('/api/v1/admin/content-pipeline/generate-daily', async (c) => {
    const admin = await requireAdmin(c, GAME_WRITE_ROLES);
    if (admin instanceof Response) return admin;

    await ensureDefaultContentSourcesSeeded(c.env.DB);
    const body = (await c.req.json().catch(() => ({}))) as {
      targetLang?: ZeroStartTargetLangCode;
      cefrLevel?: 'A1' | 'A2' | 'B1' | 'B2';
    };
    const dateKey = new Date().toISOString().slice(0, 10);
    const targetLang = body.targetLang ?? 'en';
    const cefr = body.cefrLevel ?? 'B1';
    const feed = buildFreshTodayFeed({ dateKey, targetLang });

    const itemId = generateRandomId('cpi');
    const nowIso = new Date().toISOString();
    const titleEn = `${feed.dailyStory.titleEn} (${dateKey} ${targetLang.toUpperCase()} Drop)`;
    const titleBn = `${feed.dailyStory.titleBn} (${dateKey})`;
    const storyText = feed.dailyStory.sentences.map((s) => s.targetText).join(' ');
    const payloadBody: ContentPipelineBody = {
      summaryEn: storyText.slice(0, 240),
      summaryBn: feed.dailyStory.sentences.map((s) => s.nativeTranslationBn).join(' ').slice(0, 240),
      passageEn: storyText,
      keyVocabulary: feed.vocabDrops.map((v) => v.word),
    };
    const fingerprint = await sha256Hex(`daily:${dateKey}:${targetLang}:${itemId}`);

    await c.env.DB.prepare(
      `INSERT INTO content_pipeline_items (
        id, source_id, title_en, title_bn, skill, cefr_level, content_type,
        body_json, fingerprint_sha256, quality_score, validation_issues_json,
        license_name, attribution_text, source_url, retrieved_at,
        status, version, scheduled_publish_at, published_at, reviewed_by, review_notes,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, 'reading', ?, 'reading_passage', ?, ?, 92, '[]', ?, ?, ?, ?, 'published', 1, NULL, ?, ?, ?, ?, ?)`
    )
      .bind(
        itemId,
        DEFAULT_APPROVED_CONTENT_SOURCES[0].id,
        titleEn,
        titleBn,
        cefr,
        JSON.stringify(payloadBody),
        fingerprint,
        DEFAULT_APPROVED_CONTENT_SOURCES[0].licenseName,
        DEFAULT_APPROVED_CONTENT_SOURCES[0].attributionText,
        DEFAULT_APPROVED_CONTENT_SOURCES[0].sourceUrl,
        nowIso,
        nowIso,
        admin.email,
        'Auto-generated & published via 1-Click Fresh Daily Drop trigger',
        nowIso,
        nowIso
      )
      .run();

    await writeAuditLog(c.env, {
      actorUserId: admin.id,
      actorEmail: admin.email,
      actorRole: admin.role,
      action: 'admin.content_pipeline.daily_drop_published',
      resourceType: 'content_pipeline_item',
      resourceId: itemId,
      summaryEn: `Published fresh daily content drop "${titleEn}" (${targetLang.toUpperCase()}, ${cefr}).`,
      summaryBn: `নতুন দৈনিক কনটেন্ট ড্রপ "${titleBn}" প্রকাশিত হয়েছে।`,
    });

    const row = await c.env.DB.prepare(`SELECT * FROM content_pipeline_items WHERE id = ? LIMIT 1`)
      .bind(itemId)
      .first<DbPipelineRow>();

    return c.json({ ok: true, item: row ? mapDbPipelineRow(row) : null }, 201);
  });
}
