import type { GameCefrLevel, LearningGameDefinition } from './learningGameEngine';

export type EnterpriseConfigSection =
  | 'liveops'
  | 'bilingual_dialogues'
  | 'acoustic_ops'
  | 'srs_vault'
  | 'trust_safety'
  | 'cefr_prereqs';

export interface LiveOpsGamificationConfig {
  xpMultiplier: number; // 0.5 - 3.0
  streakFreezeEnabled: boolean;
  maxStreakFreezesPerMonth: number; // 1 - 10
  dailyQuestTargetSessions: number; // 1 - 10
  weeklyQuestTargetXp: number; // 50 - 2000
  scheduledEventTitle: string;
  scheduledEventStatus: 'inactive' | 'scheduled' | 'live';
  scheduledEventEndsAt: string | null;
  updatedAt: string;
}

export interface BilingualDialogueTurn {
  id: string;
  speaker: string;
  textEn: string;
  textBn: string;
  grammarTipEn: string;
  grammarTipBn: string;
}

export interface BilingualDialogueRecord {
  id: string;
  titleEn: string;
  titleBn: string;
  cefrLevel: GameCefrLevel;
  targetLocale: 'bn' | 'hi' | 'ur' | 'es';
  situationEn: string;
  culturalNoteEn: string;
  culturalNoteBn: string;
  grammarPopupTitleEn: string;
  grammarPopupEn: string;
  grammarPopupBn: string;
  status: 'draft' | 'published';
  turns: BilingualDialogueTurn[];
  updatedAt: string;
  updatedBy: string;
}

export interface PronunciationFlagItem {
  id: string;
  learnerUserId: string;
  phrase: string;
  reportedAccent: string;
  reason: string;
  status: 'open' | 'upheld_accent_fair' | 'confirmed_issue';
  reviewerNote?: string;
  createdAt: string;
  reviewedAt?: string;
}

export interface AcousticOpsConfig {
  intelligibilityThresholdPercent: number; // 50 - 95
  accentFairnessMode: 'south_asian_inclusive' | 'global_standard';
  allowNonNativeProsodyVariance: boolean;
  sttTimeoutMs: number; // 3000 - 30000
  maxAudioSeconds: number; // 15 - 120
  falseFlags: PronunciationFlagItem[];
  updatedAt: string;
}

export interface SrsPhraseItem {
  id: string;
  phraseEn: string;
  glossBn: string;
  ipa: string;
  contextSentenceEn: string;
  audioClipUrl: string;
  cefrLevel: GameCefrLevel;
}

export interface SrsCollocationDeck {
  id: string;
  titleEn: string;
  titleBn: string;
  cefrLevel: GameCefrLevel;
  category: string;
  items: SrsPhraseItem[];
  updatedAt: string;
}

export interface SrsVaultConfig {
  intervalMultiplier: number; // 0.5 - 2.5
  requireActiveProductionForMastery: boolean;
  delayedRecallHours: number; // 6 - 168
  decks: SrsCollocationDeck[];
  updatedAt: string;
}

export interface TrustSafetyPolicyConfig {
  communityDirectMessagingEnabled: false; // Hard-locked false per PRD v9.0 safety law
  bannedWords: string[];
  postsPerHourLimit: number; // 1 - 60
  turnstileRequiredOnAuth: boolean;
  turnstileRequiredOnCommunity: boolean;
  autoHideReportThreshold: number; // 1 - 10
  updatedAt: string;
}

export interface CefrPrereqEntry {
  itemId: string;
  cefrLevel: GameCefrLevel;
  prerequisiteIds: string[];
  lockedUntilPrereqPassed: boolean;
}

export interface PromptVersionRecord {
  id: string;
  promptKey: string;
  version: string;
  systemPrompt: string;
  modelTarget: string;
  notes: string;
  isActive: boolean;
  createdAt: string;
  createdBy: string;
}

export interface AdminEnterpriseConfigBundle {
  liveops: LiveOpsGamificationConfig;
  bilingual_dialogues: BilingualDialogueRecord[];
  acoustic_ops: AcousticOpsConfig;
  srs_vault: SrsVaultConfig;
  trust_safety: TrustSafetyPolicyConfig;
  cefr_prereqs: CefrPrereqEntry[];
}

export interface AdminEnterpriseHudTelemetry {
  generatedAt: string;
  learnersByCefr: Array<{ level: GameCefrLevel; count: number }>;
  mistakeHotspots: Array<{ category: string; count: number }>;
  gameFunnel: {
    totalGamesPublished: number;
    sessionsStarted: number;
    sessionsCompleted: number;
    sessionsPassed: number;
    completionRatePercent: number;
    passRatePercent: number;
  };
  aiHealth: {
    geminiConfigured: boolean;
    totalAiEvents: number;
    avgLatencyMs: number;
    errorRatePercent: number;
    sttEventsCount: number;
    avgSttLatencyMs: number;
  };
  safetyCounters: {
    openModerationReports: number;
    suspendedUsers: number;
    activePromptVersions: number;
  };
}

export const ENTERPRISE_SETTING_KEYS: Record<EnterpriseConfigSection, string> = {
  liveops: 'enterprise_liveops_v1',
  bilingual_dialogues: 'enterprise_bilingual_dialogues_v1',
  acoustic_ops: 'enterprise_acoustic_ops_v1',
  srs_vault: 'enterprise_srs_vault_v1',
  trust_safety: 'enterprise_trust_safety_v1',
  cefr_prereqs: 'enterprise_cefr_prereqs_v1',
};

const VALID_CEFR_SET = new Set<GameCefrLevel>(['Pre-A1', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2']);

export function createDefaultLiveOpsConfig(nowIso = new Date().toISOString()): LiveOpsGamificationConfig {
  return {
    xpMultiplier: 1.0,
    streakFreezeEnabled: true,
    maxStreakFreezesPerMonth: 3,
    dailyQuestTargetSessions: 2,
    weeklyQuestTargetXp: 300,
    scheduledEventTitle: 'Weekend Fluency Sprint',
    scheduledEventStatus: 'inactive',
    scheduledEventEndsAt: null,
    updatedAt: nowIso,
  };
}

export function createDefaultBilingualDialogues(
  nowIso = new Date().toISOString()
): BilingualDialogueRecord[] {
  return [
    {
      id: 'dlg_dhaka_standup_b1',
      titleEn: 'Client Project Delay Update',
      titleBn: 'ক্লায়েন্ট প্রজেক্ট বিলম্ব আপডেট',
      cefrLevel: 'B1',
      targetLocale: 'bn',
      situationEn: 'Explaining a realistic timeline shift politely during a remote team standup.',
      culturalNoteEn:
        'In global remote teams, stating the concrete new date immediately builds more trust than over-apologizing.',
      culturalNoteBn:
        'গ্লোবাল রিমোট টিমে অতিরিক্ত ক্ষমা চাওয়ার চেয়ে স্পষ্ট নতুন তারিখ এবং সমাধান জানানো বেশি বিশ্বাস তৈরি করে।',
      grammarPopupTitleEn: 'Present Perfect vs. Past Simple for Updates',
      grammarPopupEn:
        'Use Present Perfect ("We have completed the API audit") for status relevant right now, and Past Simple ("We finished it yesterday") when naming a past time.',
      grammarPopupBn:
        'বর্তমানের সাথে যুক্ত কাজের অগ্রগতি বোঝাতে Present Perfect ("We have completed...") এবং নির্দিষ্ট অতীত সময় থাকলে Past Simple ব্যবহার করুন।',
      status: 'published',
      turns: [
        {
          id: 'turn_1',
          speaker: 'Manager',
          textEn: 'Could you give us a quick update on the checkout release?',
          textBn: 'চেকআউট রিলিজ সম্পর্কে একটি সংক্ষিপ্ত আপডেট দেবেন?',
          grammarTipEn: '"Could you..." softens a direct workplace request.',
          grammarTipBn: '"Could you..." কর্মক্ষেত্রে ভদ্রভাবে অনুরোধ করতে ব্যবহৃত হয়।',
        },
        {
          id: 'turn_2',
          speaker: 'Learner',
          textEn: 'We have finished the core integration, and we need until Thursday for final QA.',
          textBn: 'আমরা মূল ইন্টিগ্রেশন শেষ করেছি এবং চূড়ান্ত QA-এর জন্য বৃহস্পতিবার পর্যন্ত সময় প্রয়োজন।',
          grammarTipEn: 'Avoid "We have finished it yesterday" — drop time markers with Present Perfect.',
          grammarTipBn: 'Present Perfect-এর সাথে "yesterday" বসাবেন না।',
        },
      ],
      updatedAt: nowIso,
      updatedBy: 'system@linguaverse.ai',
    },
  ];
}

export function createDefaultAcousticOpsConfig(nowIso = new Date().toISOString()): AcousticOpsConfig {
  return {
    intelligibilityThresholdPercent: 72,
    accentFairnessMode: 'south_asian_inclusive',
    allowNonNativeProsodyVariance: true,
    sttTimeoutMs: 12000,
    maxAudioSeconds: 90,
    falseFlags: [],
    updatedAt: nowIso,
  };
}

export function createDefaultSrsVaultConfig(nowIso = new Date().toISOString()): SrsVaultConfig {
  return {
    intervalMultiplier: 1.0,
    requireActiveProductionForMastery: true,
    delayedRecallHours: 24,
    decks: [
      {
        id: 'deck_high_freq_workplace_b1',
        titleEn: 'High-Frequency Workplace Collocations',
        titleBn: 'কর্মক্ষেত্রের বহুল ব্যবহৃত কলোকেশন',
        cefrLevel: 'B1',
        category: 'Collocation',
        items: [
          {
            id: 'srs_item_1',
            phraseEn: 'meet a deadline',
            glossBn: 'নির্ধারিত সময়ের মধ্যে কাজ শেষ করা',
            ipa: '/miːt ə ˈdɛdlaɪn/',
            contextSentenceEn: 'Our engineering squad stayed focused to meet the Friday deadline.',
            audioClipUrl: '',
            cefrLevel: 'B1',
          },
          {
            id: 'srs_item_2',
            phraseEn: 'take responsibility for',
            glossBn: 'কোনো কাজের দায়িত্ব নেওয়া',
            ipa: '/teɪk rɪˌspɒnsəˈbɪləti fɔːr/',
            contextSentenceEn: 'She offered to take responsibility for the onboarding checklist.',
            audioClipUrl: '',
            cefrLevel: 'B1',
          },
        ],
        updatedAt: nowIso,
      },
    ],
    updatedAt: nowIso,
  };
}

export function createDefaultTrustSafetyPolicy(
  nowIso = new Date().toISOString()
): TrustSafetyPolicyConfig {
  return {
    communityDirectMessagingEnabled: false,
    bannedWords: ['scam', 'phishing', 'spamlink'],
    postsPerHourLimit: 12,
    turnstileRequiredOnAuth: true,
    turnstileRequiredOnCommunity: true,
    autoHideReportThreshold: 3,
    updatedAt: nowIso,
  };
}

export function createDefaultEnterpriseConfigBundle(
  nowIso = new Date().toISOString()
): AdminEnterpriseConfigBundle {
  return {
    liveops: createDefaultLiveOpsConfig(nowIso),
    bilingual_dialogues: createDefaultBilingualDialogues(nowIso),
    acoustic_ops: createDefaultAcousticOpsConfig(nowIso),
    srs_vault: createDefaultSrsVaultConfig(nowIso),
    trust_safety: createDefaultTrustSafetyPolicy(nowIso),
    cefr_prereqs: [],
  };
}

function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, num));
}

export function sanitizeLiveOpsConfig(
  input: unknown,
  nowIso = new Date().toISOString()
): LiveOpsGamificationConfig {
  const raw = (input ?? {}) as Partial<LiveOpsGamificationConfig>;
  const defaults = createDefaultLiveOpsConfig(nowIso);
  const status =
    raw.scheduledEventStatus === 'live' || raw.scheduledEventStatus === 'scheduled'
      ? raw.scheduledEventStatus
      : 'inactive';
  return {
    xpMultiplier: Number(clampNumber(raw.xpMultiplier, 0.5, 3.0, defaults.xpMultiplier).toFixed(2)),
    streakFreezeEnabled:
      typeof raw.streakFreezeEnabled === 'boolean'
        ? raw.streakFreezeEnabled
        : defaults.streakFreezeEnabled,
    maxStreakFreezesPerMonth: Math.round(
      clampNumber(raw.maxStreakFreezesPerMonth, 1, 10, defaults.maxStreakFreezesPerMonth)
    ),
    dailyQuestTargetSessions: Math.round(
      clampNumber(raw.dailyQuestTargetSessions, 1, 10, defaults.dailyQuestTargetSessions)
    ),
    weeklyQuestTargetXp: Math.round(
      clampNumber(raw.weeklyQuestTargetXp, 50, 2000, defaults.weeklyQuestTargetXp)
    ),
    scheduledEventTitle: String(raw.scheduledEventTitle ?? defaults.scheduledEventTitle)
      .trim()
      .slice(0, 120),
    scheduledEventStatus: status,
    scheduledEventEndsAt:
      typeof raw.scheduledEventEndsAt === 'string' && raw.scheduledEventEndsAt.trim()
        ? raw.scheduledEventEndsAt.trim().slice(0, 40)
        : null,
    updatedAt: nowIso,
  };
}

export function sanitizeBilingualDialogues(
  input: unknown,
  actorEmail: string,
  nowIso = new Date().toISOString()
): BilingualDialogueRecord[] {
  if (!Array.isArray(input)) return createDefaultBilingualDialogues(nowIso);
  return input.slice(0, 40).map((item, idx) => {
    const raw = (item ?? {}) as Partial<BilingualDialogueRecord>;
    const cefr = VALID_CEFR_SET.has(raw.cefrLevel as GameCefrLevel)
      ? (raw.cefrLevel as GameCefrLevel)
      : 'B1';
    const locale =
      raw.targetLocale === 'hi' || raw.targetLocale === 'ur' || raw.targetLocale === 'es'
        ? raw.targetLocale
        : 'bn';
    const rawTurns = Array.isArray(raw.turns) ? raw.turns : [];
    const turns: BilingualDialogueTurn[] = rawTurns.slice(0, 12).map((t, tIdx) => ({
      id: String(t?.id || `turn_${tIdx + 1}`).slice(0, 48),
      speaker: String(t?.speaker || 'Speaker').trim().slice(0, 40),
      textEn: String(t?.textEn || '').trim().slice(0, 320),
      textBn: String(t?.textBn || '').trim().slice(0, 320),
      grammarTipEn: String(t?.grammarTipEn || '').trim().slice(0, 240),
      grammarTipBn: String(t?.grammarTipBn || '').trim().slice(0, 240),
    }));
    return {
      id: String(raw.id || `dlg_${Date.now()}_${idx}`).slice(0, 64),
      titleEn: String(raw.titleEn || 'Untitled Dialogue').trim().slice(0, 120),
      titleBn: String(raw.titleBn || raw.titleEn || 'সংলাপ').trim().slice(0, 120),
      cefrLevel: cefr,
      targetLocale: locale,
      situationEn: String(raw.situationEn || '').trim().slice(0, 320),
      culturalNoteEn: String(raw.culturalNoteEn || '').trim().slice(0, 400),
      culturalNoteBn: String(raw.culturalNoteBn || '').trim().slice(0, 400),
      grammarPopupTitleEn: String(raw.grammarPopupTitleEn || 'Grammar Note').trim().slice(0, 120),
      grammarPopupEn: String(raw.grammarPopupEn || '').trim().slice(0, 500),
      grammarPopupBn: String(raw.grammarPopupBn || '').trim().slice(0, 500),
      status: raw.status === 'draft' ? 'draft' : 'published',
      turns,
      updatedAt: nowIso,
      updatedBy: actorEmail,
    };
  });
}

export function sanitizeAcousticOpsConfig(
  input: unknown,
  nowIso = new Date().toISOString()
): AcousticOpsConfig {
  const raw = (input ?? {}) as Partial<AcousticOpsConfig>;
  const defaults = createDefaultAcousticOpsConfig(nowIso);
  const falseFlags: PronunciationFlagItem[] = Array.isArray(raw.falseFlags)
    ? raw.falseFlags.slice(0, 100).map((f, idx) => ({
        id: String(f?.id || `pflag_${idx}`).slice(0, 64),
        learnerUserId: String(f?.learnerUserId || 'unknown').slice(0, 64),
        phrase: String(f?.phrase || '').trim().slice(0, 200),
        reportedAccent: String(f?.reportedAccent || 'South Asian / Bangla-English')
          .trim()
          .slice(0, 80),
        reason: String(f?.reason || '').trim().slice(0, 300),
        status:
          f?.status === 'upheld_accent_fair' || f?.status === 'confirmed_issue'
            ? f.status
            : 'open',
        reviewerNote: typeof f?.reviewerNote === 'string' ? f.reviewerNote.trim().slice(0, 240) : undefined,
        createdAt: String(f?.createdAt || nowIso),
        reviewedAt: typeof f?.reviewedAt === 'string' ? f.reviewedAt : undefined,
      }))
    : defaults.falseFlags;

  return {
    intelligibilityThresholdPercent: Math.round(
      clampNumber(
        raw.intelligibilityThresholdPercent,
        50,
        95,
        defaults.intelligibilityThresholdPercent
      )
    ),
    accentFairnessMode:
      raw.accentFairnessMode === 'global_standard' ? 'global_standard' : 'south_asian_inclusive',
    allowNonNativeProsodyVariance:
      typeof raw.allowNonNativeProsodyVariance === 'boolean'
        ? raw.allowNonNativeProsodyVariance
        : defaults.allowNonNativeProsodyVariance,
    sttTimeoutMs: Math.round(clampNumber(raw.sttTimeoutMs, 3000, 30000, defaults.sttTimeoutMs)),
    maxAudioSeconds: Math.round(
      clampNumber(raw.maxAudioSeconds, 15, 120, defaults.maxAudioSeconds)
    ),
    falseFlags,
    updatedAt: nowIso,
  };
}

export function sanitizeSrsVaultConfig(
  input: unknown,
  nowIso = new Date().toISOString()
): SrsVaultConfig {
  const raw = (input ?? {}) as Partial<SrsVaultConfig>;
  const defaults = createDefaultSrsVaultConfig(nowIso);
  const decks: SrsCollocationDeck[] = Array.isArray(raw.decks)
    ? raw.decks.slice(0, 30).map((d, dIdx) => ({
        id: String(d?.id || `deck_${Date.now()}_${dIdx}`).slice(0, 64),
        titleEn: String(d?.titleEn || 'Collocation Deck').trim().slice(0, 120),
        titleBn: String(d?.titleBn || d?.titleEn || 'কলোকেশন ডেক').trim().slice(0, 120),
        cefrLevel: VALID_CEFR_SET.has(d?.cefrLevel as GameCefrLevel)
          ? (d.cefrLevel as GameCefrLevel)
          : 'B1',
        category: String(d?.category || 'Collocation').trim().slice(0, 60),
        items: Array.isArray(d?.items)
          ? d.items.slice(0, 60).map((it, iIdx) => {
              const safeUrl = String(it?.audioClipUrl || '').trim();
              const validAudioUrl =
                safeUrl === '' || /^https:\/\//i.test(safeUrl) ? safeUrl.slice(0, 320) : '';
              return {
                id: String(it?.id || `srs_${dIdx}_${iIdx}`).slice(0, 64),
                phraseEn: String(it?.phraseEn || '').trim().slice(0, 120),
                glossBn: String(it?.glossBn || '').trim().slice(0, 160),
                ipa: String(it?.ipa || '').trim().slice(0, 80),
                contextSentenceEn: String(it?.contextSentenceEn || '').trim().slice(0, 260),
                audioClipUrl: validAudioUrl,
                cefrLevel: VALID_CEFR_SET.has(it?.cefrLevel as GameCefrLevel)
                  ? (it.cefrLevel as GameCefrLevel)
                  : 'B1',
              };
            })
          : [],
        updatedAt: nowIso,
      }))
    : defaults.decks;

  return {
    intervalMultiplier: Number(
      clampNumber(raw.intervalMultiplier, 0.5, 2.5, defaults.intervalMultiplier).toFixed(2)
    ),
    requireActiveProductionForMastery:
      typeof raw.requireActiveProductionForMastery === 'boolean'
        ? raw.requireActiveProductionForMastery
        : defaults.requireActiveProductionForMastery,
    delayedRecallHours: Math.round(
      clampNumber(raw.delayedRecallHours, 6, 168, defaults.delayedRecallHours)
    ),
    decks,
    updatedAt: nowIso,
  };
}

export function sanitizeTrustSafetyPolicy(
  input: unknown,
  nowIso = new Date().toISOString()
): TrustSafetyPolicyConfig {
  const raw = (input ?? {}) as Partial<TrustSafetyPolicyConfig>;
  const defaults = createDefaultTrustSafetyPolicy(nowIso);
  const bannedWords = Array.isArray(raw.bannedWords)
    ? Array.from(
        new Set(
          raw.bannedWords
            .map((w) => String(w || '').trim().toLowerCase().slice(0, 48))
            .filter(Boolean)
        )
      ).slice(0, 200)
    : defaults.bannedWords;

  return {
    // Hard-locked false per PRD v9.0 HelloTalk Fix (zero unmoderated DMs)
    communityDirectMessagingEnabled: false,
    bannedWords,
    postsPerHourLimit: Math.round(
      clampNumber(raw.postsPerHourLimit, 1, 60, defaults.postsPerHourLimit)
    ),
    turnstileRequiredOnAuth:
      typeof raw.turnstileRequiredOnAuth === 'boolean'
        ? raw.turnstileRequiredOnAuth
        : defaults.turnstileRequiredOnAuth,
    turnstileRequiredOnCommunity:
      typeof raw.turnstileRequiredOnCommunity === 'boolean'
        ? raw.turnstileRequiredOnCommunity
        : defaults.turnstileRequiredOnCommunity,
    autoHideReportThreshold: Math.round(
      clampNumber(raw.autoHideReportThreshold, 1, 10, defaults.autoHideReportThreshold)
    ),
    updatedAt: nowIso,
  };
}

export function sanitizeCefrPrereqs(input: unknown): CefrPrereqEntry[] {
  if (!Array.isArray(input)) return [];
  return input.slice(0, 200).map((entry) => {
    const raw = (entry ?? {}) as Partial<CefrPrereqEntry>;
    return {
      itemId: String(raw.itemId || '').trim().slice(0, 80),
      cefrLevel: VALID_CEFR_SET.has(raw.cefrLevel as GameCefrLevel)
        ? (raw.cefrLevel as GameCefrLevel)
        : 'A2',
      prerequisiteIds: Array.isArray(raw.prerequisiteIds)
        ? raw.prerequisiteIds.map((p) => String(p || '').trim().slice(0, 80)).filter(Boolean).slice(0, 8)
        : [],
      lockedUntilPrereqPassed: Boolean(raw.lockedUntilPrereqPassed),
    };
  }).filter((e) => e.itemId.length > 0);
}

export function buildClonedLearningGame(
  source: LearningGameDefinition,
  newId: string,
  suffix = 'Copy'
): LearningGameDefinition {
  const safeSuffix = suffix.trim().slice(0, 24) || 'Copy';
  const slugBase = `${source.slug}-${safeSuffix.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
  return {
    ...source,
    id: newId,
    slug: `${slugBase}-${newId.slice(-5)}`,
    titleEn: `${source.titleEn} (${safeSuffix})`,
    titleBn: `${source.titleBn} (${safeSuffix})`,
    questionSource: 'admin_managed',
    publishedStatus: 'draft',
    version: 1,
    questions: source.questions.map((q, idx) => ({
      ...q,
      id: `${newId}_q${idx + 1}`,
      options: q.options ? [...q.options] : undefined,
      acceptedAnswers: [...q.acceptedAnswers],
    })),
  };
}
