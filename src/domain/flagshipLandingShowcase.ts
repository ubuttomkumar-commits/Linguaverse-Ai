// ============================================================================
// Flagship Public Landing Showcase Domain Engine
// Pure TypeScript (zero DOM/React dependencies) powering:
// 1. "Try in 15 Seconds" multi-language hero interactive tryout (7 languages)
// 2. Animated Memory Nodes & Communication DNA visualizer state machine
// 3. 7-Platform Synthesized Power Matrix (transparent real-feature mapping)
// 4. 5-Level Pressure Ladder & IELTS Structured Prep preview data
// 5. Honest Architectural Trust Pillars (zero fabricated metrics/reviews)
// ============================================================================

import {
  MULTI_LANGUAGE_ZERO_TRACKS,
  type ZeroStartCardItem,
  type ZeroStartLanguageTrack,
  type ZeroStartTargetLangCode,
} from './multiLanguageZeroStartEngine';

export type TryoutNativeLang = 'bn' | 'en';

export interface HeroTryoutOption {
  id: string;
  labelEn: string;
  labelBn: string;
  isCorrect: boolean;
}

export interface HeroTryoutChallenge {
  targetLang: ZeroStartTargetLangCode;
  track: ZeroStartLanguageTrack;
  card: ZeroStartCardItem;
  promptQuestionEn: string;
  promptQuestionBn: string;
  options: HeroTryoutOption[];
}

export interface HeroTryoutEvaluation {
  isCorrect: boolean;
  selectedId: string;
  correctLabel: string;
  feedbackEn: string;
  feedbackBn: string;
}

/**
 * Deterministically builds a playable 15-second Hero tryout challenge
 * for any of the 7 real supported Zero-to-Fluency target languages.
 * Distractors are sourced from sibling cards' meanings so all 3 choices
 * share the exact same explanation language (EN or বাংলা).
 */
export function buildHeroTryoutChallenge(
  targetLang: ZeroStartTargetLangCode,
  cardIndex = 0
): HeroTryoutChallenge {
  const track =
    MULTI_LANGUAGE_ZERO_TRACKS.find((t) => t.code === targetLang) ??
    MULTI_LANGUAGE_ZERO_TRACKS[0];
  const safeIdx = ((cardIndex % track.cards.length) + track.cards.length) % track.cards.length;
  const card = track.cards[safeIdx];

  const siblingCards = track.cards.filter((c) => c.id !== card.id);
  const altA = siblingCards[0] ?? card;
  const altB = siblingCards[1] ?? siblingCards[0] ?? card;

  const correctChoice: HeroTryoutOption = {
    id: `${card.id}_correct`,
    labelEn: card.meaningEn,
    labelBn: card.meaningBn,
    isCorrect: true,
  };
  const distractorA: HeroTryoutOption = {
    id: `${card.id}_d1`,
    labelEn: altA.meaningEn,
    labelBn: altA.meaningBn,
    isCorrect: false,
  };
  const distractorB: HeroTryoutOption = {
    id: `${card.id}_d2`,
    labelEn: altB.meaningEn,
    labelBn: altB.meaningBn,
    isCorrect: false,
  };

  // Deterministic rotation based on language code + index so the right answer isn't always slot 0
  const seed = (targetLang.charCodeAt(0) + safeIdx) % 3;
  const raw: HeroTryoutOption[] = [correctChoice, distractorA, distractorB];
  const options: HeroTryoutOption[] = [
    raw[(3 - seed) % 3],
    raw[(4 - seed) % 3],
    raw[(5 - seed) % 3],
  ];

  return {
    targetLang: track.code,
    track,
    card,
    promptQuestionEn: `What does "${card.targetText}" mean?`,
    promptQuestionBn: `"${card.targetText}" বাক্যটির সঠিক অর্থ কোনটি?`,
    options,
  };
}

export function evaluateHeroTryoutAnswer(
  challenge: HeroTryoutChallenge,
  selectedOptionId: string
): HeroTryoutEvaluation {
  const chosen = challenge.options.find((opt) => opt.id === selectedOptionId);
  const correct = challenge.options.find((opt) => opt.isCorrect) ?? challenge.options[0];
  const isCorrect = Boolean(chosen?.isCorrect);

  if (isCorrect) {
    return {
      isCorrect: true,
      selectedId: selectedOptionId,
      correctLabel: correct.labelEn,
      feedbackEn: `Spot on! "${challenge.card.targetText}" means "${challenge.card.meaningEn}". Try it inside your Zero-to-Fluency studio.`,
      feedbackBn: `দারুণ হয়েছে! "${challenge.card.targetText}" অর্থ "${challenge.card.meaningBn}"। জিরো-টু-ফ্লুয়েন্সি স্টুডিওতে পরবর্তী ধাপ শুরু করুন।`,
    };
  }

  return {
    isCorrect: false,
    selectedId: selectedOptionId,
    correctLabel: correct.labelEn,
    feedbackEn: `Close! Listen again — "${challenge.card.targetText}" means "${challenge.card.meaningEn}". Tap again to lock it in.`,
    feedbackBn: `কাছাকাছি! আবার শুনে দেখুন — "${challenge.card.targetText}" অর্থ "${challenge.card.meaningBn}"। সঠিক উত্তরে আবার ট্যাপ করুন।`,
  };
}

// ============================================================================
// 2. Animated Memory Nodes & Communication DNA Visualizer
// ============================================================================

export type MemoryNodeStage = 'detected' | 'explained' | 'transfer' | 'mastered';

export const MEMORY_NODE_STAGE_ORDER: readonly MemoryNodeStage[] = [
  'detected',
  'explained',
  'transfer',
  'mastered',
];

export interface MemoryNodePathway {
  id: string;
  category: string;
  categoryBn: string;
  learnerSentence: string;
  errorSpan: string;
  correctedSentence: string;
  banglaRootCause: string;
  englishRule: string;
  transferScenarioEn: string;
  transferScenarioBn: string;
  dnaFocus: {
    grammar: number;
    speaking: number;
    transfer: number;
    retention: number;
  };
}

export const MEMORY_NODE_PATHWAYS: readonly MemoryNodePathway[] = [
  {
    id: 'stative_agree',
    category: 'Bangla L1 Interference',
    categoryBn: 'বাংলা প্রভাবজনিত ভুল',
    learnerSentence: 'I am agree with your proposal.',
    errorSpan: 'am agree',
    correctedSentence: 'I agree with your proposal.',
    banglaRootCause:
      'বাংলায় "আমি একমত" ভাবতে গিয়ে অনেকে "am agree" বলেন। ইংরেজিতে "agree" নিজেই মূল verb, তাই "am" লাগে না।',
    englishRule:
      '"Agree" is an action/stative verb, not an adjective. Use "I agree" directly without "am".',
    transferScenarioEn: 'Client Standup · Level 3 Open-Ended Negotiation',
    transferScenarioBn: 'ক্লায়েন্ট স্ট্যান্ডআপ · লেভেল ৩ আলোচনা',
    dnaFocus: { grammar: 84, speaking: 78, transfer: 82, retention: 91 },
  },
  {
    id: 'preposition_discuss',
    category: 'Verb + Preposition',
    categoryBn: 'ভার্ব ও প্রিপজিশন',
    learnerSentence: 'Let us discuss about the launch timeline.',
    errorSpan: 'discuss about',
    correctedSentence: 'Let us discuss the launch timeline.',
    banglaRootCause:
      '"সম্পর্কে আলোচনা করা" থেকে সরাসরি "discuss about" চলে আসে। "Discuss" শব্দের ভেতরেই "about" অর্থ থাকে।',
    englishRule:
      '"Discuss" is transitive and takes the topic directly — never add "about" immediately after it.',
    transferScenarioEn: 'Product Review · Level 4 Unexpected Scope Twist',
    transferScenarioBn: 'প্রোডাক্ট রিভিউ · লেভেল ৪ অপ্রত্যাশিত প্রশ্ন',
    dnaFocus: { grammar: 88, speaking: 83, transfer: 86, retention: 94 },
  },
  {
    id: 'past_narrative',
    category: 'Past Tense Stability',
    categoryBn: 'পাস্ট টেন্স ধারাবাহিকতা',
    learnerSentence: 'Yesterday I go to the embassy for my interview.',
    errorSpan: 'go',
    correctedSentence: 'Yesterday I went to the embassy for my interview.',
    banglaRootCause:
      'সময়বাচক শব্দ "Yesterday" বলার পরেও দ্রুত কথা বলার সময় verb-এর past form ("went") বাদ পড়ে যায়।',
    englishRule:
      'Finished past time markers ("yesterday", "last week") require simple past tense verbs ("went").',
    transferScenarioEn: 'Visa & IELTS Part 2 · Level 5 Timed High-Stakes Story',
    transferScenarioBn: 'ভিসা ও IELTS পার্ট ২ · লেভেল ৫ টাইমড উত্তর',
    dnaFocus: { grammar: 86, speaking: 80, transfer: 89, retention: 92 },
  },
];

export function getNextMemoryNodeStage(current: MemoryNodeStage): MemoryNodeStage {
  const idx = MEMORY_NODE_STAGE_ORDER.indexOf(current);
  return MEMORY_NODE_STAGE_ORDER[(idx + 1) % MEMORY_NODE_STAGE_ORDER.length];
}

export function computeIllustrativeDnaForStage(
  pathway: MemoryNodePathway,
  stage: MemoryNodeStage
): MemoryNodePathway['dnaFocus'] {
  const factor =
    stage === 'detected'
      ? 0.56
      : stage === 'explained'
        ? 0.72
        : stage === 'transfer'
          ? 0.88
          : 1.0;

  return {
    grammar: Math.round(pathway.dnaFocus.grammar * factor),
    speaking: Math.round(pathway.dnaFocus.speaking * factor),
    transfer: Math.round(pathway.dnaFocus.transfer * factor),
    retention: Math.round(pathway.dnaFocus.retention * factor),
  };
}

// ============================================================================
// 3. 7-Platform Synthesized Power Matrix (Transparent Real-Feature Comparison)
// ============================================================================

export interface BenchmarkSynthesisItem {
  id: string;
  benchmarkName: string;
  signatureMechanicEn: string;
  signatureMechanicBn: string;
  linguaverseUpgradeEn: string;
  linguaverseUpgradeBn: string;
  serverTruthEn: string;
  serverTruthBn: string;
  appRoute: string;
  accentHex: string;
}

export const SEVEN_PLATFORM_SYNTHESIS: readonly BenchmarkSynthesisItem[] = [
  {
    id: 'duolingo',
    benchmarkName: 'Duolingo',
    signatureMechanicEn: 'Gamified skill-tree, daily quests & streak freeze',
    signatureMechanicBn: 'গেমিফায়েড স্কিল-ট্রি, ডেইলি কোয়েস্ট ও স্ট্রিক ফ্রিজ',
    linguaverseUpgradeEn:
      '31 playable games across 7 skill categories with dynamic shuffling, winding CEFR skill path, Web Audio feedback & streak freeze bank.',
    linguaverseUpgradeBn:
      '৭টি ক্যাটাগরিতে ৩১টি খেলাযোগ্য গেম, ডাইনামিক প্রশ্ন শাফলিং, উইন্ডিং CEFR পাথ ও স্ট্রিক ফ্রিজ ব্যাংক।',
    serverTruthEn: 'Idempotent D1 XP ledger & server-validated quest rewards',
    serverTruthBn: 'সার্ভার-ভ্যালিডেটেড D1 XP লেজার ও রিয়েল কোয়েস্ট রিওয়ার্ড',
    appRoute: '/app/games',
    accentHex: '#10B981',
  },
  {
    id: 'busuu',
    benchmarkName: 'Busuu',
    signatureMechanicEn: 'Structured CEFR A1–C2 path & peer corrections',
    signatureMechanicBn: 'CEFR A1–C2 কাঠামো ও পিয়ার সংশোধন',
    linguaverseUpgradeEn:
      '7-stage Bangla-aware Academy lessons with diagnostic placement, spaced mastery caps, and inline Peer-Fix diff cards.',
    linguaverseUpgradeBn:
      '৭-ধাপের বাংলা-সচেতন একাডেমি লেসন, ডায়াগনস্টিক প্লেসমেন্ট ও ইনলাইন পিয়ার-ফিক্স ডিফ কার্ড।',
    serverTruthEn: 'Single-attempt mastery capped at 45% until spaced recall passes',
    serverTruthBn: 'স্পেসড রিভিশন ছাড়া প্রথম প্রচেষ্টায় মাস্টারি ৪৫%-এ সীমাবদ্ধ',
    appRoute: '/app/learn',
    accentHex: '#38BDF8',
  },
  {
    id: 'babbel',
    benchmarkName: 'Babbel',
    signatureMechanicEn: 'Practical real-world dialogues & grammar context',
    signatureMechanicBn: 'বাস্তব জীবনের ডায়ালগ ও গ্রামার কনটেক্সট',
    linguaverseUpgradeEn:
      'Transfer Lab bridges your exact recent mistakes into multi-turn roleplay theatres under a 5-level Pressure Ladder.',
    linguaverseUpgradeBn:
      'ট্রান্সফার ল্যাব আপনার সাম্প্রতিক ভুলগুলোকে ৫-লেভেলের প্রেসার ল্যাডার রোলপ্লে ডায়ালগে নিয়ে আসে।',
    serverTruthEn: '4-rubric server AI evaluation tied directly to Mistake Memory',
    serverTruthBn: 'মিস্টেক মেমোরির সাথে যুক্ত ৪-রুব্রিক সার্ভার AI মূল্যায়ন',
    appRoute: '/app/transfer-lab',
    accentHex: '#F59E0B',
  },
  {
    id: 'elsa',
    benchmarkName: 'ELSA Speak',
    signatureMechanicEn: 'Word-level pronunciation & fluency coaching',
    signatureMechanicBn: 'শব্দভিত্তিক উচ্চারণ ও ফ্লুয়েন্সি কোচিং',
    linguaverseUpgradeEn:
      'Speaking Studio with word-by-word intelligibility highlights, shadowing drills, and zero penalty for natural South Asian accents.',
    linguaverseUpgradeBn:
      'শব্দভিত্তিক স্পষ্টতা বিশ্লেষণ, শ্যাডোয়িং ড্রিল এবং স্বাভাবিক দক্ষিণ এশীয় উচ্চারণের প্রতি সম্মান।',
    serverTruthEn: 'Opt-in audio recording consent + one-click recording purge',
    serverTruthBn: 'অপ্ট-ইন ভয়েস রেকর্ডিং সম্মতি ও ১-ক্লিক ডিলিট কন্ট্রোল',
    appRoute: '/app/speak',
    accentHex: '#818CF8',
  },
  {
    id: 'memrise',
    benchmarkName: 'Memrise',
    signatureMechanicEn: 'Spaced repetition flashcards & real-life chunks',
    signatureMechanicBn: 'স্পেসড রিপিটিশন ফ্ল্যাশকার্ড ও বাস্তব ফ্রেজ',
    linguaverseUpgradeEn:
      '3D flip flashcards with 0.7x/1.0x native TTS audio that require active sentence production before unlocking verified mastery.',
    linguaverseUpgradeBn:
      '০.৭x/১.০x নেটিভ অডিওসহ ৩ডি ফ্লিপ কার্ড, যেখানে মাস্টারির আগে নিজস্ব বাক্য তৈরি করতে হয়।',
    serverTruthEn: 'SM-2 spaced review intervals stored persistently in D1',
    serverTruthBn: 'D1 ডেটাবেসে সংরক্ষিত SM-2 স্পেসড রিভিউ সময়সূচি',
    appRoute: '/app/vocabulary',
    accentHex: '#EC4899',
  },
  {
    id: 'hellotalk',
    benchmarkName: 'HelloTalk',
    signatureMechanicEn: 'Language exchange & inline correction cards',
    signatureMechanicBn: 'ল্যাঙ্গুয়েজ এক্সচেঞ্জ ও ইনলাইন সংশোধন',
    linguaverseUpgradeEn:
      'Topic-locked study rooms with inline strike-through Peer-Fix cards, one-tap block/report, and strict anti-harassment safety guardrails.',
    linguaverseUpgradeBn:
      'টপিক-লকড স্টাডি রুম, ইনলাইন পিয়ার-ফিক্স ডিফ, ১-ট্যাপ রিপোর্ট ও নিরাপদ কম্যুনিটি গার্ডরেইল।',
    serverTruthEn: 'Direct unsolicited DMs disabled by policy; moderated rooms',
    serverTruthBn: 'অনাকাঙ্ক্ষিত DM বন্ধ; সম্পূর্ণ মডারেটেড স্টাডি রুম',
    appRoute: '/app/community',
    accentHex: '#14B8A6',
  },
  {
    id: 'lingq',
    benchmarkName: 'LingQ',
    signatureMechanicEn: 'Interactive immersion reading & 1-click word saving',
    signatureMechanicBn: 'ইন্টারেক্টিভ রিডার ও ১-ক্লিক শব্দ সংরক্ষণ',
    linguaverseUpgradeEn:
      'Immersion Reader with 3–5 focus-word highlights, instant Bangla/English glosses, IPA phonetics, and automated Fresh Today daily stories.',
    linguaverseUpgradeBn:
      'ফোকাস-ওয়ার্ড হাইলাইট, তাৎক্ষণিক বাংলা/ইংরেজি অর্থ, IPA ও প্রতিদিন নতুন "ফ্রেশ টুডে" গল্প।',
    serverTruthEn: 'Saved words sync directly to your SRS deck in 1 click',
    serverTruthBn: 'সংরক্ষিত শব্দ ১ ক্লিকেই আপনার SRS ভোকাবুলারি ডেকে যুক্ত হয়',
    appRoute: '/app/reader',
    accentHex: '#A855F7',
  },
];

// ============================================================================
// 4. 5-Level Pressure Ladder & IELTS Structured Prep Data
// ============================================================================

export interface PressureLadderPreviewStep {
  level: 1 | 2 | 3 | 4 | 5;
  labelEn: string;
  labelBn: string;
  timeLimitSec: number | null;
  scaffoldEn: string;
  scaffoldBn: string;
  samplePromptEn: string;
  samplePromptBn: string;
}

export const PRESSURE_LADDER_PREVIEW: readonly PressureLadderPreviewStep[] = [
  {
    level: 1,
    labelEn: 'Controlled',
    labelBn: 'নিয়ন্ত্রিত',
    timeLimitSec: null,
    scaffoldEn: 'Full sentence frames + Bangla cues visible',
    scaffoldBn: 'সম্পূর্ণ বাক্য কাঠামো ও বাংলা সহায়তা চালু',
    samplePromptEn: 'Introduce your current role in two clear sentences.',
    samplePromptBn: 'দুটি স্পষ্ট বাক্যে আপনার বর্তমান কাজ পরিচয় করিয়ে দিন।',
  },
  {
    level: 2,
    labelEn: 'Guided',
    labelBn: 'গাইডেড',
    timeLimitSec: null,
    scaffoldEn: 'Key connector words highlighted; Bangla hint on demand',
    scaffoldBn: 'মূল কানেক্টর শব্দ দৃশ্যমান; প্রয়োজনে বাংলা হিন্ট',
    samplePromptEn: 'Explain why a project deadline needs to move by two days.',
    samplePromptBn: 'কেন একটি প্রজেক্টের ডেডলাইন ২ দিন বাড়ানো দরকার তা ব্যাখ্যা করুন।',
  },
  {
    level: 3,
    labelEn: 'Open-Ended',
    labelBn: 'উন্মুক্ত',
    timeLimitSec: 90,
    scaffoldEn: 'Natural conversation without pre-built scripts',
    scaffoldBn: 'কোনো মুখস্থ স্ক্রিপ্ট ছাড়াই স্বাভাবিক কথোপকথন',
    samplePromptEn: 'Compare working remotely vs. in-office for a growing team.',
    samplePromptBn: 'একটি ক্রমবর্ধমান টিমের জন্য রিমোট বনাম অফিস কাজের তুলনা করুন।',
  },
  {
    level: 4,
    labelEn: 'Unexpected Twist',
    labelBn: 'অপ্রত্যাশিত টুইস্ট',
    timeLimitSec: 60,
    scaffoldEn: 'AI introduces a polite objection mid-conversation',
    scaffoldBn: 'কথোপকথনের মাঝে AI একটি বাস্তব পাল্টা প্রশ্ন করে',
    samplePromptEn: 'The client pushes back on budget — defend your plan calmly.',
    samplePromptBn: 'ক্লায়েন্ট বাজেট নিয়ে আপত্তি তুলেছেন — শান্তভাবে আপনার পরিকল্পনা ব্যাখ্যা করুন।',
  },
  {
    level: 5,
    labelEn: 'Timed High-Stakes',
    labelBn: 'টাইমড হাই-স্টেকস',
    timeLimitSec: 45,
    scaffoldEn: 'No hints · Exam & interview pace · Full 4-rubric scoring',
    scaffoldBn: 'হিন্ট নেই · পরীক্ষা ও ইন্টারভিউ গতি · সম্পূর্ণ ৪-রুব্রিক স্কোরিং',
    samplePromptEn: 'Deliver a 45-second executive summary under live interview timing.',
    samplePromptBn: 'লাইভ ইন্টারভিউ টাইমারে ৪৫ সেকেন্ডে আপনার মূল বক্তব্য উপস্থাপন করুন।',
  },
];

export interface HonestArchitecturePillar {
  id: string;
  metricTag: string;
  titleEn: string;
  titleBn: string;
  detailEn: string;
  detailBn: string;
}

export const HONEST_TRUST_PILLARS: readonly HonestArchitecturePillar[] = [
  {
    id: 'server_validated',
    metricTag: '70 D1 Tables',
    titleEn: 'Server-Validated Progress',
    titleBn: 'সার্ভার-ভ্যালিডেটেড অগ্রগতি',
    detailEn:
      'Zero fake XP, zero synthetic streaks. Every mastery score and quest reward is verified in Cloudflare D1.',
    detailBn:
      'কোনো ভুয়া XP বা কৃত্রিম স্ট্রিক নেই। প্রতিটি মাস্টারি স্কোর ও রিওয়ার্ড Cloudflare D1-এ যাচাইকৃত।',
  },
  {
    id: 'privacy_voice',
    metricTag: 'Opt-In Audio',
    titleEn: 'Privacy-First Voice Controls',
    titleBn: 'প্রাইভেসি-ফার্স্ট ভয়েস কন্ট্রোল',
    detailEn:
      'Voice storage is strictly opt-in, with one-click JSON export and immediate recording or account deletion.',
    detailBn:
      'ভয়েস রেকর্ডিং সংরক্ষণ সম্পূর্ণ ঐচ্ছিক; এক ক্লিকে ডেটা এক্সপোর্ট বা সকল রেকর্ডিং মুছে ফেলা যায়।',
  },
  {
    id: 'bilingual_scaffold',
    metricTag: '7 Languages × 5 Guides',
    titleEn: 'Bilingual Bangla + Global Scaffolding',
    titleBn: 'বাংলা ও গ্লোবাল স্ক্যাফোল্ডিং',
    detailEn:
      'Start from absolute zero with visual picture-cards, IPA, and native explanations that fade as fluency grows.',
    detailBn:
      'ভিজ্যুয়াল কার্ড, IPA ও বাংলা/নেটিভ ব্যাখ্যার মাধ্যমে শূন্য থেকে শুরু করুন—দক্ষতা বাড়লে সহায়তা কমে আসে।',
  },
  {
    id: 'cefr_aligned',
    metricTag: 'Pre-A1 → C2',
    titleEn: 'CEFR A1–C2 Aligned',
    titleBn: 'CEFR A1–C2 মানদণ্ডে সাজানো',
    detailEn:
      'Structured diagnostic placement, spaced repetition mastery gates, and honest IELTS mock practice rubrics.',
    detailBn:
      'ডায়াগনস্টিক প্লেসমেন্ট, স্পেসড রিপিটিশন মাস্টারি গেট এবং IELTS মক প্র্যাকটিস রুব্রিক।',
  },
];

/**
 * Pure heuristic deciding whether Lite / Performance Mode should default ON.
 */
export function resolveInitialLiteMode(input: {
  storedPreference: string | null;
  prefersReducedMotion: boolean;
  saveData: boolean;
  hardwareConcurrency?: number;
  deviceMemory?: number;
}): boolean {
  if (input.storedPreference === 'true') return true;
  if (input.storedPreference === 'false') return false;
  if (input.prefersReducedMotion || input.saveData) return true;
  if (typeof input.hardwareConcurrency === 'number' && input.hardwareConcurrency <= 2) {
    return true;
  }
  if (typeof input.deviceMemory === 'number' && input.deviceMemory <= 2) {
    return true;
  }
  return false;
}
