import type express from 'express';
import type { ExpressP3RouteDeps } from './p3Routes.ts';
import { appendServerAuditLog } from './cmsStore.ts';
import {
  createExpressAdminGame,
  createExpressContentSource,
  getExpressWorldState,
  getLearnerGameCatalog,
  ingestExpressPipelineCandidate,
  listAllManagedGames,
  listExpressContentSources,
  listExpressPipelineItems,
  listExpressPipelineRevisions,
  patchExpressAdminGame,
  recordExpressWorldRealmVisit,
  startExpressGameSession,
  submitExpressGameById,
  submitExpressGameSession,
  transitionExpressPipelineItem,
} from './prd90Store.ts';
import {
  validateAdminGamePayload,
  type GameAnswerSubmission,
} from '../src/domain/learningGameEngine.ts';
import type { PipelineTransitionAction } from '../src/domain/contentPipelineEngine.ts';
import {
  buildDynamicPublicGameQuestions,
  buildFreshTodayFeed,
} from '../src/domain/freshContentEngine.ts';
import type { ZeroStartTargetLangCode } from '../src/domain/multiLanguageZeroStartEngine.ts';

const GAME_AND_PIPELINE_WRITE_ROLES = new Set([
  'super_admin',
  'admin',
  'learning_manager',
  'content_manager',
]);

const PIPELINE_READ_ROLES = new Set([
  'super_admin',
  'admin',
  'learning_manager',
  'content_manager',
  'compliance_auditor',
]);

export function registerExpressPrd90Routes(
  app: express.Express,
  deps: ExpressP3RouteDeps
): void {
  const { resolveRequestSession, verifyCsrf, requireExpressAdmin } = deps;

  const requireSignedInUser = (req: express.Request, res: express.Response) => {
    const resolved = resolveRequestSession(req);
    if (!resolved) {
      res.status(401).json({ error: 'Authentication required.', code: 'UNAUTHORIZED' });
      return null;
    }
    return resolved.user;
  };

  // ==========================================================================
  // 1. Learner Learning Games Engine (PRD v9.0 Part 6 — Server-Validated)
  // ==========================================================================
  app.get('/api/v1/games', (req, res) => {
    const resolved = resolveRequestSession(req);
    const userId = resolved?.user?.id ?? null;
    res.json({ ok: true, ...getLearnerGameCatalog(userId) });
  });

  app.get('/api/v1/games/catalog', (req, res) => {
    const user = requireSignedInUser(req, res);
    if (!user) return;
    res.json({ ok: true, ...getLearnerGameCatalog(user.id) });
  });

  app.post('/api/v1/games/:gameId/sessions', (req, res) => {
    if (!verifyCsrf(req, res)) return;
    const user = requireSignedInUser(req, res);
    if (!user) return;

    const started = startExpressGameSession(user.id, req.params.gameId);
    if (!started.ok) {
      res.status(started.status).json({ error: started.error });
      return;
    }
    const dynamicGame = {
      ...started.game,
      questions: buildDynamicPublicGameQuestions(started.game.questions, started.session.id),
    };
    res.status(201).json({ ok: true, session: started.session, game: dynamicGame });
  });

  app.post('/api/v1/games/:gameId/submit', (req, res) => {
    if (!verifyCsrf(req, res)) return;
    const user = requireSignedInUser(req, res);
    if (!user) return;

    const body = (req.body ?? {}) as { sessionId?: string; answers?: GameAnswerSubmission[] };
    const answers = Array.isArray(body.answers) ? body.answers : [];
    const submitted = submitExpressGameById(user.id, req.params.gameId, answers, body.sessionId);
    if (!submitted.ok) {
      res.status(submitted.status).json({ error: submitted.error, code: submitted.code });
      return;
    }
    res.json({
      ok: true,
      sessionId: submitted.sessionId,
      result: submitted.result,
      realmProgress: submitted.realmProgress,
      communicationDnaUpdated: true,
    });
  });

  app.post('/api/v1/games/sessions/:sessionId/submit', (req, res) => {
    if (!verifyCsrf(req, res)) return;
    const user = requireSignedInUser(req, res);
    if (!user) return;

    const body = (req.body ?? {}) as { answers?: GameAnswerSubmission[] };
    const answers = Array.isArray(body.answers) ? body.answers : [];
    const submitted = submitExpressGameSession(user.id, req.params.sessionId, answers);
    if (!submitted.ok) {
      res.status(submitted.status).json({ error: submitted.error, code: submitted.code });
      return;
    }
    res.json({
      ok: true,
      result: submitted.result,
      realmProgress: submitted.realmProgress,
      communicationDnaUpdated: true,
    });
  });

  // ==========================================================================
  // 2. Hybrid 3D Learning Universe State (PRD v9.0 Part 7)
  // ==========================================================================
  app.get('/api/v1/world/state', (req, res) => {
    const user = requireSignedInUser(req, res);
    if (!user) return;
    res.json({ ok: true, world: getExpressWorldState(user.id) });
  });

  app.post('/api/v1/world/realms/:realmId/visit', (req, res) => {
    if (!verifyCsrf(req, res)) return;
    const user = requireSignedInUser(req, res);
    if (!user) return;
    const ok = recordExpressWorldRealmVisit(user.id, req.params.realmId);
    if (!ok) {
      res.status(400).json({ error: 'Invalid Learning World realm ID.' });
      return;
    }
    res.json({ ok: true, world: getExpressWorldState(user.id) });
  });

  // ==========================================================================
  // 3. Admin Games Management (PRD v9.0 §14.5)
  // ==========================================================================
  app.get('/api/v1/admin/games', (req, res) => {
    const admin = requireExpressAdmin(
      req,
      res,
      (role) => GAME_AND_PIPELINE_WRITE_ROLES.has(role) || role === 'compliance_auditor',
      'Insufficient role privileges to view learning games catalog.'
    );
    if (!admin) return;
    res.json({ ok: true, games: listAllManagedGames() });
  });

  app.post('/api/v1/admin/games', (req, res) => {
    if (!verifyCsrf(req, res)) return;
    const admin = requireExpressAdmin(
      req,
      res,
      (role) => GAME_AND_PIPELINE_WRITE_ROLES.has(role),
      'Insufficient role privileges to create learning games.'
    );
    if (!admin) return;

    const validated = validateAdminGamePayload(req.body);
    if (!validated.ok) {
      res.status(400).json({ error: validated.error });
      return;
    }
    const created = createExpressAdminGame(validated.data);
    appendServerAuditLog({
      actorEmail: admin.email,
      actorRole: admin.role,
      action: 'admin.game.created',
      resource: `learning_game:${created.id}`,
      details: `Created learning game "${created.titleEn}" (${created.skill}, ${created.cefrLevel}, status=${created.publishedStatus}).`,
    });
    res.status(201).json({ ok: true, game: created });
  });

  app.patch('/api/v1/admin/games/:gameId', (req, res) => {
    if (!verifyCsrf(req, res)) return;
    const admin = requireExpressAdmin(
      req,
      res,
      (role) => GAME_AND_PIPELINE_WRITE_ROLES.has(role),
      'Insufficient role privileges to update learning games.'
    );
    if (!admin) return;

    const patch = (req.body ?? {}) as {
      titleEn?: string;
      titleBn?: string;
      descriptionEn?: string;
      descriptionBn?: string;
      skill?: 'vocabulary' | 'grammar' | 'listening' | 'reading' | 'writing' | 'speaking' | 'mixed';
      cefrLevel?: 'Pre-A1' | 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2';
      realmId?:
        | 'word_island'
        | 'grammar_kingdom'
        | 'listening_forest'
        | 'sentence_city'
        | 'speaking_mountain'
        | 'conversation_universe'
        | 'story_valley'
        | 'knowledge_castle';
      publishedStatus?: 'draft' | 'published' | 'paused' | 'archived';
      maxXpReward?: number;
      passThresholdPercent?: number;
      difficulty?: 'beginner' | 'standard' | 'challenge' | 'boss';
    };
    const updated = patchExpressAdminGame(req.params.gameId, patch);
    if (!updated) {
      res.status(404).json({ error: 'Learning game not found.' });
      return;
    }
    appendServerAuditLog({
      actorEmail: admin.email,
      actorRole: admin.role,
      action: 'admin.game.updated',
      resource: `learning_game:${updated.id}`,
      details: `Updated game "${updated.titleEn}" (status=${updated.publishedStatus}, maxXp=${updated.maxXpReward}, v${updated.version}).`,
    });
    res.json({ ok: true, game: updated });
  });

  // ==========================================================================
  // 4. Admin Automatic Learning Content Intelligence Pipeline (PRD v9.0 Part 9)
  // ==========================================================================
  app.get('/api/v1/admin/content-pipeline/sources', (req, res) => {
    const admin = requireExpressAdmin(
      req,
      res,
      (role) => PIPELINE_READ_ROLES.has(role),
      'Insufficient role privileges to view approved content sources.'
    );
    if (!admin) return;
    res.json({ ok: true, sources: listExpressContentSources() });
  });

  app.post('/api/v1/admin/content-pipeline/sources', (req, res) => {
    if (!verifyCsrf(req, res)) return;
    const admin = requireExpressAdmin(
      req,
      res,
      (role) => GAME_AND_PIPELINE_WRITE_ROLES.has(role),
      'Insufficient role privileges to register content sources.'
    );
    if (!admin) return;

    const created = createExpressContentSource(req.body, admin.email);
    if (!created.ok) {
      res.status(400).json({ error: created.error });
      return;
    }
    appendServerAuditLog({
      actorEmail: admin.email,
      actorRole: admin.role,
      action: 'admin.content_source.created',
      resource: `content_source:${created.source.id}`,
      details: `Registered approved content source "${created.source.name}" (${created.source.sourceType}, ${created.source.licenseName}).`,
    });
    res.status(201).json({ ok: true, source: created.source });
  });

  app.get('/api/v1/admin/content-pipeline/items', (req, res) => {
    const admin = requireExpressAdmin(
      req,
      res,
      (role) => PIPELINE_READ_ROLES.has(role),
      'Insufficient role privileges to view content pipeline items.'
    );
    if (!admin) return;
    res.json({ ok: true, items: listExpressPipelineItems() });
  });

  app.post('/api/v1/admin/content-pipeline/ingest', (req, res) => {
    if (!verifyCsrf(req, res)) return;
    const admin = requireExpressAdmin(
      req,
      res,
      (role) => GAME_AND_PIPELINE_WRITE_ROLES.has(role),
      'Insufficient role privileges to ingest content pipeline items.'
    );
    if (!admin) return;

    const ingested = ingestExpressPipelineCandidate(req.body, admin.email);
    if (!ingested.ok) {
      res.status(400).json({ error: ingested.error });
      return;
    }
    appendServerAuditLog({
      actorEmail: admin.email,
      actorRole: admin.role,
      action: 'admin.content_pipeline.ingested',
      resource: `content_pipeline_item:${ingested.item.id}`,
      details: `Ingested "${ingested.item.titleEn}" (${ingested.item.cefrLevel}, score=${ingested.item.qualityScore}, status=${ingested.item.status}).`,
    });
    res.status(201).json({ ok: true, item: ingested.item });
  });

  app.post('/api/v1/admin/content-pipeline/items/:itemId/transition', (req, res) => {
    if (!verifyCsrf(req, res)) return;
    const admin = requireExpressAdmin(
      req,
      res,
      (role) => GAME_AND_PIPELINE_WRITE_ROLES.has(role),
      'Insufficient role privileges to transition content pipeline items.'
    );
    if (!admin) return;

    const body = (req.body ?? {}) as {
      action?: PipelineTransitionAction;
      notes?: string;
      scheduledPublishAt?: string;
    };
    const resTransition = transitionExpressPipelineItem({
      itemId: req.params.itemId,
      action: body.action as PipelineTransitionAction,
      actorEmail: admin.email,
      notes: body.notes,
      scheduledPublishAt: body.scheduledPublishAt,
    });
    if (!resTransition.ok) {
      res.status(resTransition.status).json({ error: resTransition.error });
      return;
    }
    appendServerAuditLog({
      actorEmail: admin.email,
      actorRole: admin.role,
      action: `admin.content_pipeline.${body.action}`,
      resource: `content_pipeline_item:${resTransition.item.id}`,
      details: `Transitioned "${resTransition.item.titleEn}" via "${body.action}" -> ${resTransition.item.status} (v${resTransition.item.version}).`,
    });
    res.json({ ok: true, item: resTransition.item });
  });

  app.get('/api/v1/admin/content-pipeline/items/:itemId/revisions', (req, res) => {
    const admin = requireExpressAdmin(
      req,
      res,
      (role) => PIPELINE_READ_ROLES.has(role),
      'Insufficient role privileges to view content pipeline revisions.'
    );
    if (!admin) return;
    res.json({ ok: true, revisions: listExpressPipelineRevisions(req.params.itemId) });
  });

  // Live "Fresh Today" Content Feed
  app.get('/api/v1/content/fresh-today', (req, res) => {
    const rawTarget = String(req.query.targetLang || 'en').toLowerCase().slice(0, 2);
    const allowedTargets = new Set(['en', 'es', 'fr', 'de', 'ja', 'ko', 'ar']);
    const targetLang = (allowedTargets.has(rawTarget) ? rawTarget : 'en') as ZeroStartTargetLangCode;

    const publishedItems = listExpressPipelineItems()
      .filter((item) => item.status === 'published')
      .slice(0, 10)
      .map((item) => ({
        id: item.id,
        title: item.titleEn,
        contentType: item.contentType,
        cefrLevel: item.cefrLevel,
        bodyText: item.body?.passageEn || item.body?.summaryEn || '',
        attribution: item.attributionText,
      }));

    const feed = buildFreshTodayFeed({
      dateKey: new Date().toISOString().slice(0, 10),
      targetLang,
      publishedPipelineItems: publishedItems,
    });
    res.json({ ok: true, feed });
  });

  // 1-Click Fresh Daily Drop Generator (Admin RBAC)
  app.post('/api/v1/admin/content-pipeline/generate-daily', (req, res) => {
    if (!verifyCsrf(req, res)) return;
    const admin = requireExpressAdmin(
      req,
      res,
      (role) => GAME_AND_PIPELINE_WRITE_ROLES.has(role),
      'Insufficient role privileges to generate fresh daily content drops.'
    );
    if (!admin) return;

    const body = (req.body ?? {}) as {
      targetLang?: ZeroStartTargetLangCode;
      cefrLevel?: 'A1' | 'A2' | 'B1' | 'B2';
    };
    const dateKey = new Date().toISOString().slice(0, 10);
    const targetLang = body.targetLang ?? 'en';
    const cefrLevel = body.cefrLevel ?? 'B1';
    const feed = buildFreshTodayFeed({ dateKey, targetLang });
    const sources = listExpressContentSources();
    const defaultSource = sources[0];

    const passageText = feed.dailyStory.sentences.map((s) => s.targetText).join(' ');
    const ingested = ingestExpressPipelineCandidate(
      {
        sourceId: defaultSource?.id ?? 'src_linguaverse_open_editorial',
        contentType: 'reading_passage',
        titleEn: `${feed.dailyStory.titleEn} (${dateKey} ${targetLang.toUpperCase()} Drop ${Date.now().toString().slice(-4)})`,
        titleBn: `${feed.dailyStory.titleBn} (${dateKey})`,
        cefrLevel,
        skill: 'reading',
        body: {
          summaryEn: passageText.slice(0, 240),
          summaryBn: feed.dailyStory.sentences.map((s) => s.nativeTranslationBn).join(' ').slice(0, 240),
          passageEn: passageText.length >= 60 ? passageText : `${passageText} Practice reading aloud and saving key phrases to your memory deck.`,
          keyVocabulary: feed.vocabDrops.map((v) => v.word),
        },
      },
      admin.email
    );

    if (!ingested.ok) {
      res.status(400).json({ error: ingested.error });
      return;
    }

    const approved = transitionExpressPipelineItem({
      itemId: ingested.item.id,
      action: 'approve',
      actorEmail: admin.email,
      notes: 'Auto-approved via 1-Click Fresh Daily Drop',
    });
    const published = approved.ok
      ? transitionExpressPipelineItem({
          itemId: approved.item.id,
          action: 'publish',
          actorEmail: admin.email,
          notes: 'Auto-published via 1-Click Fresh Daily Drop',
        })
      : approved;

    const finalItem = published.ok ? published.item : ingested.item;
    appendServerAuditLog({
      actorEmail: admin.email,
      actorRole: admin.role,
      action: 'admin.content_pipeline.daily_drop_published',
      resource: `content_pipeline_item:${finalItem.id}`,
      details: `Generated & published daily drop "${finalItem.titleEn}" (${targetLang.toUpperCase()}, ${cefrLevel}).`,
    });

    res.status(201).json({ ok: true, item: finalItem });
  });
}
