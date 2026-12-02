/**
 * Pure Domain Engine for PRD v9.0 Part 9 — Automatic Learning Content Intelligence Pipeline
 * - Approved source registry with SSRF-safe URL validation & mandatory licensing/provenance.
 * - Deterministic content validation, CEFR verification, answer-key checks, duplicate fingerprinting,
 *   safety screening, quality scoring, and human-in-the-loop review lifecycle.
 * - Never executes external code or deploys application binaries (PRD v9.0 §9.3 & §28).
 */

import type { GameCefrLevel, GameSkillCategory } from './learningGameEngine';
import { GAME_CEFR_LEVELS, GAME_SKILL_CATEGORIES } from './learningGameEngine';

export type ContentSourceType =
  | 'original'
  | 'public_domain'
  | 'licensed'
  | 'authorized_partner';

export type PipelineContentType =
  | 'lesson'
  | 'exercise'
  | 'vocabulary_pack'
  | 'reading_passage'
  | 'game_question_bank';

export type PipelineItemStatus =
  | 'pending_review'
  | 'approved'
  | 'rejected'
  | 'scheduled'
  | 'published'
  | 'paused'
  | 'rolled_back';

export type PipelineTransitionAction =
  | 'approve'
  | 'reject'
  | 'schedule'
  | 'publish'
  | 'pause'
  | 'rollback';

export interface ContentSourceRecord {
  id: string;
  name: string;
  sourceType: ContentSourceType;
  sourceUrl: string;
  licenseName: string;
  attributionText: string;
  enabled: boolean;
  lastCheckedAt: string | null;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface ContentPipelineExerciseItem {
  promptEn: string;
  acceptedAnswers: string[];
  explanationEn: string;
  explanationBn?: string;
}

export interface ContentPipelineBody {
  summaryEn: string;
  summaryBn?: string;
  passageEn?: string;
  keyVocabulary?: string[];
  exercises?: ContentPipelineExerciseItem[];
}

export interface ContentPipelineItemRecord {
  id: string;
  sourceId: string;
  titleEn: string;
  titleBn: string;
  skill: GameSkillCategory;
  cefrLevel: GameCefrLevel;
  contentType: PipelineContentType;
  body: ContentPipelineBody;
  fingerprintSha256: string;
  qualityScore: number;
  validationIssues: string[];
  licenseName: string;
  attributionText: string;
  sourceUrl: string;
  retrievedAt: string;
  status: PipelineItemStatus;
  version: number;
  scheduledPublishAt: string | null;
  publishedAt: string | null;
  reviewedBy: string | null;
  reviewNotes: string;
  createdAt: string;
  updatedAt: string;
}

const VALID_SOURCE_TYPES: readonly ContentSourceType[] = [
  'original',
  'public_domain',
  'licensed',
  'authorized_partner',
] as const;

const VALID_CONTENT_TYPES: readonly PipelineContentType[] = [
  'lesson',
  'exercise',
  'vocabulary_pack',
  'reading_passage',
  'game_question_bank',
] as const;

const UNSAFE_CONTENT_PATTERNS: readonly RegExp[] = [
  /<script\b/i,
  /javascript:/i,
  /\bon(?:click|load|error|mouseover)\s*=/i,
  /\b(hate speech|self-harm|suicide instructions|explicit pornography|terrorist manifesto)\b/i,
];

/**
 * Strict SSRF-safe URL validation for approved learning content sources.
 * Allows only public HTTPS URLs (or internal `https://linguaverse.ai/...` for original content).
 * Blocks loopback, RFC1918 private IPs, link-local cloud metadata (169.254.169.254), and non-HTTPS schemes.
 */
export function isSafeApprovedSourceUrl(rawUrl: string): { ok: boolean; reason?: string; normalized?: string } {
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 500) {
    return { ok: false, reason: 'Source URL must be between 1 and 500 characters.' };
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, reason: 'Source URL must be a valid absolute HTTPS URL.' };
  }
  if (parsed.protocol !== 'https:') {
    return { ok: false, reason: 'Only HTTPS URLs are permitted for content sources.' };
  }
  if (parsed.username || parsed.password) {
    return { ok: false, reason: 'Embedded URL credentials are not allowed.' };
  }

  const host = parsed.hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host === '::1' ||
    host === '[::1]' ||
    host === '0.0.0.0'
  ) {
    return { ok: false, reason: 'Loopback and internal hosts are strictly blocked.' };
  }

  // Block IPv4 private, loopback, and link-local metadata ranges (127.0.0.0/8, 10/8, 172.16/12, 192.168/16, 169.254/16)
  const ipv4Match = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const [a, b] = [Number(ipv4Match[1]), Number(ipv4Match[2])];
    if (
      a === 127 ||
      a === 10 ||
      a === 0 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168)
    ) {
      return { ok: false, reason: 'Private, loopback, and link-local IP addresses are strictly blocked.' };
    }
  }

  if (!host.includes('.')) {
    return { ok: false, reason: 'Source host must be a fully qualified public domain.' };
  }

  return { ok: true, normalized: parsed.toString() };
}

export function validateContentSourceInput(
  raw: unknown
):
  | {
      ok: true;
      data: {
        name: string;
        sourceType: ContentSourceType;
        sourceUrl: string;
        licenseName: string;
        attributionText: string;
        enabled: boolean;
      };
    }
  | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: 'Invalid content source payload.' };
  }
  const obj = raw as Record<string, unknown>;
  const name = typeof obj.name === 'string' ? obj.name.trim() : '';
  const sourceType = obj.sourceType as ContentSourceType;
  const sourceUrl = typeof obj.sourceUrl === 'string' ? obj.sourceUrl.trim() : '';
  const licenseName = typeof obj.licenseName === 'string' ? obj.licenseName.trim() : '';
  const attributionText = typeof obj.attributionText === 'string' ? obj.attributionText.trim() : '';

  if (name.length < 3 || name.length > 120) {
    return { ok: false, error: 'Source name must be 3 to 120 characters.' };
  }
  if (!VALID_SOURCE_TYPES.includes(sourceType)) {
    return { ok: false, error: 'Source type must be original, public_domain, licensed, or authorized_partner.' };
  }
  const urlCheck = isSafeApprovedSourceUrl(sourceUrl);
  if (!urlCheck.ok || !urlCheck.normalized) {
    return { ok: false, error: urlCheck.reason || 'Invalid source URL.' };
  }
  if (licenseName.length < 2 || licenseName.length > 120) {
    return { ok: false, error: 'Explicit license record is required (e.g., CC-BY-4.0, Public Domain, LINGUAVERSE Original).' };
  }
  if (attributionText.length < 5 || attributionText.length > 300) {
    return { ok: false, error: 'Attribution text is required (5 to 300 characters).' };
  }

  return {
    ok: true,
    data: {
      name,
      sourceType,
      sourceUrl: urlCheck.normalized,
      licenseName,
      attributionText,
      enabled: obj.enabled === undefined ? true : Boolean(obj.enabled),
    },
  };
}

/**
 * Deterministic normalized content fingerprint (sync FNV/SHA-like hex digest safe in browser, Node, and Workers).
 */
export function computeContentFingerprint(input: {
  titleEn: string;
  skill: string;
  cefrLevel: string;
  summaryEn: string;
  passageEn?: string;
}): string {
  const canonical = [
    input.titleEn,
    input.skill,
    input.cefrLevel,
    input.summaryEn,
    input.passageEn ?? '',
  ]
    .map((part) => part.trim().toLowerCase().replace(/\s+/g, ' '))
    .join('|');

  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < canonical.length; i += 1) {
    const ch = canonical.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch + ((h1 >>> 0) & 0xff);
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  const hex1 = (h1 >>> 0).toString(16).padStart(8, '0');
  const hex2 = (h2 >>> 0).toString(16).padStart(8, '0');
  return `fp_${hex1}${hex2}_${canonical.length.toString(16)}`;
}

export interface ValidatedContentCandidate {
  sourceId: string;
  titleEn: string;
  titleBn: string;
  skill: GameSkillCategory;
  cefrLevel: GameCefrLevel;
  contentType: PipelineContentType;
  body: ContentPipelineBody;
  fingerprintSha256: string;
  qualityScore: number;
  validationIssues: string[];
  recommendedStatus: 'pending_review' | 'rejected';
  requiresHumanReview: boolean;
}

/**
 * Validates, deduplicates, safety-screens, and scores an ingested learning content candidate (PRD v9.0 §9.2).
 */
export function validateAndScoreContentCandidate(
  raw: unknown,
  options: {
    source: ContentSourceRecord | null;
    existingFingerprints: ReadonlySet<string>;
  }
): { ok: true; candidate: ValidatedContentCandidate } | { ok: false; error: string } {
  if (!options.source || !options.source.enabled) {
    return { ok: false, error: 'An active, approved content source record is required before ingestion.' };
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: 'Invalid content candidate payload.' };
  }
  const obj = raw as Record<string, unknown>;
  const titleEn = typeof obj.titleEn === 'string' ? obj.titleEn.trim() : '';
  const titleBn = typeof obj.titleBn === 'string' ? obj.titleBn.trim() : '';
  const skill = obj.skill as GameSkillCategory;
  const cefrLevel = obj.cefrLevel as GameCefrLevel;
  const contentType = obj.contentType as PipelineContentType;

  if (titleEn.length < 4 || titleEn.length > 140) {
    return { ok: false, error: 'Content title (English) must be 4 to 140 characters.' };
  }
  if (!GAME_SKILL_CATEGORIES.includes(skill)) {
    return { ok: false, error: 'Valid learning skill category is required.' };
  }
  if (!GAME_CEFR_LEVELS.includes(cefrLevel)) {
    return { ok: false, error: 'Valid CEFR level (Pre-A1 to C2) is required.' };
  }
  if (!VALID_CONTENT_TYPES.includes(contentType)) {
    return { ok: false, error: 'Invalid content type.' };
  }

  const bodyObj = (obj.body && typeof obj.body === 'object' ? obj.body : {}) as Record<string, unknown>;
  const summaryEn = typeof bodyObj.summaryEn === 'string' ? bodyObj.summaryEn.trim() : '';
  const summaryBn = typeof bodyObj.summaryBn === 'string' ? bodyObj.summaryBn.trim() : '';
  const passageEn = typeof bodyObj.passageEn === 'string' ? bodyObj.passageEn.trim() : '';
  const keyVocabulary = Array.isArray(bodyObj.keyVocabulary)
    ? bodyObj.keyVocabulary.filter((w): w is string => typeof w === 'string' && w.trim().length > 0).map((w) => w.trim())
    : [];
  const rawExercises = Array.isArray(bodyObj.exercises) ? bodyObj.exercises : [];

  const exercises: ContentPipelineExerciseItem[] = rawExercises
    .filter((ex): ex is Record<string, unknown> => Boolean(ex && typeof ex === 'object'))
    .map((ex) => ({
      promptEn: typeof ex.promptEn === 'string' ? ex.promptEn.trim() : '',
      acceptedAnswers: Array.isArray(ex.acceptedAnswers)
        ? ex.acceptedAnswers.filter((a): a is string => typeof a === 'string' && a.trim().length > 0).map((a) => a.trim())
        : [],
      explanationEn: typeof ex.explanationEn === 'string' ? ex.explanationEn.trim() : '',
      explanationBn: typeof ex.explanationBn === 'string' ? ex.explanationBn.trim() : undefined,
    }));

  const validationIssues: string[] = [];
  let qualityScore = 100;

  if (summaryEn.length < 15) {
    validationIssues.push('Summary (English) is too brief (minimum 15 characters).');
    qualityScore -= 25;
  }
  if (!summaryBn && !titleBn) {
    validationIssues.push('Bangla localization metadata missing (recommended for bilingual support).');
    qualityScore -= 10;
  }

  // Answer-key validation for exercise/game content
  if (contentType === 'exercise' || contentType === 'game_question_bank') {
    if (exercises.length === 0) {
      validationIssues.push('Exercise/game content must include at least one question with an answer key.');
      qualityScore -= 40;
    } else {
      exercises.forEach((ex, idx) => {
        if (!ex.promptEn || ex.acceptedAnswers.length === 0 || !ex.explanationEn) {
          validationIssues.push(`Exercise #${idx + 1} is missing prompt, answer key, or explanation.`);
          qualityScore -= 20;
        }
      });
    }
  }

  if (contentType === 'reading_passage' && passageEn.length < 60) {
    validationIssues.push('Reading passage must contain at least 60 characters of graded text.');
    qualityScore -= 30;
  }

  // Safety screening across all text fields
  const combinedText = [
    titleEn,
    titleBn,
    summaryEn,
    summaryBn,
    passageEn,
    ...keyVocabulary,
    ...exercises.flatMap((e) => [e.promptEn, e.explanationEn, ...e.acceptedAnswers]),
  ].join('\n');

  let unsafeDetected = false;
  for (const pat of UNSAFE_CONTENT_PATTERNS) {
    if (pat.test(combinedText)) {
      unsafeDetected = true;
      validationIssues.push('Safety check failed: unsafe markup or prohibited phrase detected.');
      qualityScore = 0;
      break;
    }
  }

  // Duplicate detection
  const fingerprintSha256 = computeContentFingerprint({
    titleEn,
    skill,
    cefrLevel,
    summaryEn,
    passageEn,
  });
  let duplicateDetected = false;
  if (options.existingFingerprints.has(fingerprintSha256)) {
    duplicateDetected = true;
    validationIssues.push('Duplicate content fingerprint matches an existing pipeline record.');
    qualityScore = Math.min(qualityScore, 20);
  }

  qualityScore = Math.max(0, Math.min(100, qualityScore));
  const recommendedStatus: 'pending_review' | 'rejected' =
    unsafeDetected || duplicateDetected || qualityScore < 40 ? 'rejected' : 'pending_review';

  return {
    ok: true,
    candidate: {
      sourceId: options.source.id,
      titleEn,
      titleBn: titleBn || titleEn,
      skill,
      cefrLevel,
      contentType,
      body: {
        summaryEn,
        summaryBn: summaryBn || undefined,
        passageEn: passageEn || undefined,
        keyVocabulary,
        exercises,
      },
      fingerprintSha256,
      qualityScore,
      validationIssues,
      recommendedStatus,
      requiresHumanReview: true, // PRD v9.0 §9.3: human approval required before live publishing
    },
  };
}

export function resolvePipelineStatusTransition(
  currentStatus: PipelineItemStatus,
  action: PipelineTransitionAction
): { ok: true; nextStatus: PipelineItemStatus } | { ok: false; error: string } {
  const map: Record<PipelineTransitionAction, { allowedFrom: PipelineItemStatus[]; next: PipelineItemStatus }> = {
    approve: { allowedFrom: ['pending_review', 'paused', 'rolled_back'], next: 'approved' },
    reject: { allowedFrom: ['pending_review', 'approved', 'scheduled', 'paused'], next: 'rejected' },
    schedule: { allowedFrom: ['approved', 'paused'], next: 'scheduled' },
    publish: { allowedFrom: ['approved', 'scheduled', 'paused'], next: 'published' },
    pause: { allowedFrom: ['published', 'scheduled'], next: 'paused' },
    rollback: { allowedFrom: ['published', 'paused', 'scheduled'], next: 'rolled_back' },
  };
  const rule = map[action];
  if (!rule) {
    return { ok: false, error: 'Unsupported content pipeline transition action.' };
  }
  if (!rule.allowedFrom.includes(currentStatus)) {
    return {
      ok: false,
      error: `Cannot perform "${action}" when content item status is "${currentStatus}".`,
    };
  }
  return { ok: true, nextStatus: rule.next };
}

export const DEFAULT_APPROVED_CONTENT_SOURCES: readonly Omit<
  ContentSourceRecord,
  'createdAt' | 'updatedAt'
>[] = [
  {
    id: 'src_lv_original_curriculum',
    name: 'LINGUAVERSE AI Original Editorial Studio',
    sourceType: 'original',
    sourceUrl: 'https://linguaverse.ai/editorial-curriculum',
    licenseName: 'LINGUAVERSE Proprietary Original Content',
    attributionText: 'Authored in-house by the LINGUAVERSE AI Pedagogy Team.',
    enabled: true,
    lastCheckedAt: null,
    createdBy: 'system',
  },
  {
    id: 'src_open_cefr_public_domain',
    name: 'Public Domain Graded Reading Classics (Project Gutenberg)',
    sourceType: 'public_domain',
    sourceUrl: 'https://www.gutenberg.org/',
    licenseName: 'Public Domain (US/Global Expired Copyright)',
    attributionText: 'Adapted from verified public-domain works via Project Gutenberg.',
    enabled: true,
    lastCheckedAt: null,
    createdBy: 'system',
  },
];
