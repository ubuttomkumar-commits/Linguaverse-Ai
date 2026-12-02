/**
 * Pure Domain Engine for PRD v9.0 Part 7 — Hybrid 3D Learning Universe
 * - Defines all 8 planned realms connected directly to live lessons, games, and labs.
 * - Provides deterministic progress hydration and low-end / reduced-motion fallback detection.
 * - 3D NEVER blocks access to core learning activities.
 */

import type { GameRealmId, GameSkillCategory } from './learningGameEngine';

export interface WorldRealmDefinition {
  id: GameRealmId;
  order: number;
  nameEn: string;
  nameBn: string;
  taglineEn: string;
  taglineBn: string;
  focusSkill: GameSkillCategory;
  cefrSpan: string;
  primaryColorHex: string;
  accentColorHex: string;
  landmarkType:
    | 'lighthouse'
    | 'viaduct'
    | 'acoustic_grove'
    | 'plaza_towers'
    | 'summit_beacon'
    | 'orbital_observatory'
    | 'story_pavilion'
    | 'citadel_castle';
  /** 3D spatial anchor coordinates (meters in world space) */
  position3D: { x: number; y: number; z: number };
  /** 2D / 2.5D fallback map percentage coordinates (0-100) */
  position2D: { xPct: number; yPct: number };
  /** Connected neighbor realm IDs for glowing sky-bridges */
  connectedTo: GameRealmId[];
  primaryGameRoute: string;
  primaryCoreRoute: string;
  primaryCoreLabelEn: string;
  primaryCoreLabelBn: string;
}

export interface RealmProgressRecord {
  realmId: GameRealmId;
  missionsCompleted: number;
  bestAccuracyPercent: number;
  starsEarned: number;
  unlocked: boolean;
  lastVisitedAt: string | null;
}

export interface HydratedWorldRealm extends WorldRealmDefinition {
  progress: RealmProgressRecord;
}

export type WorldRenderMode = '3d_interactive' | '2d_accessible';

export const LEARNING_WORLD_REALMS: readonly WorldRealmDefinition[] = [
  {
    id: 'word_island',
    order: 1,
    nameEn: 'Word Island',
    nameBn: 'ওয়ার্ড আইল্যান্ড',
    taglineEn: 'Vocabulary exploration, high-frequency collocations, and word collection.',
    taglineBn: 'ভোকাবুলারি অন্বেষণ, প্রাকৃতিক কলোকেশন এবং শব্দ সংগ্রহ।',
    focusSkill: 'vocabulary',
    cefrSpan: 'A1 – B2',
    primaryColorHex: '#0EA5E9',
    accentColorHex: '#38BDF8',
    landmarkType: 'lighthouse',
    position3D: { x: -16, y: 0.4, z: 10 },
    position2D: { xPct: 14, yPct: 72 },
    connectedTo: ['grammar_kingdom', 'listening_forest'],
    primaryGameRoute: '/app/games?realm=word_island',
    primaryCoreRoute: '/app/vocabulary',
    primaryCoreLabelEn: 'Open Vocabulary SRS',
    primaryCoreLabelBn: 'ভোকাবুলারি নোটবুক খুলুন',
  },
  {
    id: 'grammar_kingdom',
    order: 2,
    nameEn: 'Grammar Kingdom',
    nameBn: 'গ্রামার কিংডম',
    taglineEn: 'Interactive grammar missions, tense mastery, and L1 error hunting.',
    taglineBn: 'ইন্টারেক্টিভ গ্রামার মিশন, টেন্স চর্চা এবং ভুল সংশোধন।',
    focusSkill: 'grammar',
    cefrSpan: 'A1 – B2',
    primaryColorHex: '#6366F1',
    accentColorHex: '#818CF8',
    landmarkType: 'viaduct',
    position3D: { x: -10, y: 1.2, z: -6 },
    position2D: { xPct: 26, yPct: 36 },
    connectedTo: ['word_island', 'sentence_city', 'knowledge_castle'],
    primaryGameRoute: '/app/games?realm=grammar_kingdom',
    primaryCoreRoute: '/app/learn',
    primaryCoreLabelEn: 'Open CEFR Academy',
    primaryCoreLabelBn: 'CEFR একাডেমি খুলুন',
  },
  {
    id: 'listening_forest',
    order: 3,
    nameEn: 'Listening Forest',
    nameBn: 'লিসেনিং ফরেস্ট',
    taglineEn: 'Audio-based discovery, chunk shadowing, and real-life listening missions.',
    taglineBn: 'অডিও-ভিত্তিক অনুশীলন, শ্যাডোয়িং এবং লিসেনিং মিশন।',
    focusSkill: 'listening',
    cefrSpan: 'A1 – B2',
    primaryColorHex: '#10B981',
    accentColorHex: '#34D399',
    landmarkType: 'acoustic_grove',
    position3D: { x: -4, y: 0.2, z: 15 },
    position2D: { xPct: 38, yPct: 78 },
    connectedTo: ['word_island', 'sentence_city', 'story_valley'],
    primaryGameRoute: '/app/games?realm=listening_forest',
    primaryCoreRoute: '/app/writing?tab=shadowing',
    primaryCoreLabelEn: 'Open Shadowing Lab',
    primaryCoreLabelBn: 'শ্যাডোয়িং ল্যাব খুলুন',
  },
  {
    id: 'sentence_city',
    order: 4,
    nameEn: 'Sentence City',
    nameBn: 'সেন্টেন্স সিটি',
    taglineEn: 'SVO sentence construction, Bangla-to-English bridge, and contextual grammar.',
    taglineBn: 'SVO বাক্য গঠন এবং বাংলা-টু-ইংলিশ ব্রিজ অনুশীলন।',
    focusSkill: 'grammar',
    cefrSpan: 'A2 – B2',
    primaryColorHex: '#F59E0B',
    accentColorHex: '#FBBF24',
    landmarkType: 'plaza_towers',
    position3D: { x: 2, y: 1.4, z: 3 },
    position2D: { xPct: 50, yPct: 52 },
    connectedTo: ['grammar_kingdom', 'listening_forest', 'speaking_mountain', 'story_valley'],
    primaryGameRoute: '/app/games?realm=sentence_city',
    primaryCoreRoute: '/app/writing?tab=bangla_bridge',
    primaryCoreLabelEn: 'Open Bangla-to-English Bridge',
    primaryCoreLabelBn: 'বাংলা-ইংলিশ ব্রিজ খুলুন',
  },
  {
    id: 'speaking_mountain',
    order: 5,
    nameEn: 'Speaking Mountain',
    nameBn: 'স্পিকিং মাউন্টেন',
    taglineEn: 'Guided voice practice, pressure ladder missions, and confident spoken replies.',
    taglineBn: 'গাইডেড স্পিকিং, প্রেশার ল্যাডার এবং আত্মবিশ্বাসী কথোপকথন।',
    focusSkill: 'speaking',
    cefrSpan: 'A2 – C1',
    primaryColorHex: '#F97316',
    accentColorHex: '#FB923C',
    landmarkType: 'summit_beacon',
    position3D: { x: 11, y: 2.8, z: -8 },
    position2D: { xPct: 68, yPct: 28 },
    connectedTo: ['sentence_city', 'conversation_universe', 'knowledge_castle'],
    primaryGameRoute: '/app/games?realm=speaking_mountain',
    primaryCoreRoute: '/app/speak',
    primaryCoreLabelEn: 'Open Speaking Studio',
    primaryCoreLabelBn: 'স্পিকিং স্টুডিও খুলুন',
  },
  {
    id: 'conversation_universe',
    order: 6,
    nameEn: 'Conversation Universe',
    nameBn: 'কনভারসেশন ইউনিভার্স',
    taglineEn: 'AI real-world simulations, workplace negotiations, and cross-context transfer.',
    taglineBn: 'বাস্তব জীবনের AI কথোপকথন এবং ট্রান্সফার ল্যাব অনুশীলন।',
    focusSkill: 'mixed',
    cefrSpan: 'B1 – C1',
    primaryColorHex: '#EC4899',
    accentColorHex: '#F472B6',
    landmarkType: 'orbital_observatory',
    position3D: { x: 18, y: 2.1, z: 4 },
    position2D: { xPct: 84, yPct: 48 },
    connectedTo: ['speaking_mountain', 'story_valley', 'knowledge_castle'],
    primaryGameRoute: '/app/games?realm=conversation_universe',
    primaryCoreRoute: '/app/transfer-lab',
    primaryCoreLabelEn: 'Open Transfer Lab',
    primaryCoreLabelBn: 'ট্রান্সফার ল্যাব খুলুন',
  },
  {
    id: 'story_valley',
    order: 7,
    nameEn: 'Story Valley',
    nameBn: 'স্টোরি ভ্যালি',
    taglineEn: 'Graded reading detective passages, language diary, and sentence craft.',
    taglineBn: 'গ্রেডেড রিডিং, ল্যাঙ্গুয়েজ ডায়েরি এবং রাইটিং চর্চা।',
    focusSkill: 'reading',
    cefrSpan: 'A2 – C1',
    primaryColorHex: '#14B8A6',
    accentColorHex: '#2DD4BF',
    landmarkType: 'story_pavilion',
    position3D: { x: 11, y: 0.6, z: 14 },
    position2D: { xPct: 72, yPct: 78 },
    connectedTo: ['listening_forest', 'sentence_city', 'conversation_universe'],
    primaryGameRoute: '/app/games?realm=story_valley',
    primaryCoreRoute: '/app/writing',
    primaryCoreLabelEn: 'Open Writing Diary',
    primaryCoreLabelBn: 'রাইটিং ডায়েরি খুলুন',
  },
  {
    id: 'knowledge_castle',
    order: 8,
    nameEn: 'Knowledge Castle',
    nameBn: 'নলেজ ক্যাসল',
    taglineEn: 'Mixed-skill boss challenges, IELTS exam practice, and Communication DNA.',
    taglineBn: 'মিশ্র-দক্ষতা বস চ্যালেঞ্জ, IELTS প্রস্তুতি এবং কমিউনিকেশন DNA।',
    focusSkill: 'mixed',
    cefrSpan: 'B1 – C2',
    primaryColorHex: '#EAB308',
    accentColorHex: '#FACC15',
    landmarkType: 'citadel_castle',
    position3D: { x: 0, y: 3.6, z: -15 },
    position2D: { xPct: 50, yPct: 16 },
    connectedTo: ['grammar_kingdom', 'speaking_mountain', 'conversation_universe'],
    primaryGameRoute: '/app/games?realm=knowledge_castle',
    primaryCoreRoute: '/app/progress',
    primaryCoreLabelEn: 'Open Communication DNA',
    primaryCoreLabelBn: 'কমিউনিকেশন DNA খুলুন',
  },
];

export function isValidWorldRealmId(value: string | null | undefined): value is GameRealmId {
  if (!value) return false;
  return LEARNING_WORLD_REALMS.some((r) => r.id === value);
}

export function hydrateWorldUniverseState(
  records: RealmProgressRecord[]
): {
  realms: HydratedWorldRealm[];
  totalStarsEarned: number;
  maxStarsAvailable: number;
  totalMissionsCompleted: number;
  visitedRealmCount: number;
} {
  const map = new Map<GameRealmId, RealmProgressRecord>();
  for (const r of records) {
    map.set(r.realmId, r);
  }

  const realms: HydratedWorldRealm[] = LEARNING_WORLD_REALMS.map((realm) => {
    const existing = map.get(realm.id);
    return {
      ...realm,
      progress: existing ?? {
        realmId: realm.id,
        missionsCompleted: 0,
        bestAccuracyPercent: 0,
        starsEarned: 0,
        unlocked: true, // All realms remain reachable so 3D progression never blocks learning
        lastVisitedAt: null,
      },
    };
  });

  const totalStarsEarned = realms.reduce((acc, r) => acc + Math.min(3, Math.max(0, r.progress.starsEarned)), 0);
  const totalMissionsCompleted = realms.reduce((acc, r) => acc + Math.max(0, r.progress.missionsCompleted), 0);
  const visitedRealmCount = realms.filter((r) => r.progress.missionsCompleted > 0 || Boolean(r.progress.lastVisitedAt)).length;

  return {
    realms,
    totalStarsEarned,
    maxStarsAvailable: realms.length * 3,
    totalMissionsCompleted,
    visitedRealmCount,
  };
}

export const LITE_MODE_STORAGE_KEY = 'lv_lite_mode_v1';

export function readLiteModePreference(): boolean {
  if (typeof window === 'undefined' || !window.localStorage) return false;
  try {
    return window.localStorage.getItem(LITE_MODE_STORAGE_KEY) === 'on';
  } catch {
    return false;
  }
}

export function saveLiteModePreference(enabled: boolean): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(LITE_MODE_STORAGE_KEY, enabled ? 'on' : 'off');
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Determine default render mode respecting manual Lite Mode, reduced-motion, missing WebGL,
 * and low-end mobile devices (PRD v9.0 §7.7).
 */
export function detectPreferredWorldMode(capabilities: {
  prefersReducedMotion: boolean;
  webglAvailable: boolean;
  deviceMemoryGb?: number;
  hardwareConcurrency?: number;
  saveDataEnabled?: boolean;
  manualLiteMode?: boolean;
}): { mode: WorldRenderMode; reason: string } {
  if (capabilities.manualLiteMode) {
    return { mode: '2d_accessible', reason: 'manual_lite_mode' };
  }
  if (!capabilities.webglAvailable) {
    return { mode: '2d_accessible', reason: 'webgl_unavailable' };
  }
  if (capabilities.prefersReducedMotion) {
    return { mode: '2d_accessible', reason: 'prefers_reduced_motion' };
  }
  if (capabilities.saveDataEnabled) {
    return { mode: '2d_accessible', reason: 'save_data_enabled' };
  }
  if (typeof capabilities.deviceMemoryGb === 'number' && capabilities.deviceMemoryGb > 0 && capabilities.deviceMemoryGb <= 2) {
    return { mode: '2d_accessible', reason: 'low_memory_device' };
  }
  if (
    typeof capabilities.hardwareConcurrency === 'number' &&
    capabilities.hardwareConcurrency > 0 &&
    capabilities.hardwareConcurrency <= 2
  ) {
    return { mode: '2d_accessible', reason: 'low_cpu_device' };
  }
  return { mode: '3d_interactive', reason: 'capable_webgl_device' };
}

