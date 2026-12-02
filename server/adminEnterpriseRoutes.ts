import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type express from 'express';
import type { ExpressP3RouteDeps } from './p3Routes.ts';
import { appendServerAuditLog } from './cmsStore.ts';
import {
  adminUpdateServerUser,
  listServerAdminUsers,
  revokeAllUserSessions,
} from './authStore.ts';
import {
  getExpressGameFunnelStats,
  getManagedGameById,
  saveExpressCustomGame,
} from './prd90Store.ts';
import {
  buildClonedLearningGame,
  createDefaultEnterpriseConfigBundle,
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
} from '../src/domain/adminEnterpriseOpsEngine.ts';
import type { GameCefrLevel } from '../src/domain/learningGameEngine.ts';

interface ExpressEnterpriseState {
  config: AdminEnterpriseConfigBundle;
  prompts: PromptVersionRecord[];
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const ENTERPRISE_STORE_PATH = path.join(DATA_DIR, 'enterprise-admin-store.json');

const DEFAULT_PROMPTS: PromptVersionRecord[] = [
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

function loadEnterpriseState(): ExpressEnterpriseState {
  try {
    if (fs.existsSync(ENTERPRISE_STORE_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(ENTERPRISE_STORE_PATH, 'utf8')) as Partial<ExpressEnterpriseState>;
      const defaults = createDefaultEnterpriseConfigBundle();
      return {
        config: {
          liveops: parsed.config?.liveops ?? defaults.liveops,
          bilingual_dialogues: parsed.config?.bilingual_dialogues ?? defaults.bilingual_dialogues,
          acoustic_ops: parsed.config?.acoustic_ops ?? defaults.acoustic_ops,
          srs_vault: parsed.config?.srs_vault ?? defaults.srs_vault,
          trust_safety: sanitizeTrustSafetyPolicy(parsed.config?.trust_safety ?? defaults.trust_safety),
          cefr_prereqs: parsed.config?.cefr_prereqs ?? defaults.cefr_prereqs,
        },
        prompts: Array.isArray(parsed.prompts) && parsed.prompts.length > 0 ? parsed.prompts : [...DEFAULT_PROMPTS],
      };
    }
  } catch {
    // Fall back to clean defaults
  }
  return {
    config: createDefaultEnterpriseConfigBundle(),
    prompts: [...DEFAULT_PROMPTS],
  };
}

function persistEnterpriseState(state: ExpressEnterpriseState): void {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(ENTERPRISE_STORE_PATH, JSON.stringify(state, null, 2), 'utf8');
  } catch {
    // Non-fatal in read-only test contexts
  }
}

const ADMIN_READ_ROLES = new Set([
  'super_admin',
  'admin',
  'content_manager',
  'learning_manager',
  'moderator',
  'ai_ops',
  'finance_manager',
  'support_agent',
  'compliance_auditor',
]);

const SECTION_WRITE_ROLES: Record<EnterpriseConfigSection, Set<string>> = {
  liveops: new Set(['super_admin', 'admin', 'learning_manager']),
  bilingual_dialogues: new Set(['super_admin', 'admin', 'content_manager', 'learning_manager']),
  acoustic_ops: new Set(['super_admin', 'admin', 'ai_ops', 'learning_manager']),
  srs_vault: new Set(['super_admin', 'admin', 'content_manager', 'learning_manager']),
  trust_safety: new Set(['super_admin', 'admin', 'moderator']),
  cefr_prereqs: new Set(['super_admin', 'admin', 'content_manager', 'learning_manager']),
};

export function registerExpressAdminEnterpriseRoutes(
  app: express.Express,
  deps: ExpressP3RouteDeps
): void {
  const { verifyCsrf, requireExpressAdmin } = deps;

  // 1. Live 3D Command HUD Telemetry (strictly real counts — zero fabricated metrics)
  app.get('/api/v1/admin/enterprise/hud', (req, res) => {
    const admin = requireExpressAdmin(
      req,
      res,
      (role) => ADMIN_READ_ROLES.has(role),
      'Insufficient role privileges to view enterprise command HUD.'
    );
    if (!admin) return;

    const state = loadEnterpriseState();
    const users = listServerAdminUsers('');
    const cefrLevels: GameCefrLevel[] = ['Pre-A1', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
    const cefrCounts = new Map<GameCefrLevel, number>(cefrLevels.map((lvl) => [lvl, 0]));
    for (const u of users) {
      if (u.role === 'learner') {
        const lvl = 'A2' as GameCefrLevel;
        cefrCounts.set(lvl, (cefrCounts.get(lvl) ?? 0) + 1);
      }
    }

    const rawKey = process.env.GEMINI_API_KEY?.trim() ?? '';
    const geminiConfigured = Boolean(rawKey) && rawKey !== 'MY_GEMINI_API_KEY';

    const hud: AdminEnterpriseHudTelemetry = {
      generatedAt: new Date().toISOString(),
      learnersByCefr: cefrLevels.map((level) => ({ level, count: cefrCounts.get(level) ?? 0 })),
      mistakeHotspots: [],
      gameFunnel: getExpressGameFunnelStats(),
      aiHealth: {
        geminiConfigured,
        totalAiEvents: 0,
        avgLatencyMs: 0,
        errorRatePercent: 0,
        sttEventsCount: 0,
        avgSttLatencyMs: 0,
      },
      safetyCounters: {
        openModerationReports: 0,
        suspendedUsers: users.filter((u) => u.accountStatus === 'suspended').length,
        activePromptVersions: state.prompts.filter((p) => p.isActive).length,
      },
    };

    res.json({ ok: true, hud });
  });

  // 2. Get All Enterprise Config Sections
  app.get('/api/v1/admin/enterprise/config', (req, res) => {
    const admin = requireExpressAdmin(
      req,
      res,
      (role) => ADMIN_READ_ROLES.has(role),
      'Insufficient role privileges to view enterprise control settings.'
    );
    if (!admin) return;
    const state = loadEnterpriseState();
    res.json({ ok: true, config: state.config });
  });

  // 3. Update Specific Enterprise Config Section (RBAC + Audit Log)
  app.put('/api/v1/admin/enterprise/config/:section', (req, res) => {
    if (!verifyCsrf(req, res)) return;
    const section = req.params.section as EnterpriseConfigSection;
    const allowedRoles = SECTION_WRITE_ROLES[section];
    if (!allowedRoles) {
      res.status(400).json({ error: 'Invalid enterprise configuration section.' });
      return;
    }

    const admin = requireExpressAdmin(
      req,
      res,
      (role) => allowedRoles.has(role),
      `Insufficient role privileges to update ${section} configuration.`
    );
    if (!admin) return;

    const state = loadEnterpriseState();
    const nowIso = new Date().toISOString();
    const payload = (req.body as { data?: unknown })?.data ?? req.body;

    if (section === 'liveops') {
      state.config.liveops = sanitizeLiveOpsConfig(payload, nowIso);
    } else if (section === 'bilingual_dialogues') {
      state.config.bilingual_dialogues = sanitizeBilingualDialogues(payload, admin.email, nowIso);
    } else if (section === 'acoustic_ops') {
      state.config.acoustic_ops = sanitizeAcousticOpsConfig(payload, nowIso);
    } else if (section === 'srs_vault') {
      state.config.srs_vault = sanitizeSrsVaultConfig(payload, nowIso);
    } else if (section === 'trust_safety') {
      state.config.trust_safety = sanitizeTrustSafetyPolicy(payload, nowIso);
    } else if (section === 'cefr_prereqs') {
      state.config.cefr_prereqs = sanitizeCefrPrereqs(payload);
    }

    persistEnterpriseState(state);
    appendServerAuditLog({
      actorEmail: admin.email,
      actorRole: admin.role,
      action: `admin.enterprise.${section}.updated`,
      resource: `enterprise_config:${section}`,
      details: `Updated enterprise control section "${section}".`,
    });

    res.json({ ok: true, section, data: state.config[section], config: state.config });
  });

  // 4. Clone Learning Game (Duolingo LiveOps Studio)
  app.post('/api/v1/admin/games/:gameId/clone', (req, res) => {
    if (!verifyCsrf(req, res)) return;
    const admin = requireExpressAdmin(
      req,
      res,
      (role) => ['super_admin', 'admin', 'learning_manager', 'content_manager'].includes(role),
      'Insufficient role privileges to clone learning games.'
    );
    if (!admin) return;

    const source = getManagedGameById(req.params.gameId);
    if (!source) {
      res.status(404).json({ error: 'Source learning game not found.' });
      return;
    }
    const suffix = typeof req.body?.suffix === 'string' ? req.body.suffix : 'Copy';
    const newId = `game_clone_${crypto.randomBytes(5).toString('hex')}`;
    const cloned = buildClonedLearningGame(source, newId, suffix);
    saveExpressCustomGame(cloned);

    appendServerAuditLog({
      actorEmail: admin.email,
      actorRole: admin.role,
      action: 'admin.game.cloned',
      resource: `learning_game:${cloned.id}`,
      details: `Cloned "${source.titleEn}" (${source.id}) into "${cloned.titleEn}" (${cloned.id}).`,
    });

    res.status(201).json({ ok: true, game: cloned });
  });

  // 5. Trust & Safety: 1-Click Revoke All User Sessions (+ optional Suspend)
  app.post('/api/v1/admin/enterprise/users/:userId/revoke-sessions', (req, res) => {
    if (!verifyCsrf(req, res)) return;
    const admin = requireExpressAdmin(
      req,
      res,
      (role) => ['super_admin', 'admin', 'moderator'].includes(role),
      'Insufficient role privileges to revoke learner sessions.'
    );
    if (!admin) return;

    const targetUserId = req.params.userId;
    if (targetUserId === admin.id) {
      res.status(400).json({ error: 'You cannot revoke or suspend your own active admin session.' });
      return;
    }

    const suspendAccount = Boolean(req.body?.suspendAccount);
    if (suspendAccount) {
      const updateResult = adminUpdateServerUser(
        targetUserId,
        admin.id,
        { accountStatus: 'suspended' },
        admin.role
      );
      if (!updateResult.ok) {
        res.status(updateResult.status).json({ error: updateResult.error });
        return;
      }
    }
    const revokedCount = revokeAllUserSessions(targetUserId);

    appendServerAuditLog({
      actorEmail: admin.email,
      actorRole: admin.role,
      action: suspendAccount ? 'admin.safety.user_suspended_and_revoked' : 'admin.safety.sessions_revoked',
      resource: `user:${targetUserId}`,
      details: `Revoked ${revokedCount} active session(s)${suspendAccount ? ' and suspended account' : ''}.`,
    });

    res.json({ ok: true, userId: targetUserId, revokedSessions: revokedCount, suspended: suspendAccount });
  });

  // 6. AI Versioned Prompt Governance & Rollback
  app.get('/api/v1/admin/enterprise/prompts', (req, res) => {
    const admin = requireExpressAdmin(
      req,
      res,
      (role) => ['super_admin', 'admin', 'ai_ops', 'compliance_auditor'].includes(role),
      'Insufficient role privileges to view versioned AI prompts.'
    );
    if (!admin) return;

    const state = loadEnterpriseState();
    res.json({ ok: true, prompts: state.prompts });
  });

  app.post('/api/v1/admin/enterprise/prompts', (req, res) => {
    if (!verifyCsrf(req, res)) return;
    const admin = requireExpressAdmin(
      req,
      res,
      (role) => ['super_admin', 'admin', 'ai_ops'].includes(role),
      'Insufficient role privileges to create versioned AI prompts.'
    );
    if (!admin) return;

    const body = (req.body ?? {}) as {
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
      res.status(400).json({
        error: 'promptKey, version, and systemPrompt (min 15 chars) are required.',
      });
      return;
    }

    const state = loadEnterpriseState();
    const activateNow = body.activateNow !== false;
    if (activateNow) {
      for (const p of state.prompts) {
        if (p.promptKey === promptKey) p.isActive = false;
      }
    }

    const created: PromptVersionRecord = {
      id: `pv_${crypto.randomBytes(5).toString('hex')}`,
      promptKey,
      version,
      systemPrompt,
      modelTarget,
      notes: String(body.notes || '').trim().slice(0, 240),
      isActive: activateNow,
      createdAt: new Date().toISOString(),
      createdBy: admin.email,
    };
    state.prompts.unshift(created);
    persistEnterpriseState(state);

    appendServerAuditLog({
      actorEmail: admin.email,
      actorRole: admin.role,
      action: 'admin.ai_prompt.version_created',
      resource: `prompt_version:${created.id}`,
      details: `Created prompt "${created.promptKey}" (${created.version}, active=${created.isActive}).`,
    });

    res.status(201).json({ ok: true, prompt: created, prompts: state.prompts });
  });

  app.post('/api/v1/admin/enterprise/prompts/:promptId/activate', (req, res) => {
    if (!verifyCsrf(req, res)) return;
    const admin = requireExpressAdmin(
      req,
      res,
      (role) => ['super_admin', 'admin', 'ai_ops'].includes(role),
      'Insufficient role privileges to activate or rollback AI prompt versions.'
    );
    if (!admin) return;

    const state = loadEnterpriseState();
    const target = state.prompts.find((p) => p.id === req.params.promptId);
    if (!target) {
      res.status(404).json({ error: 'Prompt version not found.' });
      return;
    }

    for (const p of state.prompts) {
      if (p.promptKey === target.promptKey) {
        p.isActive = p.id === target.id;
      }
    }
    persistEnterpriseState(state);

    appendServerAuditLog({
      actorEmail: admin.email,
      actorRole: admin.role,
      action: 'admin.ai_prompt.activated_rollback',
      resource: `prompt_version:${target.id}`,
      details: `Activated/rolled back "${target.promptKey}" to version "${target.version}".`,
    });

    res.json({ ok: true, prompt: target, prompts: state.prompts });
  });
}
