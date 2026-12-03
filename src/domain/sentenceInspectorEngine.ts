import {
  analyzeSampleSentence,
  type SampleErrorCategory,
  type SampleMistakeAnalysis,
} from './sampleAnalyzer';

export type InspectorErrorCategory =
  | SampleErrorCategory
  | 'Spelling'
  | 'Grammar & Agreement'
  | 'Article';

export interface SentenceDiffToken {
  type: 'equal' | 'remove' | 'add';
  text: string;
}

export interface DetectedIssueDetail {
  type: 'spelling' | 'grammar' | 'preposition' | 'tense' | 'article' | 'bangla_l1' | 'punctuation';
  originalSpan: string;
  correctedSpan: string;
  ruleEn: string;
  ruleBn: string;
}

export interface InspectedSentenceResult {
  originalSentence: string;
  correctedSentence: string;
  hasDetectedMistake: boolean;
  errorCategory: InspectorErrorCategory;
  errorCategoryBn: string;
  errorSpan: string;
  correctionSpan: string;
  patternNameEn: string;
  patternNameBn: string;
  l1TriggerEn: string;
  l1TriggerBn: string;
  explanationEn: string;
  explanationBn: string;
  naturalAlternatives: string[];
  memoryTag: string;
  analysisSource: 'rule' | 'gemini' | 'hybrid';
  issues: DetectedIssueDetail[];
  wordDiff: SentenceDiffToken[];
  practiceHref: string;
}

export interface RotatingInspectorExample {
  id: string;
  sentence: string;
  tagEn: string;
  tagBn: string;
}

export const ROTATING_INSPECTOR_EXAMPLES: readonly RotatingInspectorExample[] = [
  {
    id: 'ex_am_agree',
    sentence: 'I am agree with you.',
    tagEn: 'Bangla L1',
    tagBn: 'বাংলা প্রভাব',
  },
  {
    id: 'ex_eating_ricee',
    sentence: 'I am eating ricee',
    tagEn: 'Spelling',
    tagBn: 'বানান ভুল',
  },
  {
    id: 'ex_yesterday_go',
    sentence: 'Yesterday I go to university.',
    tagEn: 'Past Tense',
    tagBn: 'অতীত কাল',
  },
  {
    id: 'ex_discuss_about',
    sentence: 'We discussed about the new project.',
    tagEn: 'Preposition',
    tagBn: 'Preposition',
  },
  {
    id: 'ex_since_2_years',
    sentence: 'I am working here since 2 years.',
    tagEn: 'Tense & Since/For',
    tagBn: 'সময়ের কাল',
  },
  {
    id: 'ex_recieve_tommorrow',
    sentence: 'I will recieve the report tommorrow.',
    tagEn: 'Spelling',
    tagBn: 'বানান ভুল',
  },
  {
    id: 'ex_senior_than',
    sentence: 'He is senior than me.',
    tagEn: 'Preposition',
    tagBn: 'তুলনা',
  },
  {
    id: 'ex_explain_me',
    sentence: 'Can you explain me this problem?',
    tagEn: 'Workplace',
    tagBn: 'অফিস ইংরেজি',
  },
  {
    id: 'ex_good_in',
    sentence: 'She is very good in speaking English.',
    tagEn: 'Preposition',
    tagBn: 'Preposition',
  },
  {
    id: 'ex_a_apple',
    sentence: 'I ate a apple before the meeting.',
    tagEn: 'Article',
    tagBn: 'Article',
  },
  {
    id: 'ex_didnt_went',
    sentence: "I didn't went to the office yesterday.",
    tagEn: 'Double Past',
    tagBn: 'অতীত কাল',
  },
  {
    id: 'ex_married_with',
    sentence: 'My cousin is married with a doctor.',
    tagEn: 'Bangla L1',
    tagBn: 'বাংলা প্রভাব',
  },
];

export function getRotatingInspectorExamples(batchIndex: number, count = 4): RotatingInspectorExample[] {
  const safeCount = Math.max(1, Math.min(6, count));
  const total = ROTATING_INSPECTOR_EXAMPLES.length;
  const start = ((batchIndex % total) * safeCount) % total;
  const out: RotatingInspectorExample[] = [];
  for (let i = 0; i < safeCount; i += 1) {
    out.push(ROTATING_INSPECTOR_EXAMPLES[(start + i) % total]);
  }
  return out;
}

// High-frequency English dictionary for fast zero-dependency spell verification & Damerau-Levenshtein correction
const CORE_ENGLISH_DICTIONARY = new Set<string>([
  // Function words, pronouns, determiners, auxiliaries
  'a', 'an', 'the', 'i', 'me', 'my', 'mine', 'myself', 'you', 'your', 'yours', 'yourself',
  'he', 'him', 'his', 'himself', 'she', 'her', 'hers', 'herself', 'it', 'its', 'itself',
  'we', 'us', 'our', 'ours', 'ourselves', 'they', 'them', 'their', 'theirs', 'themselves',
  'this', 'that', 'these', 'those', 'who', 'whom', 'whose', 'which', 'what', 'where', 'when', 'why', 'how',
  'am', 'is', 'are', 'was', 'were', 'be', 'been', 'being', 'do', 'does', 'did', 'done', 'doing',
  'have', 'has', 'had', 'having', 'can', 'could', 'will', 'would', 'shall', 'should', 'may', 'might', 'must',
  'not', 'no', 'yes', 'ok', 'okay', 'very', 'too', 'also', 'just', 'only', 'even', 'still', 'already', 'yet',
  'and', 'or', 'but', 'so', 'because', 'if', 'unless', 'while', 'although', 'though', 'since', 'until', 'before', 'after',
  'in', 'on', 'at', 'to', 'for', 'from', 'with', 'without', 'about', 'by', 'of', 'into', 'onto', 'over', 'under',
  'between', 'among', 'through', 'during', 'near', 'behind', 'beside', 'around', 'up', 'down', 'out', 'off', 'away',
  'here', 'there', 'now', 'then', 'today', 'tomorrow', 'yesterday', 'always', 'never', 'often', 'usually', 'sometimes', 'soon', 'late', 'early',
  'all', 'some', 'any', 'many', 'much', 'few', 'little', 'more', 'most', 'less', 'least', 'every', 'each', 'both', 'either', 'neither', 'other', 'another',
  'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'hundred', 'thousand', 'first', 'second', 'third', 'last', 'next',

  // Food, daily life & everyday nouns
  'rice', 'water', 'food', 'bread', 'fish', 'meat', 'chicken', 'beef', 'egg', 'eggs', 'milk', 'tea', 'coffee', 'juice',
  'fruit', 'apple', 'banana', 'orange', 'mango', 'vegetable', 'salad', 'soup', 'cake', 'sugar', 'salt', 'oil', 'butter',
  'breakfast', 'lunch', 'dinner', 'meal', 'snack', 'plate', 'cup', 'glass', 'bowl', 'spoon', 'fork', 'knife', 'table', 'chair',
  'kitchen', 'room', 'bedroom', 'bathroom', 'house', 'home', 'apartment', 'building', 'door', 'window', 'wall', 'floor', 'bed',
  'clothes', 'shirt', 'shoes', 'bag', 'phone', 'mobile', 'laptop', 'computer', 'screen', 'keyboard', 'internet', 'wifi', 'app',
  'car', 'bus', 'train', 'plane', 'flight', 'bike', 'bicycle', 'taxi', 'road', 'street', 'bridge', 'station', 'airport', 'ticket',
  'traffic', 'jam', 'park', 'garden', 'market', 'shop', 'store', 'mall', 'bank', 'hospital', 'clinic', 'pharmacy', 'hotel', 'restaurant', 'cafe',
  'city', 'town', 'village', 'country', 'world', 'earth', 'sun', 'moon', 'sky', 'rain', 'wind', 'snow', 'weather', 'hot', 'cold', 'warm', 'cool',
  'morning', 'afternoon', 'evening', 'night', 'midnight', 'day', 'week', 'weekend', 'month', 'year', 'hour', 'minute', 'second', 'time', 'clock', 'date',
  'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday',
  'january', 'february', 'march', 'april', 'june', 'july', 'august', 'september', 'october', 'november', 'december',

  // People, family, education & career
  'person', 'people', 'man', 'men', 'woman', 'women', 'child', 'children', 'boy', 'girl', 'baby', 'friend', 'friends', 'neighbor',
  'family', 'parent', 'parents', 'mother', 'mom', 'father', 'dad', 'brother', 'sister', 'son', 'daughter', 'husband', 'wife', 'cousin', 'uncle', 'aunt',
  'student', 'teacher', 'professor', 'class', 'classroom', 'course', 'lesson', 'school', 'college', 'university', 'campus', 'degree',
  'exam', 'test', 'quiz', 'homework', 'assignment', 'book', 'books', 'page', 'note', 'notes', 'pen', 'pencil', 'paper', 'library',
  'language', 'english', 'bangla', 'bengali', 'spanish', 'french', 'german', 'japanese', 'korean', 'arabic',
  'word', 'words', 'sentence', 'sentences', 'grammar', 'vocabulary', 'pronunciation', 'accent', 'fluency', 'conversation', 'dialogue', 'story', 'stories',
  'job', 'work', 'career', 'office', 'company', 'business', 'team', 'manager', 'boss', 'colleague', 'client', 'customer', 'partner', 'doctor', 'engineer', 'developer', 'designer',
  'meeting', 'standup', 'interview', 'presentation', 'project', 'task', 'plan', 'report', 'email', 'message', 'call', 'schedule', 'deadline', 'timeline',
  'salary', 'money', 'price', 'cost', 'budget', 'payment', 'bill', 'order', 'service', 'product', 'quality', 'experience', 'skill', 'skills',
  'question', 'answer', 'problem', 'solution', 'issue', 'idea', 'opinion', 'point', 'view', 'reason', 'result', 'decision', 'choice', 'option',
  'goal', 'target', 'progress', 'success', 'mistake', 'error', 'feedback', 'advice', 'information', 'knowledge', 'health', 'life', 'habit', 'memory',
  'music', 'song', 'movie', 'film', 'video', 'game', 'sport', 'football', 'cricket', 'news', 'article', 'travel', 'trip', 'vacation', 'holiday',

  // Core verbs & irregular forms
  'eat', 'eats', 'eating', 'ate', 'eaten', 'drink', 'drinks', 'drinking', 'drank', 'drunk', 'cook', 'cooks', 'cooking', 'cooked',
  'go', 'goes', 'going', 'went', 'gone', 'come', 'comes', 'coming', 'came', 'walk', 'walks', 'walking', 'walked', 'run', 'runs', 'running', 'ran',
  'drive', 'drives', 'driving', 'drove', 'driven', 'travel', 'travels', 'traveling', 'travelling', 'traveled', 'travelled', 'arrive', 'arrived', 'leave', 'leaving', 'left',
  'see', 'sees', 'seeing', 'saw', 'seen', 'look', 'looks', 'looking', 'looked', 'watch', 'watches', 'watching', 'watched',
  'hear', 'hears', 'hearing', 'heard', 'listen', 'listens', 'listening', 'listened', 'speak', 'speaks', 'speaking', 'spoke', 'spoken',
  'talk', 'talks', 'talking', 'talked', 'say', 'says', 'saying', 'said', 'tell', 'tells', 'telling', 'told', 'ask', 'asks', 'asking', 'asked',
  'read', 'reads', 'reading', 'write', 'writes', 'writing', 'wrote', 'written', 'spell', 'spelling', 'spelled', 'learn', 'learns', 'learning', 'learned', 'learnt',
  'study', 'studies', 'studying', 'studied', 'teach', 'teaches', 'teaching', 'taught', 'practice', 'practices', 'practicing', 'practiced', 'practise',
  'know', 'knows', 'knowing', 'knew', 'known', 'think', 'thinks', 'thinking', 'thought', 'understand', 'understands', 'understanding', 'understood',
  'believe', 'believes', 'believing', 'believed', 'remember', 'remembers', 'remembering', 'remembered', 'forget', 'forgets', 'forgetting', 'forgot', 'forgotten',
  'want', 'wants', 'wanting', 'wanted', 'need', 'needs', 'needing', 'needed', 'like', 'likes', 'liking', 'liked', 'love', 'loves', 'loving', 'loved',
  'prefer', 'prefers', 'preferred', 'hope', 'hopes', 'hoping', 'hoped', 'wish', 'wishes', 'wished', 'try', 'tries', 'trying', 'tried',
  'make', 'makes', 'making', 'made', 'take', 'takes', 'taking', 'took', 'taken', 'give', 'gives', 'giving', 'gave', 'given',
  'get', 'gets', 'getting', 'got', 'gotten', 'buy', 'buys', 'buying', 'bought', 'sell', 'sells', 'selling', 'sold', 'pay', 'pays', 'paying', 'paid',
  'find', 'finds', 'finding', 'found', 'keep', 'keeps', 'keeping', 'kept', 'hold', 'holds', 'holding', 'held', 'bring', 'brings', 'bringing', 'brought',
  'send', 'sends', 'sending', 'sent', 'receive', 'receives', 'receiving', 'received', 'share', 'shares', 'sharing', 'shared', 'show', 'shows', 'showing', 'showed', 'shown',
  'work', 'works', 'working', 'worked', 'play', 'plays', 'playing', 'played', 'live', 'lives', 'living', 'lived', 'stay', 'stays', 'staying', 'stayed',
  'sleep', 'sleeps', 'sleeping', 'slept', 'wake', 'wakes', 'waking', 'woke', 'sit', 'sits', 'sitting', 'sat', 'stand', 'stands', 'standing', 'stood',
  'open', 'opens', 'opening', 'opened', 'close', 'closes', 'closing', 'closed', 'start', 'starts', 'starting', 'started', 'begin', 'begins', 'beginning', 'began', 'begun',
  'stop', 'stops', 'stopping', 'stopped', 'finish', 'finishes', 'finishing', 'finished', 'complete', 'completes', 'completing', 'completed',
  'help', 'helps', 'helping', 'helped', 'use', 'uses', 'using', 'used', 'call', 'calls', 'calling', 'called', 'meet', 'meets', 'meeting', 'met',
  'agree', 'agrees', 'agreeing', 'agreed', 'disagree', 'discuss', 'discusses', 'discussing', 'discussed', 'explain', 'explains', 'explaining', 'explained',
  'decide', 'decides', 'deciding', 'decided', 'choose', 'chooses', 'choosing', 'chose', 'chosen', 'change', 'changes', 'changing', 'changed',
  'improve', 'improves', 'improving', 'improved', 'fix', 'fixes', 'fixing', 'fixed', 'check', 'checks', 'checking', 'checked', 'review', 'reviews', 'reviewing', 'reviewed',
  'build', 'builds', 'building', 'built', 'create', 'creates', 'creating', 'created', 'submit', 'submits', 'submitting', 'submitted',
  'return', 'returns', 'returning', 'returned', 'repeat', 'repeats', 'repeating', 'repeated', 'wait', 'waits', 'waiting', 'waited',
  'feel', 'feels', 'feeling', 'felt', 'seem', 'seems', 'become', 'becomes', 'became', 'grow', 'grows', 'growing', 'grew', 'grown',
  'move', 'moves', 'moving', 'moved', 'turn', 'turns', 'turning', 'turned', 'put', 'puts', 'putting', 'set', 'sets', 'setting',
  'win', 'wins', 'winning', 'won', 'lose', 'loses', 'losing', 'lost', 'spend', 'spends', 'spending', 'spent', 'save', 'saves', 'saving', 'saved',
  'marry', 'married', 'depend', 'depends', 'depending', 'depended', 'cope', 'coping', 'graduate', 'graduated', 'recommend', 'recommended', 'achieve', 'achieved',

  // Common adjectives & adverbs
  'good', 'better', 'best', 'bad', 'worse', 'worst', 'nice', 'great', 'fine', 'awesome', 'amazing', 'wonderful', 'excellent', 'perfect',
  'big', 'small', 'large', 'short', 'long', 'tall', 'high', 'low', 'fast', 'quick', 'slow', 'easy', 'hard', 'difficult', 'simple', 'clear', 'clean',
  'new', 'old', 'young', 'fresh', 'hot', 'cold', 'sweet', 'spicy', 'delicious', 'tasty', 'hungry', 'thirsty', 'tired', 'busy', 'free', 'ready',
  'happy', 'glad', 'sad', 'angry', 'nervous', 'confident', 'calm', 'polite', 'kind', 'friendly', 'helpful', 'careful', 'useful', 'thankful', 'grateful',
  'important', 'necessary', 'possible', 'impossible', 'different', 'same', 'similar', 'common', 'special', 'popular', 'famous', 'real', 'true', 'false', 'right', 'wrong',
  'beautiful', 'interesting', 'boring', 'funny', 'serious', 'comfortable', 'safe', 'clean', 'quiet', 'loud', 'bright', 'dark', 'strong', 'weak',
  'senior', 'junior', 'superior', 'inferior', 'able', 'sure', 'certain', 'definitely', 'probably', 'actually', 'really', 'quickly', 'slowly', 'clearly', 'naturally', 'politely', 'directly', 'together', 'well', 'please', 'thanks', 'thank', 'sorry', 'excuse', 'hello', 'hi', 'hey', 'welcome',
]);

// High-priority common learner spelling mistakes (instant exact lookup before edit-distance)
const COMMON_TYPO_MAP: Record<string, string> = {
  ricee: 'rice',
  riice: 'rice',
  ryce: 'rice',
  eeting: 'eating',
  eatting: 'eating',
  eatt: 'eat',
  drinnking: 'drinking',
  watter: 'water',
  watre: 'water',
  recieve: 'receive',
  recieved: 'received',
  recieving: 'receiving',
  beleive: 'believe',
  acheive: 'achieve',
  definately: 'definitely',
  definitly: 'definitely',
  seperate: 'separate',
  tommorrow: 'tomorrow',
  tomorow: 'tomorrow',
  tomoro: 'tomorrow',
  yestarday: 'yesterday',
  yeserday: 'yesterday',
  becuase: 'because',
  beacuse: 'because',
  becoz: 'because',
  langauge: 'language',
  languge: 'language',
  englsh: 'English',
  engish: 'English',
  englsih: 'English',
  freind: 'friend',
  frind: 'friend',
  freinds: 'friends',
  goverment: 'government',
  occured: 'occurred',
  untill: 'until',
  writting: 'writing',
  speeking: 'speaking',
  spek: 'speak',
  studing: 'studying',
  studdy: 'study',
  offfice: 'office',
  officee: 'office',
  universitty: 'university',
  universty: 'university',
  intresting: 'interesting',
  importent: 'important',
  diffrent: 'different',
  neccessary: 'necessary',
  necesary: 'necessary',
  enviroment: 'environment',
  buisness: 'business',
  bussiness: 'business',
  experiance: 'experience',
  knowlege: 'knowledge',
  grammer: 'grammar',
  pronounciation: 'pronunciation',
  vocabuary: 'vocabulary',
  sentance: 'sentence',
  sentense: 'sentence',
  collegue: 'colleague',
  colleage: 'colleague',
  scedule: 'schedule',
  shedule: 'schedule',
  calender: 'calendar',
  adress: 'address',
  accomodation: 'accommodation',
  recomend: 'recommend',
  reccomend: 'recommend',
  succesful: 'successful',
  sucessful: 'successful',
  begining: 'beginning',
  comming: 'coming',
  runing: 'running',
  stoping: 'stopping',
  planing: 'planning',
  beautifull: 'beautiful',
  usefull: 'useful',
  carefull: 'careful',
  helpfull: 'helpful',
  thankfull: 'thankful',
  wonderfull: 'wonderful',
  gratefull: 'grateful',
  thier: 'their',
  wich: 'which',
  teh: 'the',
  hte: 'the',
  adn: 'and',
  taht: 'that',
  waht: 'what',
  wher: 'where',
  plz: 'please',
  pls: 'please',
  thx: 'thanks',
  dont: "don't",
  doesnt: "doesn't",
  didnt: "didn't",
  cant: "can't",
  wont: "won't",
  isnt: "isn't",
  arent: "aren't",
  wasnt: "wasn't",
  werent: "weren't",
  hasnt: "hasn't",
  havent: "haven't",
  shouldnt: "shouldn't",
  wouldnt: "wouldn't",
  couldnt: "couldn't",
  im: "I'm",
  ive: "I've",
  bookk: 'book',
  foood: 'food',
  goood: 'good',
  happpy: 'happy',
  nicce: 'nice',
  schol: 'school',
  mornign: 'morning',
  meating: 'meeting',
  projeect: 'project',
  emaill: 'email',
  phonne: 'phone',
};

const KNOWN_CONTRACTIONS = new Set<string>([
  "i'm", "i've", "i'll", "i'd", "you're", "you've", "you'll", "you'd",
  "he's", "he'll", "he'd", "she's", "she'll", "she'd", "it's", "it'll",
  "we're", "we've", "we'll", "we'd", "they're", "they've", "they'll", "they'd",
  "don't", "doesn't", "didn't", "can't", "won't", "wouldn't", "shouldn't", "couldn't",
  "isn't", "aren't", "wasn't", "weren't", "hasn't", "haven't", "hadn't",
  "that's", "there's", "here's", "what's", "who's", "let's", "brother's", "sister's", "mother's", "father's",
]);

function damerauLevenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (Math.abs(m - n) > 2) return 3;
  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  for (let i = 0; i <= m; i += 1) dp[i][0] = i;
  for (let j = 0; j <= n; j += 1) dp[0][j] = j;
  for (let i = 1; i <= m; i += 1) {
    for (let j = 1; j <= n; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        dp[i][j] = Math.min(dp[i][j], dp[i - 2][j - 2] + 1);
      }
    }
  }
  return dp[m][n];
}

function isKnownWord(lower: string): boolean {
  if (CORE_ENGLISH_DICTIONARY.has(lower) || KNOWN_CONTRACTIONS.has(lower)) return true;
  if (/^\d+(st|nd|rd|th)?$/.test(lower)) return true;
  // Basic inflection stem checks so valid English inflections aren't false-flagged
  if (lower.endsWith("'s") && CORE_ENGLISH_DICTIONARY.has(lower.slice(0, -2))) return true;
  if (lower.length > 4 && lower.endsWith('s') && CORE_ENGLISH_DICTIONARY.has(lower.slice(0, -1))) return true;
  if (lower.length > 5 && lower.endsWith('es') && CORE_ENGLISH_DICTIONARY.has(lower.slice(0, -2))) return true;
  if (lower.length > 5 && lower.endsWith('ed') && (CORE_ENGLISH_DICTIONARY.has(lower.slice(0, -2)) || CORE_ENGLISH_DICTIONARY.has(lower.slice(0, -1)))) return true;
  if (lower.length > 6 && lower.endsWith('ing') && (CORE_ENGLISH_DICTIONARY.has(lower.slice(0, -3)) || CORE_ENGLISH_DICTIONARY.has(`${lower.slice(0, -3)}e`))) return true;
  if (lower.length > 5 && lower.endsWith('ly') && CORE_ENGLISH_DICTIONARY.has(lower.slice(0, -2))) return true;
  return false;
}

function preserveCase(source: string, replacement: string): string {
  if (replacement.startsWith("I'") || replacement === 'English') return replacement;
  if (source === source.toUpperCase() && source.length > 1) return replacement.toUpperCase();
  if (source[0] && source[0] === source[0].toUpperCase()) {
    return replacement[0].toUpperCase() + replacement.slice(1);
  }
  return replacement;
}

function suggestSpellingCorrection(token: string, isSentenceStart: boolean): string | null {
  if (!/^[A-Za-z][A-Za-z']*$/.test(token)) return null;
  const lower = token.toLowerCase();

  // Direct high-confidence misspelling dictionary
  if (COMMON_TYPO_MAP[lower]) {
    return preserveCase(token, COMMON_TYPO_MAP[lower]);
  }

  // Already a valid dictionary word or contraction
  if (isKnownWord(lower)) return null;

  // Skip likely proper nouns mid-sentence (e.g., "Dhaka", "Rahat", "Singapore") unless it has triple letters
  const hasTripleLetter = /(.)\1\1/.test(lower);
  if (!isSentenceStart && /^[A-Z][a-z]+$/.test(token) && !hasTripleLetter) {
    return null;
  }

  // 1. Collapse repeated letters (e.g., "ricee" -> "rice", "happpy" -> "happy", "bookk" -> "book", "goood" -> "good")
  const fullyCollapsed = lower.replace(/(.)\1+/g, '$1');
  if (fullyCollapsed !== lower && CORE_ENGLISH_DICTIONARY.has(fullyCollapsed)) {
    return preserveCase(token, fullyCollapsed);
  }
  // Try collapsing a single adjacent duplicate pair at a time (e.g., "eatting" -> "eating", "comming" -> "coming")
  for (let i = 0; i < lower.length - 1; i += 1) {
    if (lower[i] === lower[i + 1]) {
      const candidate = lower.slice(0, i) + lower.slice(i + 1);
      if (CORE_ENGLISH_DICTIONARY.has(candidate)) {
        return preserveCase(token, candidate);
      }
    }
  }
  // Collapse triple letters down to double (e.g., "happpy" -> "happy", "goood" -> "good")
  if (hasTripleLetter) {
    const doubleCollapsed = lower.replace(/(.)\1{2,}/g, '$1$1');
    if (CORE_ENGLISH_DICTIONARY.has(doubleCollapsed)) {
      return preserveCase(token, doubleCollapsed);
    }
  }

  // 2. Damerau-Levenshtein distance === 1 against dictionary for words >= 4 chars
  if (lower.length >= 4) {
    let bestWord: string | null = null;
    let bestScore = Infinity;
    for (const dictWord of CORE_ENGLISH_DICTIONARY) {
      if (Math.abs(dictWord.length - lower.length) > 1) continue;
      if (dictWord[0] !== lower[0] && dictWord[dictWord.length - 1] !== lower[lower.length - 1]) {
        continue;
      }
      const dist = damerauLevenshtein(lower, dictWord);
      if (dist === 1) {
        // Prefer same starting letter and same length (transposition/substitution) over insertion/deletion
        const tieBreaker = (dictWord[0] === lower[0] ? 0 : 2) + Math.abs(dictWord.length - lower.length);
        if (tieBreaker < bestScore) {
          bestScore = tieBreaker;
          bestWord = dictWord;
        }
      }
    }
    if (bestWord) {
      return preserveCase(token, bestWord);
    }
  }

  return null;
}

interface GrammarPatchRule {
  id: string;
  type: DetectedIssueDetail['type'];
  regex: RegExp;
  replace: (match: string, ...groups: string[]) => string;
  ruleEn: (orig: string, fixed: string) => string;
  ruleBn: (orig: string, fixed: string) => string;
}

const GRAMMAR_PATCH_RULES: readonly GrammarPatchRule[] = [
  {
    id: 'extra_be_agree',
    type: 'bangla_l1',
    regex: /\b(I\s+am|He\s+is|She\s+is|We\s+are|They\s+are|You\s+are)\s+(not\s+)?agree\b/gi,
    replace: (m) => {
      const lower = m.toLowerCase();
      if (lower.startsWith('i am not')) return "I don't agree";
      if (lower.startsWith('i am')) return 'I agree';
      if (lower.startsWith('he is not')) return "He doesn't agree";
      if (lower.startsWith('he is')) return 'He agrees';
      if (lower.startsWith('she is not')) return "She doesn't agree";
      if (lower.startsWith('she is')) return 'She agrees';
      if (lower.includes('not')) return `${m.split(/\s+/)[0]} don't agree`;
      return `${m.split(/\s+/)[0]} agree`;
    },
    ruleEn: (o, f) => `"Agree" is already a full verb, not an adjective — replace "${o}" with "${f}".`,
    ruleBn: (o, f) => `ইংরেজিতে "agree" নিজেই মূল ক্রিয়া, তাই আগে am/is/are বসে না — "${o}"-এর বদলে "${f}" বলুন।`,
  },
  {
    id: 'discuss_about',
    type: 'preposition',
    regex: /\b(discuss(?:ed|es|ing)?)\s+about\b/gi,
    replace: (_m, verb) => verb,
    ruleEn: (o, f) => `"Discuss" already means "talk about" — use "${f}" instead of "${o}".`,
    ruleBn: (o, f) => `"Discuss"-এর অর্থই হলো কোনো বিষয়ে আলোচনা করা — "${o}" নয়, সরাসরি "${f}" বলুন।`,
  },
  {
    id: 'senior_junior_than',
    type: 'preposition',
    regex: /\b(senior|junior|superior|inferior|prefer)\s+than\b/gi,
    replace: (_m, word) => `${word} to`,
    ruleEn: (o, f) => `Use "to" (not "than") after "${o.split(/\s+/)[0]}" — say "${f}".`,
    ruleBn: (o, f) => `"${o.split(/\s+/)[0]}"-এর পর তুলনা করতে কখনো "than" বসে না — "${f}" ব্যবহার করুন।`,
  },
  {
    id: 'return_repeat_redundancy',
    type: 'bangla_l1',
    regex: /\b(return|revert|repeat)\s+(back|again)\b/gi,
    replace: (_m, verb) => verb,
    ruleEn: (o, f) => `Remove redundant word in "${o}" — "${f}" already carries that meaning.`,
    ruleBn: (o, f) => `"${o}"-এ বাড়তি শব্দ আছে — শুধু "${f}" বললেই অর্থ সম্পূর্ণ হয়।`,
  },
  {
    id: 'married_with',
    type: 'preposition',
    regex: /\bmarried\s+with\b/gi,
    replace: () => 'married to',
    ruleEn: () => 'In natural English, say "married to" someone rather than "married with".',
    ruleBn: () => 'ইংরেজিতে কারও সাথে বিবাহিত বোঝাতে "married with" নয়, "married to" বসে।',
  },
  {
    id: 'good_in_skill',
    type: 'preposition',
    regex: /\b(good|bad|weak|strong)\s+in\s+(speaking|writing|english|math|maths|coding|cooking|singing|football|cricket)\b/gi,
    replace: (_m, adj, skill) => `${adj} at ${skill}`,
    ruleEn: (o, f) => `Use "at" for skills and abilities — say "${f}" instead of "${o}".`,
    ruleBn: (o, f) => `দক্ষতা বা যোগ্যতা বোঝাতে "good in" নয়, "good at" বসে — সঠিক রূপ "${f}"।`,
  },
  {
    id: 'explain_me',
    type: 'preposition',
    regex: /\b(explain|explained|explaining)\s+(me|him|her|us|them)\b/gi,
    replace: (_m, verb, obj) => `${verb} to ${obj}`,
    ruleEn: (o, f) => `"Explain" needs "to" before a person — say "${f}" instead of "${o}".`,
    ruleBn: (o, f) => `"Explain"-এর পর ব্যক্তির আগে "to" বসাতে হয় — "${o}" নয়, "${f}" বলুন।`,
  },
  {
    id: 'listen_music',
    type: 'preposition',
    regex: /\b(listen|listens|listening|listened)\s+(music|songs?|podcasts?|me|him|her|them|the\s+teacher)\b/gi,
    replace: (_m, verb, obj) => `${verb} to ${obj}`,
    ruleEn: (o, f) => `"Listen" takes the preposition "to" before an object — say "${f}".`,
    ruleBn: (o, f) => `"Listen"-এর পর অবজেক্টের আগে "to" বসে — সঠিক রূপ "${f}"।`,
  },
  {
    id: 'depend_of',
    type: 'preposition',
    regex: /\b(depend|depends|depending|depended)\s+(?:of|in)\b/gi,
    replace: (_m, verb) => `${verb} on`,
    ruleEn: (o, f) => `"Depend" pairs with "on" — replace "${o}" with "${f}".`,
    ruleBn: (o, f) => `"Depend"-এর সাথে সবসময় "on" বসে — "${o}"-এর বদলে "${f}" বলুন।`,
  },
  {
    id: 'cope_up_with',
    type: 'bangla_l1',
    regex: /\bcope\s+up\s+with\b/gi,
    replace: () => 'cope with',
    ruleEn: () => 'The standard English idiom is "cope with" (no "up").',
    ruleBn: () => 'সঠিক ইংরেজি ফ্রেজ হলো "cope with" ("cope up with" নয়)।',
  },
  {
    id: 'can_able_to',
    type: 'bangla_l1',
    regex: /\bcan\s+able\s+to\b/gi,
    replace: () => 'can',
    ruleEn: () => 'Avoid doubling ability modals — use either "can" or "am/is/are able to".',
    ruleBn: () => '"can" এবং "able to" একসাথে বসে না — শুধু "can" ব্যবহার করুন।',
  },
  {
    id: 'more_better',
    type: 'grammar',
    regex: /\bmore\s+(better|worse|faster|bigger|easier|harder)\b/gi,
    replace: (_m, comp) => comp,
    ruleEn: (o, f) => `"${f}" is already comparative — remove "more" from "${o}".`,
    ruleBn: (o, f) => `"${f}" নিজেই comparative রূপ, তাই আগে "more" বসবে না।`,
  },
  {
    id: 'did_past_double',
    type: 'tense',
    regex: /\b(did(?:\s+not|n't)?)\s+(went|came|ate|saw|told|bought|took|made|got|spoke|wrote)\b/gi,
    replace: (_m, aux, wrong) => {
      const base: Record<string, string> = {
        went: 'go', came: 'come', ate: 'eat', saw: 'see', told: 'tell',
        bought: 'buy', took: 'take', made: 'make', got: 'get', spoke: 'speak', wrote: 'write',
      };
      return `${aux} ${base[wrong.toLowerCase()] ?? wrong}`;
    },
    ruleEn: (o, f) => `After "did/didn't", always use the base verb — say "${f}" instead of "${o}".`,
    ruleBn: (o, f) => `"did/didn't"-এর পরে সবসময় verb-এর মূল রূপ বসে — "${o}" নয়, "${f}" বলুন।`,
  },
  {
    id: 'third_person_dont',
    type: 'grammar',
    regex: /\b(he|she|it)\s+don'?t\b/gi,
    replace: (_m, subj) => `${subj} doesn't`,
    ruleEn: (o, f) => `Use "doesn't" with singular he/she/it — replace "${o}" with "${f}".`,
    ruleBn: (o, f) => `He/She/It-এর সাথে "don't" নয়, "doesn't" বসে — সঠিক রূপ "${f}"।`,
  },
  {
    id: 'subject_be_mismatch',
    type: 'grammar',
    regex: /\b(they|we|you)\s+is\b/gi,
    replace: (_m, subj) => `${subj} are`,
    ruleEn: (o, f) => `Plural/you subjects take "are" — replace "${o}" with "${f}".`,
    ruleBn: (o, f) => `They/We/You-এর সাথে "is" নয়, "are" বসে — সঠিক রূপ "${f}"।`,
  },
  {
    id: 'i_is_mismatch',
    type: 'grammar',
    regex: /\bI\s+(?:is|are)\b/g,
    replace: () => 'I am',
    ruleEn: (o) => `With "I", always use "am" — replace "${o}" with "I am".`,
    ruleBn: (o) => `"I"-এর সাথে সবসময় "am" বসে — "${o}" নয়, "I am" বলুন।`,
  },
  {
    id: 'singular_have_mismatch',
    type: 'grammar',
    regex: /\b(he|she|it)\s+have\b/gi,
    replace: (_m, subj) => `${subj} has`,
    ruleEn: (o, f) => `Singular third-person takes "has" — replace "${o}" with "${f}".`,
    ruleBn: (o, f) => `He/She/It-এর সাথে "have" নয়, "has" বসে — সঠিক রূপ "${f}"।`,
  },
  {
    id: 'since_continuous',
    type: 'tense',
    regex: /\b(I\s+am|He\s+is|She\s+is|We\s+are|They\s+are|You\s+are)\s+(\w+ing)\b(?=.*\b(?:since|for)\s+(?:\d+|a|one|two|three|four|five|six|seven|eight|nine|ten|\d{4}))/gi,
    replace: (_m, subjBe, verbIng) => {
      const lower = subjBe.toLowerCase();
      if (lower.startsWith('he')) return `He has been ${verbIng}`;
      if (lower.startsWith('she')) return `She has been ${verbIng}`;
      return `${subjBe.split(/\s+/)[0]} have been ${verbIng}`;
    },
    ruleEn: (o, f) => `For ongoing actions started in the past ("since/for"), use Present Perfect Continuous: "${f}".`,
    ruleBn: (o, f) => `অতীতে শুরু হয়ে এখনও চলমান কাজের ক্ষেত্রে "${o}"-এর বদলে "${f}" ব্যবহার করুন।`,
  },
  {
    id: 'since_duration_for',
    type: 'preposition',
    regex: /\bsince\s+((?:a|one|two|three|four|five|six|seven|eight|nine|ten|\d+)\s+(?:day|week|month|year|hour)s?)\b/gi,
    replace: (_m, dur) => `for ${dur}`,
    ruleEn: (o, f) => `Use "for" before a length of time ("${f}"), and "since" before a starting point.`,
    ruleBn: (o, f) => `সময়ের দৈর্ঘ্য বোঝাতে "since" নয়, "for" বসে — সঠিক রূপ "${f}"।`,
  },
  {
    id: 'indefinite_article_an',
    type: 'article',
    regex: /\ba\s+(apple|orange|umbrella|email|interview|idea|office|hour|honest|important|interesting|example|engineer|elephant|egg)\b/gi,
    replace: (_m, noun) => `an ${noun}`,
    ruleEn: (o, f) => `Use "an" before vowel sounds — replace "${o}" with "${f}".`,
    ruleBn: (o, f) => `Vowel ধ্বনির আগে "a" নয়, "an" বসে — সঠিক রূপ "${f}"।`,
  },
  {
    id: 'indefinite_article_a',
    type: 'article',
    regex: /\ban\s+(university|book|car|house|project|meeting|teacher|student|friend|doctor|computer|question|problem|rice)\b/gi,
    replace: (_m, noun) => `a ${noun}`,
    ruleEn: (o, f) => `Use "a" before consonant sounds — replace "${o}" with "${f}".`,
    ruleBn: (o, f) => `Consonant ধ্বনির আগে "an" নয়, "a" বসে — সঠিক রূপ "${f}"।`,
  },
  {
    id: 'uncountable_plurals',
    type: 'grammar',
    regex: /\b(informations|advices|furnitures|equipments|homeworks)\b/gi,
    replace: (m) => m.slice(0, -1),
    ruleEn: (o, f) => `"${f}" is uncountable in English — do not add "-s".`,
    ruleBn: (o, f) => `"${f}" একটি uncountable noun, তাই এর সাথে "-s" যোগ করা যায় না।`,
  },
  {
    id: 'yesterday_night',
    type: 'bangla_l1',
    regex: /\byesterday\s+night\b/gi,
    replace: () => 'last night',
    ruleEn: () => 'Say "last night" instead of "yesterday night" in natural English.',
    ruleBn: () => 'গত রাত বোঝাতে ইংরেজিতে "yesterday night" নয়, "last night" বলা স্বাভাবিক।',
  },
  {
    id: 'today_morning',
    type: 'bangla_l1',
    regex: /\btoday\s+(morning|afternoon|evening)\b/gi,
    replace: (_m, part) => `this ${part}`,
    ruleEn: (o, f) => `Use "${f}" instead of "${o}" in natural English.`,
    ruleBn: (o, f) => `বাংলা থেকে সরাসরি "${o}" না বলে স্বাভাবিক ইংরেজিতে "${f}" বলুন।`,
  },
  {
    id: 'because_traffic_jam',
    type: 'preposition',
    regex: /\bbecause\s+traffic\s+jam\b/gi,
    replace: () => 'because of a traffic jam',
    ruleEn: () => 'Use "because of + noun phrase" ("because of a traffic jam").',
    ruleBn: () => 'Noun phrase-এর আগে "because" নয়, "because of a traffic jam" বসে।',
  },
  {
    id: 'myself_intro',
    type: 'bangla_l1',
    regex: /^myself\s+([A-Za-z]+)/i,
    replace: (_m, name) => `My name is ${name}`,
    ruleEn: () => 'Never start a self-introduction with "Myself" — use "My name is..." or "I am...".',
    ruleBn: () => 'নিজের পরিচয় দিতে "Myself" নয়, "My name is..." বলুন।',
  },
];

const PAST_TENSE_CONVERSION: Record<string, string> = {
  go: 'went',
  eat: 'ate',
  see: 'saw',
  come: 'came',
  take: 'took',
  give: 'gave',
  make: 'made',
  buy: 'bought',
  meet: 'met',
  write: 'wrote',
  speak: 'spoke',
  drink: 'drank',
  sleep: 'slept',
  study: 'studied',
  work: 'worked',
  play: 'played',
  watch: 'watched',
  visit: 'visited',
  finish: 'finished',
  call: 'called',
};

/**
 * Computes word-level LCS diff tokens so UI can cleanly render strikethrough
 * removals and emerald additions without dangerouslySetInnerHTML.
 */
export function computeWordDiff(original: string, corrected: string): SentenceDiffToken[] {
  const origTokens = original.trim().split(/\s+/).filter(Boolean);
  const corrTokens = corrected.trim().split(/\s+/).filter(Boolean);
  const m = origTokens.length;
  const n = corrTokens.length;

  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  for (let i = m - 1; i >= 0; i -= 1) {
    for (let j = n - 1; j >= 0; j -= 1) {
      if (origTokens[i] === corrTokens[j]) {
        dp[i][j] = dp[i + 1][j + 1] + 1;
      } else {
        dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
  }

  const raw: SentenceDiffToken[] = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (origTokens[i] === corrTokens[j]) {
      raw.push({ type: 'equal', text: origTokens[i] });
      i += 1;
      j += 1;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      raw.push({ type: 'remove', text: origTokens[i] });
      i += 1;
    } else {
      raw.push({ type: 'add', text: corrTokens[j] });
      j += 1;
    }
  }
  while (i < m) {
    raw.push({ type: 'remove', text: origTokens[i] });
    i += 1;
  }
  while (j < n) {
    raw.push({ type: 'add', text: corrTokens[j] });
    j += 1;
  }

  return raw;
}

function buildNaturalAlternatives(
  corrected: string,
  issues: readonly DetectedIssueDetail[],
  baseRule: SampleMistakeAnalysis
): string[] {
  const lower = corrected.toLowerCase();
  if (lower.includes('eating rice')) {
    return [
      'I am having rice for lunch right now.',
      'I am currently eating rice and curry.',
      'I just sat down to eat some rice.',
    ];
  }
  if (/\bagree\b/.test(lower)) {
    return [
      'I completely agree with your point.',
      'That makes a lot of sense to me.',
      'I share the same view on this.',
    ];
  }
  if (/\bdiscuss(ed)?\b/.test(lower)) {
    return [
      'We talked through the new project details.',
      'We reviewed the project scope together.',
      'Let us go over the project timeline.',
    ];
  }
  if (/\bhave been\s+\w+ing\b/.test(lower)) {
    return [
      corrected,
      'I have been part of this team for two years now.',
      'I joined this workplace two years ago and still work here.',
    ];
  }
  if (issues.some((x) => x.type === 'spelling')) {
    return [
      corrected,
      'Read the corrected sentence aloud once to lock in both spelling and natural rhythm.',
    ];
  }
  if (baseRule.hasDetectedMistake) {
    return [
      corrected,
      'Try reusing this corrected pattern in a short workplace or daily-life follow-up sentence.',
    ];
  }
  return [
    corrected,
    'Add a brief reason or time detail (e.g., "because..." or "this afternoon") to make your sentence richer.',
  ];
}

function resolvePrimaryCategory(issues: readonly DetectedIssueDetail[]): {
  category: InspectorErrorCategory;
  categoryBn: string;
  patternEn: string;
  patternBn: string;
} {
  if (issues.length === 0) {
    return {
      category: 'Clean',
      categoryBn: 'সঠিক গঠন',
      patternEn: 'Natural & Accurate English Sentence',
      patternBn: 'সঠিক ও স্বাভাবিক ইংরেজি বাক্য',
    };
  }
  const hasSpelling = issues.some((i) => i.type === 'spelling');
  const hasTense = issues.some((i) => i.type === 'tense');
  const hasPrep = issues.some((i) => i.type === 'preposition');
  const hasBanglaL1 = issues.some((i) => i.type === 'bangla_l1');
  const hasArticle = issues.some((i) => i.type === 'article');

  if (hasSpelling && issues.length === 1) {
    return {
      category: 'Spelling',
      categoryBn: 'বানান সংশোধন (Spelling)',
      patternEn: 'Spelling & Word Accuracy Correction',
      patternBn: 'ইংরেজি বানান ও সঠিক শব্দচয়ন',
    };
  }
  if (hasBanglaL1) {
    return {
      category: 'Sentence Structure',
      categoryBn: 'বাক্য গঠন (Bangla L1)',
      patternEn: hasSpelling
        ? 'Bangla-L1 Structure & Spelling Repair'
        : 'Bangla-to-English Natural Phrasing Repair',
      patternBn: hasSpelling
        ? 'বাংলা-প্রভাবিত বাক্য গঠন ও বানান সংশোধন'
        : 'বাংলা থেকে ইংরেজি অনুবাদের স্বাভাবিক কাঠামো',
    };
  }
  if (hasTense) {
    return {
      category: 'Verb Tense',
      categoryBn: 'Verb Tense (কাল)',
      patternEn: 'Verb Tense & Time-Marker Alignment',
      patternBn: 'সময়ের সাথে সঠিক Verb Tense ব্যবহার',
    };
  }
  if (hasPrep) {
    return {
      category: 'Preposition',
      categoryBn: 'Preposition (সঠিক অব্যয়)',
      patternEn: 'Natural English Preposition Pairing',
      patternBn: 'সঠিক Preposition ব্যবহার',
    };
  }
  if (hasArticle) {
    return {
      category: 'Article',
      categoryBn: 'Article (a / an / the)',
      patternEn: 'Indefinite Article Sound Agreement (a / an)',
      patternBn: 'উচ্চারণ অনুযায়ী সঠিক Article (a / an)',
    };
  }
  if (hasSpelling) {
    return {
      category: 'Spelling',
      categoryBn: 'বানান ও গ্রামার সংশোধন',
      patternEn: 'Spelling & Grammar Accuracy Repair',
      patternBn: 'বানান ও গ্রামার সংশোধন',
    };
  }
  return {
    category: 'Grammar & Agreement',
    categoryBn: 'গ্রামার ও Subject-Verb Agreement',
    patternEn: 'Subject-Verb Agreement & Sentence Polish',
    patternBn: 'Subject-Verb Agreement ও বাক্য পরিমার্জন',
  };
}

/**
 * Full deterministic Spelling + Grammar + Preposition + Tense + Bangla-L1 inspector.
 * Runs identically in browser, Cloudflare Workers, Express, and Node unit tests.
 */
export function inspectSentenceDeterministically(input: string): InspectedSentenceResult {
  const original = input.trim().replace(/\s+/g, ' ');
  if (!original) {
    return inspectSentenceDeterministically('I am agree with you.');
  }

  let working = original;
  const issues: DetectedIssueDetail[] = [];

  // Pass 1: Standalone lowercase "i" pronoun -> "I"
  if (/(^|\s)i(?=\s|[.,!?']|$)/.test(working)) {
    working = working.replace(/(^|\s)i(?=\s|[.,!?']|$)/g, '$1I');
    issues.push({
      type: 'punctuation',
      originalSpan: 'i',
      correctedSpan: 'I',
      ruleEn: 'Always capitalize the pronoun "I" in English.',
      ruleBn: 'ইংরেজিতে "I" (আমি) সর্বনামটি সবসময় বড় হাতের অক্ষরে লিখতে হয়।',
    });
  }

  // Pass 2: Token-by-token spelling correction (catches "ricee" -> "rice", "recieve" -> "receive", etc.)
  const tokenRegex = /[A-Za-z]+(?:'[A-Za-z]+)?/g;
  let match: RegExpExecArray | null;
  const replacements: Array<{ start: number; end: number; orig: string; fixed: string }> = [];
  let tokenIndex = 0;
  while ((match = tokenRegex.exec(working)) !== null) {
    const word = match[0];
    const suggestion = suggestSpellingCorrection(word, tokenIndex === 0);
    if (suggestion && suggestion !== word) {
      replacements.push({
        start: match.index,
        end: match.index + word.length,
        orig: word,
        fixed: suggestion,
      });
    }
    tokenIndex += 1;
  }

  if (replacements.length > 0) {
    let rebuilt = '';
    let cursor = 0;
    for (const rep of replacements) {
      rebuilt += working.slice(cursor, rep.start) + rep.fixed;
      cursor = rep.end;
      issues.push({
        type: 'spelling',
        originalSpan: rep.orig,
        correctedSpan: rep.fixed,
        ruleEn: `Spelling typo: "${rep.orig}" should be spelled "${rep.fixed}".`,
        ruleBn: `বানান ভুল: "${rep.orig}"-এর সঠিক ইংরেজি বানান হলো "${rep.fixed}"।`,
      });
    }
    rebuilt += working.slice(cursor);
    working = rebuilt;
  }

  // Pass 3: Multi-rule grammar, preposition, article, and Bangla-L1 engine
  for (const rule of GRAMMAR_PATCH_RULES) {
    rule.regex.lastIndex = 0;
    const found = working.match(rule.regex);
    if (found && found.length > 0) {
      const before = working;
      working = working.replace(rule.regex, (...args) => {
        const fullMatch = String(args[0]);
        const groups = args.slice(1, -2).map((g) => (typeof g === 'string' ? g : ''));
        return rule.replace(fullMatch, ...groups);
      });
      if (working !== before) {
        const origSpan = found[0];
        const fixedSpan = origSpan.replace(rule.regex, (...args) => {
          const fullMatch = String(args[0]);
          const groups = args.slice(1, -2).map((g) => (typeof g === 'string' ? g : ''));
          return rule.replace(fullMatch, ...groups);
        });
        issues.push({
          type: rule.type,
          originalSpan: origSpan,
          correctedSpan: fixedSpan,
          ruleEn: rule.ruleEn(origSpan, fixedSpan),
          ruleBn: rule.ruleBn(origSpan, fixedSpan),
        });
      }
    }
  }

  // Pass 4: Past-time marker + base verb conversion (e.g., "Yesterday I go to university", "Yesterday I eat rice and go to office")
  if (/\b(yesterday|last\s+(?:night|week|month|year)|ago)\b/i.test(working)) {
    const pastVerbRegex =
      /\b(I|we|they|you|he|she|and)\s+(go|eat|see|come|take|give|make|buy|meet|write|speak|drink|sleep|study|work|play|watch|visit|finish|call)\b/gi;
    const foundPast = working.match(pastVerbRegex);
    if (foundPast && foundPast.length > 0) {
      working = working.replace(pastVerbRegex, (_m, lead: string, verb: string) => {
        const past = PAST_TENSE_CONVERSION[verb.toLowerCase()] ?? verb;
        return `${lead} ${past}`;
      });
      for (const hit of foundPast) {
        const [lead, verb] = hit.split(/\s+/);
        const past = PAST_TENSE_CONVERSION[verb.toLowerCase()] ?? verb;
        issues.push({
          type: 'tense',
          originalSpan: `${lead} ${verb}`,
          correctedSpan: `${lead} ${past}`,
          ruleEn: `Because the sentence refers to finished past time, change "${verb}" to past tense "${past}".`,
          ruleBn: `বাক্যে অতীত সময়ের উল্লেখ থাকায় "${verb}"-এর Past form "${past}" ব্যবহার করতে হবে।`,
        });
      }
    }
    if (/\bto\s+office\b/i.test(working)) {
      working = working.replace(/\bto\s+office\b/gi, 'to the office');
      issues.push({
        type: 'article',
        originalSpan: 'to office',
        correctedSpan: 'to the office',
        ruleEn: 'Add "the" before "office" ("to the office") in natural English.',
        ruleBn: 'স্বাভাবিক ইংরেজিতে "office"-এর আগে "the" বসিয়ে "to the office" বলতে হয়।',
      });
    }
    if (/\bto\s+market\b/i.test(working)) {
      working = working.replace(/\bto\s+market\b/gi, 'to the market');
      issues.push({
        type: 'article',
        originalSpan: 'to market',
        correctedSpan: 'to the market',
        ruleEn: 'Include "the" before "market" ("to the market") in everyday English.',
        ruleBn: 'নির্দিষ্ট বাজার বোঝাতে "to market"-এর বদলে "to the market" বলুন।',
      });
    }
  }

  // Pass 5: Sentence capitalization & terminal punctuation
  if (working.length > 0 && /^[a-z]/.test(working)) {
    working = working[0].toUpperCase() + working.slice(1);
  }
  const hasTerminal = /[.!?]$/.test(working);
  const correctedSentence = hasTerminal
    ? working
    : original.endsWith('?')
      ? `${working}?`
      : `${working}.`;

  // Also consult legacy sampleAnalyzer for rich Bangla L1 context copy when matched
  const legacy = analyzeSampleSentence(original);
  const hasDetectedMistake = issues.length > 0 || legacy.hasDetectedMistake;
  const finalCorrected =
    issues.length > 0
      ? correctedSentence
      : legacy.hasDetectedMistake
        ? legacy.correctedSentence
        : correctedSentence;

  const primary = resolvePrimaryCategory(issues);
  const primaryIssue = issues[0];

  const explanationEn =
    issues.length > 0
      ? issues.map((x) => x.ruleEn).join(' ')
      : legacy.hasDetectedMistake
        ? legacy.explanationEn
        : 'Your spelling, verb tense, and sentence structure look clean and natural.';

  const explanationBn =
    issues.length > 0
      ? issues.map((x) => x.ruleBn).join(' ')
      : legacy.hasDetectedMistake
        ? legacy.explanationBn
        : 'আপনার বাক্যটির বানান, verb tense এবং গঠন একদম পরিষ্কার ও স্বাভাবিক রয়েছে।';

  const l1TriggerEn =
    legacy.hasDetectedMistake && issues.every((i) => i.type !== 'spelling')
      ? legacy.l1TriggerEn
      : issues.some((i) => i.type === 'spelling')
        ? 'Fast typing or phonetic English spelling often adds extra letters or swaps vowel pairs (like "ricee" or "recieve").'
        : 'Checked across spelling, verb tense, prepositions, articles, and Bangla-to-English interference rules.';

  const l1TriggerBn =
    legacy.hasDetectedMistake && issues.every((i) => i.type !== 'spelling')
      ? legacy.l1TriggerBn
      : issues.some((i) => i.type === 'spelling')
        ? 'দ্রুত টাইপিং বা উচ্চারণ অনুযায়ী লিখতে গিয়ে ইংরেজি বানানে অতিরিক্ত অক্ষর বা ভুল স্বরবর্ণ চলে আসে।'
        : 'বানান, verb tense, preposition, article এবং বাংলা-থেকে-ইংরেজি প্রভাব যাচাই করা হয়েছে।';

  const errorSpan =
    issues.length > 0
      ? issues.map((x) => x.originalSpan).join(' · ')
      : legacy.hasDetectedMistake
        ? legacy.errorSpan
        : '';

  const correctionSpan =
    issues.length > 0
      ? issues.map((x) => x.correctedSpan).join(' · ')
      : legacy.hasDetectedMistake
        ? legacy.correctionSpan
        : '';

  const practiceHref = primaryIssue?.type === 'spelling'
    ? '/register?next=/app/games&focus=vocabulary'
    : primaryIssue?.type === 'tense' || primaryIssue?.type === 'bangla_l1'
      ? '/register?next=/app/improve&focus=mistake-memory'
      : '/register?next=/app/games';

  return {
    originalSentence: original,
    correctedSentence: finalCorrected,
    hasDetectedMistake,
    errorCategory: issues.length > 0 ? primary.category : legacy.errorCategory,
    errorCategoryBn: issues.length > 0 ? primary.categoryBn : legacy.errorCategoryBn,
    errorSpan,
    correctionSpan,
    patternNameEn: issues.length > 0 ? primary.patternEn : legacy.patternNameEn,
    patternNameBn: issues.length > 0 ? primary.patternBn : legacy.patternNameBn,
    l1TriggerEn,
    l1TriggerBn,
    explanationEn,
    explanationBn,
    naturalAlternatives: buildNaturalAlternatives(finalCorrected, issues, legacy),
    memoryTag:
      issues.some((i) => i.type === 'spelling')
        ? 'SPELLING-ACCURACY-01'
        : legacy.hasDetectedMistake
          ? legacy.memoryTag
          : issues.length > 0
            ? `GRAMMAR-${primaryIssue?.type.toUpperCase()}`
            : 'INSPECTOR-CLEAN',
    analysisSource: 'rule',
    issues,
    wordDiff: computeWordDiff(original, finalCorrected),
    practiceHref,
  };
}

/**
 * Merges Gemini output (when configured) with our deterministic spelling & grammar guard
 * so a typo like "ricee" can NEVER slip through as "Clean" even if an LLM misses it.
 */
export function mergeGeminiWithDeterministicInspection(
  sentence: string,
  geminiData: Partial<{
    hasDetectedMistake: boolean;
    errorCategory: string;
    errorCategoryBn: string;
    errorSpan: string;
    correctionSpan: string;
    correctedSentence: string;
    patternNameEn: string;
    patternNameBn: string;
    l1TriggerEn: string;
    l1TriggerBn: string;
    explanationEn: string;
    explanationBn: string;
    naturalAlternatives: string[];
  }> | null
): InspectedSentenceResult {
  const det = inspectSentenceDeterministically(sentence);
  if (!geminiData) return det;

  const geminiCorrected =
    typeof geminiData.correctedSentence === 'string' && geminiData.correctedSentence.trim().length > 0
      ? geminiData.correctedSentence.trim()
      : det.correctedSentence;

  // Guard: If deterministic caught a concrete spelling/grammar fix that Gemini echoed unedited, keep deterministic fix
  const detRecheckOnGemini = inspectSentenceDeterministically(geminiCorrected);
  const geminiMissedDeterministicBug =
    det.hasDetectedMistake && detRecheckOnGemini.hasDetectedMistake;

  const finalCorrected = geminiMissedDeterministicBug ? det.correctedSentence : geminiCorrected;
  const normalizedOrig = det.originalSentence.replace(/[.!?]+$/, '').trim().toLowerCase();
  const normalizedFinal = finalCorrected.replace(/[.!?]+$/, '').trim().toLowerCase();
  const textActuallyChanged = normalizedOrig !== normalizedFinal;
  const hasDetectedMistake =
    Boolean(geminiData.hasDetectedMistake) || det.hasDetectedMistake || textActuallyChanged;

  const rawAlts = Array.isArray(geminiData.naturalAlternatives)
    ? geminiData.naturalAlternatives.filter((a): a is string => typeof a === 'string' && a.trim().length > 3).slice(0, 3)
    : [];

  return {
    ...det,
    correctedSentence: finalCorrected,
    hasDetectedMistake,
    errorCategory: geminiMissedDeterministicBug
      ? det.errorCategory
      : ((geminiData.errorCategory as InspectorErrorCategory) || det.errorCategory),
    errorCategoryBn: geminiMissedDeterministicBug
      ? det.errorCategoryBn
      : (geminiData.errorCategoryBn?.trim() || det.errorCategoryBn),
    errorSpan: geminiMissedDeterministicBug
      ? det.errorSpan
      : (geminiData.errorSpan?.trim() || det.errorSpan),
    correctionSpan: geminiMissedDeterministicBug
      ? det.correctionSpan
      : (geminiData.correctionSpan?.trim() || det.correctionSpan),
    patternNameEn: geminiMissedDeterministicBug
      ? det.patternNameEn
      : (geminiData.patternNameEn?.trim() || det.patternNameEn),
    patternNameBn: geminiMissedDeterministicBug
      ? det.patternNameBn
      : (geminiData.patternNameBn?.trim() || det.patternNameBn),
    l1TriggerEn: geminiData.l1TriggerEn?.trim() || det.l1TriggerEn,
    l1TriggerBn: geminiData.l1TriggerBn?.trim() || det.l1TriggerBn,
    explanationEn: geminiMissedDeterministicBug
      ? det.explanationEn
      : (geminiData.explanationEn?.trim() || det.explanationEn),
    explanationBn: geminiMissedDeterministicBug
      ? det.explanationBn
      : (geminiData.explanationBn?.trim() || det.explanationBn),
    naturalAlternatives: rawAlts.length > 0 ? rawAlts : det.naturalAlternatives,
    analysisSource: geminiMissedDeterministicBug ? 'hybrid' : 'gemini',
    wordDiff: computeWordDiff(det.originalSentence, finalCorrected),
  };
}
