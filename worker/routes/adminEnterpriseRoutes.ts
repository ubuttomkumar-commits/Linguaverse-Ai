import { generateRandomId } from '../services/crypto';
import type { D1Database, WorkerAdminRole } from '../types';
import type { WorkerApp, WorkerRouteDeps } from './parts06To12Routes';
import {
  BUILTIN_LEARNING_GAMES,
  type GameCefrLevel,
  type GameDifficulty,
  type GameQuestionItem,
  type GameRealmId,
  type GameSkillCategory,
  type LearningGameDefinition,
} from '../../src/domain/learningGameEngine';
import {
  buildClonedLearningGame,
  createDefaultEnterpriseConfigBundle,
  ENTERPRISE_SETTING_KEYS,
  sanitizeAcousticOpsConfig,
  sanitizeBilingualDialogues,
  sanitizeCefrPrereqs,
  sanitizeLiveOpsConfig,
  sanitizeSrsVaultConfig,
  sanitizeTrustSafetyPolicy,
  type AdminEnterpriseConfigBundle,
  type AdminEnterpriseHudTelemetry,
  type EnterpriseConfigSection,
  type PromptVersionRecord,
} from '../../src/domain/adminEnterpriseOpsEngine';

const ADMIN_READ_ROLES: WorkerAdminRole[] = [
  'super_admin',
  'admin',
  'content_manager',
  'learning_manager',
  'moderator',
  'ai_ops',
  'finance_manager',
  'support_agent',
  'compliance_auditor',
];

const SECTION_WRITE_ROLES: Record<EnterpriseConfigSection, WorkerAdminRole[]> = {
  liveops: ['super_admin', 'admin', 'learning_manager'],
  bilingual_dialogues: ['super_admin', 'admin', 'content_manager', 'learning_manager'],
  acoustic_ops: ['super_admin', 'admin', 'ai_ops', 'learning_manager'],
  srs_vault: ['super_admin', 'admin', 'content_manager', 'learning_manager'],
  trust_safety: ['super_admin', 'admin', 'moderator'],
  cefr_prereqs: ['super_admin', 'admin', 'content_manager', 'learning_manager'],
};

const PROMPT_SETTINGS_KEY = 'enterprise_prompt_versions_v1';

const DEFAULT_WORKER_PROMPTS: PromptVersionRecord[] = [
  {
    id: 'pv_speaking_v3_2',
    promptKey: 'speaking_evaluate',
    version: 'speaking-eval-v3.2',
    systemPrompt:
      'Evaluate learner English intelligibility and clarity without penalizing natural South Asian or global accents. Provide concise EN and Bangla explanations.',
    modelTarget: 'gemini-2.5-flash',
    notes: 'Baseline accent-fair speaking rubric',
    isActive: true,
    createdAt: '2026-11-01T00:00:00.000Z',
    createdBy: 'system@linguaverse.ai',
  },
  {
    id: 'pv_transfer_v5_1',
    promptKey: 'transfer_evaluate',
    version: 'transfer-rubric-v5.1',
    systemPrompt:
      'Score real-world Transfer Lab responses strictly on Task Completion, Target Grammar Application, Contextual Appropriateness, and Relevance.',
    modelTarget: 'gemini-2.5-flash',
    notes: '4-rubric Transfer Lab grading prompt',
    isActive: true,
    createdAt: '2026-11-01T00:00:00.000Z',
    createdBy: 'system@linguaverse.ai',
  },
  {
    id: 'pv_landing_v1_0',
    promptKey: 'landing_analyze',
    version: 'landing-sandbox-v1.0',
    systemPrompt:
      'Analyze a single learner English sentence, return natural correction and bilingual Bangla rationale without fabricating CEFR certification.',
    modelTarget: 'gemini-2.5-flash',
    notes: 'Public sentence sandbox analyzer',
    isActive: true,
    createdAt: '2026-11-01T00:00:00.000Z',
    createdBy: 'system@linguaverse.ai',
  },
];

function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

async function readSettingJson<T>(db: D1Database, key: string, fallback: T): Promise<T> {
  const row = await db
    .prepare(`SELECT setting_value FROM system_settings WHERE setting_key = ? LIMIT 1`)
    .bind(key)
    .first<{ setting_value: string }>();
  return safeJsonParse<T>(row?.setting_value, fallback);
}

async function writeSettingJson(
  db: D1Database,
  key: string,
  value: unknown,
  actorId: string
): Promise<void> {
  const now = new Date().toISOString();
  await db
    .prepare(
      `INSERT INTO system_settings (setting_key, setting_value, updated_by, updated_at)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(setting_key) DO UPDATE SET
         setting_value = excluded.setting_value,
         updated_by = excluded.updated_by,
         updated_at = excluded.updated_at`
    )
    .bind(key, JSON.stringify(value), actorId, now)
    .run();
}

async function loadEnterpriseConfigFromD1(db: D1Database): Promise<AdminEnterpriseConfigBundle> {
  const defaults = createDefaultEnterpriseConfigBundle();
  const [liveops, dialogues, acoustic, srs, safety, prereqs] = await Promise.all([
    readSettingJson(db, ENTERPRISE_SETTING_KEYS.liveops, defaults.liveops),
    readSettingJson(db, ENTERPRISE_SETTING_KEYS.bilingual_dialogues, defaults.bilingual_dialogues),
    readSettingJson(db, ENTERPRISE_SETTING_KEYS.acoustic_ops, defaults.acoustic_ops),
    readSettingJson(db, ENTERPRISE_SETTING_KEYS.srs_vault, defaults.srs_vault),
    readSettingJson(db, ENTERPRISE_SETTING_KEYS.trust_safety, defaults.trust_safety),
    readSettingJson(db, ENTERPRISE_SETTING_KEYS.cefr_prereqs, defaults.cefr_prereqs),
  ]);
  return {
    liveops,
    bilingual_dialogues: dialogues,
    acoustic_ops: acoustic,
    srs_vault: srs,
    trust_safety: sanitizeTrustSafetyPolicy(safety),
    cefr_prereqs: prereqs,
  };
}

async function loadPromptsFromD1(db: D1Database): Promise<PromptVersionRecord[]> {
  const stored = await readSettingJson<PromptVersionRecord[]>(db, PROMPT_SETTINGS_KEY, []);
  return Array.isArray(stored) && stored.length > 0 ? stored : [...DEFAULT_WORKER_PROMPTS];
}

export function registerWorkerAdminEnterpriseRoutes(
  app: WorkerApp,
  deps: WorkerRouteDeps
): void {
  const { requireAdmin, writeAuditLog } = deps;

  // 1. Live 3D Command HUD Telemetry (strictly real D1 aggregates — zero fake numbers)
  app.get('/api/v1/admin/enterprise/hud', async (c) => {
    const auth = await requireAdmin(c, ADMIN_READ_ROLES);
    if (auth instanceof Response) return auth;

    const cefrLevels: GameCefrLevel[] = ['Pre-A1', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
    const [
      cefrRows,
      mistakeRows,
      gameSessionRow,
      customPublishedGamesRow,
      aiStatsRow,
      sttStatsRow,
      openReportsRow,
      suspendedUsersRow,
      prompts,
    ] = await Promise.all([
      c.env.DB.prepare(
        `SELECT lp.self_estimated_level AS level, COUNT(*) AS cnt
         FROM learner_profiles lp
         JOIN users u ON u.id = lp.user_id
         WHERE u.role = 'learner'
         GROUP BY lp.self_estimated_level`
      )
        .all<{ level: string; cnt: number }>()
        .catch(() => ({ results: [] as Array<{ level: string; cnt: number }> })),
      c.env.DB.prepare(
        `SELECT category, COUNT(*) AS cnt
         FROM learner_mistakes
         GROUP BY category
         ORDER BY cnt DESC
         LIMIT 6`
      )
        .all<{ category: string; cnt: number }>()
        .catch(() => ({ results: [] as Array<{ category: string; cnt: number }> })),
      c.env.DB.prepare(
        `SELECT
           COUNT(*) AS started,
           SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) AS completed,
           SUM(CASE WHEN status = 'completed' AND passed = 1 THEN 1 ELSE 0 END) AS passed
         FROM game_sessions`
      )
        .first<{ started: number; completed: number; passed: number }>()
        .catch(() => null),
      c.env.DB.prepare(
        `SELECT COUNT(*) AS cnt FROM learning_games WHERE published_status = 'published'`
      )
        .first<{ cnt: number }>()
        .catch(() => null),
      c.env.DB.prepare(
        `SELECT
           COUNT(*) AS total,
           AVG(latency_ms) AS avg_latency,
           SUM(CASE WHEN status = 'error' THEN 1 ELSE 0 END) AS errors
         FROM ai_provider_events`
      )
        .first<{ total: number; avg_latency: number | null; errors: number }>()
        .catch(() => null),
      c.env.DB.prepare(
        `SELECT COUNT(*) AS total, AVG(latency_ms) AS avg_latency
         FROM ai_provider_events
         WHERE endpoint LIKE '%transcribe%' OR endpoint LIKE '%speaking%'`
      )
        .first<{ total: number; avg_latency: number | null }>()
        .catch(() => null),
      c.env.DB.prepare(
        `SELECT COUNT(*) AS cnt FROM community_reports WHERE status IN ('pending', 'escalated')`
      )
        .first<{ cnt: number }>()
        .catch(() => null),
      c.env.DB.prepare(
        `SELECT COUNT(*) AS cnt FROM users WHERE account_status = 'suspended'`
      )
        .first<{ cnt: number }>()
        .catch(() => null),
      loadPromptsFromD1(c.env.DB),
    ]);

    const cefrMap = new Map<string, number>();
    for (const r of cefrRows.results) {
      cefrMap.set(r.level, Number(r.cnt || 0));
    }

    const started = Number(gameSessionRow?.started || 0);
    const completed = Number(gameSessionRow?.completed || 0);
    const passed = Number(gameSessionRow?.passed || 0);
    const totalAi = Number(aiStatsRow?.total || 0);
    const errorAi = Number(aiStatsRow?.errors || 0);
    const dbPublished = Number(customPublishedGamesRow?.cnt || 0);
    const publishedGames = Math.max(
      dbPublished,
      BUILTIN_LEARNING_GAMES.filter((g) => g.publishedStatus === 'published').length
    );

    const hud: AdminEnterpriseHudTelemetry = {
      generatedAt: new Date().toISOString(),
      learnersByCefr: cefrLevels.map((level) => ({ level, count: cefrMap.get(level) ?? 0 })),
      mistakeHotspots: mistakeRows.results.map((r) => ({
        category: r.category,
        count: Number(r.cnt || 0),
      })),
      gameFunnel: {
        totalGamesPublished: publishedGames,
        sessionsStarted: started,
        sessionsCompleted: completed,
        sessionsPassed: passed,
        completionRatePercent: started > 0 ? Math.round((completed / started) * 100) : 0,
        passRatePercent: completed > 0 ? Math.round((passed / completed) * 100) : 0,
      },
      aiHealth: {
        geminiConfigured: Boolean(c.env.GEMINI_API_KEY?.trim()),
        totalAiEvents: totalAi,
        avgLatencyMs: Math.round(Number(aiStatsRow?.avg_latency || 0)),
        errorRatePercent: totalAi > 0 ? Math.round((errorAi / totalAi) * 100) : 0,
        sttEventsCount: Number(sttStatsRow?.total || 0),
        avgSttLatencyMs: Math.round(Number(sttStatsRow?.avg_latency || 0)),
      },
      safetyCounters: {
        openModerationReports: Number(openReportsRow?.cnt || 0),
        suspendedUsers: Number(suspendedUsersRow?.cnt || 0),
        activePromptVersions: prompts.filter((p) => p.isActive).length,
      },
    };

    return c.json({ ok: true, hud });
  });

  // 2. Get Enterprise Configuration Bundle
  app.get('/api/v1/admin/enterprise/config', async (c) => {
    const auth = await requireAdmin(c, ADMIN_READ_ROLES);
    if (auth instanceof Response) return auth;
    const config = await loadEnterpriseConfigFromD1(c.env.DB);
    return c.json({ ok: true, config });
  });

  // 3. Update Enterprise Configuration Section (strict RBAC + audit_logs)
  app.put('/api/v1/admin/enterprise/config/:section', async (c) => {
    const section = c.req.param('section') as EnterpriseConfigSection;
    const allowedRoles = SECTION_WRITE_ROLES[section];
    if (!allowedRoles) {
      return c.json({ error: 'Invalid enterprise configuration section.' }, 400);
    }

    const auth = await requireAdmin(c, allowedRoles);
    if (auth instanceof Response) return auth;

    const rawBody = (await c.req.json().catch(() => ({}))) as { data?: unknown };
    const payload = rawBody.data !== undefined ? rawBody.data : rawBody;
    const nowIso = new Date().toISOString();

    let sanitized: unknown;
    if (section === 'liveops') {
      sanitized = sanitizeLiveOpsConfig(payload, nowIso);
    } else if (section === 'bilingual_dialogues') {
      sanitized = sanitizeBilingualDialogues(payload, auth.email, nowIso);
    } else if (section === 'acoustic_ops') {
      sanitized = sanitizeAcousticOpsConfig(payload, nowIso);
    } else if (section === 'srs_vault') {
      sanitized = sanitizeSrsVaultConfig(payload, nowIso);
    } else if (section === 'trust_safety') {
      sanitized = sanitizeTrustSafetyPolicy(payload, nowIso);
    } else {
      sanitized = sanitizeCefrPrereqs(payload);
    }

    await writeSettingJson(c.env.DB, ENTERPRISE_SETTING_KEYS[section], sanitized, auth.id);
    await writeAuditLog(c.env, {
      actorUserId: auth.id,
      actorEmail: auth.email,
      actorRole: auth.role,
      action: `admin.enterprise.${section}.updated`,
      resourceType: 'system_setting',
      resourceId: ENTERPRISE_SETTING_KEYS[section],
      summaryEn: `Updated enterprise control section "${section}".`,
      summaryBn: `এন্টারপ্রাইজ কন্ট্রোল সেকশন "${section}" আপডেট করা হয়েছে।`,
    });

    const config = await loadEnterpriseConfigFromD1(c.env.DB);
    return c.json({ ok: true, section, data: sanitized, config });
  });

  // 4. Clone Learning Game (Duolingo LiveOps Studio)
  app.post('/api/v1/admin/games/:gameId/clone', async (c) => {
    const auth = await requireAdmin(c, [
      'super_admin',
      'admin',
      'learning_manager',
      'content_manager',
    ]);
    if (auth instanceof Response) return auth;

    const sourceId = c.req.param('gameId');
    const dbRow = await c.env.DB.prepare(
      `SELECT * FROM learning_games WHERE id = ? OR slug = ? LIMIT 1`
    )
      .bind(sourceId, sourceId)
      .first<{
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
      }>();

    let sourceGame: LearningGameDefinition | null = null;
    if (dbRow) {
      sourceGame = {
        id: dbRow.id,
        slug: dbRow.slug,
        titleEn: dbRow.title_en,
        titleBn: dbRow.title_bn,
        descriptionEn: dbRow.description_en,
        descriptionBn: dbRow.description_bn,
        skill: dbRow.skill as GameSkillCategory,
        cefrLevel: dbRow.cefr_level as GameCefrLevel,
        difficulty: dbRow.difficulty as GameDifficulty,
        realmId: dbRow.realm_id as GameRealmId,
        learningObjectives: safeJsonParse<string[]>(dbRow.objectives_json, []),
        instructionsEn: dbRow.instructions_en,
        instructionsBn: dbRow.instructions_bn,
        questionSource: 'admin_managed',
        accessibilityNotes: 'Keyboard accessible with plain-text explanations.',
        maxXpReward: Number(dbRow.max_xp_reward || 60),
        passThresholdPercent: Number(dbRow.pass_threshold_percent || 60),
        publishedStatus: dbRow.published_status as LearningGameDefinition['publishedStatus'],
        version: Number(dbRow.version || 1),
        questions: safeJsonParse<GameQuestionItem[]>(dbRow.questions_json, []),
      };
    } else {
      sourceGame = BUILTIN_LEARNING_GAMES.find((g) => g.id === sourceId || g.slug === sourceId) ?? null;
    }

    if (!sourceGame) {
      return c.json({ error: 'Source learning game not found.' }, 404);
    }

    const body = (await c.req.json().catch(() => ({}))) as { suffix?: string };
    const newId = generateRandomId('game_clone');
    const cloned = buildClonedLearningGame(sourceGame, newId, body.suffix || 'Copy');
    const now = new Date().toISOString();

    await c.env.DB.prepare(
      `INSERT INTO learning_games (
        id, slug, title_en, title_bn, description_en, description_bn,
        skill, cefr_level, difficulty, realm_id, objectives_json,
        instructions_en, instructions_bn, questions_json,
        max_xp_reward, pass_threshold_percent, published_status,
        version, updated_by, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(
        cloned.id,
        cloned.slug,
        cloned.titleEn,
        cloned.titleBn,
        cloned.descriptionEn,
        cloned.descriptionBn,
        cloned.skill,
        cloned.cefrLevel,
        cloned.difficulty,
        cloned.realmId,
        JSON.stringify(cloned.learningObjectives),
        cloned.instructionsEn,
        cloned.instructionsBn,
        JSON.stringify(cloned.questions),
        cloned.maxXpReward,
        cloned.passThresholdPercent,
        cloned.publishedStatus,
        cloned.version,
        auth.id,
        now,
        now
      )
      .run();

    await writeAuditLog(c.env, {
      actorUserId: auth.id,
      actorEmail: auth.email,
      actorRole: auth.role,
      action: 'admin.game.cloned',
      resourceType: 'learning_game',
      resourceId: cloned.id,
      summaryEn: `Cloned game "${sourceGame.titleEn}" (${sourceGame.id}) into "${cloned.titleEn}" (${cloned.id}).`,
      summaryBn: `"${sourceGame.titleEn}" গেমটি ক্লোন করে "${cloned.titleEn}" তৈরি করা হয়েছে।`,
    });

    return c.json({ ok: true, game: cloned }, 201);
  });

  // 5. Trust & Safety: 1-Click Revoke All User Sessions (+ optional account suspend)
  app.post('/api/v1/admin/enterprise/users/:userId/revoke-sessions', async (c) => {
    const auth = await requireAdmin(c, ['super_admin', 'admin', 'moderator']);
    if (auth instanceof Response) return auth;

    const targetUserId = c.req.param('userId');
    if (targetUserId === auth.id) {
      return c.json({ error: 'You cannot revoke or suspend your own active admin session.' }, 400);
    }

    const body = (await c.req.json().catch(() => ({}))) as { suspendAccount?: boolean };
    const suspendAccount = Boolean(body.suspendAccount);
    const now = new Date().toISOString();

    const activeSessions = await c.env.DB.prepare(
      `SELECT COUNT(*) AS cnt FROM sessions WHERE user_id = ? AND revoked_at IS NULL`
    )
      .bind(targetUserId)
      .first<{ cnt: number }>();

    await c.env.DB.prepare(
      `UPDATE sessions SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL`
    )
      .bind(now, targetUserId)
      .run();

    if (suspendAccount) {
      await c.env.DB.prepare(
        `UPDATE users SET account_status = 'suspended', updated_at = ? WHERE id = ?`
      )
        .bind(now, targetUserId)
        .run();
    }

    const revokedCount = Number(activeSessions?.cnt || 0);
    await writeAuditLog(c.env, {
      actorUserId: auth.id,
      actorEmail: auth.email,
      actorRole: auth.role,
      action: suspendAccount
        ? 'admin.safety.user_suspended_and_revoked'
        : 'admin.safety.sessions_revoked',
      resourceType: 'user_account',
      resourceId: targetUserId,
      summaryEn: `Revoked ${revokedCount} active session(s)${suspendAccount ? ' and suspended account' : ''}.`,
      summaryBn: `${revokedCount}টি সক্রিয় সেশন বাতিল করা হয়েছে${suspendAccount ? ' এবং অ্যাকাউন্ট স্থগিত করা হয়েছে' : ''}।`,
    });

    return c.json({
      ok: true,
      userId: targetUserId,
      revokedSessions: revokedCount,
      suspended: suspendAccount,
    });
  });

  // 6. AI Versioned Prompt Governance & Rollback
  app.get('/api/v1/admin/enterprise/prompts', async (c) => {
    const auth = await requireAdmin(c, ['super_admin', 'admin', 'ai_ops', 'compliance_auditor']);
    if (auth instanceof Response) return auth;
    const prompts = await loadPromptsFromD1(c.env.DB);
    return c.json({ ok: true, prompts });
  });

  app.post('/api/v1/admin/enterprise/prompts', async (c) => {
    const auth = await requireAdmin(c, ['super_admin', 'admin', 'ai_ops']);
    if (auth instanceof Response) return auth;

    const body = (await c.req.json().catch(() => ({}))) as {
      promptKey?: string;
      version?: string;
      systemPrompt?: string;
      modelTarget?: string;
      notes?: string;
      activateNow?: boolean;
    };
    const promptKey = String(body.promptKey || '').trim().slice(0, 64);
    const version = String(body.version || '').trim().slice(0, 64);
    const systemPrompt = String(body.systemPrompt || '').trim().slice(0, 3000);
    const modelTarget = String(body.modelTarget || 'gemini-2.5-flash').trim().slice(0, 64);
    if (!promptKey || !version || systemPrompt.length < 15) {
      return c.json(
        { error: 'promptKey, version, and systemPrompt (min 15 chars) are required.' },
        400
      );
    }

    const prompts = await loadPromptsFromD1(c.env.DB);
    const activateNow = body.activateNow !== false;
    if (activateNow) {
      for (const p of prompts) {
        if (p.promptKey === promptKey) p.isActive = false;
      }
    }

    const now = new Date().toISOString();
    const created: PromptVersionRecord = {
      id: generateRandomId('pv'),
      promptKey,
      version,
      systemPrompt,
      modelTarget,
      notes: String(body.notes || '').trim().slice(0, 240),
      isActive: activateNow,
      createdAt: now,
      createdBy: auth.email,
    };
    prompts.unshift(created);
    await writeSettingJson(c.env.DB, PROMPT_SETTINGS_KEY, prompts.slice(0, 100), auth.id);

    // Mirror canonical domains into D1 prompt_versions table for schema compliance
    if (
      promptKey === 'speaking_evaluate' ||
      promptKey === 'transfer_evaluate' ||
      promptKey === 'landing_analyze'
    ) {
      if (activateNow) {
        await c.env.DB.prepare(`UPDATE prompt_versions SET is_active = 0 WHERE domain = ?`)
          .bind(promptKey)
          .run()
          .catch(() => {});
      }
      await c.env.DB.prepare(
        `INSERT OR IGNORE INTO prompt_versions (id, domain, version_tag, model_target, is_active, notes, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
        .bind(
          created.id,
          promptKey,
          `${version}-${created.id.slice(-4)}`,
          modelTarget,
          activateNow ? 1 : 0,
          created.notes,
          now
        )
        .run()
        .catch(() => {});
    }

    await writeAuditLog(c.env, {
      actorUserId: auth.id,
      actorEmail: auth.email,
      actorRole: auth.role,
      action: 'admin.ai_prompt.version_created',
      resourceType: 'prompt_version',
      resourceId: created.id,
      summaryEn: `Created prompt "${created.promptKey}" (${created.version}, active=${created.isActive}).`,
      summaryBn: `প্রম্পট ভার্সন "${created.promptKey}" (${created.version}) তৈরি করা হয়েছে।`,
    });

    return c.json({ ok: true, prompt: created, prompts }, 201);
  });

  app.post('/api/v1/admin/enterprise/prompts/:promptId/activate', async (c) => {
    const auth = await requireAdmin(c, ['super_admin', 'admin', 'ai_ops']);
    if (auth instanceof Response) return auth;

    const promptId = c.req.param('promptId');
    const prompts = await loadPromptsFromD1(c.env.DB);
    const target = prompts.find((p) => p.id === promptId);
    if (!target) {
      return c.json({ error: 'Prompt version not found.' }, 404);
    }

    for (const p of prompts) {
      if (p.promptKey === target.promptKey) {
        p.isActive = p.id === target.id;
      }
    }
    await writeSettingJson(c.env.DB, PROMPT_SETTINGS_KEY, prompts, auth.id);

    await writeAuditLog(c.env, {
      actorUserId: auth.id,
      actorEmail: auth.email,
      actorRole: auth.role,
      action: 'admin.ai_prompt.activated_rollback',
      resourceType: 'prompt_version',
      resourceId: target.id,
      summaryEn: `Activated/rolled back "${target.promptKey}" to version "${target.version}".`,
      summaryBn: `"${target.promptKey}" প্রম্পটটি "${target.version}" ভার্সনে রোলব্যাক/সক্রিয় করা হয়েছে।`,
    });

    return c.json({ ok: true, prompt: target, prompts });
  });
}
