/**
 * Pure Domain Engine for Zero-to-Fluency Absolute Beginner Studio
 * Designed for learners who can barely read English script yet:
 * 1. Visual-First & Total Physical Response (TPR): Picture/action-to-word matching before heavy text.
 * 2. Chunking & Sentence Frames: Tap-to-assemble survival frames ("Can I have...", "I would like...").
 * 3. Listen-and-Tap & Shadowing: Slow (0.7x) to natural (1.0x) audio with Bangla-script pronunciation guides.
 * 4. Bilingual Bridge Fade: Full Bangla Support -> Guided Hints -> English Immersion.
 */

export type BilingualScaffoldLevel = 'full_bangla' | 'guided_hints' | 'english_immersion';

export type TprVisualKey =
  | 'cup_tea'
  | 'open_door'
  | 'listen_ear'
  | 'speak_mic'
  | 'walk_map'
  | 'book_read'
  | 'clock_time'
  | 'greeting_wave';

export interface TprActionItem {
  id: string;
  visualKey: TprVisualKey;
  englishPhrase: string;
  banglaMeaning: string;
  banglaPronunciation: string;
  phonetic: string;
  tprCueEn: string;
  tprCueBn: string;
  distractorPhrases: [string, string];
}

export interface SentenceFrameSlotOption {
  id: string;
  visualKey: TprVisualKey;
  englishText: string;
  banglaMeaning: string;
  banglaPronunciation: string;
}

export interface ConversationalSentenceFrame {
  id: string;
  titleEn: string;
  titleBn: string;
  situationEn: string;
  situationBn: string;
  framePrefixEn: string;
  frameSuffixEn: string;
  framePrefixBnPron: string;
  frameSuffixBnPron: string;
  frameBanglaTemplate: string;
  slots: SentenceFrameSlotOption[];
}

export interface ShadowingListenDrill {
  id: string;
  englishSentence: string;
  banglaMeaning: string;
  banglaPronunciation: string;
  phonetic: string;
  chunks: string[];
  distractorChunk: string;
}

export interface ScaffoldVisibility {
  showBanglaTranslation: boolean;
  showBanglaPronunciation: boolean;
  showPhoneticIpa: boolean;
}

export function getScaffoldVisibility(level: BilingualScaffoldLevel): ScaffoldVisibility {
  if (level === 'full_bangla') {
    return {
      showBanglaTranslation: true,
      showBanglaPronunciation: true,
      showPhoneticIpa: true,
    };
  }
  if (level === 'guided_hints') {
    return {
      showBanglaTranslation: false,
      showBanglaPronunciation: true,
      showPhoneticIpa: true,
    };
  }
  return {
    showBanglaTranslation: false,
    showBanglaPronunciation: false,
    showPhoneticIpa: false,
  };
}

export const TPR_ACTION_CATALOG: readonly TprActionItem[] = [
  {
    id: 'tpr-greet',
    visualKey: 'greeting_wave',
    englishPhrase: 'Hello, nice to meet you',
    banglaMeaning: 'হ্যালো, আপনার সাথে পরিচিত হয়ে ভালো লাগল',
    banglaPronunciation: 'হ্যালো, নাইস টু মিট ইউ',
    phonetic: '/həˈloʊ naɪs tuː miːt juː/',
    tprCueEn: 'Wave your hand and smile as you say it aloud.',
    tprCueBn: 'হাত নেড়ে হাসিমুখে জোরে বলুন।',
    distractorPhrases: ['Open the door', 'Check the time'],
  },
  {
    id: 'tpr-tea',
    visualKey: 'cup_tea',
    englishPhrase: 'A cup of hot tea',
    banglaMeaning: 'এক কাপ গরম চা',
    banglaPronunciation: 'আ কাপ অব হট টি',
    phonetic: '/ə kʌp əv hɒt tiː/',
    tprCueEn: 'Imagine holding a warm cup while repeating slowly.',
    tprCueBn: 'হাতে গরম চায়ের কাপ ধরে আছেন ভেবে ধীরে বলুন।',
    distractorPhrases: ['Read the book', 'Listen carefully'],
  },
  {
    id: 'tpr-open',
    visualKey: 'open_door',
    englishPhrase: 'Please open the door',
    banglaMeaning: 'দয়া করে দরজাটা খুলুন',
    banglaPronunciation: 'প্লিজ ওপেন দ্য ডোর',
    phonetic: '/pliːz ˈoʊ.pən ðə dɔːr/',
    tprCueEn: 'Reach forward like turning a door handle as you speak.',
    tprCueBn: 'দরজার হাতল ঘোরানোর ভঙ্গি করে বাক্যটি বলুন।',
    distractorPhrases: ['A cup of hot tea', 'Walk straight ahead'],
  },
  {
    id: 'tpr-listen',
    visualKey: 'listen_ear',
    englishPhrase: 'Listen and repeat',
    banglaMeaning: 'শুনুন এবং পুনরাবৃত্তি করুন',
    banglaPronunciation: 'লিসেন অ্যান্ড রিপিট',
    phonetic: '/ˈlɪs.ən ænd rɪˈpiːt/',
    tprCueEn: 'Cup one hand near your ear while listening to the audio.',
    tprCueBn: 'কানের পাশে হাত রেখে অডিওটি মনোযোগ দিয়ে শুনুন।',
    distractorPhrases: ['Hello, nice to meet you', 'Please open the door'],
  },
  {
    id: 'tpr-walk',
    visualKey: 'walk_map',
    englishPhrase: 'Walk straight ahead',
    banglaMeaning: 'সোজা সামনে হাঁটুন',
    banglaPronunciation: 'ওয়াক স্ট্রেইট অ্যাহেড',
    phonetic: '/wɔːk streɪt əˈhed/',
    tprCueEn: 'Point straight forward to anchor the direction phrase.',
    tprCueBn: 'সামনের দিকে আঙুল দেখিয়ে বাক্যটি মনে রাখুন।',
    distractorPhrases: ['Speak slowly please', 'Read the book'],
  },
  {
    id: 'tpr-speak',
    visualKey: 'speak_mic',
    englishPhrase: 'Speak slowly, please',
    banglaMeaning: 'দয়া করে ধীরে কথা বলুন',
    banglaPronunciation: 'স্পিক স্লোলি, প্লিজ',
    phonetic: '/spiːk ˈsloʊ.li pliːz/',
    tprCueEn: 'Lower your palm gently to signal a calm speaking speed.',
    tprCueBn: 'হাতের তালু নিচে নামিয়ে ধীরে বলার ইঙ্গিত করুন।',
    distractorPhrases: ['Check the time', 'A cup of hot tea'],
  },
];

export const CONVERSATIONAL_SENTENCE_FRAMES: readonly ConversationalSentenceFrame[] = [
  {
    id: 'frame-can-i-have',
    titleEn: 'Can I have ___?',
    titleBn: 'আমি কি ___ পেতে পারি?',
    situationEn: 'Ordering food, drinks, or asking for an item politely',
    situationBn: 'খাবার, পানীয় বা কোনো জিনিস ভদ্রভাবে চাওয়ার সময়',
    framePrefixEn: 'Can I have',
    frameSuffixEn: ', please?',
    framePrefixBnPron: 'ক্যান আই হ্যাভ',
    frameSuffixBnPron: ', প্লিজ?',
    frameBanglaTemplate: 'আমি কি {slot} পেতে পারি, দয়া করে?',
    slots: [
      {
        id: 'slot-tea',
        visualKey: 'cup_tea',
        englishText: 'a cup of tea',
        banglaMeaning: 'এক কাপ চা',
        banglaPronunciation: 'আ কাপ অব টি',
      },
      {
        id: 'slot-water',
        visualKey: 'book_read',
        englishText: 'the menu',
        banglaMeaning: 'মেনু কার্ডটা',
        banglaPronunciation: 'দ্য মেনু',
      },
      {
        id: 'slot-time',
        visualKey: 'clock_time',
        englishText: 'five more minutes',
        banglaMeaning: 'আরও পাঁচ মিনিট',
        banglaPronunciation: 'ফাইভ মোর মিনিটস',
      },
    ],
  },
  {
    id: 'frame-i-would-like',
    titleEn: 'I would like to ___',
    titleBn: 'আমি ___ করতে চাই',
    situationEn: 'Expressing your goal or polite preference clearly',
    situationBn: 'নিজের ইচ্ছা বা লক্ষ্য ভদ্রভাবে প্রকাশ করার সময়',
    framePrefixEn: 'I would like to',
    frameSuffixEn: '.',
    framePrefixBnPron: 'আই উড লাইক টু',
    frameSuffixBnPron: '।',
    frameBanglaTemplate: 'আমি {slot} চাই।',
    slots: [
      {
        id: 'slot-speak',
        visualKey: 'speak_mic',
        englishText: 'practice speaking English',
        banglaMeaning: 'ইংরেজি বলা অনুশীলন করতে',
        banglaPronunciation: 'প্র্যাকটিস স্পিকিং ইংলিশ',
      },
      {
        id: 'slot-read',
        visualKey: 'book_read',
        englishText: 'read a short story',
        banglaMeaning: 'একটি ছোট গল্প পড়তে',
        banglaPronunciation: 'রিড আ শর্ট স্টোরি',
      },
      {
        id: 'slot-meet',
        visualKey: 'greeting_wave',
        englishText: 'introduce myself',
        banglaMeaning: 'নিজের পরিচয় দিতে',
        banglaPronunciation: 'ইন্ট্রোডিউস মাইসেলফ',
      },
    ],
  },
  {
    id: 'frame-could-you-help',
    titleEn: 'Could you help me ___?',
    titleBn: 'আপনি কি আমাকে ___ সাহায্য করবেন?',
    situationEn: 'Asking for help in travel, shops, or daily work',
    situationBn: 'ভ্রমণ, দোকান বা কাজে সাহায্য চাওয়ার সময়',
    framePrefixEn: 'Could you help me',
    frameSuffixEn: '?',
    framePrefixBnPron: 'কুড ইউ হেল্প মি',
    frameSuffixBnPron: '?',
    frameBanglaTemplate: 'আপনি কি আমাকে {slot} সাহায্য করবেন?',
    slots: [
      {
        id: 'slot-station',
        visualKey: 'walk_map',
        englishText: 'find the bus station',
        banglaMeaning: 'বাস স্টেশন খুঁজে পেতে',
        banglaPronunciation: 'ফাইন্ড দ্য বাস স্টেশন',
      },
      {
        id: 'slot-repeat',
        visualKey: 'listen_ear',
        englishText: 'understand this word',
        banglaMeaning: 'এই শব্দটা বুঝতে',
        banglaPronunciation: 'আন্ডারস্ট্যান্ড দিস ওয়ার্ড',
      },
      {
        id: 'slot-open',
        visualKey: 'open_door',
        englishText: 'open this door',
        banglaMeaning: 'এই দরজাটা খুলতে',
        banglaPronunciation: 'ওপেন দিস ডোর',
      },
    ],
  },
];

export const SHADOWING_LISTEN_DRILLS: readonly ShadowingListenDrill[] = [
  {
    id: 'shadow-1',
    englishSentence: 'Excuse me, where is the nearest train station?',
    banglaMeaning: 'মাফ করবেন, সবচেয়ে কাছের ট্রেন স্টেশন কোথায়?',
    banglaPronunciation: 'এক্সকিউজ মি, হোয়্যার ইজ দ্য নিয়ারেস্ট ট্রেন স্টেশন?',
    phonetic: '/ɪkˈskjuːz miː weər ɪz ðə ˈnɪər.ɪst treɪn ˈsteɪ.ʃən/',
    chunks: ['Excuse me,', 'where is', 'the nearest', 'train station?'],
    distractorChunk: 'tomorrow morning',
  },
  {
    id: 'shadow-2',
    englishSentence: 'I am learning English step by step every day.',
    banglaMeaning: 'আমি প্রতিদিন ধাপে ধাপে ইংরেজি শিখছি।',
    banglaPronunciation: 'আই অ্যাম লার্নিং ইংলিশ স্টেপ বাই স্টেপ এভরি ডে।',
    phonetic: '/aɪ æm ˈlɜːr.nɪŋ ˈɪŋ.ɡlɪʃ step baɪ step ˈev.ri deɪ/',
    chunks: ['I am learning', 'English', 'step by step', 'every day.'],
    distractorChunk: 'closed the window',
  },
  {
    id: 'shadow-3',
    englishSentence: 'Could you please say that one more time slowly?',
    banglaMeaning: 'দয়া করে কথাটা আরেকবার ধীরে বলবেন?',
    banglaPronunciation: 'কুড ইউ প্লিজ সে দ্যাট ওয়ান মোর টাইম স্লোলি?',
    phonetic: '/kʊd juː pliːz seɪ ðæt wʌn mɔːr taɪm ˈsloʊ.li/',
    chunks: ['Could you please', 'say that', 'one more time', 'slowly?'],
    distractorChunk: 'my lunch box',
  },
];

export function assembleSentenceFrame(
  frame: ConversationalSentenceFrame,
  slotId: string
): {
  english: string;
  bangla: string;
  banglaPronunciation: string;
} {
  const slot = frame.slots.find((s) => s.id === slotId) ?? frame.slots[0];
  return {
    english: `${frame.framePrefixEn} ${slot.englishText}${frame.frameSuffixEn}`,
    bangla: frame.frameBanglaTemplate.replace('{slot}', slot.banglaMeaning),
    banglaPronunciation: `${frame.framePrefixBnPron} ${slot.banglaPronunciation}${frame.frameSuffixBnPron}`,
  };
}

export function evaluateTprSelection(
  item: TprActionItem,
  selectedPhrase: string
): { correct: boolean; expectedPhrase: string } {
  const correct =
    selectedPhrase.trim().toLowerCase() === item.englishPhrase.trim().toLowerCase();
  return {
    correct,
    expectedPhrase: item.englishPhrase,
  };
}

export function evaluateListenTapChunks(
  drill: ShadowingListenDrill,
  selectedChunks: string[]
): { correct: boolean; assembledSentence: string; expectedSentence: string } {
  const assembledSentence = selectedChunks.join(' ').trim();
  const expectedSentence = drill.chunks.join(' ').trim();
  return {
    correct: assembledSentence.toLowerCase() === expectedSentence.toLowerCase(),
    assembledSentence,
    expectedSentence,
  };
}
