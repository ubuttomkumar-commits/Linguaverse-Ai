/**
 * Pure Domain Engine for LingQ-Style Interactive Comprehensible Input Reader
 * - Tokenizes CEFR-graded stories, dialogues, and podcast transcripts into clickable words.
 * - Resolves bilingual (EN + বাংলা) meanings, IPA phonetics, Bangla pronunciation guides,
 *   and CEFR tags with stem/inflection matching.
 * - Computes strictly real Known Words, Saved Learning Words, and Passage Comprehension %
 *   from user-owned vocabulary cards and user-marked known words (zero fabricated counts).
 */

export type ReaderCefrLevel = 'Pre-A1' | 'A1' | 'A2' | 'B1' | 'B2' | 'C1';
export type ReaderFormat = 'story' | 'dialogue' | 'article' | 'podcast';
export type WordKnowledgeState = 'unknown' | 'learning' | 'known';

export interface ReaderLexiconEntry {
  lemma: string;
  meaningEn: string;
  meaningBn: string;
  phonetic: string;
  banglaPronunciation: string;
  partOfSpeech: string;
  cefr: ReaderCefrLevel;
  exampleEn: string;
}

export interface ReaderSentence {
  id: string;
  speaker?: string;
  en: string;
  bn: string;
}

export interface ReaderPassage {
  id: string;
  titleEn: string;
  titleBn: string;
  summaryEn: string;
  summaryBn: string;
  cefr: ReaderCefrLevel;
  format: ReaderFormat;
  estimatedMinutes: number;
  sentences: ReaderSentence[];
}

export interface PassageToken {
  raw: string;
  normalized: string | null;
  isWord: boolean;
}

export interface PassageComprehensionStats {
  totalUniqueWords: number;
  knownWordsCount: number;
  learningWordsCount: number;
  unknownWordsCount: number;
  knownPercent: number;
}

export function normalizeReaderWord(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/^[^a-z']+|[^a-z']+$/g, '')
    .replace(/'(s|re|ve|ll|d|m|t)$/i, '');
}

export function tokenizePassageSentence(sentence: string): PassageToken[] {
  const parts = sentence.match(/[A-Za-z]+(?:'[A-Za-z]+)?|[^A-Za-z]+/g) ?? [];
  return parts.map((raw) => {
    const isWord = /^[A-Za-z]/.test(raw);
    const normalized = isWord ? normalizeReaderWord(raw) : null;
    return {
      raw,
      normalized: normalized && normalized.length > 0 ? normalized : null,
      isWord,
    };
  });
}

export const READER_LEXICON: Record<string, ReaderLexiconEntry> = {
  morning: {
    lemma: 'morning',
    meaningEn: 'The early part of the day before noon.',
    meaningBn: 'সকাল',
    phonetic: '/ˈmɔːr.nɪŋ/',
    banglaPronunciation: 'মর্নিং',
    partOfSpeech: 'noun',
    cefr: 'Pre-A1',
    exampleEn: 'Good morning! How are you today?',
  },
  wake: {
    lemma: 'wake',
    meaningEn: 'To stop sleeping and become awake.',
    meaningBn: 'ঘুম থেকে ওঠা / জেগে ওঠা',
    phonetic: '/weɪk/',
    banglaPronunciation: 'ওয়েক',
    partOfSpeech: 'verb',
    cefr: 'Pre-A1',
    exampleEn: 'I wake up at six every day.',
  },
  breakfast: {
    lemma: 'breakfast',
    meaningEn: 'The first meal of the day.',
    meaningBn: 'সকালের নাস্তা',
    phonetic: '/ˈbrek.fəst/',
    banglaPronunciation: 'ব্রেকফাস্ট',
    partOfSpeech: 'noun',
    cefr: 'Pre-A1',
    exampleEn: 'We eat breakfast together before work.',
  },
  tea: {
    lemma: 'tea',
    meaningEn: 'A warm drink made by steeping tea leaves in hot water.',
    meaningBn: 'চা',
    phonetic: '/tiː/',
    banglaPronunciation: 'টি',
    partOfSpeech: 'noun',
    cefr: 'Pre-A1',
    exampleEn: 'Could I have a cup of hot tea, please?',
  },
  fresh: {
    lemma: 'fresh',
    meaningEn: 'Newly made, clean, or full of energy.',
    meaningBn: 'তাজা / সতেজ',
    phonetic: '/freʃ/',
    banglaPronunciation: 'ফ্রেশ',
    partOfSpeech: 'adjective',
    cefr: 'A1',
    exampleEn: 'The morning air feels cool and fresh.',
  },
  market: {
    lemma: 'market',
    meaningEn: 'A place where people buy and sell food or goods.',
    meaningBn: 'বাজার',
    phonetic: '/ˈmɑːr.kɪt/',
    banglaPronunciation: 'মার্কেট',
    partOfSpeech: 'noun',
    cefr: 'A1',
    exampleEn: 'She walks to the local market on Friday.',
  },
  polite: {
    lemma: 'polite',
    meaningEn: 'Showing respectful and kind behavior toward others.',
    meaningBn: 'ভদ্র / বিনয়ী',
    phonetic: '/pəˈlaɪt/',
    banglaPronunciation: 'পলাইট',
    partOfSpeech: 'adjective',
    cefr: 'A2',
    exampleEn: 'Adding "please" makes your request polite.',
  },
  order: {
    lemma: 'order',
    meaningEn: 'To ask for food, drinks, or an item to be served or delivered.',
    meaningBn: 'অর্ডার দেওয়া / ফরমায়েশ করা',
    phonetic: '/ˈɔːr.dər/',
    banglaPronunciation: 'অর্ডার',
    partOfSpeech: 'verb / noun',
    cefr: 'A1',
    exampleEn: 'I would like to order a chicken sandwich.',
  },
  receipt: {
    lemma: 'receipt',
    meaningEn: 'A written or digital record proving payment was made.',
    meaningBn: 'রশিদ',
    phonetic: '/rɪˈsiːt/',
    banglaPronunciation: 'রিসিট',
    partOfSpeech: 'noun',
    cefr: 'A2',
    exampleEn: 'May I have the receipt for my payment?',
  },
  sugar: {
    lemma: 'sugar',
    meaningEn: 'A sweet substance used in drinks and cooking.',
    meaningBn: 'চিনি',
    phonetic: '/ˈʃʊɡ.ər/',
    banglaPronunciation: 'সুগার',
    partOfSpeech: 'noun',
    cefr: 'A1',
    exampleEn: 'Please make my coffee with less sugar.',
  },
  schedule: {
    lemma: 'schedule',
    meaningEn: 'A planned list of tasks, meetings, or times.',
    meaningBn: 'সময়সূচি / রুটিন',
    phonetic: '/ˈskedʒ.uːl/',
    banglaPronunciation: 'স্কেজুয়াল',
    partOfSpeech: 'noun / verb',
    cefr: 'A2',
    exampleEn: 'Let us check the project schedule before Friday.',
  },
  commute: {
    lemma: 'commute',
    meaningEn: 'To travel regularly between home and work or school.',
    meaningBn: 'কর্মস্থলে নিয়মিত যাতায়াত করা',
    phonetic: '/kəˈmjuːt/',
    banglaPronunciation: 'কমিউট',
    partOfSpeech: 'verb / noun',
    cefr: 'B1',
    exampleEn: 'My daily commute takes forty minutes by train.',
  },
  deadline: {
    lemma: 'deadline',
    meaningEn: 'The latest date or time by which a task must be finished.',
    meaningBn: 'শেষ সময়সীমা',
    phonetic: '/ˈded.laɪn/',
    banglaPronunciation: 'ডেডলাইন',
    partOfSpeech: 'noun',
    cefr: 'B1',
    exampleEn: 'We completed the client report ahead of the deadline.',
  },
  clarify: {
    lemma: 'clarify',
    meaningEn: 'To make an idea or instruction clearer and easier to understand.',
    meaningBn: 'স্পষ্ট করা / পরিষ্কারভাবে বোঝানো',
    phonetic: '/ˈklær.ə.faɪ/',
    banglaPronunciation: 'ক্ল্যারিফাই',
    partOfSpeech: 'verb',
    cefr: 'B1',
    exampleEn: 'Could you clarify the second requirement for me?',
  },
  confident: {
    lemma: 'confident',
    meaningEn: 'Feeling sure about your ability to do something well.',
    meaningBn: 'আত্মবিশ্বাসী',
    phonetic: '/ˈkɒn.fɪ.dənt/',
    banglaPronunciation: 'কনফিডেন্ট',
    partOfSpeech: 'adjective',
    cefr: 'A2',
    exampleEn: 'Daily speaking practice helped her feel confident.',
  },
  habit: {
    lemma: 'habit',
    meaningEn: 'Something you do regularly without needing much effort.',
    meaningBn: 'অভ্যাস',
    phonetic: '/ˈhæb.ɪt/',
    banglaPronunciation: 'হ্যাবিট',
    partOfSpeech: 'noun',
    cefr: 'A2',
    exampleEn: 'Reading for ten minutes a day is a powerful habit.',
  },
  collaborate: {
    lemma: 'collaborate',
    meaningEn: 'To work together with others toward a shared goal.',
    meaningBn: 'যৌথভাবে কাজ করা / সহযোগিতা করা',
    phonetic: '/kəˈlæb.ə.reɪt/',
    banglaPronunciation: 'কল্যাবোরেট',
    partOfSpeech: 'verb',
    cefr: 'B2',
    exampleEn: 'Designers and engineers collaborate across three time zones.',
  },
  asynchronous: {
    lemma: 'asynchronous',
    meaningEn: 'Happening at different times rather than live at the exact same moment.',
    meaningBn: 'অসমকালীন (ভিন্ন সময়ে সম্পন্ন যোগাযোগ)',
    phonetic: '/ˌeɪˈsɪŋ.krə.nəs/',
    banglaPronunciation: 'অ্যাসিঙ্ক্রোনাস',
    partOfSpeech: 'adjective',
    cefr: 'B2',
    exampleEn: 'Clear written updates make asynchronous teamwork smoother.',
  },
  concise: {
    lemma: 'concise',
    meaningEn: 'Giving clear information in only a few well-chosen words.',
    meaningBn: 'সংক্ষিপ্ত অথচ স্পষ্ট',
    phonetic: '/kənˈsaɪs/',
    banglaPronunciation: 'কনসাইস',
    partOfSpeech: 'adjective',
    cefr: 'B2',
    exampleEn: 'Keep your standup summary concise and action-focused.',
  },
  bottleneck: {
    lemma: 'bottleneck',
    meaningEn: 'A narrow point or obstacle that slows down an entire workflow.',
    meaningBn: 'প্রতিবন্ধকতা / কাজের জট',
    phonetic: '/ˈbɒt.əl.nek/',
    banglaPronunciation: 'বটলনেক',
    partOfSpeech: 'noun',
    cefr: 'B2',
    exampleEn: 'Slow code reviews became our biggest delivery bottleneck.',
  },
  milestone: {
    lemma: 'milestone',
    meaningEn: 'An important event or checkpoint marking clear progress.',
    meaningBn: 'মাইলফলক / গুরুত্বপূর্ণ ধাপ',
    phonetic: '/ˈmaɪl.stəʊn/',
    banglaPronunciation: 'মাইলস্টোন',
    partOfSpeech: 'noun',
    cefr: 'B1',
    exampleEn: 'Finishing your first bilingual story is a real milestone.',
  },
  fluent: {
    lemma: 'fluent',
    meaningEn: 'Able to speak or write a language smoothly and naturally.',
    meaningBn: 'সাবলীল / অনর্গল',
    phonetic: '/ˈfluː.ənt/',
    banglaPronunciation: 'ফ্লুয়েন্ট',
    partOfSpeech: 'adjective',
    cefr: 'B1',
    exampleEn: 'Consistency matters more than perfection to become fluent.',
  },
  pronunciation: {
    lemma: 'pronunciation',
    meaningEn: 'The way in which a word or sound is spoken aloud.',
    meaningBn: 'উচ্চারণ',
    phonetic: '/prəˌnʌn.siˈeɪ.ʃən/',
    banglaPronunciation: 'প্রনানসিয়েশন',
    partOfSpeech: 'noun',
    cefr: 'A2',
    exampleEn: 'Slow audio playback helps improve English pronunciation.',
  },
  feedback: {
    lemma: 'feedback',
    meaningEn: 'Helpful advice or observations about how to improve performance.',
    meaningBn: 'মতামত / উন্নতির পরামর্শ',
    phonetic: '/ˈfiːd.bæk/',
    banglaPronunciation: 'ফিডব্যাক',
    partOfSpeech: 'noun',
    cefr: 'B1',
    exampleEn: 'Thank you for your constructive feedback on my presentation.',
  },
  update: {
    lemma: 'update',
    meaningEn: 'New information about recent progress or changes.',
    meaningBn: 'হালনাগাদ তথ্য',
    phonetic: '/ˈʌp.deɪt/',
    banglaPronunciation: 'আপডেট',
    partOfSpeech: 'noun / verb',
    cefr: 'A2',
    exampleEn: 'I will share a quick update after the client call.',
  },
  practice: {
    lemma: 'practice',
    meaningEn: 'Repeated active use of a skill to become better at it.',
    meaningBn: 'অনুশীলন',
    phonetic: '/ˈpræk.tɪs/',
    banglaPronunciation: 'প্র্যাকটিস',
    partOfSpeech: 'noun / verb',
    cefr: 'A1',
    exampleEn: 'Ten minutes of daily practice builds lasting fluency.',
  },
  listen: {
    lemma: 'listen',
    meaningEn: 'To pay active attention to sounds or spoken words.',
    meaningBn: 'মনোযোগ দিয়ে শোনা',
    phonetic: '/ˈlɪs.ən/',
    banglaPronunciation: 'লিসেন',
    partOfSpeech: 'verb',
    cefr: 'Pre-A1',
    exampleEn: 'Listen carefully and tap the matching phrase.',
  },
  sentence: {
    lemma: 'sentence',
    meaningEn: 'A group of words expressing a complete thought.',
    meaningBn: 'বাক্য',
    phonetic: '/ˈsen.təns/',
    banglaPronunciation: 'সেন্টেন্স',
    partOfSpeech: 'noun',
    cefr: 'Pre-A1',
    exampleEn: 'Build a complete sentence using a simple frame.',
  },
  manager: {
    lemma: 'manager',
    meaningEn: 'A person responsible for guiding a team or operation.',
    meaningBn: 'ব্যবস্থাপক / ম্যানেজার',
    phonetic: '/ˈmæn.ɪ.dʒər/',
    banglaPronunciation: 'ম্যানেজার',
    partOfSpeech: 'noun',
    cefr: 'A2',
    exampleEn: 'My manager appreciated the concise weekly report.',
  },
  summary: {
    lemma: 'summary',
    meaningEn: 'A short statement covering only the main points.',
    meaningBn: 'সারাংশ',
    phonetic: '/ˈsʌm.ər.i/',
    banglaPronunciation: 'সামারি',
    partOfSpeech: 'noun',
    cefr: 'B1',
    exampleEn: 'Always end an email with a clear one-line summary.',
  },
  context: {
    lemma: 'context',
    meaningEn: 'The real situation or surrounding sentences that give a word meaning.',
    meaningBn: 'প্রসঙ্গ / প্রেক্ষাপট',
    phonetic: '/ˈkɒn.tekst/',
    banglaPronunciation: 'কনটেক্সট',
    partOfSpeech: 'noun',
    cefr: 'B1',
    exampleEn: 'Learning phrases in context makes them easier to remember.',
  },
  immersion: {
    lemma: 'immersion',
    meaningEn: 'Deep regular exposure to a language through real stories and audio.',
    meaningBn: 'ভাষার গভীর অনুশীলন / নিমজ্জন',
    phonetic: '/ɪˈmɜːr.ʒən/',
    banglaPronunciation: 'ইমার্শন',
    partOfSpeech: 'noun',
    cefr: 'B2',
    exampleEn: 'Daily reading immersion expands vocabulary naturally.',
  },
};

export const IMMERSION_PASSAGES: readonly ReaderPassage[] = [
  {
    id: 'passage-pre-a1-morning',
    titleEn: 'A Calm Morning Routine',
    titleBn: 'একটি শান্ত সকালের রুটিন',
    summaryEn: 'Short, high-frequency everyday sentences for absolute beginners.',
    summaryBn: 'নতুন শিক্ষার্থীদের জন্য সহজ দৈনন্দিন সকালের বাক্য।',
    cefr: 'Pre-A1',
    format: 'story',
    estimatedMinutes: 2,
    sentences: [
      {
        id: 's1',
        en: 'Every morning I wake up early and open the window for fresh air.',
        bn: 'প্রতিদিন সকালে আমি তাড়াতাড়ি ঘুম থেকে উঠি এবং তাজা বাতাসের জন্য জানালা খুলি।',
      },
      {
        id: 's2',
        en: 'I eat a simple breakfast and drink one warm cup of tea.',
        bn: 'আমি সাধারণ সকালের নাস্তা খাই এবং এক কাপ গরম চা পান করি।',
      },
      {
        id: 's3',
        en: 'Before work, I listen to one short English sentence and practice aloud.',
        bn: 'কাজের আগে আমি একটি ছোট ইংরেজি বাক্য শুনি এবং জোরে অনুশীলন করি।',
      },
      {
        id: 's4',
        en: 'This small habit makes me feel calm and confident all day.',
        bn: 'এই ছোট অভ্যাসটি আমাকে সারা দিন শান্ত ও আত্মবিশ্বাসী অনুভব করায়।',
      },
    ],
  },
  {
    id: 'passage-a1-cafe',
    titleEn: 'Ordering Politely at a Neighborhood Café',
    titleBn: 'ক্যাফেতে ভদ্রভাবে অর্ডার করা',
    summaryEn: 'Practical café dialogue using polite requests and everyday chunks.',
    summaryBn: 'ভদ্রভাবে অনুরোধ ও দৈনন্দিন বাক্যাংশ নিয়ে ক্যাফে কথোপকথন।',
    cefr: 'A1',
    format: 'dialogue',
    estimatedMinutes: 3,
    sentences: [
      {
        id: 'c1',
        speaker: 'Barista',
        en: 'Good morning! Welcome to Harbor Café. What would you like to order today?',
        bn: 'সুপ্রভাত! হারবার ক্যাফেতে স্বাগতম। আজ আপনি কী অর্ডার করতে চান?',
      },
      {
        id: 'c2',
        speaker: 'Learner',
        en: 'Good morning. Could I have one hot tea with less sugar, please?',
        bn: 'সুপ্রভাত। দয়া করে আমাকে কম চিনি দিয়ে এক কাপ গরম চা দেবেন?',
      },
      {
        id: 'c3',
        speaker: 'Barista',
        en: 'Of course! Would you also like fresh toast from our breakfast menu?',
        bn: 'অবশ্যই! আপনি কি আমাদের নাস্তার মেনু থেকে তাজা টোস্টও নিতে চান?',
      },
      {
        id: 'c4',
        speaker: 'Learner',
        en: 'Yes, please. May I also get a printed receipt after I pay?',
        bn: 'হ্যাঁ, দয়া করে। টাকা দেওয়ার পর আমি কি একটি প্রিন্ট করা রশিদও পেতে পারি?',
      },
    ],
  },
  {
    id: 'passage-a2-standup',
    titleEn: 'A Clear Two-Minute Team Standup',
    titleBn: 'দুই মিনিটের স্পষ্ট টিম স্ট্যান্ডআপ',
    summaryEn: 'Real workplace dialogue for sharing updates, deadlines, and questions.',
    summaryBn: 'কাজের আপডেট, ডেডলাইন ও প্রশ্ন পরিষ্কারভাবে বলার অফিস সংলাপ।',
    cefr: 'A2',
    format: 'dialogue',
    estimatedMinutes: 3,
    sentences: [
      {
        id: 'st1',
        speaker: 'Manager',
        en: 'Thanks for joining on time. Can everyone share a quick schedule update?',
        bn: 'সময়মতো যোগ দেওয়ার জন্য ধন্যবাদ। সবাই কি দ্রুত সময়ের আপডেট শেয়ার করতে পারেন?',
      },
      {
        id: 'st2',
        speaker: 'Rafi',
        en: 'Yesterday I finished the customer summary and fixed two small display bugs.',
        bn: 'গতকাল আমি কাস্টমার সারাংশ শেষ করেছি এবং দুটি ছোট ডিসপ্লে ত্রুটি ঠিক করেছি।',
      },
      {
        id: 'st3',
        speaker: 'Rafi',
        en: 'Before I start the next task, could you clarify the Friday deadline?',
        bn: 'পরের কাজ শুরু করার আগে, আপনি কি শুক্রবারের শেষ সময়সীমা স্পষ্ট করবেন?',
      },
      {
        id: 'st4',
        speaker: 'Manager',
        en: 'Great question. Aim for Thursday afternoon so we have time for feedback.',
        bn: 'দারুণ প্রশ্ন। বৃহস্পতিবার বিকেলের মধ্যে শেষ করার লক্ষ্য রাখুন যাতে মতামতের সময় থাকে।',
      },
    ],
  },
  {
    id: 'passage-b1-commute',
    titleEn: 'Turning Your Daily Commute into Immersion',
    titleBn: 'দৈনন্দিন যাতায়াতকে ভাষা অনুশীলনে রূপান্তর',
    summaryEn: 'Comprehensible input article on building vocabulary from real context.',
    summaryBn: 'বাস্তব প্রসঙ্গ থেকে শব্দভাণ্ডার বাড়ানোর ব্যবহারিক নিবন্ধ।',
    cefr: 'B1',
    format: 'article',
    estimatedMinutes: 4,
    sentences: [
      {
        id: 'cm1',
        en: 'Many busy learners wait for a free weekend to study English, yet short daily immersion works far better.',
        bn: 'অনেক ব্যস্ত শিক্ষার্থী ইংরেজি পড়ার জন্য ছুটির দিনের অপেক্ষা করেন, অথচ প্রতিদিন অল্প অনুশীলন অনেক বেশি কাজ করে।',
      },
      {
        id: 'cm2',
        en: 'During a thirty-minute commute, you can listen to one clear dialogue and notice new words in context.',
        bn: '৩০ মিনিটের যাতায়াতে আপনি একটি স্পষ্ট সংলাপ শুনতে পারেন এবং প্রসঙ্গসহ নতুন শব্দ লক্ষ্য করতে পারেন।',
      },
      {
        id: 'cm3',
        en: 'Instead of memorizing isolated word lists, save phrases that match your real schedule and career goals.',
        bn: 'আলাদা শব্দ মুখস্থ না করে আপনার বাস্তব রুটিন ও ক্যারিয়ারের সাথে মানানসই বাক্যাংশ সংরক্ষণ করুন।',
      },
      {
        id: 'cm4',
        en: 'Each small milestone strengthens both pronunciation and listening confidence without burnout.',
        bn: 'প্রতিটি ছোট মাইলফলক ক্লান্তি ছাড়াই উচ্চারণ ও শোনার আত্মবিশ্বাস বাড়ায়।',
      },
    ],
  },
  {
    id: 'passage-b2-remote',
    titleEn: 'Podcast: Concise Communication in Global Teams',
    titleBn: 'পডকাস্ট: গ্লোবাল টিমে স্পষ্ট ও সংক্ষিপ্ত যোগাযোগ',
    summaryEn: 'Upper-intermediate podcast transcript on asynchronous teamwork and clarity.',
    summaryBn: 'আন্তর্জাতিক রিমোট টিমে অসমকালীন যোগাযোগ ও দক্ষতা নিয়ে পডকাস্ট।',
    cefr: 'B2',
    format: 'podcast',
    estimatedMinutes: 4,
    sentences: [
      {
        id: 'rm1',
        speaker: 'Host',
        en: 'Welcome back to Global Voices. Today we ask how remote engineers collaborate smoothly across continents.',
        bn: 'গ্লোবাল ভয়েসেসে স্বাগতম। আজ আমরা জানব রিমোট ইঞ্জিনিয়াররা কীভাবে ভিন্ন মহাদেশ থেকে সহজে যৌথভাবে কাজ করেন।',
      },
      {
        id: 'rm2',
        speaker: 'Guest',
        en: 'The secret is rarely fancy vocabulary. High-trust teams write concise asynchronous updates that remove every bottleneck.',
        bn: 'মূল রহস্য কঠিন শব্দ নয়। আস্থাশীল টিমগুলো সংক্ষিপ্ত অসমকালীন আপডেট লেখে যা প্রতিটি কাজের জট দূর করে।',
      },
      {
        id: 'rm3',
        speaker: 'Guest',
        en: 'When you clarify context upfront and ask for specific feedback, colleagues respond faster and respect your milestone.',
        bn: 'আপনি যখন শুরুতেই প্রসঙ্গ স্পষ্ট করেন এবং নির্দিষ্ট মতামত চান, সহকর্মীরা দ্রুত উত্তর দেন ও আপনার ধাপকে গুরুত্ব দেন।',
      },
      {
        id: 'rm4',
        speaker: 'Host',
        en: 'That proves becoming fluent in global English is really about clear thinking and steady daily practice.',
        bn: 'এটি প্রমাণ করে যে গ্লোবাল ইংরেজিতে সাবলীল হওয়া আসলে স্পষ্ট চিন্তা ও নিয়মিত অনুশীলনের ফল।',
      },
    ],
  },
];

export function lookupReaderWord(rawWord: string, contextSentence?: string): ReaderLexiconEntry {
  const normalized = normalizeReaderWord(rawWord);
  const direct = READER_LEXICON[normalized];
  if (direct) return direct;

  // Lightweight stem matching for inflected words (e.g. "schedules" -> "schedule", "clarified" -> "clarify")
  const stemCandidates: string[] = [];
  if (normalized.endsWith('ies') && normalized.length > 4) {
    stemCandidates.push(`${normalized.slice(0, -3)}y`);
  }
  if (normalized.endsWith('ied') && normalized.length > 4) {
    stemCandidates.push(`${normalized.slice(0, -3)}y`);
  }
  if (normalized.endsWith('es') && normalized.length > 3) {
    stemCandidates.push(normalized.slice(0, -2));
  }
  if (normalized.endsWith('s') && normalized.length > 3) {
    stemCandidates.push(normalized.slice(0, -1));
  }
  if (normalized.endsWith('ed') && normalized.length > 4) {
    stemCandidates.push(normalized.slice(0, -2), normalized.slice(0, -1));
  }
  if (normalized.endsWith('ing') && normalized.length > 5) {
    stemCandidates.push(normalized.slice(0, -3), `${normalized.slice(0, -3)}e`);
  }

  for (const candidate of stemCandidates) {
    if (READER_LEXICON[candidate]) {
      return READER_LEXICON[candidate];
    }
  }

  return {
    lemma: normalized || rawWord.trim().toLowerCase(),
    meaningEn: 'Core English word encountered in this reading context. Save to your SRS deck to master its usage.',
    meaningBn: 'এই অনুচ্ছেদে ব্যবহৃত ইংরেজি শব্দ। প্রসঙ্গসহ মনে রাখতে আপনার ভোকাবুলারি ডেকে সংরক্ষণ করুন।',
    phonetic: `/${normalized || rawWord.trim().toLowerCase()}/`,
    banglaPronunciation: normalized || rawWord.trim(),
    partOfSpeech: 'contextual word',
    cefr: 'A1',
    exampleEn: contextSentence || `I noticed "${rawWord.trim()}" while reading in LinguaVerse.`,
  };
}

export function getWordKnowledgeState(
  normalizedWord: string,
  knownWords: ReadonlySet<string>,
  savedDeckWords: ReadonlySet<string>
): WordKnowledgeState {
  if (knownWords.has(normalizedWord)) return 'known';
  if (savedDeckWords.has(normalizedWord)) return 'learning';
  return 'unknown';
}

export function calculatePassageComprehension(
  passage: ReaderPassage,
  knownWords: ReadonlySet<string>,
  savedDeckWords: ReadonlySet<string>
): PassageComprehensionStats {
  const uniqueWords = new Set<string>();
  for (const sentence of passage.sentences) {
    for (const token of tokenizePassageSentence(sentence.en)) {
      if (token.normalized && token.normalized.length >= 2) {
        uniqueWords.add(token.normalized);
      }
    }
  }

  let knownWordsCount = 0;
  let learningWordsCount = 0;
  let unknownWordsCount = 0;

  for (const word of uniqueWords) {
    const state = getWordKnowledgeState(word, knownWords, savedDeckWords);
    if (state === 'known') knownWordsCount += 1;
    else if (state === 'learning') learningWordsCount += 1;
    else unknownWordsCount += 1;
  }

  const totalUniqueWords = uniqueWords.size;
  const knownPercent =
    totalUniqueWords > 0 ? Math.round((knownWordsCount / totalUniqueWords) * 100) : 0;

  return {
    totalUniqueWords,
    knownWordsCount,
    learningWordsCount,
    unknownWordsCount,
    knownPercent,
  };
}

function getKnownWordsStorageKey(userId: string): string {
  return `lv_reader_known_words_v1:${userId}`;
}

export function loadKnownWords(userId: string | undefined): string[] {
  if (!userId || typeof window === 'undefined' || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(getKnownWordsStorageKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? Array.from(new Set(parsed.filter((w): w is string => typeof w === 'string' && w.length > 0)))
      : [];
  } catch {
    return [];
  }
}

export function saveKnownWords(userId: string | undefined, words: string[]): void {
  if (!userId || typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(
      getKnownWordsStorageKey(userId),
      JSON.stringify(Array.from(new Set(words)).sort())
    );
  } catch {
    // Ignore storage quota issues
  }
}

export interface ReaderSpotlightWord {
  normalized: string;
  raw: string;
  contextSentence: string;
  entry: ReaderLexiconEntry;
}

const COMMON_STOPWORDS = new Set([
  'the', 'and', 'for', 'that', 'with', 'this', 'from', 'have', 'your', 'about',
  'what', 'when', 'where', 'which', 'their', 'there', 'they', 'would', 'could',
  'should', 'after', 'before', 'every', 'into', 'than', 'then', 'them', 'some',
  'more', 'most', 'also', 'just', 'like', 'very', 'much', 'many', 'make', 'made',
  'does', 'done', 'been', 'being', 'will', 'were', 'here', 'each', 'only', 'back',
  'good', 'time', 'work', 'today', 'welcome',
]);

/**
 * LingQ Weakness Solver (PRD v9.0 + Competitor Autopsy):
 * Selects the top 3-5 highest-value unknown words in the active passage so learners
 * can focus calmly without overwhelming walls of highlights.
 * Prioritizes curated lexicon entries first, then content words (>= 5 letters).
 */
export function selectHighValueSpotlightWords(
  passage: ReaderPassage,
  knownWords: ReadonlySet<string>,
  savedDeckWords: ReadonlySet<string>,
  maxCount = 5
): ReaderSpotlightWord[] {
  const limit = Math.max(1, Math.min(5, Math.floor(maxCount)));
  const seen = new Set<string>();
  const lexiconMatches: ReaderSpotlightWord[] = [];
  const fallbackContentMatches: ReaderSpotlightWord[] = [];

  for (const sentence of passage.sentences) {
    for (const token of tokenizePassageSentence(sentence.en)) {
      if (!token.isWord || !token.normalized || token.normalized.length < 3) continue;
      if (seen.has(token.normalized)) continue;
      if (getWordKnowledgeState(token.normalized, knownWords, savedDeckWords) !== 'unknown') {
        continue;
      }
      if (COMMON_STOPWORDS.has(token.normalized)) continue;

      seen.add(token.normalized);
      const entry = lookupReaderWord(token.normalized, sentence.en);
      const item: ReaderSpotlightWord = {
        normalized: token.normalized,
        raw: token.raw,
        contextSentence: sentence.en,
        entry,
      };

      if (READER_LEXICON[entry.lemma]) {
        lexiconMatches.push(item);
      } else if (token.normalized.length >= 5) {
        fallbackContentMatches.push(item);
      }
    }
  }

  return [...lexiconMatches, ...fallbackContentMatches].slice(0, limit);
}

