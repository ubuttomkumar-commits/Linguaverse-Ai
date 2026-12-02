// ============================================================================
// Live Online "Fresh Today" Content & Dynamic Challenge Rotation Engine
// Combines live published D1 content_pipeline_items with date-seeded daily
// mini-stories, trending real-world dialogues, daily vocabulary drops, and
// rotating Boss Challenges so learners always get fresh challenges.
// ============================================================================

import type { GameQuestionItem, PublicGameQuestionView } from './learningGameEngine';
import type { ZeroStartTargetLangCode } from './multiLanguageZeroStartEngine';

export interface FreshDailyStoryDrop {
  id: string;
  dateKey: string;
  targetLang: ZeroStartTargetLangCode;
  cefr: 'Pre-A1' | 'A1' | 'A2' | 'B1' | 'B2';
  topic: string;
  titleEn: string;
  titleBn: string;
  sourceAttribution: string;
  sentences: Array<{
    id: string;
    targetText: string;
    nativeTranslationBn: string;
    phoneticHint?: string;
  }>;
  spotlightWords: Array<{
    word: string;
    ipa: string;
    meaningEn: string;
    meaningBn: string;
  }>;
}

export interface FreshDailyDialogueDrop {
  id: string;
  titleEn: string;
  titleBn: string;
  cefr: 'A1' | 'A2' | 'B1' | 'B2';
  contextEn: string;
  contextBn: string;
  speakerName: string;
  speakerRole: string;
  openingLine: string;
  openingLineBn: string;
  grammarTipTitle: string;
  grammarTipEn: string;
  grammarTipBn: string;
  suggestedReplies: Array<{
    id: string;
    text: string;
    natural: boolean;
    feedbackEn: string;
    feedbackBn: string;
  }>;
}

export interface FreshDailyVocabDrop {
  id: string;
  word: string;
  ipa: string;
  meaningEn: string;
  meaningBn: string;
  exampleSentence: string;
  cefr: 'A1' | 'A2' | 'B1' | 'B2';
  targetLang: ZeroStartTargetLangCode;
}

export interface FreshTodayFeedBundle {
  dateKey: string;
  targetLang: ZeroStartTargetLangCode;
  refreshedAt: string;
  pipelinePublishedCount: number;
  dailyStory: FreshDailyStoryDrop;
  trendingDialogue: FreshDailyDialogueDrop;
  vocabDrops: FreshDailyVocabDrop[];
  rotatingBossGameId: string;
  rotatingBossTitleEn: string;
  rotatingBossTitleBn: string;
  freshBannerNoteEn: string;
  freshBannerNoteBn: string;
}

const ROTATING_STORIES: readonly Omit<FreshDailyStoryDrop, 'dateKey'>[] = [
  {
    id: 'fresh_story_tokyo_remote',
    targetLang: 'en',
    cefr: 'B1',
    topic: 'Global Remote Work',
    titleEn: 'Ten Minutes Before the Live Demo',
    titleBn: 'লাইভ ডেমোর দশ মিনিট আগে',
    sourceAttribution: 'LINGUAVERSE Daily Editorial Desk',
    sentences: [
      {
        id: 'fs_1',
        targetText: 'Amina noticed a small checkout bug ten minutes before the international demo.',
        nativeTranslationBn: 'আন্তর্জাতিক ডেমোর দশ মিনিট আগে আমিনা চেকআউটে একটি ছোট বাগ দেখতে পেলেন।',
      },
      {
        id: 'fs_2',
        targetText: 'Instead of panicking, she shared a clear update and offered a clean workaround.',
        nativeTranslationBn: 'আতঙ্কিত না হয়ে তিনি স্পষ্ট আপডেট দিলেন এবং একটি পরিচ্ছন্ন বিকল্প সমাধান জানালেন।',
      },
      {
        id: 'fs_3',
        targetText: 'The clients appreciated her calm transparency more than a rehearsed pitch.',
        nativeTranslationBn: 'মুখস্থ উপস্থাপনার চেয়ে ক্লায়েন্টরা তাঁর শান্ত স্বচ্ছতাকে বেশি প্রশংসা করলেন।',
      },
    ],
    spotlightWords: [
      {
        word: 'workaround',
        ipa: '/ˈwɜːrk.ə.raʊnd/',
        meaningEn: 'A temporary practical solution to keep moving forward',
        meaningBn: 'সমস্যা এড়িয়ে কাজ চালিয়ে যাওয়ার অস্থায়ী কার্যকর সমাধান',
      },
      {
        word: 'transparency',
        ipa: '/trænsˈpær.ən.si/',
        meaningEn: 'Open, honest communication without hiding issues',
        meaningBn: 'কোনো কিছু না লুকিয়ে স্বচ্ছ ও খোলামেলা যোগাযোগ',
      },
      {
        word: 'rehearsed',
        ipa: '/rɪˈhɜːrst/',
        meaningEn: 'Practiced word-for-word in advance',
        meaningBn: 'আগে থেকে বারবার অনুশীলন করা বা মুখস্থ',
      },
    ],
  },
  {
    id: 'fresh_story_dhaka_cafe',
    targetLang: 'en',
    cefr: 'A2',
    topic: 'Everyday Confidence',
    titleEn: 'A Quiet Table at the Rainy Cafe',
    titleBn: 'বৃষ্টির দিনে ক্যাফের শান্ত টেবিল',
    sourceAttribution: 'LINGUAVERSE Daily Editorial Desk',
    sentences: [
      {
        id: 'fs_4',
        targetText: 'Heavy monsoon rain tapped softly against the glass window of the corner cafe.',
        nativeTranslationBn: 'কোণের ক্যাফেটির কাঁচের জানালায় বর্ষার বৃষ্টি মৃদু শব্দে পড়ছিল।',
      },
      {
        id: 'fs_5',
        targetText: 'Tanvir ordered a warm ginger tea and asked the barista if the Wi-Fi password had changed.',
        nativeTranslationBn: 'তানভীর গরম আদা-চা অর্ডার করলেন এবং বারিস্তাকে জিজ্ঞাসা করলেন ওয়াই-ফাই পাসওয়ার্ড বদলেছে কিনা।',
      },
      {
        id: 'fs_6',
        targetText: 'Speaking out loud felt easier once he stopped translating every word in his head.',
        nativeTranslationBn: 'মনে মনে প্রতিটি শব্দ অনুবাদ করা বন্ধ করতেই জোরে কথা বলা অনেক সহজ মনে হলো।',
      },
    ],
    spotlightWords: [
      {
        word: 'monsoon',
        ipa: '/mɒnˈsuːn/',
        meaningEn: 'Seasonal heavy wind and rain in South Asia',
        meaningBn: 'মৌসুমি বায়ু ও বর্ষাকালীন বৃষ্টি',
      },
      {
        word: 'barista',
        ipa: '/bəˈriː.stə/',
        meaningEn: 'A person trained to prepare and serve coffee or tea',
        meaningBn: 'ক্যাফেতে কফি বা চা প্রস্তুতকারী ব্যক্তি',
      },
      {
        word: 'translating',
        ipa: '/trænzˈleɪ.tɪŋ/',
        meaningEn: 'Converting words from one language to another',
        meaningBn: 'এক ভাষা থেকে অন্য ভাষায় অনুবাদ করা',
      },
    ],
  },
  {
    id: 'fresh_story_airport_gate',
    targetLang: 'en',
    cefr: 'A2',
    topic: 'International Travel',
    titleEn: 'Last Call at Boarding Gate 14',
    titleBn: 'বোর্ডিং গেট ১৪-এ শেষ ঘোষণা',
    sourceAttribution: 'LINGUAVERSE Daily Editorial Desk',
    sentences: [
      {
        id: 'fs_7',
        targetText: 'Nusrat checked the departure board and realized her flight had moved to Gate 14.',
        nativeTranslationBn: 'নুসরাত ডিপারচার বোর্ড দেখে বুঝতে পারলেন তাঁর ফ্লাইট গেট ১৪-এ সরে গেছে।',
      },
      {
        id: 'fs_8',
        targetText: 'She politely asked a gate agent for the fastest shortcut through the concourse.',
        nativeTranslationBn: 'তিনি ভদ্রভাবে এক গেট কর্মীর কাছে কনকোর্স দিয়ে যাওয়ার দ্রুততম পথ জানতে চাইলেন।',
      },
      {
        id: 'fs_9',
        targetText: 'Clear, direct questions saved her ten crucial minutes before boarding closed.',
        nativeTranslationBn: 'স্পষ্ট ও সরাসরি প্রশ্ন বোর্ডিং বন্ধ হওয়ার আগে তাঁর গুরুত্বপূর্ণ দশ মিনিট বাঁচিয়ে দিল।',
      },
    ],
    spotlightWords: [
      {
        word: 'departure',
        ipa: '/dɪˈpɑːr.tʃər/',
        meaningEn: 'The act of leaving, especially a flight or train',
        meaningBn: 'প্রস্থান বা ফ্লাইট ছাড়ার সময়',
      },
      {
        word: 'concourse',
        ipa: '/ˈkɒŋ.kɔːrs/',
        meaningEn: 'A large open central hallway inside an airport or station',
        meaningBn: 'বিমানবন্দর বা স্টেশনের বড় প্রশস্ত করিডর',
      },
      {
        word: 'crucial',
        ipa: '/ˈkruː.ʃəl/',
        meaningEn: 'Extremely important for a decisive outcome',
        meaningBn: 'অত্যন্ত গুরুত্বপূর্ণ ও নির্ণায়ক',
      },
    ],
  },
];

const ROTATING_DIALOGUES: readonly FreshDailyDialogueDrop[] = [
  {
    id: 'fresh_dlg_deadline',
    titleEn: 'Negotiating a Realistic Sprint Timeline',
    titleBn: 'বাস্তবসম্মত স্প্রিন্ট সময়সীমা নিয়ে আলোচনা',
    cefr: 'B1',
    contextEn: 'Your tech lead asks if the payment module can ship tonight, but QA needs one more morning.',
    contextBn: 'আপনার টিম লিড জানতে চাইছেন পেমেন্ট মডিউল আজ রাতেই রিলিজ করা যাবে কিনা, তবে QA-এর আগামীকাল সকাল পর্যন্ত সময় লাগবে।',
    speakerName: 'Elena (Product Lead)',
    speakerRole: 'Product Lead · Remote Standup',
    openingLine: 'Hey! Do you think we can push the checkout update live before 6 PM today?',
    openingLineBn: 'হেই! আজ সন্ধ্যা ৬টার আগে কি আমরা চেকআউট আপডেটটি লাইভ করতে পারব?',
    grammarTipTitle: 'Polite Counter-Proposal with "Could we..." / "So that..."',
    grammarTipEn: 'Acknowledge progress first ("The core code is ready"), then state the realistic time and the benefit ("so QA can verify every edge case").',
    grammarTipBn: 'প্রথমে অগ্রগতি জানান ("মূল কোড প্রস্তুত"), এরপর বাস্তবসম্মত সময় ও তার উপকারিতা বলুন ("যাতে QA সব দিক যাচাই করতে পারে")।',
    suggestedReplies: [
      {
        id: 'r1',
        text: 'The core code is ready, though QA needs tomorrow morning. Could we launch at 11 AM so every payment edge case is verified?',
        natural: true,
        feedbackEn: 'Clear, diplomatic, and solution-oriented — ideal global workplace phrasing.',
        feedbackBn: 'স্পষ্ট, ভদ্র এবং সমাধানমুখী — আন্তর্জাতিক কর্মক্ষেত্রের জন্য দারুণ উত্তর।',
      },
      {
        id: 'r2',
        text: 'No, impossible today, QA did not finish.',
        natural: false,
        feedbackEn: 'Grammatically understandable, but sounds abrupt without offering a concrete alternative time.',
        feedbackBn: 'বোঝা যায়, কিন্তু নির্দিষ্ট বিকল্প সময় না দেওয়ায় কিছুটা রূঢ় শোনাচ্ছে।',
      },
    ],
  },
  {
    id: 'fresh_dlg_hotel',
    titleEn: 'Upgrading a Noisy Hotel Room Politely',
    titleBn: 'ভদ্রভাবে হোটেল রুম পরিবর্তনের অনুরোধ',
    cefr: 'A2',
    contextEn: 'Street traffic outside your room is loud before an early morning presentation.',
    contextBn: 'আগামীকাল সকালের প্রেজেন্টেশনের আগে রাস্তার শব্দে ঘুমাতে অসুবিধা হচ্ছে।',
    speakerName: 'Marcus (Front Desk)',
    speakerRole: 'Hotel Receptionist',
    openingLine: 'Good evening! How is your stay going so far? Is there anything I can help you with?',
    openingLineBn: 'শুভ সন্ধ্যা! আপনার থাকা কেমন চলছে? আমি কি কোনোভাবে সাহায্য করতে পারি?',
    grammarTipTitle: 'Softening Requests with "I was wondering if..."',
    grammarTipEn: '"I was wondering if you have a quieter room available" sounds much warmer than "Give me another room."',
    grammarTipBn: '"I was wondering if..." ব্যবহার করলে অনুরোধটি অনেক নম্র ও স্বাভাবিক শোনায়।',
    suggestedReplies: [
      {
        id: 'r3',
        text: 'Thank you for asking! I have an early presentation tomorrow, so I was wondering if you have a quieter room away from the main street.',
        natural: true,
        feedbackEn: 'Polite, specific, and gives a clear reason that helps reception say yes.',
        feedbackBn: 'ভদ্র ও স্পষ্ট কারণসহ অনুরোধ — এতে রিসেপশনের সাহায্য করা সহজ হয়।',
      },
      {
        id: 'r4',
        text: 'My room is too noisy, change my room immediately.',
        natural: false,
        feedbackEn: 'Direct imperative ("change my room immediately") sounds demanding in English hospitality contexts.',
        feedbackBn: 'সরাসরি আদেশসূচক বাক্য ইংরেজিতে কিছুটা কঠোর শোনায়।',
      },
    ],
  },
];

const ROTATING_VOCAB_POOL: readonly FreshDailyVocabDrop[] = [
  {
    id: 'fv_1',
    word: 'circle back',
    ipa: '/ˈsɜːr.kəl bæk/',
    meaningEn: 'Return to a topic or person later with more details',
    meaningBn: 'পরে আরও তথ্য নিয়ে একই বিষয়ে আবার ফিরে আসা',
    exampleSentence: 'Let me check with finance and circle back to you by 3 PM.',
    cefr: 'B1',
    targetLang: 'en',
  },
  {
    id: 'fv_2',
    word: 'straightforward',
    ipa: '/ˌstreɪtˈfɔːr.wərd/',
    meaningEn: 'Easy to understand and without unnecessary complexity',
    meaningBn: 'সহজবোধ্য ও সরল',
    exampleSentence: 'The new onboarding flow is much more straightforward.',
    cefr: 'B1',
    targetLang: 'en',
  },
  {
    id: 'fv_3',
    word: 'in the meantime',
    ipa: '/ɪn ðə ˈmiːn.taɪm/',
    meaningEn: 'During the period of time before something else happens',
    meaningBn: 'ইতোমধ্যে / এই সময়ের মধ্যে',
    exampleSentence: 'The report exports in two minutes; in the meantime, let us review the agenda.',
    cefr: 'A2',
    targetLang: 'en',
  },
  {
    id: 'fv_4',
    word: 'catch up',
    ipa: '/kætʃ ʌp/',
    meaningEn: 'Reconnect and share recent updates',
    meaningBn: 'খোঁজখবর নেওয়া বা সাম্প্রতিক আপডেট বিনিময় করা',
    exampleSentence: 'It has been months — let us grab coffee and catch up soon!',
    cefr: 'A2',
    targetLang: 'en',
  },
  {
    id: 'fv_5',
    word: 'spot-on',
    ipa: '/ˌspɒtˈɒn/',
    meaningEn: 'Completely accurate or exactly right',
    meaningBn: 'একদম সঠিক / নিখুঁত',
    exampleSentence: 'Your pronunciation of that phrase was spot-on.',
    cefr: 'B2',
    targetLang: 'en',
  },
  {
    id: 'fv_6',
    word: 'break the ice',
    ipa: '/breɪk ði aɪs/',
    meaningEn: 'Say or do something warm to make people feel relaxed',
    meaningBn: 'জড়তা কাটিয়ে কথাবার্তা সহজ করা',
    exampleSentence: 'A quick friendly question always helps break the ice in a new group.',
    cefr: 'B1',
    targetLang: 'en',
  },
];

const ROTATING_BOSS_GAMES: ReadonlyArray<{ id: string; titleEn: string; titleBn: string }> = [
  { id: 'game_daily_boss', titleEn: 'Daily Boss Challenge', titleBn: 'ডেইলি বস চ্যালেঞ্জ' },
  { id: 'game_grammar_battle', titleEn: 'Grammar Battle Arena', titleBn: 'গ্রামার ব্যাটল এরিনা' },
  { id: 'game_vocab_quest', titleEn: 'Vocabulary Quest Blitz', titleBn: 'ভোকাবুলারি কোয়েস্ট ব্লিটজ' },
  { id: 'game_listening_detective', titleEn: 'Listening Detective Case', titleBn: 'লিসেনিং ডিটেকটিভ কেস' },
];

export function hashDateSeed(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash);
}

/**
 * Deterministic Fisher-Yates shuffle for game rounds & option ordering.
 * Never mutates input arrays or canonical server answer keys.
 */
export function shuffleItemsWithSeed<T>(items: readonly T[], seedInput: string): T[] {
  const copy = [...items];
  let seed = hashDateSeed(seedInput) || 1337;
  for (let i = copy.length - 1; i > 0; i -= 1) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const j = seed % (i + 1);
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

export function buildDynamicPublicGameQuestions(
  questions: readonly PublicGameQuestionView[],
  sessionSeed: string
): PublicGameQuestionView[] {
  return shuffleItemsWithSeed(questions, sessionSeed).map((q, idx) => ({
    ...q,
    options: q.options ? shuffleItemsWithSeed(q.options, `${sessionSeed}:opt:${q.id}:${idx}`) : q.options,
  }));
}

export function buildDynamicGameRound(
  questions: readonly GameQuestionItem[],
  sessionSeed: string
): GameQuestionItem[] {
  return shuffleItemsWithSeed(questions, sessionSeed);
}

export function buildFreshTodayFeed(options?: {
  dateKey?: string;
  targetLang?: ZeroStartTargetLangCode;
  publishedPipelineItems?: Array<{
    id: string;
    title: string;
    contentType: string;
    cefrLevel: string;
    bodyText?: string;
    attribution?: string;
  }>;
}): FreshTodayFeedBundle {
  const dateKey = options?.dateKey || new Date().toISOString().slice(0, 10);
  const targetLang: ZeroStartTargetLangCode = options?.targetLang ?? 'en';
  const seed = hashDateSeed(`${dateKey}:${targetLang}`);

  const baseStory = ROTATING_STORIES[seed % ROTATING_STORIES.length];
  const pipelineItems = options?.publishedPipelineItems ?? [];

  // If the Content Pipeline has a published reading/story item in D1, promote it to Today's Story!
  const publishedStory = pipelineItems.find(
    (item) =>
      item.contentType === 'reading_passage' ||
      item.contentType === 'reading' ||
      item.contentType === 'story' ||
      item.contentType === 'lesson'
  );

  const dailyStory: FreshDailyStoryDrop = publishedStory && publishedStory.bodyText
    ? {
        id: `pipeline_${publishedStory.id}`,
        dateKey,
        targetLang,
        cefr: (['Pre-A1', 'A1', 'A2', 'B1', 'B2'].includes(publishedStory.cefrLevel)
          ? publishedStory.cefrLevel
          : 'B1') as FreshDailyStoryDrop['cefr'],
        topic: 'Live Pipeline Edition',
        titleEn: publishedStory.title,
        titleBn: publishedStory.title,
        sourceAttribution: publishedStory.attribution || 'LINGUAVERSE Content Pipeline',
        sentences: publishedStory.bodyText
          .split(/(?<=[.!?])\s+/)
          .filter((s) => s.trim().length > 4)
          .slice(0, 4)
          .map((line, idx) => ({
            id: `pl_s_${idx + 1}`,
            targetText: line.trim(),
            nativeTranslationBn: 'লাইভ কনটেন্ট পাইপলাইন থেকে প্রকাশিত — প্রতিটি শব্দে ট্যাপ করে বাংলা অর্থ ও IPA দেখুন।',
          })),
        spotlightWords: baseStory.spotlightWords,
      }
    : {
        ...baseStory,
        dateKey,
        targetLang,
      };

  const trendingDialogue = ROTATING_DIALOGUES[seed % ROTATING_DIALOGUES.length];
  const shuffledVocab = shuffleItemsWithSeed(ROTATING_VOCAB_POOL, `${dateKey}:vocab:${targetLang}`);
  const boss = ROTATING_BOSS_GAMES[seed % ROTATING_BOSS_GAMES.length];

  return {
    dateKey,
    targetLang,
    refreshedAt: new Date().toISOString(),
    pipelinePublishedCount: pipelineItems.length,
    dailyStory,
    trendingDialogue,
    vocabDrops: shuffledVocab.slice(0, 3),
    rotatingBossGameId: boss.id,
    rotatingBossTitleEn: boss.titleEn,
    rotatingBossTitleBn: boss.titleBn,
    freshBannerNoteEn:
      pipelineItems.length > 0
        ? `Synced with ${pipelineItems.length} live Content Pipeline item(s) · Refreshed for ${dateKey}`
        : `Daily rotation active for ${dateKey} · Fresh story, dialogue, 3 vocab chunks & Boss Quest`,
    freshBannerNoteBn:
      pipelineItems.length > 0
        ? `${pipelineItems.length}টি লাইভ কনটেন্ট পাইপলাইন আইটেমের সাথে সিঙ্ক করা · ${dateKey}`
        : `${dateKey}-এর নতুন গল্প, ডায়ালগ, ৩টি ভোকাবুলারি ও বস চ্যালেঞ্জ প্রস্তুত`,
  };
}
