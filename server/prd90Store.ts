import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {
  BUILTIN_LEARNING_GAMES,
  computeDailyQuestsState,
  computeWeeklyQuestsState,
  gradeGameSubmissionServerSide,
  toPublicLearningGameView,
  type GameAnswerSubmission,
  type GameRealmId,
  type LearningGameDefinition,
  type ServerGradedGameResult,
} from '../src/domain/learningGameEngine.ts';
import {
  hydrateWorldUniverseState,
  isValidWorldRealmId,
  type RealmProgressRecord,
} from '../src/domain/learningWorldEngine.ts';
import {
  DEFAULT_APPROVED_CONTENT_SOURCES,
  resolvePipelineStatusTransition,
  validateAndScoreContentCandidate,
  validateContentSourceInput,
  type ContentPipelineItemRecord,
  type ContentSourceRecord,
  type PipelineTransitionAction,
} from '../src/domain/contentPipelineEngine.ts';

export interface StoredGameSession {
  id: string;
  userId: string;
  gameId: string;
  realmId: GameRealmId;
  skill: LearningGameDefinition['skill'];
  status: 'active' | 'completed' | 'expired';
  startedAt: string;
  completedAt: string | null;
  elapsedMs: number;
  correctCount: number;
  totalQuestions: number;
  accuracyPercent: number;
  passed: boolean;
  starsEarned: 0 | 1 | 2 | 3;
  serverVerifiedXp: number;
  antiCheatFlags: string[];
  answers: GameAnswerSubmission[];
}

export interface ContentPipelineRevisionRecord {
  id: string;
  itemId: string;
  version: number;
  snapshot: ContentPipelineItemRecord;
  action: string;
  actorEmail: string;
  notes: string;
  createdAt: string;
}

interface Prd90StoreState {
  customGames: Record<string, LearningGameDefinition>;
  gameOverrides: Record<string, Partial<LearningGameDefinition>>;
  gameSessions: Record<string, StoredGameSession>;
  realmProgress: Record<string, Record<string, RealmProgressRecord>>;
  contentSources: Record<string, ContentSourceRecord>;
  pipelineItems: Record<string, ContentPipelineItemRecord>;
  pipelineRevisions: ContentPipelineRevisionRecord[];
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.join(DATA_DIR, 'prd90-store.json');

function createInitialState(): Prd90StoreState {
  const now = new Date().toISOString();
  const contentSources: Record<string, ContentSourceRecord> = {};
  for (const src of DEFAULT_APPROVED_CONTENT_SOURCES) {
    contentSources[src.id] = {
      ...src,
      createdAt: now,
      updatedAt: now,
    };
  }
  return {
    customGames: {},
    gameOverrides: {},
    gameSessions: {},
    realmProgress: {},
    contentSources,
    pipelineItems: {},
    pipelineRevisions: [],
  };
}

let cachedState: Prd90StoreState | null = null;

function loadState(): Prd90StoreState {
  if (cachedState) return cachedState;
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (fs.existsSync(STORE_PATH)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(STORE_PATH, 'utf8')) as Partial<Prd90StoreState>;
      const base = createInitialState();
      cachedState = {
        customGames: parsed.customGames ?? {},
        gameOverrides: parsed.gameOverrides ?? {},
        gameSessions: parsed.gameSessions ?? {},
        realmProgress: parsed.realmProgress ?? {},
        contentSources:
          parsed.contentSources && Object.keys(parsed.contentSources).length > 0
            ? { ...base.contentSources, ...parsed.contentSources }
            : base.contentSources,
        pipelineItems: parsed.pipelineItems ?? {},
        pipelineRevisions: Array.isArray(parsed.pipelineRevisions) ? parsed.pipelineRevisions : [],
      };
      return cachedState;
    } catch {
      cachedState = createInitialState();
      persistState(cachedState);
      return cachedState;
    }
  }
  cachedState = createInitialState();
  persistState(cachedState);
  return cachedState;
}

function persistState(state: Prd90StoreState): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmp = `${STORE_PATH}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(state, null, 2), 'utf8');
  fs.renameSync(tmp, STORE_PATH);
}

export function listAllManagedGames(): LearningGameDefinition[] {
  const state = loadState();
  const mergedBuiltins = BUILTIN_LEARNING_GAMES.map((g) => ({
    ...g,
    ...(state.gameOverrides[g.id] ?? {}),
  }));
  const custom = Object.values(state.customGames);
  return [...mergedBuiltins, ...custom];
}

export function getManagedGameById(gameId: string): LearningGameDefinition | null {
  return listAllManagedGames().find((g) => g.id === gameId || g.slug === gameId) ?? null;
}

export function getLearnerGameCatalog(userId: string | null) {
  const state = loadState();
  const published = listAllManagedGames().filter((g) => g.publishedStatus === 'published');
  const categoryCounts: Record<LearningGameDefinition['skill'], number> = {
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

  const userSessions = userId
    ? Object.values(state.gameSessions).filter(
        (s) => s.userId === userId && s.status === 'completed'
      )
    : [];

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

  for (const s of userSessions) {
    totalVerifiedGameXp += s.serverVerifiedXp;
    const prev = personalBests[s.gameId] ?? {
      bestAccuracyPercent: 0,
      bestStars: 0,
      attempts: 0,
      totalVerifiedXp: 0,
    };
    personalBests[s.gameId] = {
      bestAccuracyPercent: Math.max(prev.bestAccuracyPercent, s.accuracyPercent),
      bestStars: Math.max(prev.bestStars, s.starsEarned),
      attempts: prev.attempts + 1,
      totalVerifiedXp: prev.totalVerifiedXp + s.serverVerifiedXp,
    };
    if (s.completedAt) {
      if (s.completedAt.startsWith(todayPrefix)) {
        todayCompletedGameSessions += 1;
        if (s.accuracyPercent >= 75) todayHighAccuracySessions += 1;
        todaySkills.add(s.skill);
      }
      const completedMs = Date.parse(s.completedAt);
      if (Number.isFinite(completedMs) && completedMs >= weekCutoffMs) {
        weekCompletedGameSessions += 1;
        if (s.accuracyPercent >= 75) weekHighAccuracySessions += 1;
        weekSkills.add(s.skill);
      }
    }
  }

  return {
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
    completedSessionsCount: userSessions.length,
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

export function startExpressGameSession(userId: string, gameId: string):
  | { ok: true; session: { id: string; gameId: string; realmId: GameRealmId; startedAt: string }; game: ReturnType<typeof toPublicLearningGameView> }
  | { ok: false; status: number; error: string } {
  const game = getManagedGameById(gameId);
  if (!game || game.publishedStatus !== 'published') {
    return { ok: false, status: 404, error: 'Learning game not found or unavailable.' };
  }
  const state = loadState();
  const now = new Date().toISOString();
  const id = `gs_${crypto.randomBytes(8).toString('hex')}`;
  state.gameSessions[id] = {
    id,
    userId,
    gameId: game.id,
    realmId: game.realmId,
    skill: game.skill,
    status: 'active',
    startedAt: now,
    completedAt: null,
    elapsedMs: 0,
    correctCount: 0,
    totalQuestions: game.questions.length,
    accuracyPercent: 0,
    passed: false,
    starsEarned: 0,
    serverVerifiedXp: 0,
    antiCheatFlags: [],
    answers: [],
  };
  persistState(state);
  return {
    ok: true,
    session: { id, gameId: game.id, realmId: game.realmId, startedAt: now },
    game: toPublicLearningGameView(game),
  };
}

export function submitExpressGameSession(
  userId: string,
  sessionId: string,
  answers: GameAnswerSubmission[]
):
  | { ok: true; result: ServerGradedGameResult; realmProgress: RealmProgressRecord }
  | { ok: false; status: number; error: string; code?: string } {
  const state = loadState();
  const session = state.gameSessions[sessionId];
  if (!session || session.userId !== userId) {
    return { ok: false, status: 404, error: 'Game session not found.', code: 'SESSION_NOT_FOUND' };
  }
  if (session.status !== 'active') {
    return {
      ok: false,
      status: 409,
      error: 'This game session has already been submitted and cannot be replayed.',
      code: 'SESSION_ALREADY_SUBMITTED',
    };
  }
  const game = getManagedGameById(session.gameId);
  if (!game) {
    return { ok: false, status: 404, error: 'Associated learning game no longer exists.' };
  }

  const now = new Date().toISOString();
  const result = gradeGameSubmissionServerSide({
    game,
    answers,
    startedAtIso: session.startedAt,
    submittedAtIso: now,
  });

  session.status = 'completed';
  session.completedAt = now;
  session.elapsedMs = result.elapsedMs;
  session.correctCount = result.correctCount;
  session.totalQuestions = result.totalQuestions;
  session.accuracyPercent = result.accuracyPercent;
  session.passed = result.passed;
  session.starsEarned = result.starsEarned;
  session.serverVerifiedXp = result.serverVerifiedXp;
  session.antiCheatFlags = result.antiCheatFlags;
  session.answers = answers.slice(0, 40);

  if (!state.realmProgress[userId]) {
    state.realmProgress[userId] = {};
  }
  const prevRealm = state.realmProgress[userId][game.realmId] ?? {
    realmId: game.realmId,
    missionsCompleted: 0,
    bestAccuracyPercent: 0,
    starsEarned: 0,
    unlocked: true,
    lastVisitedAt: now,
  };
  const updatedRealm: RealmProgressRecord = {
    realmId: game.realmId,
    missionsCompleted: prevRealm.missionsCompleted + (result.passed ? 1 : 0),
    bestAccuracyPercent: Math.max(prevRealm.bestAccuracyPercent, result.accuracyPercent),
    starsEarned: Math.max(prevRealm.starsEarned, result.starsEarned),
    unlocked: true,
    lastVisitedAt: now,
  };
  state.realmProgress[userId][game.realmId] = updatedRealm;

  persistState(state);
  return { ok: true, result, realmProgress: updatedRealm };
}

export function submitExpressGameById(
  userId: string,
  gameId: string,
  answers: GameAnswerSubmission[],
  sessionId?: string
):
  | { ok: true; sessionId: string; result: ServerGradedGameResult; realmProgress: RealmProgressRecord }
  | { ok: false; status: number; error: string; code?: string } {
  const game = getManagedGameById(gameId);
  if (!game || game.publishedStatus !== 'published') {
    return { ok: false, status: 404, error: 'Learning game not found or unavailable.' };
  }
  const cleanSessionId = typeof sessionId === 'string' ? sessionId.trim() : '';
  if (cleanSessionId) {
    const state = loadState();
    const existing = state.gameSessions[cleanSessionId];
    if (!existing || existing.userId !== userId || existing.gameId !== game.id) {
      return { ok: false, status: 404, error: 'Game session not found.', code: 'SESSION_NOT_FOUND' };
    }
    const graded = submitExpressGameSession(userId, cleanSessionId, answers);
    if (!graded.ok) return graded;
    return { ok: true, sessionId: cleanSessionId, result: graded.result, realmProgress: graded.realmProgress };
  }

  const state = loadState();
  const id = `gs_${crypto.randomBytes(8).toString('hex')}`;
  const startedAt = new Date(Date.now() - 8000).toISOString();
  state.gameSessions[id] = {
    id,
    userId,
    gameId: game.id,
    realmId: game.realmId,
    skill: game.skill,
    status: 'active',
    startedAt,
    completedAt: null,
    elapsedMs: 0,
    correctCount: 0,
    totalQuestions: game.questions.length,
    accuracyPercent: 0,
    passed: false,
    starsEarned: 0,
    serverVerifiedXp: 0,
    antiCheatFlags: [],
    answers: [],
  };
  persistState(state);
  const graded = submitExpressGameSession(userId, id, answers);
  if (!graded.ok) return graded;
  return { ok: true, sessionId: id, result: graded.result, realmProgress: graded.realmProgress };
}

export function getExpressWorldState(userId: string) {
  const state = loadState();
  const records = Object.values(state.realmProgress[userId] ?? {});
  return hydrateWorldUniverseState(records);
}

export function recordExpressWorldRealmVisit(userId: string, realmId: string): boolean {
  if (!isValidWorldRealmId(realmId)) return false;
  const state = loadState();
  if (!state.realmProgress[userId]) state.realmProgress[userId] = {};
  const now = new Date().toISOString();
  const existing = state.realmProgress[userId][realmId];
  state.realmProgress[userId][realmId] = existing
    ? { ...existing, lastVisitedAt: now }
    : {
        realmId,
        missionsCompleted: 0,
        bestAccuracyPercent: 0,
        starsEarned: 0,
        unlocked: true,
        lastVisitedAt: now,
      };
  persistState(state);
  return true;
}

export function createExpressAdminGame(
  data: Omit<LearningGameDefinition, 'id' | 'version' | 'questionSource'>
): LearningGameDefinition {
  const state = loadState();
  const id = `game_custom_${crypto.randomBytes(5).toString('hex')}`;
  const game: LearningGameDefinition = {
    ...data,
    id,
    version: 1,
    questionSource: 'admin_managed',
  };
  state.customGames[id] = game;
  persistState(state);
  return game;
}

export function patchExpressAdminGame(
  gameId: string,
  patch: {
    titleEn?: string;
    titleBn?: string;
    descriptionEn?: string;
    descriptionBn?: string;
    skill?: LearningGameDefinition['skill'];
    cefrLevel?: LearningGameDefinition['cefrLevel'];
    realmId?: LearningGameDefinition['realmId'];
    publishedStatus?: LearningGameDefinition['publishedStatus'];
    maxXpReward?: number;
    passThresholdPercent?: number;
    difficulty?: LearningGameDefinition['difficulty'];
  }
): LearningGameDefinition | null {
  const existing = getManagedGameById(gameId);
  if (!existing) return null;
  const state = loadState();
  const updated: LearningGameDefinition = {
    ...existing,
    titleEn:
      typeof patch.titleEn === 'string' && patch.titleEn.trim().length >= 3
        ? patch.titleEn.trim().slice(0, 140)
        : existing.titleEn,
    titleBn:
      typeof patch.titleBn === 'string' && patch.titleBn.trim().length >= 2
        ? patch.titleBn.trim().slice(0, 140)
        : existing.titleBn,
    descriptionEn:
      typeof patch.descriptionEn === 'string' && patch.descriptionEn.trim().length >= 8
        ? patch.descriptionEn.trim().slice(0, 400)
        : existing.descriptionEn,
    descriptionBn:
      typeof patch.descriptionBn === 'string' && patch.descriptionBn.trim().length >= 4
        ? patch.descriptionBn.trim().slice(0, 400)
        : existing.descriptionBn,
    skill: patch.skill ?? existing.skill,
    cefrLevel: patch.cefrLevel ?? existing.cefrLevel,
    realmId:
      patch.realmId && isValidWorldRealmId(patch.realmId) ? patch.realmId : existing.realmId,
    publishedStatus: patch.publishedStatus ?? existing.publishedStatus,
    maxXpReward:
      typeof patch.maxXpReward === 'number' && patch.maxXpReward >= 5 && patch.maxXpReward <= 500
        ? Math.round(patch.maxXpReward)
        : existing.maxXpReward,
    passThresholdPercent:
      typeof patch.passThresholdPercent === 'number' &&
      patch.passThresholdPercent >= 40 &&
      patch.passThresholdPercent <= 100
        ? Math.round(patch.passThresholdPercent)
        : existing.passThresholdPercent,
    difficulty: patch.difficulty ?? existing.difficulty,
    version: existing.version + 1,
  };
  if (state.customGames[existing.id]) {
    state.customGames[existing.id] = updated;
  } else {
    state.gameOverrides[existing.id] = {
      titleEn: updated.titleEn,
      titleBn: updated.titleBn,
      descriptionEn: updated.descriptionEn,
      descriptionBn: updated.descriptionBn,
      skill: updated.skill,
      cefrLevel: updated.cefrLevel,
      realmId: updated.realmId,
      publishedStatus: updated.publishedStatus,
      maxXpReward: updated.maxXpReward,
      passThresholdPercent: updated.passThresholdPercent,
      difficulty: updated.difficulty,
      version: updated.version,
    };
  }
  persistState(state);
  return updated;
}

export function listExpressContentSources(): ContentSourceRecord[] {
  const state = loadState();
  return Object.values(state.contentSources).sort((a, b) => a.name.localeCompare(b.name));
}

export function createExpressContentSource(
  raw: unknown,
  actorEmail: string
): { ok: true; source: ContentSourceRecord } | { ok: false; error: string } {
  const validated = validateContentSourceInput(raw);
  if (!validated.ok) return validated;
  const state = loadState();
  const now = new Date().toISOString();
  const id = `src_${crypto.randomBytes(6).toString('hex')}`;
  const source: ContentSourceRecord = {
    id,
    ...validated.data,
    lastCheckedAt: now,
    createdBy: actorEmail,
    createdAt: now,
    updatedAt: now,
  };
  state.contentSources[id] = source;
  persistState(state);
  return { ok: true, source };
}

export function listExpressPipelineItems(): ContentPipelineItemRecord[] {
  const state = loadState();
  return Object.values(state.pipelineItems).sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
}

export function ingestExpressPipelineCandidate(
  raw: unknown,
  actorEmail: string
): { ok: true; item: ContentPipelineItemRecord } | { ok: false; error: string } {
  const state = loadState();
  const sourceId =
    raw && typeof raw === 'object' && typeof (raw as Record<string, unknown>).sourceId === 'string'
      ? String((raw as Record<string, unknown>).sourceId).trim()
      : '';
  const source = state.contentSources[sourceId] ?? null;
  const existingFingerprints = new Set(
    Object.values(state.pipelineItems).map((item) => item.fingerprintSha256)
  );
  const validated = validateAndScoreContentCandidate(raw, { source, existingFingerprints });
  if (!validated.ok) return validated;

  const now = new Date().toISOString();
  const id = `cpi_${crypto.randomBytes(6).toString('hex')}`;
  const item: ContentPipelineItemRecord = {
    id,
    sourceId: source!.id,
    titleEn: validated.candidate.titleEn,
    titleBn: validated.candidate.titleBn,
    skill: validated.candidate.skill,
    cefrLevel: validated.candidate.cefrLevel,
    contentType: validated.candidate.contentType,
    body: validated.candidate.body,
    fingerprintSha256: validated.candidate.fingerprintSha256,
    qualityScore: validated.candidate.qualityScore,
    validationIssues: validated.candidate.validationIssues,
    licenseName: source!.licenseName,
    attributionText: source!.attributionText,
    sourceUrl: source!.sourceUrl,
    retrievedAt: now,
    status: validated.candidate.recommendedStatus,
    version: 1,
    scheduledPublishAt: null,
    publishedAt: null,
    reviewedBy: null,
    reviewNotes: '',
    createdAt: now,
    updatedAt: now,
  };
  state.pipelineItems[id] = item;
  state.pipelineRevisions.unshift({
    id: `cpr_${crypto.randomBytes(6).toString('hex')}`,
    itemId: id,
    version: 1,
    snapshot: structuredClone(item),
    action: 'ingested',
    actorEmail,
    notes:
      item.validationIssues.length > 0
        ? `Ingested with ${item.validationIssues.length} validation warning(s).`
        : 'Ingested cleanly; awaiting human approval.',
    createdAt: now,
  });
  persistState(state);
  return { ok: true, item };
}

export function transitionExpressPipelineItem(input: {
  itemId: string;
  action: PipelineTransitionAction;
  actorEmail: string;
  notes?: string;
  scheduledPublishAt?: string;
}):
  | { ok: true; item: ContentPipelineItemRecord }
  | { ok: false; status: number; error: string } {
  const state = loadState();
  const item = state.pipelineItems[input.itemId];
  if (!item) {
    return { ok: false, status: 404, error: 'Content pipeline item not found.' };
  }
  const transition = resolvePipelineStatusTransition(item.status, input.action);
  if (!transition.ok) {
    return { ok: false, status: 400, error: transition.error };
  }
  if (input.action === 'schedule') {
    const sched = (input.scheduledPublishAt ?? '').trim();
    if (!sched || !Number.isFinite(Date.parse(sched))) {
      return { ok: false, status: 400, error: 'Valid ISO scheduledPublishAt timestamp is required.' };
    }
    item.scheduledPublishAt = new Date(sched).toISOString();
  }
  const now = new Date().toISOString();
  item.status = transition.nextStatus;
  item.version += 1;
  item.reviewedBy = input.actorEmail;
  item.reviewNotes = (input.notes ?? '').trim().slice(0, 400);
  if (transition.nextStatus === 'published') {
    item.publishedAt = now;
  }
  item.updatedAt = now;

  state.pipelineRevisions.unshift({
    id: `cpr_${crypto.randomBytes(6).toString('hex')}`,
    itemId: item.id,
    version: item.version,
    snapshot: structuredClone(item),
    action: input.action,
    actorEmail: input.actorEmail,
    notes: item.reviewNotes,
    createdAt: now,
  });
  persistState(state);
  return { ok: true, item };
}

export function listExpressPipelineRevisions(itemId: string): ContentPipelineRevisionRecord[] {
  const state = loadState();
  return state.pipelineRevisions.filter((r) => r.itemId === itemId);
}

export function saveExpressCustomGame(game: LearningGameDefinition): LearningGameDefinition {
  const state = loadState();
  state.customGames[game.id] = game;
  persistState(state);
  return game;
}

export function getExpressGameFunnelStats(): {
  totalGamesPublished: number;
  sessionsStarted: number;
  sessionsCompleted: number;
  sessionsPassed: number;
  completionRatePercent: number;
  passRatePercent: number;
} {
  const state = loadState();
  const published = listAllManagedGames().filter((g) => g.publishedStatus === 'published').length;
  const sessions = Object.values(state.gameSessions);
  const started = sessions.length;
  const completed = sessions.filter((s) => s.status === 'completed').length;
  const passed = sessions.filter((s) => s.status === 'completed' && s.passed).length;
  return {
    totalGamesPublished: published,
    sessionsStarted: started,
    sessionsCompleted: completed,
    sessionsPassed: passed,
    completionRatePercent: started > 0 ? Math.round((completed / started) * 100) : 0,
    passRatePercent: completed > 0 ? Math.round((passed / completed) * 100) : 0,
  };
}

