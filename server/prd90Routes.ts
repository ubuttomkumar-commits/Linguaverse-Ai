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
import {
  selectFreshStory,
  selectFreshUnseenSentences,
  type InfiniteCefrLevel,
  type InfiniteTargetLang,
} from '../src/domain/infiniteContentEngine.ts';
import type { ZeroStartTargetLangCode } from '../src/domain/multiLanguageZeroStartEngine.ts';
import {
  inspectSentenceDeterministically,
  mergeGeminiWithDeterministicInspection,
} from '../src/domain/sentenceInspectorEngine.ts';
import { buildLivePlatformShowcase } from '../src/domain/liveShowcaseEngine.ts';
import { analyzeLandingSentenceWithGemini } from './geminiSampleAnalyze.ts';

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

  // ==========================================================================
  // 6. Infinite Auto-Updating Sentence & Story Engine (/api/v1/fresh/*)
  // ==========================================================================
  const expressSeenHashes = new Map<string, string[]>();
  const ALLOWED_LANGS = new Set<InfiniteTargetLang>([
    'en',
    'bn',
    'es',
    'fr',
    'de',
    'ja',
    'ko',
    'ar',
  ]);
  const ALLOWED_CEFR = new Set<InfiniteCefrLevel>([
    'Pre-A1',
    'A1',
    'A2',
    'B1',
    'B2',
    'C1',
    'C2',
  ]);

  app.get('/api/v1/fresh/sentences', (req, res) => {
    const resolved = resolveRequestSession(req);
    const userId = resolved?.user?.id ?? 'guest';
    const rawLang = String(req.query.targetLang || req.query.lang || 'en')
      .toLowerCase()
      .slice(0, 2) as InfiniteTargetLang;
    const targetLang: InfiniteTargetLang = ALLOWED_LANGS.has(rawLang) ? rawLang : 'en';
    const rawCefr = String(req.query.cefr || 'ALL').trim();
    const cefr: InfiniteCefrLevel | 'ALL' = ALLOWED_CEFR.has(rawCefr as InfiniteCefrLevel)
      ? (rawCefr as InfiniteCefrLevel)
      : 'ALL';
    const count = Math.max(1, Math.min(10, Number(req.query.count || 4) || 4));
    const refreshSalt = String(req.query.refresh || '').slice(0, 24);
    const seen = expressSeenHashes.get(userId) ?? [];

    const selected = selectFreshUnseenSentences({
      targetLang,
      cefr,
      excludeHashes: seen,
      count,
      seed: `${new Date().toISOString().slice(0, 10)}:${targetLang}:${refreshSalt || 'default'}`,
    });

    res.json({
      ok: true,
      targetLang,
      items: selected.items,
      seenCount: seen.length,
      poolExhaustedWrapped: selected.poolExhaustedWrapped,
      aiGeneratedCount: 0,
      refreshedAt: new Date().toISOString(),
    });
  });

  app.get('/api/v1/fresh/stories', (req, res) => {
    const rawLang = String(req.query.targetLang || 'en').toLowerCase().slice(0, 2) as InfiniteTargetLang;
    const targetLang: InfiniteTargetLang = ALLOWED_LANGS.has(rawLang) ? rawLang : 'en';
    const excludeHash = String(req.query.excludeHash || '').trim();
    const story = selectFreshStory({
      targetLang,
      excludeHashes: excludeHash ? [excludeHash] : [],
      seed: `${new Date().toISOString().slice(0, 10)}:${targetLang}:${Date.now()}`,
    });
    res.json({ ok: true, story, refreshedAt: new Date().toISOString() });
  });

  app.post('/api/v1/fresh/mark-seen', (req, res) => {
    if (!verifyCsrf(req, res)) return;
    const user = requireSignedInUser(req, res);
    if (!user) return;
    const body = (req.body ?? {}) as { contentHashes?: unknown };
    const incoming = Array.isArray(body.contentHashes)
      ? body.contentHashes
          .filter((h): h is string => typeof h === 'string' && /^lv_ch_[a-f0-9]{16}$/.test(h))
          .slice(0, 30)
      : [];
    if (incoming.length === 0) {
      res.status(400).json({ error: 'Provide at least one valid contentHash.' });
      return;
    }
    const prev = expressSeenHashes.get(user.id) ?? [];
    const merged = Array.from(new Set([...prev, ...incoming])).slice(-250);
    expressSeenHashes.set(user.id, merged);
    res.json({ ok: true, seenCount: merged.length });
  });

  // ==========================================================================
  // 7. Public Landing Real Sentence & Spelling Inspector + Live Showcase
  // ==========================================================================
  const inspectRateBucket = new Map<string, { count: number; resetAt: number }>();

  app.post('/api/v1/public/inspect-sentence', async (req, res) => {
    const ip = String(req.ip || req.socket?.remoteAddress || 'local');
    const now = Date.now();
    const bucket = inspectRateBucket.get(ip);
    if (bucket && bucket.resetAt > now) {
      if (bucket.count >= 30) {
        res.status(429).json({ error: 'Rate limit exceeded. Please wait a moment.' });
        return;
      }
      bucket.count += 1;
    } else {
      inspectRateBucket.set(ip, { count: 1, resetAt: now + 60_000 });
    }

    const body = (req.body ?? {}) as { sentence?: unknown };
    const rawSentence = typeof body.sentence === 'string' ? body.sentence : '';
    const sentence = rawSentence
      .replace(/[\u0000-\u001F\u007F<>]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 300);

    if (sentence.length < 4) {
      res.status(400).json({ error: 'Please enter an English phrase or sentence of at least 4 characters.' });
      return;
    }

    let geminiResult = null;
    try {
      geminiResult = await analyzeLandingSentenceWithGemini(sentence);
    } catch {
      geminiResult = null;
    }

    const analysis = geminiResult
      ? mergeGeminiWithDeterministicInspection(sentence, geminiResult)
      : inspectSentenceDeterministically(sentence);

    res.json({
      ok: true,
      analysis,
      correlationId: `insp_${now.toString(36)}`,
    });
  });

  app.get('/api/v1/public/live-showcase', (_req, res) => {
    const games = listAllManagedGames().filter((g) => g.publishedStatus === 'published');
    const publishedDrops = listExpressPipelineItems().filter((i) => i.status === 'published').length;
    const showcase = buildLivePlatformShowcase({
      dataSource: 'express_live',
      dbGamesCount: games.length,
      dbPublishedPipelineCount: publishedDrops,
    });
    res.json(showcase);
  });
}
