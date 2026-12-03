// ============================================================================
// LINGUAVERSE AI — Infinite Auto-Fresh Content & 7-App Deep Pedagogical Engine
// Pure, decoupled domain logic powering:
//   1. Infinite deduplicated (contentHash) multi-language sentences & stories
//   2. Fun-First Combo Multipliers (2x / 3x / 5x), Adaptive Stages & Shields
//   3. Busuu 2-Minute CEFR Diagnostic Skip-Ahead (Pre-A1 to C2)
//   4. Babbel Grammar X-Ray (Bangla SOV <-> Target SVO) & Unscripted Twists
//   5. ELSA Syllable Splitter & Accent-Fair Intelligibility Metrics
//   6. Memrise 4-Stage Active-Recall SRS State Machine
//   7. LingQ Dynamic 3-Question Story Boss Quiz Generator
//   8. HelloTalk CEFR Topic-Locked Rooms & Instant Line-by-Line Diff Helper
// ============================================================================

import type { ReaderPassage, ReaderSpotlightWord } from './immersionReaderEngine';
import type { VocabularyCardRecord } from './vocabularyDeckEngine';
import { hashDateSeed, shuffleItemsWithSeed } from './freshContentEngine';

export type InfiniteTargetLang = 'en' | 'bn' | 'es' | 'fr' | 'de' | 'ja' | 'ko' | 'ar';
export type InfiniteCefrLevel = 'Pre-A1' | 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2';
export type AdaptiveMasteryStage =
  | 'recognition'
  | 'timed_recall'
  | 'sentence_construction'
  | 'spoken_response';

export interface GrammarXrayChunk {
  token: string;
  role: 'Subject' | 'Verb' | 'Object' | 'Time/Place' | 'Connector' | 'Politeness';
  banglaMirror: string;
  tipEn: string;
}

export interface FreshSentenceItem {
  id: string;
  contentHash: string;
  targetLang: InfiniteTargetLang;
  cefr: InfiniteCefrLevel;
  scenarioTag:
    | 'street_food'
    | 'travel_surprise'
    | 'remote_work'
    | 'job_interview'
    | 'cafe_social'
    | 'movie_idiom'
    | 'negotiation'
    | 'everyday_life';
  targetText: string;
  nativeGlossBn: string;
  nativeGlossEn: string;
  phonetic: string;
  idiomSpotlight?: string;
  grammarXray: GrammarXrayChunk[];
  twistPromptEn: string;
  twistPromptBn: string;
  quizPromptEn: string;
  quizPromptBn: string;
  canonicalAnswer: string;
  distractors: string[];
  source: 'curated_pool' | 'd1_pipeline' | 'gemini_live';
}

export interface FreshMiniStoryItem {
  id: string;
  contentHash: string;
  targetLang: InfiniteTargetLang;
  cefr: 'Pre-A1' | 'A1' | 'A2' | 'B1' | 'B2';
  topic: string;
  titleEn: string;
  titleBn: string;
  summaryEn: string;
  summaryBn: string;
  sourceAttribution: string;
  sentences: Array<{
    id: string;
    en: string;
    bn: string;
    phonetic?: string;
  }>;
}

export interface ComboMultiplierState {
  comboCount: number;
  multiplier: 1 | 2 | 3 | 5;
  tierLabelEn: string;
  tierLabelBn: string;
  shieldProgressPercent: number;
  mysteryShieldUnlocked: boolean;
}

export interface CefrSkipAheadQuestion {
  id: string;
  targetCefr: 'A1' | 'A2' | 'B1' | 'B2' | 'C1';
  promptEn: string;
  promptBn: string;
  options: string[];
  correctAnswer: string;
  explanationEn: string;
  explanationBn: string;
}

export interface CefrSkipAheadResult {
  score: number;
  total: number;
  unlockedCefr: InfiniteCefrLevel;
  skippedModulesCount: number;
  headlineEn: string;
  headlineBn: string;
  nextStepEn: string;
  nextStepBn: string;
}

export type VocabSrsStageId =
  | 'encode'
  | 'speed_tap'
  | 'sentence_production'
  | 'retest_48h'
  | 'mastered';

export interface Vocab4StageStatus {
  currentStage: VocabSrsStageId;
  stageIndex: 1 | 2 | 3 | 4 | 5;
  completedStages: number;
  requires48hWait: boolean;
  hoursRemainingForRetest: number;
  labelEn: string;
  labelBn: string;
}

export interface StoryBossQuizQuestion {
  id: string;
  promptEn: string;
  promptBn: string;
  options: string[];
  correctAnswer: string;
  explanationEn: string;
  explanationBn: string;
}

export interface CommunityTopicRoom {
  id: string;
  cefrRange: string;
  titleEn: string;
  titleBn: string;
  promptEn: string;
  promptBn: string;
  tag: string;
}

export interface InstantLineCorrectionResult {
  hasIssues: boolean;
  original: string;
  naturalPhasing: string;
  banglaExplanation: string;
  englishExplanation: string;
  edits: Array<{ from: string; to: string; rule: string }>;
}

/**
 * Deterministic 64-bit hex content hash for deduplication across D1 & client pools.
 */
export function computeContentHash(targetLang: string, normalizedText: string): string {
  const clean = `${targetLang.toLowerCase().trim()}::${normalizedText
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()}`;
  const h1 = hashDateSeed(clean).toString(16).padStart(8, '0');
  const h2 = hashDateSeed(`lv2:${clean}`).toString(16).padStart(8, '0');
  return `lv_ch_${h1}${h2}`;
}

function makeSentence(
  input: Omit<FreshSentenceItem, 'contentHash' | 'source'> & {
    source?: FreshSentenceItem['source'];
  }
): FreshSentenceItem {
  return {
    ...input,
    contentHash: computeContentHash(input.targetLang, input.targetText),
    source: input.source ?? 'curated_pool',
  };
}

export const INFINITE_SENTENCE_POOL: readonly FreshSentenceItem[] = [
  // ---- ENGLISH (Relatable, Funny, Career, Travel, Street Food, Idioms) ----
  makeSentence({
    id: 'inf_en_01',
    targetLang: 'en',
    cefr: 'A2',
    scenarioTag: 'street_food',
    targetText: 'Could you make this street wrap mildly spicy, please? My tongue is still waking up!',
    nativeGlossBn: 'দয়া করে এই স্ট্রিট র‍্যাপটা হালকা ঝাল করে দেবেন? আমার জিভ এখনো ঘুম থেকে উঠছে!',
    nativeGlossEn: 'Polite humorous request for mild spice at a street food stall.',
    phonetic: '/kʊd juː meɪk ðɪs striːt ræp ˈmaɪld.li ˈspaɪ.si/',
    idiomSpotlight: 'mildly spicy',
    grammarXray: [
      { token: 'Could you', role: 'Politeness', banglaMirror: 'আপনি কি দয়া করে... (ভদ্র অনুরোধ)', tipEn: 'Softens requests far better than "Make it..."' },
      { token: 'make this street wrap', role: 'Verb', banglaMirror: 'এই স্ট্রিট র‍্যাপটা বানিয়ে দেবেন', tipEn: 'Verb + Object comes before the adjective result' },
      { token: 'mildly spicy', role: 'Object', banglaMirror: 'হালকা ঝাল', tipEn: 'Adverb + adjective describes exact intensity' },
    ],
    twistPromptEn: 'Plot twist: They just ran out of mild sauce and only have extra-hot chili or garlic yogurt!',
    twistPromptBn: 'টুইস্ট: তাদের হালকা সস শেষ হয়ে গেছে—শুধু অতিরিক্ত ঝাল চিলি বা গার্লিক দই আছে!',
    quizPromptEn: 'Choose the most polite & natural way to ask for less spice at a street stall:',
    quizPromptBn: 'স্ট্রিট ফুডের দোকানে কম ঝাল চাওয়ার সবচেয়ে ভদ্র ও স্বাভাবিক বাক্য কোনটি?',
    canonicalAnswer: 'Could you make this mildly spicy, please?',
    distractors: ['Give me no hot food now.', 'Make spicy less quickly.', 'I am hating spicy too much.'],
  }),
  makeSentence({
    id: 'inf_en_02',
    targetLang: 'en',
    cefr: 'B1',
    scenarioTag: 'remote_work',
    targetText: 'I think my microphone was on mute — let me rewind thirty seconds and recap the key decision.',
    nativeGlossBn: 'মনে হয় আমার মাইক্রোফোন মিউট ছিল — ৩০ সেকেন্ড পিছিয়ে মূল সিদ্ধান্তটা আবার বলি।',
    nativeGlossEn: 'Smooth, confident recovery during an online Zoom/Meet call.',
    phonetic: '/aɪ θɪŋk maɪ ˈmaɪ.krə.foʊn wəz ɒn mjuːt/',
    idiomSpotlight: 'rewind and recap',
    grammarXray: [
      { token: 'I think', role: 'Subject', banglaMirror: 'আমার মনে হয়', tipEn: 'Natural opener before explaining a hiccup' },
      { token: 'my microphone was on mute', role: 'Verb', banglaMirror: 'আমার মাইক্রোফোন মিউট ছিল', tipEn: 'Past simple "was on mute" (not "in mute")' },
      { token: 'let me recap the key decision', role: 'Object', banglaMirror: 'মূল সিদ্ধান্তটা আবার সংক্ষেপে বলি', tipEn: 'Takes ownership cleanly without over-apologizing' },
    ],
    twistPromptEn: 'Plot twist: Your screen freezes right when the VP asks for the budget number!',
    twistPromptBn: 'টুইস্ট: VP বাজেটের সংখ্যা জানতে চাওয়ার ঠিক মুহূর্তে আপনার স্ক্রিন ফ্রিজ হয়ে গেল!',
    quizPromptEn: 'Which preposition naturally pairs with "mute" on a video call?',
    quizPromptBn: 'ভিডিও কলে "mute" শব্দের সাথে কোন preposition স্বাভাবিকভাবে বসে?',
    canonicalAnswer: 'on mute',
    distractors: ['in mute', 'at mute', 'by mute'],
  }),
  makeSentence({
    id: 'inf_en_03',
    targetLang: 'en',
    cefr: 'B1',
    scenarioTag: 'travel_surprise',
    targetText: 'My suitcase took a surprise vacation to another city — could you help me file a baggage claim?',
    nativeGlossBn: 'আমার স্যুটকেস বোধহয় অন্য শহরে ঘুরতে চলে গেছে — দয়া করে লাগেজ ক্লেইম করতে সাহায্য করবেন?',
    nativeGlossEn: 'Lighthearted yet clear way to report delayed luggage at an airport desk.',
    phonetic: '/ˈsuːt.keɪs tʊk ə sərˈpraɪz veɪˈkeɪ.ʃən/',
    idiomSpotlight: 'file a baggage claim',
    grammarXray: [
      { token: 'My suitcase took', role: 'Subject', banglaMirror: 'আমার স্যুটকেস নিয়েছে', tipEn: 'Humor lowers tension at busy airport counters' },
      { token: 'could you help me', role: 'Politeness', banglaMirror: 'আপনি কি আমাকে সাহায্য করবেন', tipEn: 'Help + person + base verb (no "to" needed)' },
      { token: 'file a baggage claim', role: 'Object', banglaMirror: 'লাগেজ ক্লেইম জমা দিতে', tipEn: 'Standard collocation: "file a claim"' },
    ],
    twistPromptEn: 'Plot twist: The airline offers either a $100 emergency voucher today or delivery tomorrow night.',
    twistPromptBn: 'টুইস্ট: এয়ারলাইন আজ ১০০ ডলার জরুরি ভাউচার অথবা আগামীকাল রাতে ডেলিভারি অফার করছে।',
    quizPromptEn: 'Pick the natural airport collocation for reporting missing luggage:',
    quizPromptBn: 'হারানো লাগেজ রিপোর্ট করার সঠিক ইংরেজি collocation কোনটি?',
    canonicalAnswer: 'file a baggage claim',
    distractors: ['make a bag complain', 'do luggage fighting', 'open box report'],
  }),
  makeSentence({
    id: 'inf_en_04',
    targetLang: 'en',
    cefr: 'B2',
    scenarioTag: 'job_interview',
    targetText: 'Rather than guessing under pressure, I clarify the priority first and ship a measurable milestone.',
    nativeGlossBn: 'চাপের মুখে অনুমান না করে, আমি আগে অগ্রাধিকার স্পষ্ট করি এবং পরিমাপযোগ্য ফল ডেলিভারি দিই।',
    nativeGlossEn: 'High-impact interview answer demonstrating calm structure.',
    phonetic: '/ˈræð.ər ðæn ˈɡes.ɪŋ ˈʌn.dər ˈpreʃ.ər/',
    idiomSpotlight: 'measurable milestone',
    grammarXray: [
      { token: 'Rather than guessing', role: 'Connector', banglaMirror: 'অনুমান করার বদলে', tipEn: 'Contrast opener followed by -ing verb' },
      { token: 'I clarify the priority', role: 'Verb', banglaMirror: 'আমি অগ্রাধিকার স্পষ্ট করি', tipEn: 'Strong action verb beats "I do check"' },
      { token: 'a measurable milestone', role: 'Object', banglaMirror: 'একটি পরিমাপযোগ্য মাইলফলক', tipEn: 'Executive phrasing valued in global interviews' },
    ],
    twistPromptEn: 'Plot twist: The interviewer asks for a real time when your first plan actually failed!',
    twistPromptBn: 'টুইস্ট: ইন্টারভিউয়ার জানতে চাইলেন এমন একটি ঘটনার কথা যেখানে আপনার প্রথম পরিকল্পনা ব্যর্থ হয়েছিল!',
    quizPromptEn: 'Complete the interview phrase: "____ guessing under pressure, I clarify priorities first."',
    quizPromptBn: 'বাক্যটি সম্পূর্ণ করুন: "____ guessing under pressure, I clarify priorities first."',
    canonicalAnswer: 'Rather than',
    distractors: ['Instead to', 'Without of', 'Beside that'],
  }),
  makeSentence({
    id: 'inf_en_05',
    targetLang: 'en',
    cefr: 'A2',
    scenarioTag: 'negotiation',
    targetText: 'I love this jacket, though it is slightly over my budget — is there any wiggle room on the price?',
    nativeGlossBn: 'জ্যাকেটটা দারুণ লেগেছে, তবে বাজেটের একটু বাইরে — দামে কি কিছুটা ছাড় দেওয়া সম্ভব?',
    nativeGlossEn: 'Warm, confident bargaining phrase that works in shops and freelance quotes.',
    phonetic: '/ˈwɪɡ.əl ruːm ɒn ðə praɪs/',
    idiomSpotlight: 'wiggle room',
    grammarXray: [
      { token: 'I love this jacket', role: 'Subject', banglaMirror: 'জ্যাকেটটা আমার খুব পছন্দ', tipEn: 'Warm appreciation before negotiating builds rapport' },
      { token: 'though it is slightly over my budget', role: 'Connector', banglaMirror: 'যদিও এটি আমার বাজেটের একটু বেশি', tipEn: '"slightly over" softens price pushback' },
      { token: 'any wiggle room', role: 'Object', banglaMirror: 'কিছুটা ছাড়ের সুযোগ', tipEn: 'Native idiom meaning flexibility' },
    ],
    twistPromptEn: 'Plot twist: The seller cannot lower the price, but offers a free scarf or alteration instead!',
    twistPromptBn: 'টুইস্ট: বিক্রেতা দাম কমাতে পারছেন না, তবে বিনামূল্যে স্কার্ফ বা অল্টারেশন দিতে চাইছেন!',
    quizPromptEn: 'What does "wiggle room" mean in a price or deadline conversation?',
    quizPromptBn: 'দাম বা ডেডলাইনের আলোচনায় "wiggle room" অর্থ কী?',
    canonicalAnswer: 'Flexibility to adjust the terms',
    distractors: ['A fitting room in a shop', 'A strict non-negotiable rule', 'A damaged product'],
  }),
  makeSentence({
    id: 'inf_en_06',
    targetLang: 'en',
    cefr: 'B1',
    scenarioTag: 'movie_idiom',
    targetText: 'We were totally winging it during the first demo, yet the prototype worked like a charm!',
    nativeGlossBn: 'প্রথম ডেমোতে আমরা প্রায় প্রস্তুতি ছাড়াই চালিয়ে নিচ্ছিলাম, তবু প্রোটোটাইপটা দারুণ কাজ করল!',
    nativeGlossEn: 'Fun everyday idioms ("winging it" + "worked like a charm") heard in movies and offices.',
    phonetic: '/ˈwɪŋ.ɪŋ ɪt ... wɜːrkt laɪk ə tʃɑːrm/',
    idiomSpotlight: 'winging it / like a charm',
    grammarXray: [
      { token: 'We were totally winging it', role: 'Verb', banglaMirror: 'আমরা পুরোপুরি তাৎক্ষণিকভাবে সামলাচ্ছিলাম', tipEn: 'Past continuous shows an ongoing moment' },
      { token: 'yet', role: 'Connector', banglaMirror: 'তবুও', tipEn: 'Punchy contrast connector' },
      { token: 'worked like a charm', role: 'Object', banglaMirror: 'অসাধারণভাবে কাজ করেছে', tipEn: 'Idiom for working smoothly on the first try' },
    ],
    twistPromptEn: 'Plot twist: Now the team asks you to present the same demo to 200 people live on Friday!',
    twistPromptBn: 'টুইস্ট: এখন টিম শুক্রবার ২০০ জনের সামনে লাইভ ডেমো দিতে বলছে!',
    quizPromptEn: 'If someone says they were "winging it", what were they doing?',
    quizPromptBn: 'কেউ "winging it" বললে এর অর্থ কী?',
    canonicalAnswer: 'Improvising without heavy preparation',
    distractors: ['Booking an airplane ticket', 'Canceling the meeting early', 'Reading a script word for word'],
  }),
  makeSentence({
    id: 'inf_en_07',
    targetLang: 'en',
    cefr: 'A1',
    scenarioTag: 'cafe_social',
    targetText: 'Excuse me, is this seat taken, or may I plug in my laptop right here?',
    nativeGlossBn: 'শুনুন, এই সিটটা কি কারো, নাকি আমি এখানে ল্যাপটপ চার্জে লাগাতে পারি?',
    nativeGlossEn: 'Friendly cafe opener that sounds natural anywhere in the world.',
    phonetic: '/ɪz ðɪs siːt ˈteɪ.kən/',
    idiomSpotlight: 'is this seat taken',
    grammarXray: [
      { token: 'Excuse me,', role: 'Politeness', banglaMirror: 'শুনুন / মাফ করবেন', tipEn: 'Polite attention getter' },
      { token: 'is this seat taken', role: 'Verb', banglaMirror: 'এই সিটটা কি নেওয়া আছে', tipEn: 'Passive phrasing — natural idiom for occupied seats' },
      { token: 'plug in my laptop', role: 'Object', banglaMirror: 'ল্যাপটপ চার্জে লাগানো', tipEn: 'Phrasal verb: "plug in"' },
    ],
    twistPromptEn: 'Plot twist: The person smiles and says their friend is arriving in 5 minutes, but points to a sunny booth.',
    twistPromptBn: 'টুইস্ট: লোকটি হেসে বললেন তাঁর বন্ধু ৫ মিনিটে আসছে, তবে জানালার পাশের টেবিলটা দেখিয়ে দিলেন।',
    quizPromptEn: 'How do native speakers naturally ask if an empty chair is free?',
    quizPromptBn: 'খালি চেয়ারটি ফ্রি আছে কিনা তা ইংরেজিতে স্বাভাবিকভাবে কীভাবে জিজ্ঞাসা করবেন?',
    canonicalAnswer: 'Is this seat taken?',
    distractors: ['Does this chair have owner?', 'Who sits in here yes?', 'Is chair busy now?'],
  }),
  makeSentence({
    id: 'inf_en_08',
    targetLang: 'en',
    cefr: 'B2',
    scenarioTag: 'everyday_life',
    targetText: 'I have been meaning to catch up all week — how did your big presentation turn out?',
    nativeGlossBn: 'সারা সপ্তাহ তোমার সাথে কথা বলব ভাবছিলাম — তোমার বড় প্রেজেন্টেশনটা কেমন হলো?',
    nativeGlossEn: 'Warm, natural way to reconnect with a colleague or friend.',
    phonetic: '/aɪv biːn ˈmiː.nɪŋ tə kætʃ ʌp/',
    idiomSpotlight: 'have been meaning to / turn out',
    grammarXray: [
      { token: 'I have been meaning to', role: 'Verb', banglaMirror: 'আমি বেশ কিছুদিন ধরে ভাবছিলাম', tipEn: 'Present perfect continuous expresses warm intention' },
      { token: 'catch up', role: 'Object', banglaMirror: 'খোঁজখবর নেওয়া', tipEn: 'Phrasal verb for reconnecting' },
      { token: 'turn out', role: 'Verb', banglaMirror: 'ফলাফল কেমন হলো', tipEn: 'Asks about the final outcome' },
    ],
    twistPromptEn: 'Plot twist: Their projector died halfway through, so they had to draw diagrams on a whiteboard!',
    twistPromptBn: 'টুইস্ট: মাঝপথে প্রজেক্টর নষ্ট হয়ে যাওয়ায় তাঁকে হোয়াইটবোর্ডে এঁকে বোঝাতে হয়েছিল!',
    quizPromptEn: 'Which phrase expresses "I intended to do this for a while"?',
    quizPromptBn: '"বেশ কিছুদিন ধরে করার ইচ্ছা ছিল" বোঝাতে কোন ফ্রেজ ব্যবহৃত হয়?',
    canonicalAnswer: 'I have been meaning to',
    distractors: ['I was meaning for', 'I am meaningful to', 'I meant since always'],
  }),

  // ---- BANGLA (for global learners learning Bangla!) ----
  makeSentence({
    id: 'inf_bn_01',
    targetLang: 'bn',
    cefr: 'A1',
    scenarioTag: 'street_food',
    targetText: 'এক কাপ আদা-চা দিন, চিনি একটু কম দেবেন।',
    nativeGlossBn: 'চায়ের দোকানে ভদ্রভাবে কম চিনিতে আদা-চা অর্ডার করা।',
    nativeGlossEn: 'Please give me one cup of ginger tea, with a little less sugar.',
    phonetic: 'Ek kap ada-cha din, chini ektu kom deben.',
    idiomSpotlight: 'আদা-চা (Ada-cha)',
    grammarXray: [
      { token: 'এক কাপ আদা-চা', role: 'Object', banglaMirror: 'One cup of ginger tea', tipEn: 'Bangla puts Object before Verb (SOV order)' },
      { token: 'দিন', role: 'Politeness', banglaMirror: 'Please give (polite)', tipEn: 'Polite imperative using আপনি-form' },
      { token: 'চিনি একটু কম দেবেন', role: 'Object', banglaMirror: 'Put a little less sugar', tipEn: 'Future polite form "-ben" sounds warm and courteous' },
    ],
    twistPromptEn: 'Plot twist: They also just fried fresh singara (samosas) right next to the kettle!',
    twistPromptBn: 'টুইস্ট: চায়ের সাথে গরম গরম সিঙাড়া ভাজা হচ্ছে!',
    quizPromptEn: 'What does "চিনি একটু কম দেবেন" politely request?',
    quizPromptBn: '"চিনি একটু কম দেবেন" দিয়ে কী বোঝায়?',
    canonicalAnswer: 'A little less sugar, please',
    distractors: ['Extra ice in the tea', 'No tea leaves at all', 'Two cups of cold milk'],
  }),

  // ---- SPANISH ----
  makeSentence({
    id: 'inf_es_01',
    targetLang: 'es',
    cefr: 'A1',
    scenarioTag: 'street_food',
    targetText: '¿Me pone dos tacos sin picante, por favor? ¡Todavía estoy entrenando!',
    nativeGlossBn: 'দয়া করে ঝাল ছাড়া দুটো টাকো দেবেন? আমি এখনো ঝালের অনুশীলন করছি!',
    nativeGlossEn: 'Could I have two tacos without spice, please? I am still in training!',
    phonetic: 'meh POH-neh dohs TAH-kohs seen pee-KAHN-teh',
    idiomSpotlight: '¿Me pone...?',
    grammarXray: [
      { token: '¿Me pone', role: 'Politeness', banglaMirror: 'আমাকে কি দেবেন', tipEn: 'Natural Spanish cafe/stall way to order' },
      { token: 'dos tacos sin picante', role: 'Object', banglaMirror: 'ঝাল ছাড়া দুটো টাকো', tipEn: '"sin" = without' },
      { token: 'por favor', role: 'Politeness', banglaMirror: 'দয়া করে', tipEn: 'Essential polite closer' },
    ],
    twistPromptEn: 'Plot twist: The chef laughs and gives you a tiny spoon of mango salsa to test!',
    twistPromptBn: 'টুইস্ট: শেফ হেসে এক চামচ ম্যাঙ্গো সালসা চেখে দেখতে দিলেন!',
    quizPromptEn: 'In Spanish street food ordering, what does "sin picante" mean?',
    quizPromptBn: 'স্প্যানিশে "sin picante" এর অর্থ কী?',
    canonicalAnswer: 'Without spice',
    distractors: ['Extra spicy', 'Without plate', 'Cold drink'],
  }),
  makeSentence({
    id: 'inf_es_02',
    targetLang: 'es',
    cefr: 'A2',
    scenarioTag: 'travel_surprise',
    targetText: 'Perdone, ¿este tren para en la estación central o tengo que hacer transbordo?',
    nativeGlossBn: 'মাফ করবেন, এই ট্রেন কি সেন্ট্রাল স্টেশনে থামে নাকি আমাকে ট্রেন বদলাতে হবে?',
    nativeGlossEn: 'Excuse me, does this train stop at Central Station or do I need to transfer?',
    phonetic: 'pehr-DOH-neh, EHS-teh trehn PAH-rah...',
    idiomSpotlight: 'hacer transbordo',
    grammarXray: [
      { token: 'Perdone', role: 'Politeness', banglaMirror: 'মাফ করবেন', tipEn: 'Polite formal attention getter' },
      { token: '¿este tren para en...', role: 'Verb', banglaMirror: 'এই ট্রেন কি ...-এ থামে', tipEn: '"parar" = to stop' },
      { token: 'hacer transbordo', role: 'Object', banglaMirror: 'ট্রেন পরিবর্তন করা', tipEn: 'Standard transit phrase for transferring lines' },
    ],
    twistPromptEn: 'Plot twist: The doors are closing in 20 seconds and you need the express platform across the hall!',
    twistPromptBn: 'টুইস্ট: ২০ সেকেন্ডে দরজা বন্ধ হচ্ছে এবং আপনাকে পাশের প্ল্যাটফর্মে যেতে হবে!',
    quizPromptEn: 'What does "hacer transbordo" mean while traveling?',
    quizPromptBn: 'ভ্রমণে "hacer transbordo" অর্থ কী?',
    canonicalAnswer: 'To transfer lines/trains',
    distractors: ['To buy a snack', 'To lose a ticket', 'To exit the airport'],
  }),

  // ---- FRENCH ----
  makeSentence({
    id: 'inf_fr_01',
    targetLang: 'fr',
    cefr: 'A1',
    scenarioTag: 'cafe_social',
    targetText: 'Bonjour ! Je voudrais un croissant tout chaud et un café crème, s’il vous plaît.',
    nativeGlossBn: 'হ্যালো! আমি একটি গরম ক্রোয়াসাঁ এবং একটি কফি ক্রিম নিতে চাই, দয়া করে।',
    nativeGlossEn: 'Hello! I would like a warm croissant and a coffee with cream, please.',
    phonetic: 'bohn-ZHOOR! zhuh voo-DREH uhn krwah-SAHN too shoh',
    idiomSpotlight: 'Je voudrais...',
    grammarXray: [
      { token: 'Bonjour !', role: 'Politeness', banglaMirror: 'হ্যালো / শুভ দিন', tipEn: 'In France, always start with Bonjour before ordering' },
      { token: 'Je voudrais', role: 'Verb', banglaMirror: 'আমি নিতে চাই (ভদ্র)', tipEn: 'Polite conditional — much softer than "Je veux"' },
      { token: 'un croissant tout chaud', role: 'Object', banglaMirror: 'একটি গরম ক্রোয়াসাঁ', tipEn: 'Adjective follows the noun in French' },
    ],
    twistPromptEn: 'Plot twist: The baker asks if you want to eat in ("sur place") or take away ("à emporter")!',
    twistPromptBn: 'টুইস্ট: বেকার জিজ্ঞাসা করলেন আপনি এখানে বসে খাবেন নাকি সাথে নিয়ে যাবেন!',
    quizPromptEn: 'Which French phrase is the polite way to say "I would like"?',
    quizPromptBn: 'ফ্রেঞ্চে ভদ্রভাবে "আমি নিতে চাই" কীভাবে বলবেন?',
    canonicalAnswer: 'Je voudrais',
    distractors: ['Donne-moi vite', 'Je suis faim', 'Merci non'],
  }),

  // ---- GERMAN ----
  makeSentence({
    id: 'inf_de_01',
    targetLang: 'de',
    cefr: 'A1',
    scenarioTag: 'travel_surprise',
    targetText: 'Entschuldigung, fährt dieser Zug direkt zum Flughafen oder muss ich umsteigen?',
    nativeGlossBn: 'দুঃখিত, এই ট্রেনটি কি সরাসরি এয়ারপোর্টে যায় নাকি আমাকে ট্রেন বদলাতে হবে?',
    nativeGlossEn: 'Excuse me, does this train go directly to the airport or do I have to transfer?',
    phonetic: 'ent-SHOOL-dee-goong, fehrt DEE-zer tsook dee-REKT tsoom FLOOK-hah-fen',
    idiomSpotlight: 'umsteigen',
    grammarXray: [
      { token: 'Entschuldigung,', role: 'Politeness', banglaMirror: 'দুঃখিত / শুনুন', tipEn: 'Standard polite opener' },
      { token: 'fährt dieser Zug direkt', role: 'Verb', banglaMirror: 'এই ট্রেনটি কি সরাসরি যায়', tipEn: 'Verb moves to position 1 in yes/no questions' },
      { token: 'muss ich umsteigen', role: 'Verb', banglaMirror: 'আমাকে কি বদলাতে হবে', tipEn: 'Modal "muss" sends infinitive "umsteigen" to the end' },
    ],
    twistPromptEn: 'Plot twist: Platform 4 just changed to Platform 7 due to a late InterCity express!',
    twistPromptBn: 'টুইস্ট: প্ল্যাটফর্ম ৪ বদলে প্ল্যাটফর্ম ৭ হয়ে গেছে!',
    quizPromptEn: 'What does the German travel verb "umsteigen" mean?',
    quizPromptBn: 'জার্মান শব্দ "umsteigen" এর অর্থ কী?',
    canonicalAnswer: 'To change/transfer trains',
    distractors: ['To sleep on the train', 'To show your passport', 'To order coffee'],
  }),

  // ---- JAPANESE ----
  makeSentence({
    id: 'inf_ja_01',
    targetLang: 'ja',
    cefr: 'A1',
    scenarioTag: 'street_food',
    targetText: 'すみません、おすすめのラーメンはどれですか？',
    nativeGlossBn: 'শুনুন, এখানকার সবচেয়ে ভালো র‍্যামেন কোনটি?',
    nativeGlossEn: 'Excuse me, which ramen do you recommend?',
    phonetic: 'Sumimasen, osusume no rāmen wa dore desu ka?',
    idiomSpotlight: 'おすすめ (Osusume — recommendation)',
    grammarXray: [
      { token: 'すみません', role: 'Politeness', banglaMirror: 'শুনুন / মাফ করবেন', tipEn: 'Polite way to call staff in Japan' },
      { token: 'おすすめのラーメンは', role: 'Subject', banglaMirror: 'প্রস্তাবিত র‍্যামেন (টপিক)', tipEn: 'Bangla & Japanese both share SOV sentence order!' },
      { token: 'どれですか？', role: 'Verb', banglaMirror: 'কোনটি?', tipEn: 'Polite question ending "desu ka"' },
    ],
    twistPromptEn: 'Plot twist: The chef asks if you want firm noodles ("katame") and extra garlic!',
    twistPromptBn: 'টুইস্ট: শেফ জিজ্ঞাসা করলেন আপনি নুডলস শক্ত চান নাকি অতিরিক্ত রসুন চান!',
    quizPromptEn: 'What does "おすすめ (osusume)" mean at a Japanese restaurant?',
    quizPromptBn: 'জাপানি রেস্তোরাঁয় "おすすめ (osusume)" এর অর্থ কী?',
    canonicalAnswer: 'Recommendation / chef’s favorite',
    distractors: ['The exit door', 'The final bill', 'Cold water'],
  }),

  // ---- KOREAN ----
  makeSentence({
    id: 'inf_ko_01',
    targetLang: 'ko',
    cefr: 'A1',
    scenarioTag: 'cafe_social',
    targetText: '저기요, 아이스 아메리카노 한 잔 덜 달게 주세요!',
    nativeGlossBn: 'শুনুন, এক কাপ আইসড আমেরিকানো একটু কম মিষ্টি করে দিন!',
    nativeGlossEn: 'Excuse me, one iced Americano, less sweet please!',
    phonetic: 'Jeogiyo, aiseu amerikano han jan deol dalge juseyo!',
    idiomSpotlight: '주세요 (Juseyo — please give)',
    grammarXray: [
      { token: '저기요', role: 'Politeness', banglaMirror: 'শুনুন', tipEn: 'Friendly way to get attention in Korean cafes' },
      { token: '한 잔', role: 'Object', banglaMirror: 'এক কাপ', tipEn: 'Korean uses counters ("jan" for cups), just like Bangla "এক কাপ"' },
      { token: '주세요', role: 'Verb', banglaMirror: 'দয়া করে দিন', tipEn: 'Polite request verb at the end (SOV like Bangla!)' },
    ],
    twistPromptEn: 'Plot twist: They ask if you want a reusable tumbler discount!',
    twistPromptBn: 'টুইস্ট: তাঁরা জানতে চাইছেন আপনি রিইউজেবল কাপে ডিসকাউন্ট চান কিনা!',
    quizPromptEn: 'What does "주세요 (juseyo)" mean at the end of a Korean request?',
    quizPromptBn: 'কোরিয়ান বাক্যের শেষে "주세요 (juseyo)" এর অর্থ কী?',
    canonicalAnswer: 'Please give me',
    distractors: ['Goodbye forever', 'Where is the bus', 'I am very tired'],
  }),

  // ---- ARABIC ----
  makeSentence({
    id: 'inf_ar_01',
    targetLang: 'ar',
    cefr: 'A1',
    scenarioTag: 'negotiation',
    targetText: 'لو سمحت، بكم هذا؟ هل يوجد خصم بسيط؟',
    nativeGlossBn: 'দয়া করে বলবেন এটার দাম কত? একটু কি ছাড় পাওয়া যাবে?',
    nativeGlossEn: 'Excuse me, how much is this? Is there a small discount?',
    phonetic: 'Law samaht, bikam hatha? Hal yujad khasm baseet?',
    idiomSpotlight: 'لو سمحت (Law samaht — if you please)',
    grammarXray: [
      { token: 'لو سمحت', role: 'Politeness', banglaMirror: 'দয়া করে / মাফ করবেন', tipEn: 'Warm, respectful Arabic politeness phrase' },
      { token: 'بكم هذا؟', role: 'Object', banglaMirror: 'এটার দাম কত?', tipEn: '"bikam" = for how much' },
      { token: 'خصم بسيط', role: 'Object', banglaMirror: 'সামান্য ছাড়', tipEn: 'Polite way to negotiate in markets' },
    ],
    twistPromptEn: 'Plot twist: The shopkeeper offers you mint tea while showing you a handcrafted bundle!',
    twistPromptBn: 'টুইস্ট: দোকানদার আপনাকে পুদিনা চা দিয়ে একটি কম্বো অফার দেখালেন!',
    quizPromptEn: 'What does "بكم هذا؟ (bikam hatha?)" ask?',
    quizPromptBn: 'আরবিতে "بكم هذا؟" দিয়ে কী জিজ্ঞাসা করা হয়?',
    canonicalAnswer: 'How much is this?',
    distractors: ['What time is it?', 'Where is the hotel?', 'How are you?'],
  }),
];

export const INFINITE_STORY_POOL: readonly FreshMiniStoryItem[] = [
  {
    id: 'inf_story_midnight_tacos',
    contentHash: computeContentHash('en', 'Midnight Tacos and the Missed Ferry'),
    targetLang: 'en',
    cefr: 'A2',
    topic: 'Travel Surprise',
    titleEn: 'Midnight Tacos and the Missed Ferry',
    titleBn: 'মধ্যরাতের টাকো ও মিস হয়ে যাওয়া ফেরি',
    summaryEn: 'When Rahat missed the last ferry by 60 seconds, a street food chat turned into an unforgettable adventure.',
    summaryBn: 'রাহাত ৬০ সেকেন্ডের জন্য শেষ ফেরি মিস করলে স্ট্রিট ফুডের আড্ডা দারুণ অভিজ্ঞতায় পরিণত হয়।',
    sourceAttribution: 'LINGUAVERSE Infinite Story Desk',
    sentences: [
      {
        id: 'ms1',
        en: 'Rahat sprinted down the glowing harbor pier, only to watch the final ferry pull away.',
        bn: 'রাহাত আলোকিত ঘাট দিয়ে দৌড়ে গেলেন, কিন্তু শেষ ফেরিটি তখনই ছেড়ে চলে গেল।',
      },
      {
        id: 'ms2',
        en: 'Instead of sulking, he walked toward a lively street stall smelling of roasted lime and cumin.',
        bn: 'মন খারাপ না করে তিনি ভাজা লেবু ও জিরার ঘ্রাণ ছড়ানো এক প্রাণবন্ত স্ট্রিট স্টলের দিকে এগোলেন।',
      },
      {
        id: 'ms3',
        en: 'Within five minutes, he was trading travel stories with a local musician who knew a shortcut bus back downtown.',
        bn: 'পাঁচ মিনিটের মধ্যেই তিনি এক স্থানীয় সংগীতশিল্পীর সাথে ভ্রমণের গল্প জমালেন যিনি শহরে ফেরার শর্টকাট বাস জানতেন।',
      },
    ],
  },
  {
    id: 'inf_story_interview_twist',
    contentHash: computeContentHash('en', 'The Whiteboard Curveball in Singapore'),
    targetLang: 'en',
    cefr: 'B1',
    topic: 'Career Confidence',
    titleEn: 'The Whiteboard Curveball in Singapore',
    titleBn: 'সিঙ্গাপুর ইন্টারভিউয়ে অপ্রত্যাশিত প্রশ্ন',
    summaryEn: 'How pausing for three calm seconds helped Farhana turn a tricky interview twist into an offer.',
    summaryBn: 'মাত্র তিন সেকেন্ড শান্তভাবে ভেবে ফারহানা কীভাবে কঠিন ইন্টারভিউ প্রশ্নকে চাকরির অফারে বদলে দিলেন।',
    sourceAttribution: 'LINGUAVERSE Infinite Story Desk',
    sentences: [
      {
        id: 'ms4',
        en: 'Halfway through the final interview, the hiring director suddenly threw a curveball about a tight launch deadline.',
        bn: 'ফাইনাল ইন্টারভিউয়ের মাঝপথে হায়ারিং ডিরেক্টর হঠাৎ কঠিন ডেডলাইন নিয়ে অপ্রত্যাশিত প্রশ্ন করলেন।',
      },
      {
        id: 'ms5',
        en: 'Farhana took a steady breath and said, "That is a sharp constraint — let me outline two realistic trade-offs."',
        bn: 'ফারহানা স্থির শ্বাস নিয়ে বললেন, "এটি দারুণ একটি সীমাবদ্ধতা — আমি দুটি বাস্তবসম্মত বিকল্প তুলে ধরছি।"',
      },
      {
        id: 'ms6',
        en: 'By thinking aloud clearly instead of rushing, she proved she could lead under real pressure.',
        bn: 'তাড়াহুড়ো না করে স্পষ্টভাবে নিজের ভাবনা ব্যাখ্যা করায় তিনি বাস্তব চাপে নেতৃত্ব দেওয়ার দক্ষতা প্রমাণ করলেন।',
      },
    ],
  },
  {
    id: 'inf_story_tokyo_umbrella',
    contentHash: computeContentHash('ja', 'The Clear Umbrella Outside Shibuya Station'),
    targetLang: 'ja',
    cefr: 'A1',
    topic: 'Everyday Kindness',
    titleEn: 'The Clear Umbrella Outside Shibuya Station',
    titleBn: 'শিবুয়া স্টেশনের বাইরে স্বচ্ছ ছাতা',
    summaryEn: 'A quick rainstorm in Tokyo teaches three polite phrases every traveler uses daily.',
    summaryBn: 'টোকিওর হঠাৎ বৃষ্টিতে ভ্রমণকারীদের প্রতিদিন কাজে লাগা তিনটি ভদ্র জাপানি ফ্রেজ শেখা।',
    sourceAttribution: 'LINGUAVERSE Infinite Story Desk',
    sentences: [
      {
        id: 'ms7',
        en: 'Sumimasen, kono kasa wa ikura desu ka? (Excuse me, how much is this umbrella?)',
        bn: 'শুনুন, এই ছাতাটির দাম কত? (সুমিমাসেন, কোনো কাসা ওয়া ইকুরা দেসু কা?)',
      },
      {
        id: 'ms8',
        en: 'The shop clerk smiled and handed over a crisp clear umbrella with both hands.',
        bn: 'দোকানের কর্মী হেসে দুই হাতে একটি পরিষ্কার স্বচ্ছ ছাতা এগিয়ে দিলেন।',
      },
      {
        id: 'ms9',
        en: 'Arigatou gozaimasu! Saying thank you warmly opened an instant friendly conversation.',
        bn: 'আরিগাতো গোজাইমাসু! আন্তরিকভাবে ধন্যবাদ বলায় সাথে সাথেই বন্ধুত্বপূর্ণ আলাপ শুরু হলো।',
      },
    ],
  },
];

/**
 * Selects fresh, deduplicated sentences that exclude already-seen/mastered content hashes.
 * Automatically blends target language items + English cross-training fallback when requested.
 */
export function selectFreshUnseenSentences(options: {
  targetLang?: InfiniteTargetLang;
  cefr?: InfiniteCefrLevel | 'ALL';
  excludeHashes?: Iterable<string>;
  count?: number;
  seed?: string;
  extraItems?: readonly FreshSentenceItem[];
}): {
  items: FreshSentenceItem[];
  poolExhaustedWrapped: boolean;
  totalPoolSize: number;
} {
  const targetLang = options.targetLang ?? 'en';
  const count = Math.max(1, Math.min(20, options.count ?? 5));
  const excludeSet = new Set(options.excludeHashes ?? []);
  const seed = options.seed || `${new Date().toISOString().slice(0, 10)}:${targetLang}`;

  const combined = [...(options.extraItems ?? []), ...INFINITE_SENTENCE_POOL];
  const byHash = new Map<string, FreshSentenceItem>();
  for (const item of combined) {
    if (!byHash.has(item.contentHash)) {
      byHash.set(item.contentHash, item);
    }
  }

  let matching = Array.from(byHash.values()).filter((item) => item.targetLang === targetLang);
  if (options.cefr && options.cefr !== 'ALL') {
    const exactCefr = matching.filter((item) => item.cefr === options.cefr);
    if (exactCefr.length > 0) matching = exactCefr;
  }
  if (matching.length === 0) {
    matching = Array.from(byHash.values());
  }

  const unseen = matching.filter((item) => !excludeSet.has(item.contentHash));
  const poolExhaustedWrapped = unseen.length === 0;
  const sourceList = poolExhaustedWrapped ? matching : unseen;
  const shuffled = shuffleItemsWithSeed(sourceList, seed);

  return {
    items: shuffled.slice(0, count),
    poolExhaustedWrapped,
    totalPoolSize: matching.length,
  };
}

/**
 * Selects an unplayed Fresh Mini-Story for the LingQ Guided Smart Immersion Reader.
 */
export function selectFreshStory(options: {
  targetLang?: InfiniteTargetLang;
  excludeHashes?: Iterable<string>;
  seed?: string;
  extraStories?: readonly FreshMiniStoryItem[];
}): FreshMiniStoryItem {
  const targetLang = options.targetLang ?? 'en';
  const excludeSet = new Set(options.excludeHashes ?? []);
  const seed = options.seed || `${new Date().toISOString().slice(0, 10)}:${targetLang}`;

  const all = [...(options.extraStories ?? []), ...INFINITE_STORY_POOL];
  const langMatched = all.filter((s) => s.targetLang === targetLang);
  const candidates = langMatched.length > 0 ? langMatched : all;
  const unseen = candidates.filter((s) => !excludeSet.has(s.contentHash));
  const pool = unseen.length > 0 ? unseen : candidates;
  const shuffled = shuffleItemsWithSeed(pool, seed);
  return shuffled[0] ?? INFINITE_STORY_POOL[0];
}

// ============================================================================
// 2. Fun-First Combo Multiplier & Adaptive Difficulty Engine (Duolingo Upgrade)
// ============================================================================
export function computeComboState(consecutiveCorrect: number): ComboMultiplierState {
  const safeCombo = Math.max(0, Math.floor(consecutiveCorrect));
  const multiplier: 1 | 2 | 3 | 5 =
    safeCombo >= 6 ? 5 : safeCombo >= 4 ? 3 : safeCombo >= 2 ? 2 : 1;
  const shieldProgressPercent = Math.min(100, Math.round((safeCombo / 5) * 100));
  const mysteryShieldUnlocked = safeCombo >= 5;

  if (multiplier === 5) {
    return {
      comboCount: safeCombo,
      multiplier,
      tierLabelEn: '5x Cosmic Fever! Streak Shield Unlocked',
      tierLabelBn: '৫x কসমিক ফিভার! স্ট্রিক শিল্ড আনলক হয়েছে',
      shieldProgressPercent,
      mysteryShieldUnlocked,
    };
  }
  if (multiplier === 3) {
    return {
      comboCount: safeCombo,
      multiplier,
      tierLabelEn: '3x On Fire! 1 more for Streak Shield',
      tierLabelBn: '৩x দুর্দান্ত ছন্দ! স্ট্রিক শিল্ডের জন্য আর ১টি',
      shieldProgressPercent,
      mysteryShieldUnlocked,
    };
  }
  if (multiplier === 2) {
    return {
      comboCount: safeCombo,
      multiplier,
      tierLabelEn: '2x Combo Active!',
      tierLabelBn: '২x কম্বো সক্রিয়!',
      shieldProgressPercent,
      mysteryShieldUnlocked,
    };
  }
  return {
    comboCount: safeCombo,
    multiplier: 1,
    tierLabelEn: '1x Warm-Up — Hit 2 in a row for 2x!',
    tierLabelBn: '১x ওয়ার্ম-আপ — পরপর ২টি সঠিক হলে ২x!',
    shieldProgressPercent,
    mysteryShieldUnlocked,
  };
}

export function resolveAdaptiveDifficultyStage(
  completedSessionsCount: number,
  recentAccuracyPercent: number
): {
  stage: AdaptiveMasteryStage;
  stepNumber: 1 | 2 | 3 | 4;
  labelEn: string;
  labelBn: string;
  descriptionEn: string;
  descriptionBn: string;
} {
  if (completedSessionsCount >= 4 && recentAccuracyPercent >= 85) {
    return {
      stage: 'spoken_response',
      stepNumber: 4,
      labelEn: 'Tier 4 · Spoken Response',
      labelBn: 'ধাপ ৪ · সরাসরি কথা বলা',
      descriptionEn: 'Speak your own natural sentences aloud without prompts.',
      descriptionBn: 'কোনো সাহায্য ছাড়াই নিজে স্বাভাবিক বাক্য বলুন।',
    };
  }
  if (completedSessionsCount >= 2 && recentAccuracyPercent >= 75) {
    return {
      stage: 'sentence_construction',
      stepNumber: 3,
      labelEn: 'Tier 3 · Sentence Construction',
      labelBn: 'ধাপ ৩ · বাক্য গঠন',
      descriptionEn: 'Assemble and repair full real-world sentences from scratch.',
      descriptionBn: 'নিজে সম্পূর্ণ বাস্তব বাক্য সাজান ও সংশোধন করুন।',
    };
  }
  if (completedSessionsCount >= 1 || recentAccuracyPercent >= 65) {
    return {
      stage: 'timed_recall',
      stepNumber: 2,
      labelEn: 'Tier 2 · Timed Recall',
      labelBn: 'ধাপ ২ · দ্রুত স্মরণ',
      descriptionEn: 'Beat the clock to build instinctive conversational reflexes.',
      descriptionBn: 'সময়ের মধ্যে সঠিক উত্তর বেছে স্বাভাবিক প্রতিক্রিয়া গড়ুন।',
    };
  }
  return {
    stage: 'recognition',
    stepNumber: 1,
    labelEn: 'Tier 1 · Pattern Recognition',
    labelBn: 'ধাপ ১ · প্যাটার্ন শনাক্তকরণ',
    descriptionEn: 'Spot natural phrases quickly with zero friction.',
    descriptionBn: 'সহজ অনুশীলনে স্বাভাবিক বাক্যাংশ চিনে নিন।',
  };
}

// ============================================================================
// 3. Busuu 2-Minute CEFR Diagnostic Skip-Ahead Engine (Pre-A1 to C2)
// ============================================================================
export const CEFR_SKIP_AHEAD_QUESTIONS: readonly CefrSkipAheadQuestion[] = [
  {
    id: 'cefr_q1',
    targetCefr: 'A1',
    promptEn: 'Choose the correct daily routine sentence:',
    promptBn: 'সঠিক দৈনন্দিন কাজের বাক্যটি বেছে নিন:',
    options: [
      'She works at a hospital in Dhaka.',
      'She working at hospital Dhaka.',
      'She work at a hospital in Dhaka.',
    ],
    correctAnswer: 'She works at a hospital in Dhaka.',
    explanationEn: 'Third-person singular ("She") takes "-s" in the present simple.',
    explanationBn: 'Present simple-এ He/She-এর সাথে verb-এ "-s" যুক্ত হয়।',
  },
  {
    id: 'cefr_q2',
    targetCefr: 'A2',
    promptEn: 'Pick the natural past-tense reply: "Did you meet Rina yesterday?"',
    promptBn: 'সঠিক অতীতকালের উত্তর বেছে নিন: "Did you meet Rina yesterday?"',
    options: [
      'Yes, I met her at the bookstore.',
      'Yes, I did met her at bookstore.',
      'Yes, I meet her yesterday at the bookstore.',
    ],
    correctAnswer: 'Yes, I met her at the bookstore.',
    explanationEn: 'Use simple past "met" directly in positive answers (not "did met").',
    explanationBn: 'হ্যাঁ-বোধক উত্তরে সরাসরি past form "met" বসে ("did met" নয়)।',
  },
  {
    id: 'cefr_q3',
    targetCefr: 'B1',
    promptEn: 'Select the polite workplace counter-proposal:',
    promptBn: 'কর্মক্ষেত্রে ভদ্রভাবে বিকল্প প্রস্তাব করার সঠিক বাক্য:',
    options: [
      'Could we move the review to Thursday so QA can test every edge case?',
      'Move review Thursday because QA not finish.',
      'You must change Thursday for QA testing.',
    ],
    correctAnswer: 'Could we move the review to Thursday so QA can test every edge case?',
    explanationEn: '"Could we... so [team] can..." frames constraints diplomatically.',
    explanationBn: '"Could we... so..." ব্যবহার করলে অনুরোধটি ভদ্র ও পেশাদার শোনায়।',
  },
  {
    id: 'cefr_q4',
    targetCefr: 'B2',
    promptEn: 'Choose the sentence with accurate hypothetical grammar:',
    promptBn: 'সঠিক কন্ডিশনাল গ্রামারযুক্ত বাক্যটি বেছে নিন:',
    options: [
      'Had we spotted the latency spike earlier, we would have avoided the outage.',
      'If we would spotted the latency earlier, we avoided the outage.',
      'Have we spotted the latency earlier, we will avoid the outage.',
    ],
    correctAnswer: 'Had we spotted the latency spike earlier, we would have avoided the outage.',
    explanationEn: 'Inverted third conditional ("Had we..., we would have...") expresses past hypotheticals.',
    explanationBn: 'Third conditional-এর উন্নত রূপ: "Had we + V3, we would have + V3"।',
  },
  {
    id: 'cefr_q5',
    targetCefr: 'C1',
    promptEn: 'Select the most nuanced executive concession:',
    promptBn: 'সবচেয়ে পরিশীলিত ও পেশাদার বাক্যটি বেছে নিন:',
    options: [
      'Compelling as the short-term savings appear, deferring security audits carries unacceptable risk.',
      'Although short-term savings are nice, delaying security is bad thing very much.',
      'Savings look good, however security audit delay is not good.',
    ],
    correctAnswer: 'Compelling as the short-term savings appear, deferring security audits carries unacceptable risk.',
    explanationEn: 'Fronted adjective + "as" ("Compelling as...") signals C1 rhetorical precision.',
    explanationBn: '"Compelling as..." কাঠামোটি C1 স্তরের উচ্চমানের প্রাঞ্জল প্রকাশভঙ্গি।',
  },
];

export function evaluateCefrSkipAhead(answers: Record<string, string>): CefrSkipAheadResult {
  let score = 0;
  for (const q of CEFR_SKIP_AHEAD_QUESTIONS) {
    if ((answers[q.id] ?? '').trim() === q.correctAnswer) {
      score += 1;
    }
  }
  const total = CEFR_SKIP_AHEAD_QUESTIONS.length;
  let unlockedCefr: InfiniteCefrLevel = 'A1';
  let skippedModulesCount = 0;

  if (score === 5) {
    unlockedCefr = 'C1';
    skippedModulesCount = 4;
  } else if (score === 4) {
    unlockedCefr = 'B2';
    skippedModulesCount = 3;
  } else if (score === 3) {
    unlockedCefr = 'B1';
    skippedModulesCount = 2;
  } else if (score === 2) {
    unlockedCefr = 'A2';
    skippedModulesCount = 1;
  } else if (score === 1) {
    unlockedCefr = 'A1';
    skippedModulesCount = 0;
  } else {
    unlockedCefr = 'Pre-A1';
    skippedModulesCount = 0;
  }

  return {
    score,
    total,
    unlockedCefr,
    skippedModulesCount,
    headlineEn: `Placed at CEFR ${unlockedCefr} (${score}/${total} verified)`,
    headlineBn: `CEFR ${unlockedCefr} স্তরে স্থাপন করা হয়েছে (${score}/${total} সঠিক)`,
    nextStepEn:
      skippedModulesCount > 0
        ? `Unlocked ${unlockedCefr} track immediately — skipped ${skippedModulesCount} lower foundation unit(s) so you never waste time.`
        : `Starting cleanly at ${unlockedCefr} with bilingual visual scaffolding and quick wins.`,
    nextStepBn:
      skippedModulesCount > 0
        ? `সরাসরি ${unlockedCefr} ট্র্যাক আনলক হয়েছে — নিচের ${skippedModulesCount}টি ধাপ স্কিপ করে সময় বাঁচানো হলো।`
        : `${unlockedCefr} স্তর থেকে বাংলা সহায়তাসহ সহজ ধাপে শুরু হচ্ছে।`,
  };
}

// ============================================================================
// 4. ELSA Syllable Splitter & Accent-Fair Intelligibility Helper
// ============================================================================
export function splitWordIntoSyllables(rawWord: string): {
  syllables: string[];
  stressedIndex: number;
} {
  const clean = rawWord.replace(/[^a-zA-Z']/g, '');
  if (clean.length <= 3) {
    return { syllables: [rawWord], stressedIndex: 0 };
  }

  // Deterministic vowel-cluster heuristic for visual syllable coaching
  const matches = clean.match(/[^aeiouy]*[aeiouy]+(?:[^aeiouy](?![aeiouy]))*/gi);
  const syllables = matches && matches.length > 0 ? matches : [clean];
  // Primary stress heuristic: 2-syllable words usually stress syllable 0; longer -tion/-ity words stress penultimate
  let stressedIndex = 0;
  if (syllables.length >= 3 && /(tion|sion|ic|ity|ment)$/i.test(clean)) {
    stressedIndex = Math.max(0, syllables.length - 2);
  } else if (syllables.length >= 3) {
    stressedIndex = 1;
  }

  return { syllables, stressedIndex };
}

// ============================================================================
// 5. Memrise 4-Stage Active-Recall SRS State Machine
// ============================================================================
export function resolveVocab4StageProgress(
  card: VocabularyCardRecord,
  nowMs = Date.now()
): Vocab4StageStatus {
  if (card.masteryStatus === 'mastered') {
    return {
      currentStage: 'mastered',
      stageIndex: 5,
      completedStages: 4,
      requires48hWait: false,
      hoursRemainingForRetest: 0,
      labelEn: 'Mastered (All 4 Stages Verified)',
      labelBn: 'মাস্টার্ড (৪টি ধাপই সম্পন্ন)',
    };
  }

  if (card.consecutivePasses >= 2) {
    const lastMs = card.lastReviewedAt ? Date.parse(card.lastReviewedAt) : 0;
    const elapsedHours = lastMs > 0 ? (nowMs - lastMs) / (1000 * 60 * 60) : 48;
    const hoursRemaining = Math.max(0, Math.ceil(48 - elapsedHours));
    return {
      currentStage: 'retest_48h',
      stageIndex: 4,
      completedStages: 3,
      requires48hWait: hoursRemaining > 0 && card.intervalDays >= 2,
      hoursRemainingForRetest: hoursRemaining,
      labelEn: 'Stage 4 · Delayed 48h Retest + Active Sentence',
      labelBn: 'ধাপ ৪ · ৪৮ ঘণ্টা পর রিট্রেস্ট ও সক্রিয় বাক্য তৈরি',
    };
  }

  if (card.consecutivePasses === 1) {
    return {
      currentStage: 'sentence_production',
      stageIndex: 3,
      completedStages: 2,
      requires48hWait: false,
      hoursRemainingForRetest: 0,
      labelEn: 'Stage 3 · Active Sentence Production',
      labelBn: 'ধাপ ৩ · নিজের বাক্যে প্রয়োগ',
    };
  }

  if (card.reviewCount >= 1) {
    return {
      currentStage: 'speed_tap',
      stageIndex: 2,
      completedStages: 1,
      requires48hWait: false,
      hoursRemainingForRetest: 0,
      labelEn: 'Stage 2 · Speed-Tap Recall',
      labelBn: 'ধাপ ২ · দ্রুত অর্থ শনাক্তকরণ',
    };
  }

  return {
    currentStage: 'encode',
    stageIndex: 1,
    completedStages: 0,
    requires48hWait: false,
    hoursRemainingForRetest: 0,
    labelEn: 'Stage 1 · Visual & Audio Encode',
    labelBn: 'ধাপ ১ · ভিজ্যুয়াল ও অডিও এনকোড',
  };
}

export function buildSpeedTapOptions(
  targetCard: VocabularyCardRecord,
  allCards: readonly VocabularyCardRecord[]
): string[] {
  const distractors = allCards
    .filter((c) => c.id !== targetCard.id && c.meaningEn !== targetCard.meaningEn)
    .map((c) => c.meaningEn)
    .slice(0, 3);

  const fallbackDistractors = [
    'To postpone a scheduled appointment until next week',
    'To summarize a meeting without mentioning the deadline',
    'A formal document used only during airport customs',
  ];

  while (distractors.length < 3) {
    const next = fallbackDistractors[distractors.length];
    if (next && next !== targetCard.meaningEn) distractors.push(next);
    else break;
  }

  return shuffleItemsWithSeed([targetCard.meaningEn, ...distractors], `st:${targetCard.id}`);
}

// ============================================================================
// 6. LingQ 3-Question Interactive Story Boss Quiz Generator
// ============================================================================
export function buildStoryBossQuiz(
  passage: ReaderPassage,
  spotlightWords: readonly ReaderSpotlightWord[]
): StoryBossQuizQuestion[] {
  const questions: StoryBossQuizQuestion[] = [];
  const firstSentence = passage.sentences[0]?.en ?? '';
  const lastSentence = passage.sentences[passage.sentences.length - 1]?.en ?? firstSentence;

  const isGenericMeaning = (meaning: string): boolean =>
    meaning.trim().length < 8 ||
    meaning.toLowerCase().includes('core english word encountered in this reading context');

  const richSpotlights = spotlightWords.filter((w) => !isGenericMeaning(w.entry.meaningEn));

  const fallbackPool = [
    'A temporary agreement to postpone a formal meeting',
    'A sudden weather cancellation with no alternative plan',
    'Ignoring a direct question during a group discussion',
    'A routine financial report submitted once every year',
    'A quiet travel delay caused by an unexpected route change',
  ];

  // Q1 & Q2: High-value spotlight vocabulary meaning in context (only real dictionary definitions)
  for (let i = 0; i < Math.min(2, richSpotlights.length); i += 1) {
    const sw = richSpotlights[i];
    const cleanCorrect = sw.entry.meaningEn.trim();
    const distractorSet = new Set<string>();

    for (const candidate of richSpotlights) {
      if (candidate.normalized === sw.normalized) continue;
      const m = candidate.entry.meaningEn.trim();
      if (m && m !== cleanCorrect) {
        distractorSet.add(m);
      }
      if (distractorSet.size >= 2) break;
    }

    for (let f = 0; f < fallbackPool.length && distractorSet.size < 2; f += 1) {
      const fb = fallbackPool[(i * 2 + f) % fallbackPool.length];
      if (fb !== cleanCorrect) {
        distractorSet.add(fb);
      }
    }

    const otherMeanings = Array.from(distractorSet).slice(0, 2);
    const cleanExplanationMeaning = cleanCorrect.replace(/\.+$/, '');

    questions.push({
      id: `sbq_${passage.id}_w${i + 1}`,
      promptEn: `In this story, what does "${sw.entry.lemma}" mean?`,
      promptBn: `এই গল্পে "${sw.entry.lemma}" শব্দের অর্থ কী?`,
      options: shuffleItemsWithSeed([cleanCorrect, ...otherMeanings], `${passage.id}:w${i}`),
      correctAnswer: cleanCorrect,
      explanationEn: `"${sw.entry.lemma}" (${sw.entry.phonetic}) means: ${cleanExplanationMeaning}.`,
      explanationBn: `"${sw.entry.lemma}"-এর বাংলা অর্থ: ${sw.entry.meaningBn}।`,
    });
  }

  // Opening-scene recall question if fewer than 2 rich dictionary spotlight words exist
  if (questions.length < 2 && firstSentence.length > 10 && firstSentence !== lastSentence) {
    questions.push({
      id: `sbq_${passage.id}_opening`,
      promptEn: `How does "${passage.titleEn}" begin?`,
      promptBn: `"${passage.titleBn}" গল্পটি কীভাবে শুরু হয়?`,
      options: shuffleItemsWithSeed(
        [
          firstSentence,
          'Everyone cancelled the trip early in the morning before leaving home.',
          'The team spent three weeks writing a textbook without speaking to anyone.',
        ],
        `${passage.id}:opening`
      ),
      correctAnswer: firstSentence,
      explanationEn: 'Tracking the opening setup helps anchor context clues for the rest of the passage.',
      explanationBn: 'গল্পের শুরুর ঘটনা মনে রাখলে পুরো অনুচ্ছেদের অর্থ বোঝা সহজ হয়।',
    });
  }

  // Q3: Story comprehension & takeaway check
  const trueLine = lastSentence.length > 10 ? lastSentence : firstSentence;
  questions.push({
    id: `sbq_${passage.id}_comp`,
    promptEn: `Which statement accurately matches the ending or key moment of "${passage.titleEn}"?`,
    promptBn: `"${passage.titleBn}" গল্পের মূল ঘটনা কোন বাক্যের সাথে মিলে যায়?`,
    options: shuffleItemsWithSeed(
      [
        trueLine,
        'Everyone stayed completely silent and walked away without speaking.',
        'The story took place underwater inside a submarine with zero dialogue.',
      ],
      `${passage.id}:comp`
    ),
    correctAnswer: trueLine,
    explanationEn: 'Spotting the exact narrative outcome proves active reading comprehension rather than passive skimming.',
    explanationBn: 'গল্পের সঠিক পরিণতি শনাক্ত করা প্রমাণ করে আপনি অর্থ বুঝে পড়েছেন।',
  });

  // Pad to 3 questions if passage had fewer than 2 distinct sentences and < 2 rich words
  while (questions.length < 3) {
    const idx = questions.length;
    questions.push({
      id: `sbq_${passage.id}_pad_${idx}`,
      promptEn: `What CEFR level is "${passage.titleEn}" designed for?`,
      promptBn: `"${passage.titleBn}" গল্পটি কোন CEFR স্তরের জন্য তৈরি?`,
      options: shuffleItemsWithSeed(
        [passage.cefr, passage.cefr === 'C1' ? 'A1' : 'C1', passage.cefr === 'Pre-A1' ? 'B2' : 'Pre-A1'],
        `${passage.id}:pad:${idx}`
      ),
      correctAnswer: passage.cefr,
      explanationEn: `This passage is graded at CEFR ${passage.cefr} for targeted comprehensible input.`,
      explanationBn: `এই অনুচ্ছেদটি CEFR ${passage.cefr} স্তরের শিক্ষার্থীদের জন্য তৈরি।`,
    });
  }

  return questions.slice(0, 3);
}

// ============================================================================
// 7. HelloTalk Safe CEFR Topic-Locked Rooms & Instant Line-by-Line AI Helper
// ============================================================================
export const COMMUNITY_TOPIC_ROOMS: readonly CommunityTopicRoom[] = [
  {
    id: 'all',
    cefrRange: 'All CEFR',
    titleEn: 'All Safe Rooms',
    titleBn: 'সব নিরাপদ রুম',
    promptEn: 'Explore all moderated language exchange discussions.',
    promptBn: 'সব মডারেশনকৃত ভাষা অনুশীলন আলোচনা দেখুন।',
    tag: '',
  },
  {
    id: 'a1_a2_everyday',
    cefrRange: 'A1–A2',
    titleEn: 'Everyday Confidence',
    titleBn: 'দৈনন্দিন কথোপকথন',
    promptEn: 'Introduce yourself, order food, or ask polite questions in English.',
    promptBn: 'নিজের পরিচয় দিন, খাবার অর্ডার করুন বা ভদ্রভাবে প্রশ্ন লিখুন।',
    tag: 'everyday',
  },
  {
    id: 'b1_b2_career',
    cefrRange: 'B1–B2',
    titleEn: 'Career & Remote Standups',
    titleBn: 'ক্যারিয়ার ও অফিস মিটিং',
    promptEn: 'Practice interview answers, sprint updates, and diplomatic pushback.',
    promptBn: 'ইন্টারভিউ উত্তর, অফিস আপডেট ও পেশাদার আলোচনা অনুশীলন করুন।',
    tag: 'interview',
  },
  {
    id: 'ielts_academic',
    cefrRange: 'B2–C1',
    titleEn: 'IELTS & Academic Debate',
    titleBn: 'IELTS ও একাডেমিক বিতর্ক',
    promptEn: 'Share Task 2 arguments or Speaking Part 3 opinions for line-by-line fixes.',
    promptBn: 'IELTS রাইটিং বা স্পিকিং উত্তর শেয়ার করে সংশোধন নিন।',
    tag: 'ielts',
  },
  {
    id: 'travel_survival',
    cefrRange: 'A2–B1',
    titleEn: 'Travel & Real Surprises',
    titleBn: 'ভ্রমণ ও বাস্তব পরিস্থিতি',
    promptEn: 'Airports, hotels, directions, and unexpected travel twists.',
    promptBn: 'বিমানবন্দর, হোটেল ও ভ্রমণের অপ্রত্যাশিত পরিস্থিতি নিয়ে অনুশীলন।',
    tag: 'travel',
  },
];

const L1_FIX_PATTERNS: ReadonlyArray<{
  regex: RegExp;
  replace: string;
  rule: string;
  bnTip: string;
}> = [
  {
    regex: /\bI am agree\b/gi,
    replace: 'I agree',
    rule: 'Action verb "agree" does not take "am"',
    bnTip: '"agree" নিজেই ক্রিয়া, তাই আগে "am" বসে না ("I agree" সঠিক)।',
  },
  {
    regex: /\bI go yesterday\b/gi,
    replace: 'I went yesterday',
    rule: 'Past time marker "yesterday" requires past tense "went"',
    bnTip: '"yesterday" থাকলে verb-এর past form ("went") ব্যবহার করতে হয়।',
  },
  {
    regex: /\bdid not went\b/gi,
    replace: 'did not go',
    rule: 'After "did not", always use the base verb "go"',
    bnTip: '"did not"-এর পরে সবসময় verb-এর মূল রূপ ("go") বসে।',
  },
  {
    regex: /\bdiscuss about\b/gi,
    replace: 'discuss',
    rule: '"discuss" is transitive — no "about" needed',
    bnTip: '"discuss"-এর পর "about" বসে না (সরাসরি "discuss the topic")।',
  },
  {
    regex: /\bin mute\b/gi,
    replace: 'on mute',
    rule: 'Natural English preposition is "on mute"',
    bnTip: 'সঠিক ইংরেজি ফ্রেজ হলো "on mute" ("in mute" নয়)।',
  },
  {
    regex: /\breturn back\b/gi,
    replace: 'return',
    rule: '"return" already means "go back"',
    bnTip: '"return" মানেই ফিরে আসা, তাই পাশে "back" বাহুল্য।',
  },
  {
    regex: /\bhe don't\b/gi,
    replace: "he doesn't",
    rule: 'Third-person singular uses "doesn\'t"',
    bnTip: 'He/She-এর সাথে "doesn\'t" বসে, "don\'t" নয়।',
  },
];

/**
 * Deterministic instant line-by-line Bangla-L1 & naturalness analyzer
 * used inside Community Peer-Fix and Writing/Dialogue coaching.
 */
export function analyzeLineByLineCorrection(input: string): InstantLineCorrectionResult {
  const original = input.trim();
  let natural = original;
  const edits: Array<{ from: string; to: string; rule: string }> = [];
  const bnNotes: string[] = [];

  for (const pat of L1_FIX_PATTERNS) {
    const match = natural.match(pat.regex);
    if (match) {
      edits.push({ from: match[0], to: pat.replace, rule: pat.rule });
      bnNotes.push(pat.bnTip);
      natural = natural.replace(pat.regex, pat.replace);
    }
  }

  // Capitalize first letter & add ending punctuation if missing
  if (natural.length > 0 && /^[a-z]/.test(natural)) {
    const fixed = natural[0].toUpperCase() + natural.slice(1);
    edits.push({ from: natural[0], to: fixed[0], rule: 'Capitalize sentence opening' });
    natural = fixed;
  }
  if (natural.length > 3 && !/[.!?]$/.test(natural)) {
    natural = `${natural}.`;
  }

  if (edits.length === 0) {
    return {
      hasIssues: false,
      original,
      naturalPhasing: natural,
      englishExplanation: 'Clean, natural phrasing! No common Bangla-L1 interference errors detected.',
      banglaExplanation: 'দারুণ স্বাভাবিক ইংরেজি! কোনো সাধারণ ব্যাকরণগত ত্রুটি পাওয়া যায়নি।',
      edits: [],
    };
  }

  return {
    hasIssues: true,
    original,
    naturalPhasing: natural,
    englishExplanation: edits.map((e) => `${e.from} → ${e.to} (${e.rule})`).join(' · '),
    banglaExplanation: bnNotes.join(' ') || 'বাক্যটি আরও স্বাভাবিক ও প্রাঞ্জল করা হয়েছে।',
    edits,
  };
}
