import { buildCsrfHeaders } from './authApi';
import { attachAuthBearerHeader, getApiCredentialsMode, resolveApiUrl } from './apiBase';
import { fetchWithTimeout } from './queryCache';
import type {
  DailyQuestItem,
  GameAnswerSubmission,
  LearningGameDefinition,
  PublicLearningGameView,
  ServerGradedGameResult,
} from '../domain/learningGameEngine';
import type {
  HydratedWorldRealm,
  RealmProgressRecord,
} from '../domain/learningWorldEngine';
import type {
  ContentPipelineItemRecord,
  ContentSourceRecord,
  PipelineTransitionAction,
} from '../domain/contentPipelineEngine';
import type { FreshTodayFeedBundle } from '../domain/freshContentEngine';
import type { ZeroStartTargetLangCode } from '../domain/multiLanguageZeroStartEngine';
import type {
  FreshMiniStoryItem,
  FreshSentenceItem,
  InfiniteCefrLevel,
  InfiniteTargetLang,
} from '../domain/infiniteContentEngine';
import type { InspectedSentenceResult } from '../domain/sentenceInspectorEngine';
import type { LivePlatformShowcasePayload } from '../domain/liveShowcaseEngine';

async function prd90FetchJson<T>(
  path: string,
  options: { method?: 'GET' | 'POST' | 'PATCH' | 'DELETE'; body?: unknown } = {}
): Promise<T> {
  const method = options.method ?? 'GET';
  const isMutation = method !== 'GET';
  let headers: Record<string, string> = isMutation
    ? await buildCsrfHeaders({ 'Content-Type': 'application/json' })
    : {};
  headers = attachAuthBearerHeader(headers);

  const response = await fetchWithTimeout(
    resolveApiUrl(path),
    {
      method,
      credentials: getApiCredentialsMode(),
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    },
    12_000
  );

  const data = (await response.json().catch(() => ({}))) as { error?: string; code?: string } & T;
  if (!response.ok) {
    throw new Error(data.error || `Request failed (${response.status})`);
  }
  return data;
}

// ============================================================================
// 1. Learner Games API (PRD v9.0 Part 6)
// ============================================================================
export interface LearnerGameCatalogItem extends PublicLearningGameView {
  personalBest: {
    bestAccuracyPercent: number;
    bestStars: number;
    attempts: number;
    totalVerifiedXp: number;
  };
}

export interface LearnerGameCatalogResponse {
  ok: boolean;
  totalGames?: number;
  categoryCounts?: Record<string, number>;
  games: LearnerGameCatalogItem[];
  totalVerifiedGameXp: number;
  completedSessionsCount: number;
  dailyQuests: DailyQuestItem[];
  weeklyQuests?: DailyQuestItem[];
}

export async function fetchLearnerGameCatalog(): Promise<LearnerGameCatalogResponse> {
  return prd90FetchJson<LearnerGameCatalogResponse>('/api/v1/games');
}

export async function startLearnerGameSession(gameId: string): Promise<{
  ok: boolean;
  session: { id: string; gameId: string; realmId: string; startedAt: string };
  game: PublicLearningGameView;
}> {
  return prd90FetchJson(`/api/v1/games/${encodeURIComponent(gameId)}/sessions`, {
    method: 'POST',
    body: {},
  });
}

export async function submitLearnerGameById(
  gameId: string,
  sessionId: string | undefined,
  answers: GameAnswerSubmission[]
): Promise<{
  ok: boolean;
  sessionId?: string;
  result: ServerGradedGameResult;
  realmProgress: RealmProgressRecord;
  communicationDnaUpdated?: boolean;
}> {
  return prd90FetchJson(`/api/v1/games/${encodeURIComponent(gameId)}/submit`, {
    method: 'POST',
    body: { sessionId, answers },
  });
}

export async function submitLearnerGameSession(
  sessionId: string,
  answers: GameAnswerSubmission[]
): Promise<{
  ok: boolean;
  result: ServerGradedGameResult;
  realmProgress: RealmProgressRecord;
  communicationDnaUpdated?: boolean;
}> {
  return prd90FetchJson(`/api/v1/games/sessions/${encodeURIComponent(sessionId)}/submit`, {
    method: 'POST',
    body: { answers },
  });
}

// ============================================================================
// 2. Hybrid 3D Learning Universe API (PRD v9.0 Part 7)
// ============================================================================
export interface WorldUniverseStateResponse {
  ok: boolean;
  world: {
    realms: HydratedWorldRealm[];
    totalStarsEarned: number;
    maxStarsAvailable: number;
    totalMissionsCompleted: number;
    visitedRealmCount: number;
  };
}

export async function fetchWorldUniverseState(): Promise<WorldUniverseStateResponse> {
  return prd90FetchJson<WorldUniverseStateResponse>('/api/v1/world/state');
}

export async function markWorldRealmVisited(realmId: string): Promise<void> {
  await prd90FetchJson(`/api/v1/world/realms/${encodeURIComponent(realmId)}/visit`, {
    method: 'POST',
    body: {},
  }).catch(() => {});
}

// ============================================================================
// 3. Admin Games Management API (PRD v9.0 §14.5)
// ============================================================================
export async function fetchAdminManagedGames(): Promise<{
  ok: boolean;
  games: LearningGameDefinition[];
}> {
  return prd90FetchJson('/api/v1/admin/games');
}

export async function createAdminManagedGame(payload: unknown): Promise<{
  ok: boolean;
  game: LearningGameDefinition;
}> {
  return prd90FetchJson('/api/v1/admin/games', {
    method: 'POST',
    body: payload,
  });
}

export async function patchAdminManagedGame(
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
): Promise<{ ok: boolean; game: LearningGameDefinition }> {
  return prd90FetchJson(`/api/v1/admin/games/${encodeURIComponent(gameId)}`, {
    method: 'PATCH',
    body: patch,
  });
}

// ============================================================================
// 4. Admin Content Intelligence Pipeline API (PRD v9.0 Part 9 & §14.6)
// ============================================================================
export async function fetchAdminContentSources(): Promise<{
  ok: boolean;
  sources: ContentSourceRecord[];
}> {
  return prd90FetchJson('/api/v1/admin/content-pipeline/sources');
}

export async function createAdminContentSource(payload: {
  name: string;
  sourceType: ContentSourceRecord['sourceType'];
  sourceUrl: string;
  licenseName: string;
  attributionText: string;
  enabled?: boolean;
}): Promise<{ ok: boolean; source: ContentSourceRecord }> {
  return prd90FetchJson('/api/v1/admin/content-pipeline/sources', {
    method: 'POST',
    body: payload,
  });
}

export async function fetchAdminPipelineItems(): Promise<{
  ok: boolean;
  items: ContentPipelineItemRecord[];
}> {
  return prd90FetchJson('/api/v1/admin/content-pipeline/items');
}

export async function ingestAdminPipelineCandidate(payload: unknown): Promise<{
  ok: boolean;
  item: ContentPipelineItemRecord;
}> {
  return prd90FetchJson('/api/v1/admin/content-pipeline/ingest', {
    method: 'POST',
    body: payload,
  });
}

export async function transitionAdminPipelineItem(
  itemId: string,
  payload: {
    action: PipelineTransitionAction;
    notes?: string;
    scheduledPublishAt?: string;
  }
): Promise<{ ok: boolean; item: ContentPipelineItemRecord }> {
  return prd90FetchJson(
    `/api/v1/admin/content-pipeline/items/${encodeURIComponent(itemId)}/transition`,
    {
      method: 'POST',
      body: payload,
    }
  );
}

export interface PipelineRevisionView {
  id: string;
  itemId: string;
  version: number;
  action: string;
  actorEmail: string;
  notes: string;
  createdAt: string;
}

export async function fetchAdminPipelineRevisions(itemId: string): Promise<{
  ok: boolean;
  revisions: PipelineRevisionView[];
}> {
  return prd90FetchJson(
    `/api/v1/admin/content-pipeline/items/${encodeURIComponent(itemId)}/revisions`
  );
}

// ============================================================================
// 5. Live "Fresh Today" Content Feed & 1-Click Admin Daily Drop
// ============================================================================
export async function fetchFreshTodayFeed(params?: {
  targetLang?: ZeroStartTargetLangCode;
}): Promise<{ ok: boolean; feed: FreshTodayFeedBundle }> {
  const qs = params?.targetLang ? `?targetLang=${encodeURIComponent(params.targetLang)}` : '';
  return prd90FetchJson<{ ok: boolean; feed: FreshTodayFeedBundle }>(
    `/api/v1/content/fresh-today${qs}`
  );
}

export async function triggerAdminFreshDailyDrop(payload?: {
  targetLang?: ZeroStartTargetLangCode;
  cefrLevel?: 'A1' | 'A2' | 'B1' | 'B2';
}): Promise<{ ok: boolean; item: ContentPipelineItemRecord }> {
  return prd90FetchJson('/api/v1/admin/content-pipeline/generate-daily', {
    method: 'POST',
    body: payload ?? {},
  });
}

// ============================================================================
// 6. Infinite Auto-Updating Sentence & Story Engine (/api/v1/fresh/*)
// ============================================================================
export interface FreshSentencesResponse {
  ok: boolean;
  targetLang: InfiniteTargetLang;
  items: FreshSentenceItem[];
  seenCount: number;
  poolExhaustedWrapped: boolean;
  aiGeneratedCount: number;
  refreshedAt: string;
}

export async function fetchFreshSentences(params?: {
  targetLang?: InfiniteTargetLang;
  cefr?: InfiniteCefrLevel | 'ALL';
  count?: number;
  refresh?: boolean;
}): Promise<FreshSentencesResponse> {
  const qs = new URLSearchParams();
  if (params?.targetLang) qs.set('targetLang', params.targetLang);
  if (params?.cefr) qs.set('cefr', params.cefr);
  if (params?.count) qs.set('count', String(params.count));
  if (params?.refresh) qs.set('refresh', String(Date.now()));
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  return prd90FetchJson<FreshSentencesResponse>(`/api/v1/fresh/sentences${suffix}`);
}

export async function fetchFreshStory(params?: {
  targetLang?: InfiniteTargetLang;
  excludeHash?: string;
}): Promise<{ ok: boolean; story: FreshMiniStoryItem; refreshedAt: string }> {
  const qs = new URLSearchParams();
  if (params?.targetLang) qs.set('targetLang', params.targetLang);
  if (params?.excludeHash) qs.set('excludeHash', params.excludeHash);
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  return prd90FetchJson<{ ok: boolean; story: FreshMiniStoryItem; refreshedAt: string }>(
    `/api/v1/fresh/stories${suffix}`
  );
}

export async function markFreshContentSeen(contentHashes: string[]): Promise<{
  ok: boolean;
  seenCount: number;
}> {
  return prd90FetchJson('/api/v1/fresh/mark-seen', {
    method: 'POST',
    body: { contentHashes },
  });
}

// ============================================================================
// 7. Public Landing Sentence Inspector & Live Showcase Feed
// ============================================================================
export async function inspectPublicSentence(sentence: string): Promise<{
  ok: boolean;
  analysis: InspectedSentenceResult;
  correlationId?: string;
}> {
  const response = await fetchWithTimeout(
    resolveApiUrl('/api/v1/public/inspect-sentence'),
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sentence }),
    },
    5500
  );
  const data = (await response.json().catch(() => ({}))) as {
    ok?: boolean;
    analysis?: InspectedSentenceResult;
    correlationId?: string;
    error?: string;
  };
  if (!response.ok || !data.analysis) {
    throw new Error(data.error || `Inspection request failed (${response.status}).`);
  }
  return {
    ok: true,
    analysis: data.analysis,
    correlationId: data.correlationId,
  };
}

export async function fetchPublicLiveShowcase(): Promise<LivePlatformShowcasePayload> {
  const response = await fetchWithTimeout(
    resolveApiUrl('/api/v1/public/live-showcase'),
    {
      method: 'GET',
      headers: { Accept: 'application/json' },
    },
    5500
  );
  const data = (await response.json().catch(() => ({}))) as Partial<LivePlatformShowcasePayload> & {
    error?: string;
  };
  if (!response.ok || !data.ok || !data.verifiedCounts) {
    throw new Error(data.error || `Live showcase fetch failed (${response.status}).`);
  }
  return data as LivePlatformShowcasePayload;
}


