import { CURRICULUM_COURSES } from './curriculumData';
import { IMMERSION_PASSAGES } from './immersionReaderEngine';
import {
  INFINITE_SENTENCE_POOL,
  INFINITE_STORY_POOL,
  selectFreshUnseenSentences,
  type FreshSentenceItem,
} from './infiniteContentEngine';
import { BUILTIN_LEARNING_GAMES } from './learningGameEngine';
import { ROTATING_INSPECTOR_EXAMPLES, type RotatingInspectorExample } from './sentenceInspectorEngine';

export interface WordOfTheMomentItem {
  lemma: string;
  phonetic: string;
  partOfSpeech: string;
  cefr: string;
  meaningEn: string;
  meaningBn: string;
  exampleEn: string;
  exampleBn: string;
}

export interface LivePlatformShowcasePayload {
  ok: true;
  generatedAt: string;
  dataSource: 'cloudflare_d1_live' | 'express_live' | 'catalog_snapshot';
  verifiedCounts: {
    supportedTargetLanguages: number;
    structuredCourses: number;
    verifiedLessons: number;
    playableGames: number;
    readingStories: number;
    autoFreshPipelineDrops: number;
  };
  supportedLanguageCodes: string[];
  sentenceOfTheDay: FreshSentenceItem;
  freshSentenceBatch: FreshSentenceItem[];
  wordOfTheMoment: WordOfTheMomentItem;
  rotatingWordDeck: WordOfTheMomentItem[];
  rotatingMistakeExamples: RotatingInspectorExample[];
}

const CURATED_WORD_POOL: readonly WordOfTheMomentItem[] = [
  {
    lemma: 'workaround',
    phonetic: '/ˈwɜːrk.ə.raʊnd/',
    partOfSpeech: 'noun',
    cefr: 'B2',
    meaningEn: 'A practical temporary solution when the standard method is blocked.',
    meaningBn: 'মূল পদ্ধতি কাজ না করলে এগিয়ে যাওয়ার জন্য তাৎক্ষণিক কার্যকর বিকল্প উপায়।',
    exampleEn: 'We shipped a clean workaround ten minutes before the client demo.',
    exampleBn: 'ক্লায়েন্ট ডেমোর দশ মিনিট আগে আমরা একটি চমৎকার বিকল্প সমাধান চালু করেছি।',
  },
  {
    lemma: 'align',
    phonetic: '/əˈlaɪn/',
    partOfSpeech: 'verb',
    cefr: 'B2',
    meaningEn: 'To bring people, timelines, or goals into clear agreement.',
    meaningBn: 'সবার লক্ষ্য, সময়সূচি বা মতামত একসাথে সমন্বয় করা।',
    exampleEn: 'Let us align on the release timeline before Friday afternoon.',
    exampleBn: 'শুক্রবার বিকেলের আগে চলুন রিলিজ সময়সূচি নিয়ে আমরা একমত হই।',
  },
  {
    lemma: 'hesitate',
    phonetic: '/ˈhez.ɪ.teɪt/',
    partOfSpeech: 'verb',
    cefr: 'B1',
    meaningEn: 'To pause briefly before speaking or acting because of uncertainty.',
    meaningBn: 'দ্বিধা বা অনিশ্চয়তার কারণে কথা বলতে বা সিদ্ধান্ত নিতে একটু থেমে যাওয়া।',
    exampleEn: 'Do not hesitate to ask for clarification during an interview.',
    exampleBn: 'ইন্টারভিউয়ের সময় কোনো কিছু স্পষ্টভাবে বুঝতে প্রশ্ন করতে দ্বিধা করবেন না।',
  },
  {
    lemma: 'trade-off',
    phonetic: '/ˈtreɪd.ɒf/',
    partOfSpeech: 'noun',
    cefr: 'B2',
    meaningEn: 'A balanced choice where gaining one benefit requires accepting a smaller compromise.',
    meaningBn: 'দুটি সুবিধার মধ্যে ভারসাম্য রেখে একটিকে বেছে নেওয়ার বাস্তবসম্মত সিদ্ধান্ত।',
    exampleEn: 'She calmly explained the trade-off between launch speed and extra scope.',
    exampleBn: 'তিনি শান্তভাবে দ্রুত রিলিজ ও বাড়তি ফিচারের মধ্যকার ভারসাম্য ব্যাখ্যা করলেন।',
  },
  {
    lemma: 'concise',
    phonetic: '/kənˈsaɪs/',
    partOfSpeech: 'adjective',
    cefr: 'B2',
    meaningEn: 'Expressing clear meaning in few, well-chosen words without fluff.',
    meaningBn: 'অতিরিক্ত কথা বাদ দিয়ে অল্প ও স্পষ্ট শব্দে মূল ভাব প্রকাশ করা।',
    exampleEn: 'Keep your standup update concise so every teammate gets time to speak.',
    exampleBn: 'আপনার স্ট্যান্ডআপ আপডেটটি সংক্ষিপ্ত ও স্পষ্ট রাখুন যাতে সবাই বলার সুযোগ পায়।',
  },
  {
    lemma: 'clarify',
    phonetic: '/ˈklær.ə.faɪ/',
    partOfSpeech: 'verb',
    cefr: 'B1',
    meaningEn: 'To make a statement or question easier to understand by removing confusion.',
    meaningBn: 'কোনো বিষয় বা প্রশ্নকে আরও সহজ ও পরিষ্কার করে বোঝানো।',
    exampleEn: 'Could you clarify whether the deadline is Tuesday or Wednesday?',
    exampleBn: 'ডেডলাইন কি মঙ্গলবার না বুধবার, সেটি কি একটু পরিষ্কার করে বলবেন?',
  },
  {
    lemma: 'follow up',
    phonetic: '/ˈfɒl.oʊ ʌp/',
    partOfSpeech: 'phrasal verb',
    cefr: 'B1',
    meaningEn: 'To check back politely on an earlier message, task, or promise.',
    meaningBn: 'আগের কোনো বার্তা, কাজ বা আলোচনার অগ্রগতি ভদ্রভাবে খোঁজ নেওয়া।',
    exampleEn: 'I am writing to follow up on the proposal I sent on Monday.',
    exampleBn: 'সোমবার পাঠানো প্রস্তাবনাটির বিষয়ে খোঁজ নেওয়ার জন্য আমি লিখছি।',
  },
  {
    lemma: 'milestone',
    phonetic: '/ˈmaɪl.stoʊn/',
    partOfSpeech: 'noun',
    cefr: 'B2',
    meaningEn: 'A clear, measurable checkpoint marking real progress in a project or goal.',
    meaningBn: 'কোনো প্রজেক্ট বা লক্ষ্যের পথে স্পষ্ট ও পরিমাপযোগ্য গুরুত্বপূর্ণ মাইলফলক।',
    exampleEn: 'Finishing ten real speaking sessions was my biggest fluency milestone.',
    exampleBn: 'দশটি বাস্তব স্পিকিং সেশন সম্পন্ন করা আমার ফ্লুয়েন্সির সবচেয়ে বড় মাইলফলক ছিল।',
  },
];

function hashDaySeed(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function buildLivePlatformShowcase(options?: {
  nowIso?: string;
  dataSource?: LivePlatformShowcasePayload['dataSource'];
  dbGamesCount?: number;
  dbPublishedPipelineCount?: number;
  dbLessonsCount?: number;
}): LivePlatformShowcasePayload {
  const nowIso = options?.nowIso ?? new Date().toISOString();
  const dayKey = nowIso.slice(0, 10);

  const builtinLessonsCount = CURRICULUM_COURSES.reduce(
    (sum, course) => sum + course.modules.reduce((mSum, mod) => mSum + mod.lessons.length, 0),
    0
  );

  const freshSelection = selectFreshUnseenSentences({
    targetLang: 'en',
    cefr: 'ALL',
    excludeHashes: [],
    count: 4,
    seed: `showcase:${dayKey}`,
  });
  const sentenceOfTheDay = freshSelection.items[0] ?? INFINITE_SENTENCE_POOL[0];

  const fullWordDeck: WordOfTheMomentItem[] = [...CURATED_WORD_POOL];
  const dayIdx = hashDaySeed(dayKey) % fullWordDeck.length;
  const wordOfTheMoment = fullWordDeck[dayIdx] ?? CURATED_WORD_POOL[0];

  const orderedWordDeck = [
    ...fullWordDeck.slice(dayIdx),
    ...fullWordDeck.slice(0, dayIdx),
  ].slice(0, 6);

  const playableGames = Math.max(BUILTIN_LEARNING_GAMES.length, Number(options?.dbGamesCount ?? 0));
  const autoFreshDrops = Math.max(0, Number(options?.dbPublishedPipelineCount ?? 0));
  const verifiedLessons = Math.max(builtinLessonsCount, Number(options?.dbLessonsCount ?? 0));
  const readingStories = IMMERSION_PASSAGES.length + INFINITE_STORY_POOL.length + autoFreshDrops;

  const supportedLanguageCodes = ['EN', 'BN', 'ES', 'FR', 'DE', 'JA', 'KO', 'AR'];

  return {
    ok: true,
    generatedAt: nowIso,
    dataSource: options?.dataSource ?? 'catalog_snapshot',
    verifiedCounts: {
      supportedTargetLanguages: supportedLanguageCodes.length,
      structuredCourses: CURRICULUM_COURSES.length,
      verifiedLessons,
      playableGames,
      readingStories,
      autoFreshPipelineDrops: autoFreshDrops,
    },
    supportedLanguageCodes,
    sentenceOfTheDay,
    freshSentenceBatch: freshSelection.items,
    wordOfTheMoment,
    rotatingWordDeck: orderedWordDeck,
    rotatingMistakeExamples: [...ROTATING_INSPECTOR_EXAMPLES],
  };
}
