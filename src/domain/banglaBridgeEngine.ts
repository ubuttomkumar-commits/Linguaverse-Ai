/**
 * Bangla-to-English Learning Bridge Domain Engine (PRD v6.1 §31 & v9.0 §5.8)
 *
 * Principles:
 * - Never assumes a single rigid 1-to-1 translation for any Bangla sentence.
 * - Always presents multiple natural English registers (everyday, workplace, formal) with context notes.
 * - Explains Bangla SOV -> English SVO structural shifts and common Bangla-L1 interference traps.
 * - Respects valid regional / stylistic variations without marking them automatically wrong.
 * - Supports a Gradual English-Only mode toggle for learners transitioning off Bangla scaffolding.
 * - Clearly distinguishes 'gemini_ai' evaluation from 'deterministic_rules' offline/unconfigured fallback.
 */

export type BridgeRegister = 'everyday' | 'workplace' | 'formal';
export type BridgeExplanationMode = 'bilingual' | 'english_only';

export interface BanglaBridgePattern {
  id: string;
  category:
    | 'copula_verb'
    | 'preposition_redundancy'
    | 'tense_time_marker'
    | 'word_order_sov'
    | 'collocation_transfer'
    | 'polite_request'
    | 'article_specificity'
    | 'stative_progressive';
  cefr: 'Pre-A1' | 'A1' | 'A2' | 'B1' | 'B2';
  banglaExample: string;
  literalTrapEn: string;
  naturalEverydayEn: string;
  naturalWorkplaceEn: string;
  naturalFormalEn: string;
  structureNoteEn: string;
  structureNoteBn: string;
  regionalNoteEn: string;
}

export interface BanglaBridgeExercise {
  id: string;
  cefr: 'A1' | 'A2' | 'B1' | 'B2';
  contextEn: string;
  contextBn: string;
  banglaPrompt: string;
  targetFocusEn: string;
  acceptedExamples: ReadonlyArray<{
    register: BridgeRegister;
    english: string;
    contextNote: string;
  }>;
  englishOnlyHint: string;
  bilingualHintBn: string;
}

export interface BanglaBridgeAlternative {
  register: BridgeRegister;
  english: string;
  contextNoteEn: string;
}

export interface BanglaBridgeInterferenceMatch {
  patternId: string;
  detectedPhrase: string;
  suggestedPhrase: string;
  explanationEn: string;
  explanationBn: string;
}

export interface BanglaBridgeEvaluationResult {
  evaluationSource: 'gemini_ai' | 'deterministic_rules';
  modelUsed: string;
  banglaSource: string;
  learnerAttemptEn?: string;
  explanationMode: BridgeExplanationMode;
  meaningSummaryEn: string;
  meaningSummaryBn: string;
  naturalAlternatives: BanglaBridgeAlternative[];
  structureComparison: {
    banglaOrderNoteEn: string;
    englishOrderNoteEn: string;
    keyShiftSummaryEn: string;
    keyShiftSummaryBn: string;
  };
  interferenceWarnings: BanglaBridgeInterferenceMatch[];
  attemptFeedback?: {
    clarityAssessment: 'natural' | 'understandable_with_improvements' | 'needs_restructuring';
    feedbackEn: string;
    feedbackBn: string;
    refinedVersionEn: string;
  };
  regionalVariationNoteEn: string;
}

export const BANGLA_BRIDGE_PATTERNS: readonly BanglaBridgePattern[] = [
  {
    id: 'bb_copula_agree',
    category: 'copula_verb',
    cefr: 'A1',
    banglaExample: 'আমি আপনার সাথে একমত।',
    literalTrapEn: 'I am agree with you.',
    naturalEverydayEn: 'I agree with you.',
    naturalWorkplaceEn: 'I completely agree with that approach.',
    naturalFormalEn: 'I concur with your assessment.',
    structureNoteEn: 'In English, "agree" is already a main action verb, so it does not take "am/is/are".',
    structureNoteBn: 'ইংরেজিতে "agree" নিজেই একটি পূর্ণ ক্রিয়া (verb), তাই এর আগে "am/is/are" বসে না।',
    regionalNoteEn: '"I am in agreement with you" is also completely natural in formal speech.',
  },
  {
    id: 'bb_prep_discuss',
    category: 'preposition_redundancy',
    cefr: 'A2',
    banglaExample: 'আমরা আজকে বাজেট নিয়ে আলোচনা করব।',
    literalTrapEn: 'We will discuss about the budget today.',
    naturalEverydayEn: 'We will talk about the budget today.',
    naturalWorkplaceEn: 'Let us discuss the budget today.',
    naturalFormalEn: 'We shall review the budget allocation today.',
    structureNoteEn: 'Bangla "নিয়ে" maps to "about" after "talk", but "discuss" already contains the meaning of "about".',
    structureNoteBn: 'বাংলায় "নিয়ে আলোচনা" থাকলেও ইংরেজিতে "discuss"-এর পর "about" বসে না ("talk about" সঠিক)।',
    regionalNoteEn: 'Both "discuss the budget" and "have a discussion about the budget" are natural.',
  },
  {
    id: 'bb_tense_yesterday',
    category: 'tense_time_marker',
    cefr: 'A1',
    banglaExample: 'গতকাল আমি অফিসে গিয়েছিলাম।',
    literalTrapEn: 'Yesterday I go to office.',
    naturalEverydayEn: 'I went to the office yesterday.',
    naturalWorkplaceEn: 'I worked from the office yesterday.',
    naturalFormalEn: 'I attended the office in person yesterday.',
    structureNoteEn: 'English requires changing the verb form to past tense ("went") even when a past time word ("yesterday") is present.',
    structureNoteBn: 'বাক্যে "yesterday" থাকলেও ইংরেজিতে ক্রিয়াপদটিকে অবশ্যই past tense ("went") করতে হয়।',
    regionalNoteEn: 'Placing "Yesterday," at the beginning for emphasis ("Yesterday, I went to the office") is also valid.',
  },
  {
    id: 'bb_sov_word_order',
    category: 'word_order_sov',
    cefr: 'Pre-A1',
    banglaExample: 'আমি প্রতিদিন সকালে ইংরেজি অনুশীলন করি।',
    literalTrapEn: 'I every morning English practice do.',
    naturalEverydayEn: 'I practice English every morning.',
    naturalWorkplaceEn: 'I set aside time every morning to practice English.',
    naturalFormalEn: 'I dedicate time each morning to developing my English proficiency.',
    structureNoteEn: 'Bangla uses Subject–Object–Verb (SOV); English places the verb directly after the subject (SVO) and time phrases at the end or start.',
    structureNoteBn: 'বাংলা বাক্যের কাঠামো কর্তা-কর্ম-ক্রিয়া (SOV), কিন্তু ইংরেজি হলো কর্তা-ক্রিয়া-কর্ম (SVO)।',
    regionalNoteEn: '"Every morning, I practice English" is equally natural when emphasizing routine.',
  },
  {
    id: 'bb_collocation_return',
    category: 'collocation_transfer',
    cefr: 'A2',
    banglaExample: 'আমি আগামীকাল বইটি ফেরত দেব।',
    literalTrapEn: 'I will return back the book tomorrow.',
    naturalEverydayEn: 'I will give the book back tomorrow.',
    naturalWorkplaceEn: 'I will return the book tomorrow.',
    naturalFormalEn: 'I will ensure the book is returned by tomorrow.',
    structureNoteEn: 'The prefix "re-" in "return" already means "back", so adding "back" duplicates the meaning.',
    structureNoteBn: '"Return" শব্দের ভেতরেই "ফিরে আসা/ফেরত দেওয়া" অর্থ রয়েছে, তাই সাথে আলাদা "back" লাগে না।',
    regionalNoteEn: '"Give back" or "bring back" are great everyday phrasal alternatives.',
  },
  {
    id: 'bb_polite_request',
    category: 'polite_request',
    cefr: 'B1',
    banglaExample: 'দয়া করে ফাইলটা একটু পাঠিয়ে দেবেন?',
    literalTrapEn: 'Please send the file to me.',
    naturalEverydayEn: 'Could you send me the file when you have a moment?',
    naturalWorkplaceEn: 'Could you please share the file whenever convenient?',
    naturalFormalEn: 'Would you kindly forward the document at your earliest convenience?',
    structureNoteEn: 'Bangla softens requests with "একটু" and polite verb endings; English softens them with modal frames like "Could you..." or "Would you mind...".',
    structureNoteBn: 'বাংলায় "একটু" বা "দেবেন" দিয়ে ভদ্রতা বোঝানো হয়; ইংরেজিতে "Could you..." বা "Would you mind..." ব্যবহার করা হয়।',
    regionalNoteEn: '"Please send the file" is grammatically fine for quick notes, though modal requests sound warmer with clients.',
  },
  {
    id: 'bb_stative_know',
    category: 'stative_progressive',
    cefr: 'B1',
    banglaExample: 'আমি এখন বিষয়টি বুঝতে পারছি।',
    literalTrapEn: 'I am understanding the matter now.',
    naturalEverydayEn: 'I get it now. / I understand now.',
    naturalWorkplaceEn: 'That makes sense now — I understand the issue.',
    naturalFormalEn: 'I now have a clear understanding of the matter.',
    structureNoteEn: 'Mental-state verbs like "understand", "know", and "belong" normally stay in simple present rather than "-ing".',
    structureNoteBn: '"Understand", "know" বা "believe"-এর মতো মানসিক অবস্থার ক্রিয়াগুলো সাধারণত "-ing" রূপে বসে না।',
    regionalNoteEn: 'Informal spoken English occasionally uses "I am loving this" for emphasis, but simple present is standard for "understand".',
  },
  {
    id: 'bb_collocation_cope',
    category: 'collocation_transfer',
    cefr: 'B2',
    banglaExample: 'নতুন কাজের চাপের সাথে মানিয়ে নেওয়া কঠিন ছিল।',
    literalTrapEn: 'It was hard to cope up with the new workload.',
    naturalEverydayEn: 'It was tough to keep up with the new workload.',
    naturalWorkplaceEn: 'It was challenging to cope with the new workload at first.',
    naturalFormalEn: 'Adapting to the increased workload initially proved demanding.',
    structureNoteEn: 'Standard international English pairs "cope with" (no "up") or "keep up with".',
    structureNoteBn: 'আন্তর্জাতিক ইংরেজিতে "cope with" (মাঝে "up" ছাড়া) অথবা "keep up with" স্বাভাবিক কলোকেশন।',
    regionalNoteEn: '"Cope up with" is widely heard in South Asian English; knowing "cope with" helps in IELTS and global workplaces.',
  },
];

export const BANGLA_BRIDGE_EXERCISES: readonly BanglaBridgeExercise[] = [
  {
    id: 'bbe_meeting_delay',
    cefr: 'A2',
    contextEn: 'Messaging a colleague before a team meeting',
    contextBn: 'টিম মিটিংয়ের আগে সহকর্মীকে মেসেজ দেওয়া',
    banglaPrompt: 'ট্রাফিক জ্যামের কারণে আমার পৌঁছাতে ১০ মিনিট দেরি হবে।',
    targetFocusEn: 'Natural delay notice without direct word-for-word translation',
    acceptedExamples: [
      {
        register: 'everyday',
        english: "I'll be about 10 minutes late because of traffic.",
        contextNote: 'Warm and natural for Slack, WhatsApp, or colleagues you know well.',
      },
      {
        register: 'workplace',
        english: 'I am running 10 minutes behind due to heavy traffic.',
        contextNote: 'Polished workplace phrasing using "running behind".',
      },
      {
        register: 'formal',
        english: 'Please accept my apologies; traffic delays mean I will arrive approximately 10 minutes late.',
        contextNote: 'Appropriate for client calls or formal interviews.',
      },
    ],
    englishOnlyHint: 'Try "running 10 minutes late" or "be 10 minutes behind" + "because of traffic".',
    bilingualHintBn: 'সরাসরি "my reaching will be late" না লিখে "I will be 10 minutes late" বা "running behind" ব্যবহার করুন।',
  },
  {
    id: 'bbe_polite_disagree',
    cefr: 'B1',
    contextEn: 'Sharing a different opinion respectfully in a discussion',
    contextBn: 'আলোচনায় ভদ্রভাবে ভিন্নমত প্রকাশ করা',
    banglaPrompt: 'আপনার পয়েন্টটা বুঝতে পেরেছি, তবে আমার মনে হয় আমরা অন্যভাবে চেষ্টা করতে পারি।',
    targetFocusEn: 'Acknowledging another view before offering an alternative',
    acceptedExamples: [
      {
        register: 'everyday',
        english: 'I see your point, but I think we could try another way.',
        contextNote: 'Direct yet friendly for team brainstorming.',
      },
      {
        register: 'workplace',
        english: 'I understand where you are coming from, though I think we might consider a different approach.',
        contextNote: 'Collaborative tone ideal for meetings.',
      },
      {
        register: 'formal',
        english: 'While I appreciate your perspective, I would like to propose an alternative strategy.',
        contextNote: 'Executive or academic register.',
      },
    ],
    englishOnlyHint: 'Start by validating ("I see your point") and soften the pivot with "though" or "might".',
    bilingualHintBn: '"I am understanding" এড়িয়ে "I see your point" বা "I understand" দিয়ে শুরু করুন।',
  },
  {
    id: 'bbe_interview_experience',
    cefr: 'B1',
    contextEn: 'Answering a job interview question about past work',
    contextBn: 'চাকরির ইন্টারভিউতে পূর্বের অভিজ্ঞতা বলা',
    banglaPrompt: 'গত দুই বছর ধরে আমি কাস্টমার সাপোর্ট টিমে কাজ করছি।',
    targetFocusEn: 'Present perfect continuous for ongoing duration ("for the past two years")',
    acceptedExamples: [
      {
        register: 'everyday',
        english: "I've been working on the customer support team for the last two years.",
        contextNote: 'Natural spoken fluency with contraction.',
      },
      {
        register: 'workplace',
        english: 'I have been working in customer support for the past two years.',
        contextNote: 'Clear, accurate interview phrasing.',
      },
      {
        register: 'formal',
        english: 'Over the past two years, I have served as a member of the customer support team.',
        contextNote: 'Formal resume or panel interview style.',
      },
    ],
    englishOnlyHint: 'Use "have been working ... for the past two years" rather than "I am working since two years".',
    bilingualHintBn: 'অতীত থেকে এখন পর্যন্ত চলমান সময়ের জন্য "for the past two years" + "have been working" ব্যবহার করুন ("since two years" নয়)।',
  },
  {
    id: 'bbe_restaurant_clarify',
    cefr: 'A1',
    contextEn: 'Ordering food politely at a cafe or restaurant',
    contextBn: 'ক্যাফে বা রেস্তোরাঁয় ভদ্রভাবে খাবার অর্ডার করা',
    banglaPrompt: 'আমি কি মেনুটা একটু দেখতে পারি এবং এক কাপ কম চিনির চা পাব?',
    targetFocusEn: 'Polite service requests with "Could I..."',
    acceptedExamples: [
      {
        register: 'everyday',
        english: 'Can I take a look at the menu and get a cup of tea with less sugar?',
        contextNote: 'Friendly everyday cafe phrasing.',
      },
      {
        register: 'workplace',
        english: 'Could I please see the menu, and may I have a cup of tea with light sugar?',
        contextNote: 'Polite business-lunch phrasing.',
      },
      {
        register: 'formal',
        english: 'May I review the menu, please? I would also appreciate a cup of tea with minimal sugar.',
        contextNote: 'Formal hospitality setting.',
      },
    ],
    englishOnlyHint: 'Combine "Could I see the menu?" with "a cup of tea with less sugar".',
    bilingualHintBn: '"Give me menu" না বলে "Could I see the menu, please?" বলুন।',
  },
  {
    id: 'bbe_clarify_instruction',
    cefr: 'A2',
    contextEn: 'Asking a manager to clarify a deadline',
    contextBn: 'ম্যানেজারের কাছে ডেডলাইন পরিষ্কারভাবে জেনে নেওয়া',
    banglaPrompt: 'আপনি কি একটু নিশ্চিত করবেন রিপোর্টটা আজ বিকেলের মধ্যে লাগবে কি না?',
    targetFocusEn: 'Embedded indirect question ("could you confirm whether...")',
    acceptedExamples: [
      {
        register: 'everyday',
        english: 'Could you check if you need the report by this afternoon?',
        contextNote: 'Clear and conversational.',
      },
      {
        register: 'workplace',
        english: 'Could you confirm whether you need the report by this afternoon?',
        contextNote: 'Accurate embedded question word order.',
      },
      {
        register: 'formal',
        english: 'Could you kindly confirm whether the report is required before the end of this afternoon?',
        contextNote: 'Formal written confirmation.',
      },
    ],
    englishOnlyHint: 'After "confirm whether", keep statement word order ("you need"), not question order ("do you need").',
    bilingualHintBn: '"confirm whether"-এর পর স্বাভাবিক SVO ক্রম ("you need the report") রাখুন।',
  },
  {
    id: 'bbe_academic_opinion',
    cefr: 'B2',
    contextEn: 'Giving a balanced view in university or IELTS speaking',
    contextBn: 'বিশ্ববিদ্যালয় বা IELTS আলোচনায় ভারসাম্যপূর্ণ মতামত দেওয়া',
    banglaPrompt: 'অনলাইন শিক্ষা সময় বাঁচায়, কিন্তু সরাসরি ক্লাসের যোগাযোগের গুরুত্ব এখনো অনেক।',
    targetFocusEn: 'Contrastive connectors ("saves time, yet...") with abstract nouns',
    acceptedExamples: [
      {
        register: 'everyday',
        english: 'Online learning saves a lot of time, but face-to-face classroom interaction still matters a lot.',
        contextNote: 'Clear spoken opinion.',
      },
      {
        register: 'workplace',
        english: 'Online education saves time, yet in-person classroom interaction remains very important.',
        contextNote: 'Balanced professional discussion.',
      },
      {
        register: 'formal',
        english: 'Although online education offers significant time savings, face-to-face classroom interaction remains indispensable.',
        contextNote: 'High-scoring academic contrast structure.',
      },
    ],
    englishOnlyHint: 'Use "Although ... , ... remains important" to connect the two contrasting ideas smoothly.',
    bilingualHintBn: 'দুটি বিপরীত দিক যুক্ত করতে "Although..." বা "yet..." ব্যবহার করলে বাক্যটি বেশি স্বাভাবিক হয়।',
  },
];

const INTERFERENCE_RULES: ReadonlyArray<{
  patternId: string;
  regex: RegExp;
  suggestedPhrase: string;
  explanationEn: string;
  explanationBn: string;
}> = [
  {
    patternId: 'bb_copula_agree',
    regex: /\bi\s+am\s+agree\b/i,
    suggestedPhrase: 'I agree',
    explanationEn: '"Agree" is already a main verb in English; remove "am".',
    explanationBn: '"Agree" নিজেই ক্রিয়াপদ, তাই এর আগে "am" বসে না।',
  },
  {
    patternId: 'bb_prep_discuss',
    regex: /\bdiscuss\s+about\b/i,
    suggestedPhrase: 'discuss',
    explanationEn: '"Discuss" does not take "about". Use "discuss [topic]" or "talk about [topic]".',
    explanationBn: '"Discuss"-এর পর "about" বসে না; সরাসরি বিষয়বস্তু বসান অথবা "talk about" লিখুন।',
  },
  {
    patternId: 'bb_collocation_return',
    regex: /\breturn\s+back\b/i,
    suggestedPhrase: 'return (or give back)',
    explanationEn: '"Return" already carries the meaning of "back".',
    explanationBn: '"Return"-এর ভেতরেই "ফিরে আসা/ফেরত" অর্থ আছে, তাই "back" বাদ দিন।',
  },
  {
    patternId: 'bb_collocation_cope',
    regex: /\bcope\s+up\s+with\b/i,
    suggestedPhrase: 'cope with',
    explanationEn: 'In international workplace/exam English, use "cope with" or "keep up with".',
    explanationBn: 'আন্তর্জাতিক ইংরেজিতে "cope with" (অথবা "keep up with") ব্যবহার করুন।',
  },
  {
    patternId: 'bb_stative_know',
    regex: /\bi\s+am\s+(understanding|knowing)\b/i,
    suggestedPhrase: 'I understand / I know',
    explanationEn: 'Stative verbs like "understand" and "know" generally use simple present instead of "-ing".',
    explanationBn: '"Understand" বা "know" সাধারণত simple present রূপে ব্যবহৃত হয়।',
  },
  {
    patternId: 'bb_did_past',
    regex: /\bdid\s+not\s+(went|came|ate|saw|told|gave|made|took)\b/i,
    suggestedPhrase: 'did not + base verb (e.g., did not go)',
    explanationEn: 'After "did / did not", always use the base verb form.',
    explanationBn: '"Did / did not"-এর পর সর্বদা ক্রিয়ার মূল (base) রূপ বসে।',
  },
  {
    patternId: 'bb_since_duration',
    regex: /\bsince\s+(\d+|one|two|three|four|five|many|several)\s+(days?|weeks?|months?|years?)\b/i,
    suggestedPhrase: 'for [duration] (e.g., for two years)',
    explanationEn: 'Use "for" with durations (two years) and "since" with a starting point (2024 / Monday).',
    explanationBn: 'সময়ের ব্যাপ্তি বোঝাতে "for" এবং শুরুর সময় বোঝাতে "since" ব্যবহার করুন।',
  },
  {
    patternId: 'bb_order_for',
    regex: /\border(?:ed|ing)?\s+for\s+(?:a|an|the|some)\b/i,
    suggestedPhrase: 'order [item] (without "for")',
    explanationEn: 'When "order" is a verb, omit "for" (e.g., "order a cup of tea").',
    explanationBn: 'ক্রিয়া হিসেবে "order"-এর পর সাধারণত "for" বসে না।',
  },
];

export interface ValidatedBanglaBridgeInput {
  banglaText: string;
  learnerAttemptEn?: string;
  targetRegister: BridgeRegister;
  explanationMode: BridgeExplanationMode;
  exerciseId?: string;
}

export function validateBanglaBridgeInput(input: unknown): {
  ok: boolean;
  error?: string;
  cleaned?: ValidatedBanglaBridgeInput;
} {
  if (!input || typeof input !== 'object') {
    return { ok: false, error: 'Request payload must be a JSON object.' };
  }
  const raw = input as Record<string, unknown>;
  const banglaText = typeof raw.banglaText === 'string' ? raw.banglaText.trim() : '';
  const learnerAttemptEn =
    typeof raw.learnerAttemptEn === 'string' ? raw.learnerAttemptEn.trim().slice(0, 600) : '';
  const targetRegister: BridgeRegister =
    raw.targetRegister === 'everyday' ||
    raw.targetRegister === 'workplace' ||
    raw.targetRegister === 'formal'
      ? raw.targetRegister
      : 'workplace';
  const explanationMode: BridgeExplanationMode =
    raw.explanationMode === 'english_only' ? 'english_only' : 'bilingual';
  const exerciseId =
    typeof raw.exerciseId === 'string' && raw.exerciseId.trim().length <= 64
      ? raw.exerciseId.trim()
      : undefined;

  if (banglaText.length < 3) {
    return { ok: false, error: 'Please enter a Bangla phrase or sentence (at least 3 characters).' };
  }
  if (banglaText.length > 600) {
    return { ok: false, error: 'Source text cannot exceed 600 characters.' };
  }

  return {
    ok: true,
    cleaned: {
      banglaText,
      learnerAttemptEn: learnerAttemptEn || undefined,
      targetRegister,
      explanationMode,
      exerciseId,
    },
  };
}

export function detectBanglaInterferenceInEnglish(text: string): BanglaBridgeInterferenceMatch[] {
  if (!text.trim()) return [];
  const matches: BanglaBridgeInterferenceMatch[] = [];
  for (const rule of INTERFERENCE_RULES) {
    const found = text.match(rule.regex);
    if (found) {
      matches.push({
        patternId: rule.patternId,
        detectedPhrase: found[0],
        suggestedPhrase: rule.suggestedPhrase,
        explanationEn: rule.explanationEn,
        explanationBn: rule.explanationBn,
      });
    }
  }
  return matches;
}

/**
 * Deterministic rule-based Bangla-to-English bridge evaluation.
 * Used cleanly when Gemini is unconfigured or unavailable — explicitly tagged 'deterministic_rules'.
 */
export function evaluateBanglaBridgeDeterministically(
  input: ValidatedBanglaBridgeInput
): BanglaBridgeEvaluationResult {
  const matchedExercise =
    (input.exerciseId
      ? BANGLA_BRIDGE_EXERCISES.find((e) => e.id === input.exerciseId)
      : undefined) ??
    BANGLA_BRIDGE_EXERCISES.find(
      (e) => e.banglaPrompt.trim() === input.banglaText.trim()
    );

  const matchedPattern = BANGLA_BRIDGE_PATTERNS.find(
    (p) => p.banglaExample.trim() === input.banglaText.trim()
  );

  const interferenceWarnings = input.learnerAttemptEn
    ? detectBanglaInterferenceInEnglish(input.learnerAttemptEn)
    : [];

  let naturalAlternatives: BanglaBridgeAlternative[];
  if (matchedExercise) {
    naturalAlternatives = matchedExercise.acceptedExamples.map((ex) => ({
      register: ex.register,
      english: ex.english,
      contextNoteEn: ex.contextNote,
    }));
  } else if (matchedPattern) {
    naturalAlternatives = [
      {
        register: 'everyday',
        english: matchedPattern.naturalEverydayEn,
        contextNoteEn: 'Natural spoken English for daily conversation.',
      },
      {
        register: 'workplace',
        english: matchedPattern.naturalWorkplaceEn,
        contextNoteEn: 'Clear and polite for colleagues or professional contexts.',
      },
      {
        register: 'formal',
        english: matchedPattern.naturalFormalEn,
        contextNoteEn: 'Elevated phrasing for formal writing or presentations.',
      },
    ];
  } else {
    naturalAlternatives = [
      {
        register: 'everyday',
        english:
          'Connect AI Coaching (GEMINI_API_KEY) for custom free-text Bangla translations across registers, or try one of the curated practice prompts below.',
        contextNoteEn:
          'Deterministic rule mode checks English attempts for Bangla-L1 interference traps without inventing translations for unseen Bangla text.',
      },
    ];
  }

  let attemptFeedback: BanglaBridgeEvaluationResult['attemptFeedback'];
  if (input.learnerAttemptEn) {
    if (interferenceWarnings.length > 0) {
      let refined = input.learnerAttemptEn;
      for (const w of interferenceWarnings) {
        if (w.patternId === 'bb_copula_agree') {
          refined = refined.replace(/\bi\s+am\s+agree\b/gi, 'I agree');
        } else if (w.patternId === 'bb_prep_discuss') {
          refined = refined.replace(/\bdiscuss\s+about\b/gi, 'discuss');
        } else if (w.patternId === 'bb_collocation_return') {
          refined = refined.replace(/\breturn\s+back\b/gi, 'return');
        } else if (w.patternId === 'bb_collocation_cope') {
          refined = refined.replace(/\bcope\s+up\s+with\b/gi, 'cope with');
        }
      }
      attemptFeedback = {
        clarityAssessment: 'understandable_with_improvements',
        feedbackEn: `Your meaning comes through, and fixing ${interferenceWarnings.length} common Bangla-to-English interference pattern(s) will make it sound much more natural.`,
        feedbackBn: `আপনার মূল অর্থ বোঝা যাচ্ছে; শনাক্তকৃত ${interferenceWarnings.length}টি বাংলা-প্রভাবিত কাঠামো ঠিক করলে বাক্যটি আরও স্বাভাবিক শোনাবে।`,
        refinedVersionEn: refined,
      };
    } else if (input.learnerAttemptEn.trim().split(/\s+/).length < 3) {
      attemptFeedback = {
        clarityAssessment: 'needs_restructuring',
        feedbackEn:
          'Try writing a complete Subject–Verb–Object sentence so tense, tone, and collocations can be evaluated clearly.',
        feedbackBn:
          'কাল (tense), ভঙ্গি এবং কলোকেশন যাচাই করার জন্য সম্পূর্ণ Subject–Verb–Object বাক্য লিখুন।',
        refinedVersionEn: naturalAlternatives[0]?.english ?? input.learnerAttemptEn,
      };
    } else {
      attemptFeedback = {
        clarityAssessment: 'natural',
        feedbackEn:
          'No common Bangla-L1 structural interference traps were detected in your attempt. Compare your phrasing against the register alternatives to tune formality.',
        feedbackBn:
          'আপনার ইংরেজি বাক্যে সাধারণ বাংলা-প্রভাবিত ভুল ধরা পড়েনি। নিচের রেজিস্টার বিকল্পগুলোর সাথে মিলিয়ে ভঙ্গি যাচাই করুন।',
        refinedVersionEn: input.learnerAttemptEn,
      };
    }
  }

  return {
    evaluationSource: 'deterministic_rules',
    modelUsed: 'bangla-bridge-rules-v1',
    banglaSource: input.banglaText,
    learnerAttemptEn: input.learnerAttemptEn,
    explanationMode: input.explanationMode,
    meaningSummaryEn: matchedExercise
      ? `Context: ${matchedExercise.contextEn}. Focus: ${matchedExercise.targetFocusEn}.`
      : matchedPattern
        ? matchedPattern.structureNoteEn
        : 'Structural Bangla-to-English analysis completed using deterministic interference rules.',
    meaningSummaryBn: matchedExercise
      ? `প্রেক্ষাপট: ${matchedExercise.contextBn}। ${matchedExercise.bilingualHintBn}`
      : matchedPattern
        ? matchedPattern.structureNoteBn
        : 'নিয়মভিত্তিক বাংলা-টু-ইংরেজি কাঠামো বিশ্লেষণ সম্পন্ন হয়েছে।',
    naturalAlternatives,
    structureComparison: {
      banglaOrderNoteEn: 'Bangla typically places the verb at the end (Subject – Time/Object – Verb).',
      englishOrderNoteEn:
        'English places the main verb immediately after the subject (Subject – Verb – Object – Time/Place).',
      keyShiftSummaryEn:
        matchedPattern?.structureNoteEn ??
        'Focus on translating intended meaning and tone rather than matching every Bangla word literally.',
      keyShiftSummaryBn:
        matchedPattern?.structureNoteBn ??
        'প্রতিটি বাংলা শব্দের আক্ষরিক অনুবাদ না করে মূল অর্থ ও পরিস্থিতির উপযোগী স্বাভাবিক ইংরেজি গঠন বেছে নিন।',
    },
    interferenceWarnings,
    attemptFeedback,
    regionalVariationNoteEn:
      matchedPattern?.regionalNoteEn ??
      'Multiple valid English phrasings exist for every Bangla idea; valid regional and stylistic choices are respected rather than marked wrong.',
  };
}

export function normalizeBanglaBridgeEvaluation(
  raw: Record<string, unknown>,
  input: ValidatedBanglaBridgeInput,
  modelUsed: string
): BanglaBridgeEvaluationResult {
  const s = (key: string, fallback: string) =>
    typeof raw[key] === 'string' && (raw[key] as string).trim()
      ? (raw[key] as string).trim().slice(0, 600)
      : fallback;

  const rawAlts = Array.isArray(raw.naturalAlternatives)
    ? (raw.naturalAlternatives as Record<string, unknown>[])
    : [];
  const naturalAlternatives: BanglaBridgeAlternative[] = rawAlts
    .slice(0, 4)
    .map((item) => {
      const reg: BridgeRegister =
        item.register === 'everyday' ||
        item.register === 'workplace' ||
        item.register === 'formal'
          ? item.register
          : 'everyday';
      return {
        register: reg,
        english: typeof item.english === 'string' ? item.english.trim().slice(0, 320) : '',
        contextNoteEn:
          typeof item.contextNoteEn === 'string'
            ? item.contextNoteEn.trim().slice(0, 260)
            : 'Context-dependent natural English option.',
      };
    })
    .filter((a) => a.english.length > 0);

  const deterministicWarnings = input.learnerAttemptEn
    ? detectBanglaInterferenceInEnglish(input.learnerAttemptEn)
    : [];

  const rawWarnings = Array.isArray(raw.interferenceWarnings)
    ? (raw.interferenceWarnings as Record<string, unknown>[])
    : [];
  const aiWarnings: BanglaBridgeInterferenceMatch[] = rawWarnings
    .slice(0, 5)
    .map((w, idx) => ({
      patternId: typeof w.patternId === 'string' ? w.patternId.slice(0, 40) : `ai_trap_${idx}`,
      detectedPhrase: typeof w.detectedPhrase === 'string' ? w.detectedPhrase.trim().slice(0, 140) : '',
      suggestedPhrase: typeof w.suggestedPhrase === 'string' ? w.suggestedPhrase.trim().slice(0, 160) : '',
      explanationEn: typeof w.explanationEn === 'string' ? w.explanationEn.trim().slice(0, 260) : '',
      explanationBn: typeof w.explanationBn === 'string' ? w.explanationBn.trim().slice(0, 260) : '',
    }))
    .filter((w) => w.detectedPhrase.length > 0 && w.suggestedPhrase.length > 0);

  const mergedWarnings = [...deterministicWarnings];
  for (const w of aiWarnings) {
    if (!mergedWarnings.some((d) => d.detectedPhrase.toLowerCase() === w.detectedPhrase.toLowerCase())) {
      mergedWarnings.push(w);
    }
  }

  let attemptFeedback: BanglaBridgeEvaluationResult['attemptFeedback'];
  if (input.learnerAttemptEn) {
    const rawClarity = raw.clarityAssessment;
    const clarityAssessment =
      rawClarity === 'natural' ||
      rawClarity === 'understandable_with_improvements' ||
      rawClarity === 'needs_restructuring'
        ? rawClarity
        : mergedWarnings.length > 0
          ? 'understandable_with_improvements'
          : 'natural';
    attemptFeedback = {
      clarityAssessment,
      feedbackEn: s(
        'attemptFeedbackEn',
        'Your attempt conveys the core idea; review the register alternatives below for natural phrasing.'
      ),
      feedbackBn: s(
        'attemptFeedbackBn',
        'আপনার বাক্যটি মূল ভাব প্রকাশ করেছে; নিচের স্বাভাবিক বিকল্পগুলো দেখে আরও উন্নত করুন।'
      ),
      refinedVersionEn: s(
        'refinedVersionEn',
        naturalAlternatives[0]?.english ?? input.learnerAttemptEn
      ),
    };
  }

  return {
    evaluationSource: 'gemini_ai',
    modelUsed,
    banglaSource: input.banglaText,
    learnerAttemptEn: input.learnerAttemptEn,
    explanationMode: input.explanationMode,
    meaningSummaryEn: s(
      'meaningSummaryEn',
      'Meaning-based Bangla-to-English bridge alternatives prepared across contexts.'
    ),
    meaningSummaryBn: s(
      'meaningSummaryBn',
      'পরিস্থিতিভেদে স্বাভাবিক ইংরেজি প্রকাশভঙ্গি নিচে দেওয়া হলো।'
    ),
    naturalAlternatives:
      naturalAlternatives.length > 0
        ? naturalAlternatives
        : evaluateBanglaBridgeDeterministically(input).naturalAlternatives,
    structureComparison: {
      banglaOrderNoteEn: s(
        'banglaOrderNoteEn',
        'Bangla organizes clauses around Subject–Object–Verb (SOV) with meaning-carrying endings.'
      ),
      englishOrderNoteEn: s(
        'englishOrderNoteEn',
        'English uses Subject–Verb–Object (SVO) with explicit tense and modal auxiliaries.'
      ),
      keyShiftSummaryEn: s(
        'keyShiftSummaryEn',
        'Translate the speaker intent and politeness level instead of word-for-word literal order.'
      ),
      keyShiftSummaryBn: s(
        'keyShiftSummaryBn',
        'শব্দে-শব্দে অনুবাদ না করে মূল উদ্দেশ্য ও ভদ্রতার মাত্রা অনুযায়ী ইংরেজি বাক্য গঠন করুন।'
      ),
    },
    interferenceWarnings: mergedWarnings,
    attemptFeedback,
    regionalVariationNoteEn: s(
      'regionalVariationNoteEn',
      'No single translation is the only correct answer — valid regional and stylistic alternatives are equally acceptable.'
    ),
  };
}
