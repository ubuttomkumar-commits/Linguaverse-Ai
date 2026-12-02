/**
 * Pure Domain Engine for PRD v9.0 Part 6 — Server-Validated Learning Game Engine
 * - Every game maps to a measurable CEFR learning objective & 3D World realm.
 * - Server-authoritative grading: client-claimed scores/XP are ignored.
 * - Anti-cheat protections: minimum realistic timing check, answer-key validation,
 *   replay prevention (single completion per session), bounded XP awards.
 * - No pay-to-win advantage, no fabricated completions or fake leaderboard entries.
 */

import { EXTENDED_LEARNING_GAMES } from './learningGameCatalogExtended';

export type GameSkillCategory =
  | 'vocabulary'
  | 'grammar'
  | 'listening'
  | 'reading'
  | 'writing'
  | 'speaking'
  | 'mixed';

export type GameCefrLevel = 'Pre-A1' | 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2';

export type GameDifficulty = 'beginner' | 'standard' | 'challenge' | 'boss';

export type GameRealmId =
  | 'word_island'
  | 'grammar_kingdom'
  | 'listening_forest'
  | 'sentence_city'
  | 'speaking_mountain'
  | 'conversation_universe'
  | 'story_valley'
  | 'knowledge_castle';

export type GameQuestionFormat =
  | 'multiple_choice'
  | 'error_hunt'
  | 'sentence_order'
  | 'listening_prompt'
  | 'fill_repair';

export interface GameQuestionItem {
  id: string;
  format: GameQuestionFormat;
  promptEn: string;
  promptBn: string;
  contextPassageEn?: string;
  spokenAudioTextEn?: string;
  options?: string[];
  scrambledTokens?: string[];
  acceptedAnswers: string[];
  explanationEn: string;
  explanationBn: string;
  objectiveTag: string;
}

export interface LearningGameDefinition {
  id: string;
  slug: string;
  titleEn: string;
  titleBn: string;
  descriptionEn: string;
  descriptionBn: string;
  skill: GameSkillCategory;
  cefrLevel: GameCefrLevel;
  difficulty: GameDifficulty;
  realmId: GameRealmId;
  learningObjectives: string[];
  instructionsEn: string;
  instructionsBn: string;
  questionSource: 'curated_catalog' | 'admin_managed';
  accessibilityNotes: string;
  maxXpReward: number;
  passThresholdPercent: number;
  publishedStatus: 'draft' | 'published' | 'paused' | 'archived';
  version: number;
  questions: GameQuestionItem[];
}

export interface PublicGameQuestionView {
  id: string;
  format: GameQuestionFormat;
  promptEn: string;
  promptBn: string;
  contextPassageEn?: string;
  spokenAudioTextEn?: string;
  options?: string[];
  scrambledTokens?: string[];
  objectiveTag: string;
}

export interface PublicLearningGameView extends Omit<LearningGameDefinition, 'questions'> {
  questionCount: number;
  questions: PublicGameQuestionView[];
}

export interface GameAnswerSubmission {
  questionId: string;
  response: string;
}

export interface GradedGameQuestionResult {
  questionId: string;
  submitted: string;
  correct: boolean;
  canonicalAnswer: string;
  explanationEn: string;
  explanationBn: string;
  objectiveTag: string;
}

export interface ServerGradedGameResult {
  gameId: string;
  realmId: GameRealmId;
  skill: GameSkillCategory;
  correctCount: number;
  totalQuestions: number;
  accuracyPercent: number;
  passed: boolean;
  starsEarned: 0 | 1 | 2 | 3;
  serverVerifiedXp: number;
  antiCheatFlags: string[];
  questionResults: GradedGameQuestionResult[];
  elapsedMs: number;
}

export interface DailyQuestItem {
  id: string;
  titleEn: string;
  titleBn: string;
  targetCount: number;
  currentCount: number;
  completed: boolean;
  xpBonus: number;
  actionRoute: string;
}

export const GAME_SKILL_CATEGORIES: readonly GameSkillCategory[] = [
  'vocabulary',
  'grammar',
  'listening',
  'reading',
  'writing',
  'speaking',
  'mixed',
] as const;

export const GAME_CEFR_LEVELS: readonly GameCefrLevel[] = [
  'Pre-A1',
  'A1',
  'A2',
  'B1',
  'B2',
  'C1',
  'C2',
] as const;

export const BUILTIN_LEARNING_GAMES: readonly LearningGameDefinition[] = [
  {
    id: 'game_vocab_quest',
    slug: 'vocabulary-quest',
    titleEn: 'Vocabulary Quest',
    titleBn: 'ভোকাবুলারি কোয়েস্ট',
    descriptionEn: 'Unlock high-frequency workplace and everyday English collocations through real context clues.',
    descriptionBn: 'বাস্তব প্রেক্ষাপটের মাধ্যমে প্রতিদিনের ও কর্মক্ষেত্রের ইংরেজি শব্দভাণ্ডার আয়ত্ত করুন।',
    skill: 'vocabulary',
    cefrLevel: 'A2',
    difficulty: 'beginner',
    realmId: 'word_island',
    learningObjectives: [
      'Choose natural verb-noun collocations over literal word-for-word translations',
      'Infer word meaning from contextual sentences',
    ],
    instructionsEn: 'Select the most natural English word or collocation for each real-life context.',
    instructionsBn: 'প্রতিটি বাস্তব বাক্যের জন্য সবচেয়ে স্বাভাবিক ইংরেজি শব্দটি বেছে নিন।',
    questionSource: 'curated_catalog',
    accessibilityNotes: 'Full keyboard selection (1-4 / Enter), screen-reader labels, zero forced timers.',
    maxXpReward: 50,
    passThresholdPercent: 60,
    publishedStatus: 'published',
    version: 1,
    questions: [
      {
        id: 'vq_1',
        format: 'multiple_choice',
        promptEn: 'Before we confirm the delivery date, let us ____ a quick decision.',
        promptBn: 'ডেলিভারির তারিখ নিশ্চিত করার আগে চলুন দ্রুত একটি সিদ্ধান্ত নিই।',
        options: ['make', 'do', 'take out', 'build'],
        acceptedAnswers: ['make'],
        explanationEn: 'In natural English, we "make a decision" rather than "do a decision".',
        explanationBn: 'ইংরেজিতে "do a decision" নয়, বরং "make a decision" স্বাভাবিক কলোকেশন।',
        objectiveTag: 'collocation:make_decision',
      },
      {
        id: 'vq_2',
        format: 'multiple_choice',
        promptEn: 'The train was delayed, so we arrived 20 minutes ____ schedule.',
        promptBn: 'ট্রেন দেরি করায় আমরা নির্ধারিত সময়ের ২০ মিনিট পরে পৌঁছালাম।',
        options: ['behind', 'under', 'back', 'down'],
        acceptedAnswers: ['behind'],
        explanationEn: '"Behind schedule" is the standard phrase meaning later than planned.',
        explanationBn: 'নির্ধারিত সময়ের চেয়ে দেরিতে বোঝাতে "behind schedule" ব্যবহৃত হয়।',
        objectiveTag: 'collocation:behind_schedule',
      },
      {
        id: 'vq_3',
        format: 'multiple_choice',
        promptEn: 'Could you ____ an eye on my bag while I buy a ticket?',
        promptBn: 'আমি টিকিট কেনার সময় আপনি কি একটু আমার ব্যাগটার দিকে খেয়াল রাখবেন?',
        options: ['keep', 'hold', 'put', 'see'],
        acceptedAnswers: ['keep'],
        explanationEn: '"Keep an eye on" means to watch or look after something briefly.',
        explanationBn: 'কিছুক্ষণ খেয়াল রাখা অর্থে "keep an eye on" প্রাকৃতিক ইংরেজি অভিব্যক্তি।',
        objectiveTag: 'idiom:keep_an_eye_on',
      },
      {
        id: 'vq_4',
        format: 'multiple_choice',
        promptEn: 'Her presentation was clear and ____, so everyone understood the budget immediately.',
        promptBn: 'তার প্রেজেন্টেশনটি পরিষ্কার এবং সংক্ষিপ্ত ছিল, তাই সবাই বাজেটটি দ্রুত বুঝেছে।',
        options: ['concise', 'crowded', 'noisy', 'fragile'],
        acceptedAnswers: ['concise'],
        explanationEn: '"Concise" describes clear communication without unnecessary words.',
        explanationBn: 'অপ্রয়োজনীয় শব্দ ছাড়া স্পষ্ট ও সংক্ষিপ্ত উপস্থাপনাকে "concise" বলে।',
        objectiveTag: 'vocabulary:concise',
      },
    ],
  },
  {
    id: 'game_context_clue_mission',
    slug: 'context-clue-mission',
    titleEn: 'Context Clue Mission',
    titleBn: 'কনটেক্সট ক্লু মিশন',
    descriptionEn: 'Upgrade repetitive basic words to precise B1-B2 alternatives for emails and interviews.',
    descriptionBn: 'ইমেইল ও ইন্টারভিউতে সাধারণ শব্দের বদলে আরও উপযুক্ত ও স্পষ্ট ইংরেজি শব্দ ব্যবহার করুন।',
    skill: 'vocabulary',
    cefrLevel: 'B1',
    difficulty: 'standard',
    realmId: 'word_island',
    learningObjectives: [
      'Select register-appropriate synonyms in workplace contexts',
      'Distinguish subtle nuance between near-synonyms',
    ],
    instructionsEn: 'Pick the word that fits both the meaning and professional tone of each sentence.',
    instructionsBn: 'বাক্যের অর্থ ও পেশাদার সুরের সাথে মানানসই শব্দটি বেছে নিন।',
    questionSource: 'curated_catalog',
    accessibilityNotes: 'Keyboard navigable radio options with plain-text explanations.',
    maxXpReward: 60,
    passThresholdPercent: 60,
    publishedStatus: 'published',
    version: 1,
    questions: [
      {
        id: 'ccm_1',
        format: 'multiple_choice',
        promptEn: 'Which word best replaces "big" in: "Switching to solar power produced a big reduction in costs."?',
        promptBn: 'পেশাদার রিপোর্টে "big reduction"-এর বদলে কোন শব্দটি সবচেয়ে উপযুক্ত?',
        options: ['substantial', 'tall', 'heavy', 'loud'],
        acceptedAnswers: ['substantial'],
        explanationEn: '"Substantial reduction" sounds precise and natural in business and academic writing.',
        explanationBn: 'ব্যবসায়িক বা একাডেমিক লেখায় বড় পরিবর্তন বোঝাতে "substantial" সবচেয়ে মানানসই।',
        objectiveTag: 'register:substantial',
      },
      {
        id: 'ccm_2',
        format: 'multiple_choice',
        promptEn: 'The client asked us to ____ the timeline so the launch happens two weeks earlier.',
        promptBn: 'ক্লায়েন্ট সময়সূচি এগিয়ে আনতে বলেছেন যাতে লঞ্চ দুই সপ্তাহ আগে হয়।',
        options: ['accelerate', 'postpone', 'cancel', 'hesitate'],
        acceptedAnswers: ['accelerate'],
        explanationEn: '"Accelerate" means to speed up or move a schedule forward.',
        explanationBn: 'গতি বাড়ানো বা সময়সূচি এগিয়ে আনা বোঝাতে "accelerate" ব্যবহৃত হয়।',
        objectiveTag: 'vocabulary:accelerate',
      },
      {
        id: 'ccm_3',
        format: 'multiple_choice',
        promptEn: 'Because the instructions were ____, two teammates interpreted the task differently.',
        promptBn: 'নির্দেশনা অস্পষ্ট থাকায় দুইজন সহকর্মী কাজটি ভিন্নভাবে বুঝেছিলেন।',
        options: ['ambiguous', 'transparent', 'accurate', 'punctual'],
        acceptedAnswers: ['ambiguous'],
        explanationEn: '"Ambiguous" means open to more than one interpretation.',
        explanationBn: 'একাধিক অর্থে বোঝা যায় এমন অস্পষ্ট বক্তব্যকে "ambiguous" বলা হয়।',
        objectiveTag: 'vocabulary:ambiguous',
      },
    ],
  },
  {
    id: 'game_grammar_battle',
    slug: 'grammar-battle',
    titleEn: 'Grammar Battle',
    titleBn: 'গ্রামার ব্যাটল',
    descriptionEn: 'Spot and fix high-frequency Bangla-to-English tense, preposition, and auxiliary traps.',
    descriptionBn: 'বাংলা থেকে ইংরেজিতে হওয়া সাধারণ টেন্স, প্রিপজিশন ও অক্সিলিয়ারি ভুলগুলো চিহ্নিত ও সংশোধন করুন।',
    skill: 'grammar',
    cefrLevel: 'A2',
    difficulty: 'standard',
    realmId: 'grammar_kingdom',
    learningObjectives: [
      'Eliminate redundant auxiliaries ("I am agree" -> "I agree")',
      'Use transitive verbs without extra prepositions ("discuss" not "discuss about")',
    ],
    instructionsEn: 'Choose the grammatically accurate correction for each common learner trap.',
    instructionsBn: 'প্রতিটি সাধারণ ভুলের সঠিক গ্রামার সংশোধনটি নির্বাচন করুন।',
    questionSource: 'curated_catalog',
    accessibilityNotes: 'High-contrast error comparison with Bangla and English rule explanations.',
    maxXpReward: 60,
    passThresholdPercent: 60,
    publishedStatus: 'published',
    version: 1,
    questions: [
      {
        id: 'gb_1',
        format: 'error_hunt',
        promptEn: 'Fix the error: "I am agree with your proposal."',
        promptBn: 'ভুলটি ঠিক করুন: "I am agree with your proposal."',
        options: [
          'I agree with your proposal.',
          'I am agreeing with your proposal always.',
          'I have agree with your proposal.',
          'I agreed am with your proposal.',
        ],
        acceptedAnswers: ['I agree with your proposal.'],
        explanationEn: '"Agree" is a main verb, not an adjective, so do not put "am" before it.',
        explanationBn: '"Agree" নিজেই মূল ক্রিয়া, তাই এর আগে "am" বসে না।',
        objectiveTag: 'l1_trap:agree_no_be',
      },
      {
        id: 'gb_2',
        format: 'error_hunt',
        promptEn: 'Fix the error: "Let us discuss about the project timeline today."',
        promptBn: 'ভুলটি ঠিক করুন: "Let us discuss about the project timeline today."',
        options: [
          'Let us discuss the project timeline today.',
          'Let us discuss on the project timeline today.',
          'Let us discussed about the project timeline today.',
          'Let us to discuss the project timeline today.',
        ],
        acceptedAnswers: ['Let us discuss the project timeline today.'],
        explanationEn: '"Discuss" directly takes an object (no "about"). Use "talk about" if you want "about".',
        explanationBn: '"Discuss"-এর পরে "about" বসে না; সরাসরি বিষয়টি বসে।',
        objectiveTag: 'l1_trap:discuss_no_about',
      },
      {
        id: 'gb_3',
        format: 'error_hunt',
        promptEn: 'Fix the error: "I am working at this company since 2023."',
        promptBn: 'ভুলটি ঠিক করুন: "I am working at this company since 2023."',
        options: [
          'I have been working at this company since 2023.',
          'I work at this company since 2023.',
          'I was working at this company since 2023.',
          'I am worked at this company since 2023.',
        ],
        acceptedAnswers: ['I have been working at this company since 2023.'],
        explanationEn: 'Use present perfect continuous ("have been working") for actions that started in the past and continue now.',
        explanationBn: 'অতীতে শুরু হয়ে এখনো চলছে এমন কাজে "since"-এর সাথে "have been + verb-ing" ব্যবহৃত হয়।',
        objectiveTag: 'tense:present_perfect_continuous',
      },
      {
        id: 'gb_4',
        format: 'error_hunt',
        promptEn: 'Fix the error: "Did you went to the interview yesterday?"',
        promptBn: 'ভুলটি ঠিক করুন: "Did you went to the interview yesterday?"',
        options: [
          'Did you go to the interview yesterday?',
          'Did you going to the interview yesterday?',
          'Were you went to the interview yesterday?',
          'Do you went to the interview yesterday?',
        ],
        acceptedAnswers: ['Did you go to the interview yesterday?'],
        explanationEn: 'After "did", always use the base form of the verb ("go", not "went").',
        explanationBn: '"Did"-এর পরে মূল ক্রিয়ার base form ("go") বসে, past form নয়।',
        objectiveTag: 'tense:did_plus_base_verb',
      },
    ],
  },
  {
    id: 'game_sentence_builder',
    slug: 'sentence-builder',
    titleEn: 'Sentence Builder',
    titleBn: 'সেন্টেন্স বিল্ডার',
    descriptionEn: 'Assemble natural English Subject-Verb-Object sentences from scrambled word tiles.',
    descriptionBn: 'এলোমেলো শব্দ সাজিয়ে সঠিক SVO ক্রমে স্বাভাবিক ইংরেজি বাক্য তৈরি করুন।',
    skill: 'grammar',
    cefrLevel: 'A2',
    difficulty: 'standard',
    realmId: 'sentence_city',
    learningObjectives: [
      'Convert SOV thought patterns into clean English SVO word order',
      'Form polite indirect questions without auxiliary inversion errors',
    ],
    instructionsEn: 'Tap the word tiles in order (or type the sentence) to build a natural English sentence.',
    instructionsBn: 'সঠিক ক্রমে শব্দগুলো সাজিয়ে একটি স্বাভাবিক ইংরেজি বাক্য গঠন করুন।',
    questionSource: 'curated_catalog',
    accessibilityNotes: 'Supports both tap-to-order tiles and keyboard text entry.',
    maxXpReward: 65,
    passThresholdPercent: 60,
    publishedStatus: 'published',
    version: 1,
    questions: [
      {
        id: 'sb_1',
        format: 'sentence_order',
        promptEn: 'Build the polite question: "আপনি কি বলতে পারেন স্টেশনটা কোথায়?"',
        promptBn: 'ভদ্রভাবে জিজ্ঞাসা করুন: "আপনি কি বলতে পারেন স্টেশনটা কোথায়?"',
        scrambledTokens: ['Could', 'you', 'tell', 'me', 'where', 'the', 'station', 'is?'],
        acceptedAnswers: ['Could you tell me where the station is?', 'Could you tell me where the station is'],
        explanationEn: 'In indirect questions ("Could you tell me..."), keep subject + verb order ("where the station is").',
        explanationBn: 'ভদ্র পরোক্ষ প্রশ্নে "where is the station" নয়, বরং "where the station is" সঠিক ক্রম।',
        objectiveTag: 'word_order:indirect_question',
      },
      {
        id: 'sb_2',
        format: 'sentence_order',
        promptEn: 'Build the workplace update: "আমি বিকেলের মধ্যে রিপোর্টটি পাঠাব।"',
        promptBn: 'কর্মক্ষেত্রের বাক্য সাজান: "আমি বিকেলের মধ্যে রিপোর্টটি পাঠাব।"',
        scrambledTokens: ['I', 'will', 'send', 'the', 'report', 'by', 'this', 'afternoon.'],
        acceptedAnswers: ['I will send the report by this afternoon.', 'I will send the report by this afternoon'],
        explanationEn: 'English places Subject ("I") + Verb ("will send") + Object ("the report") before the time phrase.',
        explanationBn: 'ইংরেজিতে Subject + Verb + Object আগে বসে এবং সময়ের অংশটি বাক্যের শেষে যায়।',
        objectiveTag: 'word_order:svo_time_end',
      },
      {
        id: 'sb_3',
        format: 'sentence_order',
        promptEn: 'Build the delay notice: "ট্র্যাফিকের কারণে আমার দশ মিনিট দেরি হচ্ছে।"',
        promptBn: 'বাক্যটি সাজান: "ট্র্যাফিকের কারণে আমার দশ মিনিট দেরি হচ্ছে।"',
        scrambledTokens: ['I', 'am', 'running', 'ten', 'minutes', 'late', 'because', 'of', 'traffic.'],
        acceptedAnswers: [
          'I am running ten minutes late because of traffic.',
          'I am running ten minutes late because of traffic',
        ],
        explanationEn: '"Running ten minutes late" is an idiomatic, natural way to update a colleague.',
        explanationBn: '"Running ten minutes late" সহকর্মীকে দেরি জানানোর খুব স্বাভাবিক ইংরেজি রূপ।',
        objectiveTag: 'word_order:running_late',
      },
    ],
  },
  {
    id: 'game_listen_and_choose',
    slug: 'listen-and-choose',
    titleEn: 'Listen and Choose',
    titleBn: 'লিসেন অ্যান্ড চুজ',
    descriptionEn: 'Hear short real-world audio clips with optional transcript controls and catch key details.',
    descriptionBn: 'সংক্ষিপ্ত অডিও শুনে মূল তথ্য শনাক্ত করুন (ট্রান্সক্রিপ্ট সহায়তা সহ)।',
    skill: 'listening',
    cefrLevel: 'A2',
    difficulty: 'standard',
    realmId: 'listening_forest',
    learningObjectives: [
      'Identify time, platform, and schedule changes in spoken announcements',
      'Comprehend polite requests in everyday dialogues',
    ],
    instructionsEn: 'Press Play Audio (or toggle transcript for accessibility), then answer the comprehension clue.',
    instructionsBn: 'অডিও শুনুন (প্রয়োজনে ট্রান্সক্রিপ্ট দেখুন) এবং সঠিক উত্তরটি নির্বাচন করুন।',
    questionSource: 'curated_catalog',
    accessibilityNotes: 'Always includes an on-demand transcript toggle so deaf/hard-of-hearing learners and muted devices have full access.',
    maxXpReward: 55,
    passThresholdPercent: 60,
    publishedStatus: 'published',
    version: 1,
    questions: [
      {
        id: 'lc_1',
        format: 'listening_prompt',
        promptEn: 'Where should passengers go to board the 4:15 express train?',
        promptBn: '৪:১৫-এর এক্সপ্রেস ট্রেনে উঠতে যাত্রীদের কোথায় যেতে হবে?',
        spokenAudioTextEn:
          'Attention passengers. The four fifteen express train to Brighton has moved from Platform 3 to Platform 7 due to track maintenance.',
        options: ['Platform 7', 'Platform 3', 'Gate 4', 'Main ticket hall'],
        acceptedAnswers: ['Platform 7'],
        explanationEn: 'The announcement states the train moved FROM Platform 3 TO Platform 7.',
        explanationBn: 'ঘোষণায় বলা হয়েছে ট্রেনটি প্ল্যাটফর্ম ৩ থেকে প্ল্যাটফর্ম ৭-এ সরানো হয়েছে।',
        objectiveTag: 'listening:schedule_change',
      },
      {
        id: 'lc_2',
        format: 'listening_prompt',
        promptEn: 'What does the caller ask the receptionist to do?',
        promptBn: 'ফোনকারী রিসেপশনিস্টকে কী করতে অনুরোধ করেছেন?',
        spokenAudioTextEn:
          'Hi, this is Nadia Rahman. I have a dental checkup tomorrow at ten, but my flight was rescheduled. Could we move my appointment to Thursday afternoon?',
        options: [
          'Reschedule the appointment to Thursday afternoon',
          'Cancel the appointment permanently',
          'Confirm the 10:00 AM slot tomorrow',
          'Book a flight ticket',
        ],
        acceptedAnswers: ['Reschedule the appointment to Thursday afternoon'],
        explanationEn: 'She asks to move her appointment from tomorrow at 10 to Thursday afternoon.',
        explanationBn: 'তিনি আগামীকালের অ্যাপয়েন্টমেন্ট বৃহস্পতিবার বিকেলে সরিয়ে নিতে অনুরোধ করেছেন।',
        objectiveTag: 'listening:polite_reschedule',
      },
      {
        id: 'lc_3',
        format: 'listening_prompt',
        promptEn: 'What did the team agree to finish first?',
        promptBn: 'দলটি প্রথমে কোন কাজটি শেষ করতে সম্মত হয়েছে?',
        spokenAudioTextEn:
          'Before we redesign the homepage graphics, let us fix the mobile checkout bug today so customers can complete orders smoothly.',
        options: [
          'Fix the mobile checkout bug',
          'Redesign the homepage graphics',
          'Launch a social media ad',
          'Pause customer orders',
        ],
        acceptedAnswers: ['Fix the mobile checkout bug'],
        explanationEn: '"Before we redesign..., let us fix the mobile checkout bug today" signals top priority.',
        explanationBn: '"Before we redesign..." দিয়ে বোঝানো হয়েছে প্রথমে মোবাইল চেকআউট বাগ ঠিক করা হবে।',
        objectiveTag: 'listening:priority_marker',
      },
    ],
  },
  {
    id: 'game_reading_detective',
    slug: 'reading-detective',
    titleEn: 'Reading Detective',
    titleBn: 'রিডিং ডিটেক্টিভ',
    descriptionEn: 'Extract main ideas, implied attitudes, and key evidence from concise graded passages.',
    descriptionBn: 'ছোট ও বাস্তবধর্মী প্যাসেজ পড়ে মূল ভাব ও গুরুত্বপূর্ণ তথ্য খুঁজে বের করুন।',
    skill: 'reading',
    cefrLevel: 'B1',
    difficulty: 'standard',
    realmId: 'story_valley',
    learningObjectives: [
      'Identify the main idea vs. supporting details in graded texts',
      'Infer writer tone and practical conclusion from evidence',
    ],
    instructionsEn: 'Read each short passage carefully and answer the comprehension question.',
    instructionsBn: 'প্রতিটি সংক্ষিপ্ত প্যাসেজ মনোযোগ দিয়ে পড়ুন এবং সঠিক উত্তর বেছে নিন।',
    questionSource: 'curated_catalog',
    accessibilityNotes: 'Readable line length (60ch), clean contrast, untimed comprehension.',
    maxXpReward: 60,
    passThresholdPercent: 60,
    publishedStatus: 'published',
    version: 1,
    questions: [
      {
        id: 'rd_1',
        format: 'multiple_choice',
        contextPassageEn:
          'Many learners spend months memorizing isolated word lists, yet freeze during a two-minute phone call. Research in second-language acquisition consistently shows that active retrieval in realistic sentences builds faster spoken recall than passive rereading.',
        promptEn: 'What is the main point of this passage?',
        promptBn: 'এই প্যাসেজটির মূল বক্তব্য কী?',
        options: [
          'Practicing words inside realistic sentences builds stronger recall than memorizing isolated lists',
          'Phone calls should be avoided until you know 5,000 words',
          'Rereading notes silently is the fastest way to speak fluently',
          'Vocabulary lists are completely useless for reading',
        ],
        acceptedAnswers: [
          'Practicing words inside realistic sentences builds stronger recall than memorizing isolated lists',
        ],
        explanationEn: 'The passage contrasts passive isolated lists with active retrieval in realistic sentences.',
        explanationBn: 'প্যাসেজটি দেখিয়েছে বাস্তব বাক্যে সক্রিয় অনুশীলন মুখস্থ তালিকার চেয়ে বেশি কার্যকর।',
        objectiveTag: 'reading:main_idea',
      },
      {
        id: 'rd_2',
        format: 'multiple_choice',
        contextPassageEn:
          'When our remote engineering team shifted from daily 45-minute status calls to short written updates plus two focused weekly discussions, meeting fatigue dropped noticeably while blockers were resolved sooner.',
        promptEn: 'Which outcome followed the schedule change?',
        promptBn: 'সময়সূচি পরিবর্তনের ফলে কী ফলাফল হয়েছে?',
        options: [
          'Less meeting fatigue and faster problem resolution',
          'Longer daily status calls for everyone',
          'More unresolved blockers across the week',
          'Complete elimination of all team discussions',
        ],
        acceptedAnswers: ['Less meeting fatigue and faster problem resolution'],
        explanationEn: 'The text explicitly notes lower meeting fatigue and earlier resolution of blockers.',
        explanationBn: 'প্যাসেজে স্পষ্টভাবে বলা আছে মিটিংয়ের ক্লান্তি কমেছে এবং সমস্যা দ্রুত সমাধান হয়েছে।',
        objectiveTag: 'reading:detail_evidence',
      },
      {
        id: 'rd_3',
        format: 'multiple_choice',
        contextPassageEn:
          'Although the rooftop garden began as a modest weekend experiment with six herb planters, neighbors soon volunteered compost and seedlings, turning the concrete roof into a shared shade space for forty families.',
        promptEn: 'How did the rooftop garden grow?',
        promptBn: 'ছাদবাগানটি কীভাবে বড় হয়ে উঠল?',
        options: [
          'Neighbors contributed materials and time after a small initial start',
          'A commercial landscaping firm rebuilt the roof overnight',
          'Only the original six planters remained untouched',
          'The building closed the roof to residents',
        ],
        acceptedAnswers: ['Neighbors contributed materials and time after a small initial start'],
        explanationEn: 'Community participation (compost and seedlings from neighbors) expanded the project.',
        explanationBn: 'প্রতিবেশীদের অংশগ্রহণ ও সহযোগিতায় ছোট উদ্যোগটি বড় পরিসরে রূপ নেয়।',
        objectiveTag: 'reading:cause_effect',
      },
    ],
  },
  {
    id: 'game_sentence_craft',
    slug: 'sentence-craft',
    titleEn: 'Sentence Craft',
    titleBn: 'সেন্টেন্স ক্রাফট',
    descriptionEn: 'Repair awkward or broken sentences into clear, natural workplace English.',
    descriptionBn: 'অস্বাভাবিক বা ভুল ইংরেজি বাক্যগুলোকে সাবলীল ও পেশাদার ইংরেজিতে রূপান্তর করুন।',
    skill: 'writing',
    cefrLevel: 'B1',
    difficulty: 'challenge',
    realmId: 'story_valley',
    learningObjectives: [
      'Edit literal translations into idiomatic professional phrasing',
      'Eliminate double prepositions and redundant phrasing',
    ],
    instructionsEn: 'Type the repaired missing word or concise phrase to complete each polished sentence.',
    instructionsBn: 'প্রতিটি বাক্য সঠিক ও সাবলীল করতে সঠিক শব্দ বা ছোট অংশটি লিখুন।',
    questionSource: 'curated_catalog',
    accessibilityNotes: 'Case-insensitive and punctuation-tolerant validation with exact explanation.',
    maxXpReward: 70,
    passThresholdPercent: 60,
    publishedStatus: 'published',
    version: 1,
    questions: [
      {
        id: 'sc_1',
        format: 'fill_repair',
        promptEn: 'Replace "return back" with one natural word: "I will ____ the signed contract by 5 PM."',
        promptBn: '"return back"-এর বদলে একটি সঠিক শব্দ লিখুন: "I will ____ the signed contract by 5 PM."',
        acceptedAnswers: ['return', 'send back'],
        explanationEn: '"Return" already means "give/send back", so "return back" is redundant.',
        explanationBn: '"Return"-এর মধ্যেই ফেরত দেওয়া অর্থ আছে, তাই "return back" বলা বাহুল্য।',
        objectiveTag: 'writing:avoid_redundancy',
      },
      {
        id: 'sc_2',
        format: 'fill_repair',
        promptEn: 'Fill the correct preposition: "Thank you for looking ____ this issue so quickly."',
        promptBn: 'সঠিক প্রিপজিশন বসান: "Thank you for looking ____ this issue so quickly."',
        acceptedAnswers: ['into'],
        explanationEn: '"Look into an issue" means to investigate or check a problem.',
        explanationBn: 'কোনো সমস্যা খতিয়ে দেখা বোঝাতে "look into" ব্যবহৃত হয়।',
        objectiveTag: 'writing:phrasal_look_into',
      },
      {
        id: 'sc_3',
        format: 'fill_repair',
        promptEn: 'Fill the natural verb: "Could we ____ a brief call tomorrow morning to align on next steps?"',
        promptBn: 'সঠিক ক্রিয়া বসান: "Could we ____ a brief call tomorrow morning to align on next steps?"',
        acceptedAnswers: ['schedule', 'have', 'set up', 'arrange'],
        explanationEn: 'In workplace English, we "schedule", "arrange", "set up", or "have" a call.',
        explanationBn: 'কর্মক্ষেত্রে কলের জন্য "schedule", "have", বা "set up" স্বাভাবিক।',
        objectiveTag: 'writing:workplace_collocation',
      },
    ],
  },
  {
    id: 'game_speak_to_win',
    slug: 'speak-to-win',
    titleEn: 'Speak to Win',
    titleBn: 'স্পিক টু উইন',
    descriptionEn: 'Practice choosing and delivering natural spoken responses for real conversations under calm guidance.',
    descriptionBn: 'বাস্তব কথোপকথনের জন্য স্বাভাবিক ও আত্মবিশ্বাসী ইংরেজি উত্তর বেছে নিন ও উচ্চারণ অনুশীলন করুন।',
    skill: 'speaking',
    cefrLevel: 'B1',
    difficulty: 'standard',
    realmId: 'speaking_mountain',
    learningObjectives: [
      'Use polite softening phrases when disagreeing or clarifying in live speech',
      'Respond naturally to unexpected follow-up questions',
    ],
    instructionsEn: 'Listen to or read the conversation cue, select the most natural spoken response, and optionally read it aloud.',
    instructionsBn: 'কথোপকথনের পরিস্থিতি বুঝে সবচেয়ে স্বাভাবিক মৌখিক উত্তরটি বেছে নিন এবং চাইলে জোরে পড়ে অনুশীলন করুন।',
    questionSource: 'curated_catalog',
    accessibilityNotes: 'Never forces microphone access; text & audio playback always available.',
    maxXpReward: 65,
    passThresholdPercent: 60,
    publishedStatus: 'published',
    version: 1,
    questions: [
      {
        id: 'stw_1',
        format: 'multiple_choice',
        spokenAudioTextEn: 'Your teammate suggests skipping user testing to launch two days earlier. How do you politely disagree?',
        promptEn: 'Your teammate wants to skip testing to launch faster. Pick the most constructive spoken reply:',
        promptBn: 'সহকর্মী টেস্টিং বাদ দিয়ে দ্রুত লঞ্চ করতে চান। ভদ্র ও গঠনমূলক উত্তর কোনটি?',
        options: [
          'I see why speed matters, though a quick test round could prevent costly support issues after launch.',
          'No, your idea is completely wrong and makes no sense.',
          'I am disagree with you about this.',
          'Do whatever you want, I do not care.',
        ],
        acceptedAnswers: [
          'I see why speed matters, though a quick test round could prevent costly support issues after launch.',
        ],
        explanationEn: 'Acknowledging the other person first ("I see why...") makes disagreement collaborative and professional.',
        explanationBn: 'প্রথমে অন্যের যুক্তি স্বীকার করে ("I see why...") ভিন্নমত জানালে কথোপকথন পেশাদার থাকে।',
        objectiveTag: 'speaking:polite_disagreement',
      },
      {
        id: 'stw_2',
        format: 'multiple_choice',
        spokenAudioTextEn: 'An interviewer asks a question you did not hear clearly on a noisy call. What do you say?',
        promptEn: 'You missed part of an interviewer’s question on a noisy video call. What sounds most poised?',
        promptBn: 'কল-এ শব্দের কারণে ইন্টারভিউয়ারের প্রশ্ন পুরোপুরি শুনতে পাননি। সবচেয়ে সাবলীলভাবে কী বলবেন?',
        options: [
          'Sorry, the audio cut out for a second—could you please repeat the last part of your question?',
          'Say again! I did not hear anything.',
          'What? Speak loudly please.',
          'Tell me your question one more time fast.',
        ],
        acceptedAnswers: [
          'Sorry, the audio cut out for a second—could you please repeat the last part of your question?',
        ],
        explanationEn: 'Briefly explaining the audio hiccup and making a polite request keeps confidence high.',
        explanationBn: 'অডিওর সমস্যার কথা সংক্ষেপে বলে ভদ্রভাবে পুনরাবৃত্তি চাইলে আত্মবিশ্বাস বজায় থাকে।',
        objectiveTag: 'speaking:clarification_request',
      },
      {
        id: 'stw_3',
        format: 'multiple_choice',
        spokenAudioTextEn: 'Someone thanks you warmly for helping them prepare for a presentation.',
        promptEn: 'A colleague says: "Thanks so much for reviewing my slides!" Pick the warmest natural reply:',
        promptBn: 'সহকর্মী ধন্যবাদ জানালে কোন উত্তরটি সবচেয়ে স্বাভাবিক ও আন্তরিক?',
        options: [
          'Happy to help—best of luck with the presentation!',
          'Yes, you should thank me.',
          'No problem, give me nothing.',
          'Welcome you very much.',
        ],
        acceptedAnswers: ['Happy to help—best of luck with the presentation!'],
        explanationEn: '"Happy to help" paired with a warm wish sounds natural and encouraging.',
        explanationBn: '"Happy to help" এবং শুভকামনা জানানো ইংরেজিতে খুব আন্তরিক শোনায়।',
        objectiveTag: 'speaking:responding_to_thanks',
      },
    ],
  },
  {
    id: 'game_daily_boss_challenge',
    slug: 'daily-boss-challenge',
    titleEn: 'Daily Boss Challenge',
    titleBn: 'ডেইলি বস চ্যালেঞ্জ',
    descriptionEn: 'A mixed-skill gauntlet combining vocabulary, grammar repair, listening comprehension, and conversation transfer.',
    descriptionBn: 'ভোকাবুলারি, গ্রামার, লিসেনিং এবং বাস্তব কথোপকথনের সমন্বিত মিশ্র-দক্ষতা চ্যালেঞ্জ।',
    skill: 'mixed',
    cefrLevel: 'B2',
    difficulty: 'boss',
    realmId: 'knowledge_castle',
    learningObjectives: [
      'Switch accurately across vocabulary, grammar, listening, and pragmatics in one session',
      'Apply learned English structures in unfamiliar real-world scenarios',
    ],
    instructionsEn: 'Complete all four mixed-skill stages to earn Knowledge Castle mastery stars and verified XP.',
    instructionsBn: 'নলেজ ক্যাসল স্টার ও ভেরিফাইড XP অর্জনের জন্য চারটি ভিন্ন দক্ষতার ধাপ সম্পন্ন করুন।',
    questionSource: 'curated_catalog',
    accessibilityNotes: 'Full keyboard & screen-reader support with transcript fallback on listening stage.',
    maxXpReward: 100,
    passThresholdPercent: 75,
    publishedStatus: 'published',
    version: 1,
    questions: [
      {
        id: 'dbc_1',
        format: 'error_hunt',
        promptEn: 'Stage 1 (Grammar): Choose the natural correction for "Despite of the heavy rain, we reached on time."',
        promptBn: 'ধাপ ১ (গ্রামার): "Despite of the heavy rain, we reached on time." এর সঠিক রূপ কোনটি?',
        options: [
          'Despite the heavy rain, we arrived on time.',
          'Despite of the heavy rain, we arrived in time.',
          'In spite the heavy rain, we reached on time.',
          'Although of the heavy rain, we arrived on time.',
        ],
        acceptedAnswers: ['Despite the heavy rain, we arrived on time.'],
        explanationEn: 'Use "despite" (without "of") or "in spite of", and "arrive on time" rather than bare "reach".',
        explanationBn: '"Despite"-এর পর "of" বসে না এবং গন্তব্য উল্লেখ না থাকলে "arrive" ব্যবহার করা সঠিক।',
        objectiveTag: 'mixed:despite_usage',
      },
      {
        id: 'dbc_2',
        format: 'listening_prompt',
        spokenAudioTextEn:
          'We will pilot the bilingual onboarding flow in Dhaka first, collect feedback for two weeks, and then expand to regional universities.',
        promptEn: 'Stage 2 (Listening): What happens right after the two-week Dhaka pilot?',
        promptBn: 'ধাপ ২ (লিসেনিং): ঢাকায় দুই সপ্তাহের পাইলটের পরে কী করা হবে?',
        options: [
          'Expand to regional universities',
          'End the bilingual onboarding program',
          'Delay feedback collection for a year',
          'Remove Bangla support completely',
        ],
        acceptedAnswers: ['Expand to regional universities'],
        explanationEn: 'The speaker outlines a 3-step sequence: Dhaka pilot -> 2-week feedback -> regional university expansion.',
        explanationBn: 'বক্তা তিনটি ধাপ বলেছেন: ঢাকা পাইলট -> দুই সপ্তাহের ফিডব্যাক -> আঞ্চলিক বিশ্ববিদ্যালয়ে সম্প্রসারণ।',
        objectiveTag: 'mixed:sequence_listening',
      },
      {
        id: 'dbc_3',
        format: 'fill_repair',
        promptEn: 'Stage 3 (Writing): Fill one word for natural phrasing: "I look forward to ____ from you soon."',
        promptBn: 'ধাপ ৩ (রাইটিং): একটি সঠিক শব্দ লিখুন: "I look forward to ____ from you soon."',
        acceptedAnswers: ['hearing'],
        explanationEn: 'In "look forward to", "to" is a preposition, so it is followed by the -ing gerund ("hearing").',
        explanationBn: '"Look forward to"-এর পরে verb+ing ("hearing") বসে।',
        objectiveTag: 'mixed:gerund_after_to',
      },
      {
        id: 'dbc_4',
        format: 'multiple_choice',
        promptEn: 'Stage 4 (Conversation Transfer): A client emails asking for a status update on a delayed feature. Best opening line?',
        promptBn: 'ধাপ ৪ (কনভারসেশন ট্রান্সফার): দেরি হওয়া ফিচারের আপডেট চেয়ে ক্লায়েন্ট ইমেইল করলে সেরা শুরুর বাক্য কোনটি?',
        options: [
          'Thank you for checking in—here is where the feature stands today and our revised delivery date.',
          'Why are you asking again? We are still working.',
          'I am sorry for late and we try do fast.',
          'No update yet, please wait.',
        ],
        acceptedAnswers: [
          'Thank you for checking in—here is where the feature stands today and our revised delivery date.',
        ],
        explanationEn: 'Proactive transparency (current status + revised date) builds trust in global workplace communication.',
        explanationBn: 'বর্তমান অবস্থা ও নতুন সময়সূচি পরিষ্কারভাবে জানালে পেশাদার আস্থা তৈরি হয়।',
        objectiveTag: 'mixed:client_transparency',
      },
    ],
  },
  ...EXTENDED_LEARNING_GAMES,
];

export function normalizeAnswerForComparison(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[“”"'`]/g, '')
    .replace(/\s+/g, ' ')
    .replace(/[.!?]+$/g, '');
}

/**
 * Strip server answer keys before sending a playable game definition to the browser.
 * Answers are revealed only after server-side submission grading.
 */
export function toPublicLearningGameView(game: LearningGameDefinition): PublicLearningGameView {
  return {
    id: game.id,
    slug: game.slug,
    titleEn: game.titleEn,
    titleBn: game.titleBn,
    descriptionEn: game.descriptionEn,
    descriptionBn: game.descriptionBn,
    skill: game.skill,
    cefrLevel: game.cefrLevel,
    difficulty: game.difficulty,
    realmId: game.realmId,
    learningObjectives: [...game.learningObjectives],
    instructionsEn: game.instructionsEn,
    instructionsBn: game.instructionsBn,
    questionSource: game.questionSource,
    accessibilityNotes: game.accessibilityNotes,
    maxXpReward: game.maxXpReward,
    passThresholdPercent: game.passThresholdPercent,
    publishedStatus: game.publishedStatus,
    version: game.version,
    questionCount: game.questions.length,
    questions: game.questions.map((q) => ({
      id: q.id,
      format: q.format,
      promptEn: q.promptEn,
      promptBn: q.promptBn,
      contextPassageEn: q.contextPassageEn,
      spokenAudioTextEn: q.spokenAudioTextEn,
      options: q.options ? [...q.options] : undefined,
      scrambledTokens: q.scrambledTokens ? [...q.scrambledTokens] : undefined,
      objectiveTag: q.objectiveTag,
    })),
  };
}

/**
 * Authoritative server-side game scoring & anti-cheat verification.
 * Any client-provided XP or score fields are strictly ignored.
 */
export function gradeGameSubmissionServerSide(input: {
  game: LearningGameDefinition;
  answers: GameAnswerSubmission[];
  startedAtIso: string;
  submittedAtIso?: string;
}): ServerGradedGameResult {
  const { game, answers, startedAtIso } = input;
  const submittedMs = input.submittedAtIso ? Date.parse(input.submittedAtIso) : Date.now();
  const startedMs = Date.parse(startedAtIso);
  const rawElapsedMs =
    Number.isFinite(submittedMs) && Number.isFinite(startedMs)
      ? Math.max(0, submittedMs - startedMs)
      : 0;

  const answerMap = new Map<string, string>();
  for (const ans of answers) {
    if (ans && typeof ans.questionId === 'string' && typeof ans.response === 'string') {
      answerMap.set(ans.questionId.trim(), ans.response.trim().slice(0, 400));
    }
  }

  const questionResults: GradedGameQuestionResult[] = game.questions.map((q) => {
    const submitted = answerMap.get(q.id) ?? '';
    const normSubmitted = normalizeAnswerForComparison(submitted);
    const isCorrect =
      normSubmitted.length > 0 &&
      q.acceptedAnswers.some((accepted) => normalizeAnswerForComparison(accepted) === normSubmitted);

    return {
      questionId: q.id,
      submitted,
      correct: isCorrect,
      canonicalAnswer: q.acceptedAnswers[0] ?? '',
      explanationEn: q.explanationEn,
      explanationBn: q.explanationBn,
      objectiveTag: q.objectiveTag,
    };
  });

  const totalQuestions = Math.max(1, game.questions.length);
  const correctCount = questionResults.filter((r) => r.correct).length;
  const accuracyPercent = Math.round((correctCount / totalQuestions) * 100);
  const passed = accuracyPercent >= game.passThresholdPercent;

  const antiCheatFlags: string[] = [];
  // Realistic human minimum: 450ms per question for multi-question rounds
  const minRealisticMs = Math.min(totalQuestions * 450, 3000);
  if (rawElapsedMs > 0 && rawElapsedMs < minRealisticMs && correctCount === totalQuestions) {
    antiCheatFlags.push('suspiciously_fast_completion');
  }
  if (answers.length > totalQuestions * 2) {
    antiCheatFlags.push('excess_answer_payload');
  }

  let starsEarned: 0 | 1 | 2 | 3 = 0;
  if (accuracyPercent >= 90) starsEarned = 3;
  else if (accuracyPercent >= 75) starsEarned = 2;
  else if (passed) starsEarned = 1;

  // Compute server-verified XP bounded by game.maxXpReward; penalize flagged bot-speed runs to 0 XP
  let serverVerifiedXp = 0;
  if (antiCheatFlags.includes('suspiciously_fast_completion')) {
    serverVerifiedXp = 0;
  } else if (correctCount > 0) {
    const accuracyRatio = correctCount / totalQuestions;
    const baseXp = Math.round(game.maxXpReward * accuracyRatio);
    const completionBonus = passed ? Math.round(game.maxXpReward * 0.15) : 0;
    serverVerifiedXp = Math.min(game.maxXpReward, Math.max(5, baseXp + completionBonus));
  }

  return {
    gameId: game.id,
    realmId: game.realmId,
    skill: game.skill,
    correctCount,
    totalQuestions,
    accuracyPercent,
    passed,
    starsEarned,
    serverVerifiedXp,
    antiCheatFlags,
    questionResults,
    elapsedMs: rawElapsedMs,
  };
}

export function validateAdminGamePayload(
  raw: unknown
): { ok: true; data: Omit<LearningGameDefinition, 'id' | 'version' | 'questionSource'> } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: 'Game payload must be a JSON object.' };
  }
  const obj = raw as Record<string, unknown>;
  const titleEn = typeof obj.titleEn === 'string' ? obj.titleEn.trim() : '';
  const titleBn = typeof obj.titleBn === 'string' ? obj.titleBn.trim() : '';
  const descriptionEn = typeof obj.descriptionEn === 'string' ? obj.descriptionEn.trim() : '';
  const descriptionBn = typeof obj.descriptionBn === 'string' ? obj.descriptionBn.trim() : '';
  const slugRaw = typeof obj.slug === 'string' ? obj.slug.trim().toLowerCase() : titleEn.toLowerCase();
  const slug = slugRaw.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 64);

  if (titleEn.length < 3 || titleEn.length > 100) {
    return { ok: false, error: 'Game title (English) must be 3 to 100 characters.' };
  }
  if (descriptionEn.length < 10 || descriptionEn.length > 400) {
    return { ok: false, error: 'Game description must be 10 to 400 characters.' };
  }
  if (!slug || slug.length < 3) {
    return { ok: false, error: 'A valid URL slug is required.' };
  }

  const skill = obj.skill as GameSkillCategory;
  if (!GAME_SKILL_CATEGORIES.includes(skill)) {
    return { ok: false, error: 'Invalid game skill category.' };
  }

  const cefrLevel = obj.cefrLevel as GameCefrLevel;
  if (!GAME_CEFR_LEVELS.includes(cefrLevel)) {
    return { ok: false, error: 'Invalid CEFR level.' };
  }

  const difficulty = (obj.difficulty ?? 'standard') as GameDifficulty;
  if (!(['beginner', 'standard', 'challenge', 'boss'] as const).includes(difficulty)) {
    return { ok: false, error: 'Invalid difficulty tier.' };
  }

  const validRealms: readonly GameRealmId[] = [
    'word_island',
    'grammar_kingdom',
    'listening_forest',
    'sentence_city',
    'speaking_mountain',
    'conversation_universe',
    'story_valley',
    'knowledge_castle',
  ];
  const realmId = obj.realmId as GameRealmId;
  if (!validRealms.includes(realmId)) {
    return { ok: false, error: 'Invalid Learning World realm ID.' };
  }

  const learningObjectives = Array.isArray(obj.learningObjectives)
    ? obj.learningObjectives
        .filter((x): x is string => typeof x === 'string' && x.trim().length >= 5)
        .map((x) => x.trim().slice(0, 200))
        .slice(0, 6)
    : [];
  if (learningObjectives.length === 0) {
    return { ok: false, error: 'At least one measurable learning objective is required.' };
  }

  const maxXpReward = Math.round(Number(obj.maxXpReward ?? 60));
  if (!Number.isFinite(maxXpReward) || maxXpReward < 5 || maxXpReward > 500) {
    return { ok: false, error: 'Max XP reward must be between 5 and 500.' };
  }

  const passThresholdPercent = Math.round(Number(obj.passThresholdPercent ?? 60));
  if (!Number.isFinite(passThresholdPercent) || passThresholdPercent < 40 || passThresholdPercent > 100) {
    return { ok: false, error: 'Pass threshold must be between 40% and 100%.' };
  }

  const publishedStatus = (obj.publishedStatus ?? 'draft') as LearningGameDefinition['publishedStatus'];
  if (!(['draft', 'published', 'paused', 'archived'] as const).includes(publishedStatus)) {
    return { ok: false, error: 'Invalid published status.' };
  }

  const rawQuestions = Array.isArray(obj.questions) ? obj.questions : [];
  if (rawQuestions.length === 0) {
    return { ok: false, error: 'At least one validated question with an answer key is required.' };
  }

  const questions: GameQuestionItem[] = [];
  for (let i = 0; i < rawQuestions.length && i < 20; i += 1) {
    const rq = rawQuestions[i] as Record<string, unknown>;
    const promptEn = typeof rq?.promptEn === 'string' ? rq.promptEn.trim() : '';
    const promptBn = typeof rq?.promptBn === 'string' ? rq.promptBn.trim() : promptEn;
    const acceptedAnswers = Array.isArray(rq?.acceptedAnswers)
      ? rq.acceptedAnswers.filter((a): a is string => typeof a === 'string' && a.trim().length > 0).map((a) => a.trim())
      : [];
    const options = Array.isArray(rq?.options)
      ? rq.options.filter((o): o is string => typeof o === 'string' && o.trim().length > 0).map((o) => o.trim())
      : undefined;
    const explanationEn = typeof rq?.explanationEn === 'string' ? rq.explanationEn.trim() : '';
    const explanationBn = typeof rq?.explanationBn === 'string' ? rq.explanationBn.trim() : explanationEn;
    if (promptEn.length < 5 || acceptedAnswers.length === 0 || explanationEn.length < 5) {
      return {
        ok: false,
        error: `Question #${i + 1} requires a prompt, at least one accepted answer, and an explanation.`,
      };
    }
    const format = (rq?.format ?? 'multiple_choice') as GameQuestionFormat;
    questions.push({
      id: typeof rq?.id === 'string' && rq.id.trim() ? rq.id.trim() : `q_${i + 1}`,
      format: (['multiple_choice', 'error_hunt', 'sentence_order', 'listening_prompt', 'fill_repair'] as const).includes(
        format
      )
        ? format
        : 'multiple_choice',
      promptEn: promptEn.slice(0, 400),
      promptBn: promptBn.slice(0, 400),
      contextPassageEn:
        typeof rq?.contextPassageEn === 'string' ? rq.contextPassageEn.trim().slice(0, 1200) : undefined,
      spokenAudioTextEn:
        typeof rq?.spokenAudioTextEn === 'string' ? rq.spokenAudioTextEn.trim().slice(0, 600) : undefined,
      options,
      scrambledTokens: Array.isArray(rq?.scrambledTokens)
        ? rq.scrambledTokens.filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
        : undefined,
      acceptedAnswers,
      explanationEn: explanationEn.slice(0, 400),
      explanationBn: explanationBn.slice(0, 400),
      objectiveTag:
        typeof rq?.objectiveTag === 'string' && rq.objectiveTag.trim()
          ? rq.objectiveTag.trim().slice(0, 64)
          : `${skill}:objective_${i + 1}`,
    });
  }

  return {
    ok: true,
    data: {
      slug,
      titleEn,
      titleBn: titleBn || titleEn,
      descriptionEn,
      descriptionBn: descriptionBn || descriptionEn,
      skill,
      cefrLevel,
      difficulty,
      realmId,
      learningObjectives,
      instructionsEn:
        typeof obj.instructionsEn === 'string' && obj.instructionsEn.trim()
          ? obj.instructionsEn.trim().slice(0, 400)
          : 'Complete every challenge carefully to earn verified XP.',
      instructionsBn:
        typeof obj.instructionsBn === 'string' && obj.instructionsBn.trim()
          ? obj.instructionsBn.trim().slice(0, 400)
          : 'ভেরিফাইড XP অর্জনের জন্য প্রতিটি চ্যালেঞ্জ মনোযোগ দিয়ে সম্পন্ন করুন।',
      accessibilityNotes:
        typeof obj.accessibilityNotes === 'string' && obj.accessibilityNotes.trim()
          ? obj.accessibilityNotes.trim().slice(0, 240)
          : 'Keyboard accessible with plain-text explanations.',
      maxXpReward,
      passThresholdPercent,
      publishedStatus,
      questions,
    },
  };
}

export function computeDailyQuestsState(input: {
  todayCompletedGameSessions: number;
  todayHighAccuracySessions: number;
  todayUniqueSkillsPlayed: number;
}): DailyQuestItem[] {
  return [
    {
      id: 'quest_complete_first_game',
      titleEn: 'Complete 1 verified learning game',
      titleBn: '১টি ভেরিফাইড লার্নিং গেম সম্পন্ন করুন',
      targetCount: 1,
      currentCount: Math.min(1, input.todayCompletedGameSessions),
      completed: input.todayCompletedGameSessions >= 1,
      xpBonus: 20,
      actionRoute: '/app/games',
    },
    {
      id: 'quest_accuracy_mastery',
      titleEn: 'Score 75%+ accuracy in a mission',
      titleBn: 'যেকোনো মিশনে ৭৫%+ নির্ভুলতা অর্জন করুন',
      targetCount: 1,
      currentCount: Math.min(1, input.todayHighAccuracySessions),
      completed: input.todayHighAccuracySessions >= 1,
      xpBonus: 30,
      actionRoute: '/app/games',
    },
    {
      id: 'quest_two_skills',
      titleEn: 'Train across 2 different English skills today',
      titleBn: 'আজ ২টি ভিন্ন ইংরেজি দক্ষতায় অনুশীলন করুন',
      targetCount: 2,
      currentCount: Math.min(2, input.todayUniqueSkillsPlayed),
      completed: input.todayUniqueSkillsPlayed >= 2,
      xpBonus: 40,
      actionRoute: '/app/world',
    },
  ];
}

export function computeWeeklyQuestsState(input: {
  weekCompletedGameSessions: number;
  weekHighAccuracySessions: number;
  weekUniqueSkillsPlayed: number;
}): DailyQuestItem[] {
  return [
    {
      id: 'weekly_quest_five_missions',
      titleEn: 'Complete 5 verified games this week',
      titleBn: 'এই সপ্তাহে ৫টি ভেরিফাইড গেম সম্পন্ন করুন',
      targetCount: 5,
      currentCount: Math.min(5, Math.max(0, input.weekCompletedGameSessions)),
      completed: input.weekCompletedGameSessions >= 5,
      xpBonus: 120,
      actionRoute: '/app/games',
    },
    {
      id: 'weekly_quest_three_masteries',
      titleEn: 'Score 75%+ accuracy on 3 missions this week',
      titleBn: 'এই সপ্তাহে ৩টি মিশনে ৭৫%+ নির্ভুলতা অর্জন করুন',
      targetCount: 3,
      currentCount: Math.min(3, Math.max(0, input.weekHighAccuracySessions)),
      completed: input.weekHighAccuracySessions >= 3,
      xpBonus: 150,
      actionRoute: '/app/games',
    },
    {
      id: 'weekly_quest_four_skills',
      titleEn: 'Practice across 4 different skills this week',
      titleBn: 'এই সপ্তাহে ৪টি ভিন্ন দক্ষতায় অনুশীলন করুন',
      targetCount: 4,
      currentCount: Math.min(4, Math.max(0, input.weekUniqueSkillsPlayed)),
      completed: input.weekUniqueSkillsPlayed >= 4,
      xpBonus: 180,
      actionRoute: '/app/world',
    },
  ];
}

export interface StreakProtectionStatus {
  currentStreakDays: number;
  freezesAvailable: number;
  freezesUsedRecently: number;
  protectedToday: boolean;
  daysUntilNextFreeze: number;
}

/**
 * Pure server-auditable streak & streak-freeze evaluator.
 * - Zero fake streaks: requires verified active YYYY-MM-DD dates.
 * - Earns 1 Streak Freeze per 3 verified active days (capped at 2 banked freezes).
 * - Automatically bridges at most 1 missed calendar day per banked freeze.
 */
export function evaluateStreakProtection(
  verifiedActiveIsoDates: readonly string[],
  referenceIsoDate: string
): StreakProtectionStatus {
  const uniqueDates = Array.from(
    new Set(
      verifiedActiveIsoDates
        .map((d) => d.slice(0, 10))
        .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))
    )
  ).sort();

  const refDate = referenceIsoDate.slice(0, 10);
  const validDates = uniqueDates.filter((d) => d <= refDate);
  if (validDates.length === 0) {
    return {
      currentStreakDays: 0,
      freezesAvailable: 0,
      freezesUsedRecently: 0,
      protectedToday: false,
      daysUntilNextFreeze: 3,
    };
  }

  const activeSet = new Set(validDates);
  const earnedFreezesTotal = Math.min(2, Math.floor(validDates.length / 3));
  let freezesRemaining = earnedFreezesTotal;
  let freezesUsedRecently = 0;
  let currentStreakDays = 0;
  let protectedToday = false;

  const toDate = (iso: string) => new Date(`${iso}T00:00:00Z`);
  const toIso = (date: Date) => date.toISOString().slice(0, 10);

  let cursor = toDate(refDate);
  const todayIso = toIso(cursor);

  // If learner hasn't practiced today yet, check yesterday as active anchor
  if (!activeSet.has(todayIso)) {
    const yesterday = new Date(cursor.getTime() - 86400000);
    if (activeSet.has(toIso(yesterday))) {
      cursor = yesterday;
    } else if (freezesRemaining > 0) {
      const twoDaysAgo = new Date(cursor.getTime() - 2 * 86400000);
      if (activeSet.has(toIso(twoDaysAgo))) {
        freezesRemaining -= 1;
        freezesUsedRecently += 1;
        protectedToday = true;
        cursor = twoDaysAgo;
      } else {
        return {
          currentStreakDays: 0,
          freezesAvailable: freezesRemaining,
          freezesUsedRecently: 0,
          protectedToday: false,
          daysUntilNextFreeze: freezesRemaining >= 2 ? 0 : 3 - (validDates.length % 3),
        };
      }
    } else {
      return {
        currentStreakDays: 0,
        freezesAvailable: 0,
        freezesUsedRecently: 0,
        protectedToday: false,
        daysUntilNextFreeze: 3 - (validDates.length % 3),
      };
    }
  }

  for (let i = 0; i < 365; i += 1) {
    const iso = toIso(cursor);
    if (activeSet.has(iso)) {
      currentStreakDays += 1;
      cursor = new Date(cursor.getTime() - 86400000);
      continue;
    }
    const priorDay = new Date(cursor.getTime() - 86400000);
    if (freezesRemaining > 0 && activeSet.has(toIso(priorDay))) {
      freezesRemaining -= 1;
      freezesUsedRecently += 1;
      cursor = priorDay;
      continue;
    }
    break;
  }

  return {
    currentStreakDays,
    freezesAvailable: freezesRemaining,
    freezesUsedRecently,
    protectedToday,
    daysUntilNextFreeze: freezesRemaining >= 2 ? 0 : 3 - (validDates.length % 3),
  };
}


