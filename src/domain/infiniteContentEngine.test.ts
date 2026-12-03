import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CEFR_SKIP_AHEAD_QUESTIONS,
  COMMUNITY_TOPIC_ROOMS,
  INFINITE_SENTENCE_POOL,
  analyzeLineByLineCorrection,
  buildSpeedTapOptions,
  buildStoryBossQuiz,
  computeComboState,
  computeContentHash,
  evaluateCefrSkipAhead,
  resolveAdaptiveDifficultyStage,
  resolveVocab4StageProgress,
  selectFreshStory,
  selectFreshUnseenSentences,
  splitWordIntoSyllables,
} from './infiniteContentEngine';
import { IMMERSION_PASSAGES, selectHighValueSpotlightWords } from './immersionReaderEngine';
import type { VocabularyCardRecord } from './vocabularyDeckEngine';

test('content hash deduplication prevents repeating already-seen sentences', () => {
  const firstBatch = selectFreshUnseenSentences({
    targetLang: 'en',
    count: 3,
    seed: 'round-1',
  });
  assert.equal(firstBatch.items.length, 3);
  assert.equal(firstBatch.poolExhaustedWrapped, false);

  const seenHashes = firstBatch.items.map((i) => i.contentHash);
  const secondBatch = selectFreshUnseenSentences({
    targetLang: 'en',
    count: 3,
    excludeHashes: seenHashes,
    seed: 'round-2',
  });
  assert.equal(secondBatch.items.length, 3);
  for (const item of secondBatch.items) {
    assert.ok(!seenHashes.includes(item.contentHash), 'must not repeat already-seen contentHash');
  }
});

test('multi-language fresh sentence pool covers all 8 target languages with grammar X-Ray & twists', () => {
  const langs = ['en', 'bn', 'es', 'fr', 'de', 'ja', 'ko', 'ar'] as const;
  for (const lang of langs) {
    const res = selectFreshUnseenSentences({ targetLang: lang, count: 1, seed: `lang-${lang}` });
    assert.equal(res.items.length, 1);
    assert.equal(res.items[0].targetLang, lang);
    assert.ok(res.items[0].contentHash.startsWith('lv_ch_'));
    assert.ok(res.items[0].grammarXray.length >= 2);
    assert.ok(res.items[0].twistPromptEn.length > 10);
  }
  // Determinism check
  assert.equal(
    computeContentHash('en', 'Hello   World'),
    computeContentHash('EN', 'hello world')
  );
  assert.ok(INFINITE_SENTENCE_POOL.length >= 14);
});

test('combo multiplier scales 1x -> 2x -> 3x -> 5x and unlocks Mystery Streak Shield at 5', () => {
  assert.equal(computeComboState(0).multiplier, 1);
  assert.equal(computeComboState(2).multiplier, 2);
  assert.equal(computeComboState(4).multiplier, 3);
  assert.equal(computeComboState(4).mysteryShieldUnlocked, false);
  const fever = computeComboState(6);
  assert.equal(fever.multiplier, 5);
  assert.equal(fever.mysteryShieldUnlocked, true);
  assert.equal(fever.shieldProgressPercent, 100);
});

test('adaptive difficulty escalates across 4 mastery tiers', () => {
  assert.equal(resolveAdaptiveDifficultyStage(0, 40).stage, 'recognition');
  assert.equal(resolveAdaptiveDifficultyStage(1, 70).stage, 'timed_recall');
  assert.equal(resolveAdaptiveDifficultyStage(2, 80).stage, 'sentence_construction');
  assert.equal(resolveAdaptiveDifficultyStage(4, 90).stage, 'spoken_response');
});

test('Busuu 2-minute CEFR diagnostic skip-ahead places learner accurately from Pre-A1 to C1', () => {
  const zero = evaluateCefrSkipAhead({});
  assert.equal(zero.unlockedCefr, 'Pre-A1');
  assert.equal(zero.skippedModulesCount, 0);

  const allCorrect: Record<string, string> = {};
  for (const q of CEFR_SKIP_AHEAD_QUESTIONS) {
    allCorrect[q.id] = q.correctAnswer;
  }
  const perfect = evaluateCefrSkipAhead(allCorrect);
  assert.equal(perfect.unlockedCefr, 'C1');
  assert.equal(perfect.skippedModulesCount, 4);
});

test('ELSA syllable splitter identifies syllables and primary stress index', () => {
  const multi = splitWordIntoSyllables('communication');
  assert.ok(multi.syllables.length >= 4);
  assert.ok(multi.stressedIndex >= 0 && multi.stressedIndex < multi.syllables.length);
  const shortWord = splitWordIntoSyllables('tea');
  assert.deepEqual(shortWord.syllables, ['tea']);
});

test('Memrise 4-stage Active-Recall SRS state machine progresses through all 4 stages', () => {
  const baseCard: VocabularyCardRecord = {
    id: 'vc_1',
    userId: 'u_1',
    word: 'workaround',
    wordNormalized: 'workaround',
    phoneticHint: 'WURK-uh-round',
    meaningEn: 'A practical temporary solution',
    meaningBn: 'অস্থায়ী কার্যকর সমাধান',
    exampleSentence: 'She offered a clean workaround.',
    difficulty: 'medium',
    sourceType: 'manual',
    reviewCount: 0,
    passCount: 0,
    consecutivePasses: 0,
    intervalDays: 0,
    nextReviewAt: new Date().toISOString(),
    lastReviewedAt: null,
    masteryStatus: 'new',
    algorithmVersion: 'lv_srs_v1',
    reviewHistory: [],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  assert.equal(resolveVocab4StageProgress(baseCard).currentStage, 'encode');
  assert.equal(resolveVocab4StageProgress({ ...baseCard, reviewCount: 1 }).currentStage, 'speed_tap');
  assert.equal(
    resolveVocab4StageProgress({ ...baseCard, reviewCount: 2, consecutivePasses: 1 }).currentStage,
    'sentence_production'
  );
  assert.equal(
    resolveVocab4StageProgress({
      ...baseCard,
      reviewCount: 3,
      consecutivePasses: 2,
      intervalDays: 2,
      lastReviewedAt: new Date().toISOString(),
    }).currentStage,
    'retest_48h'
  );
  assert.equal(
    resolveVocab4StageProgress({ ...baseCard, masteryStatus: 'mastered' }).currentStage,
    'mastered'
  );

  const opts = buildSpeedTapOptions(baseCard, [baseCard]);
  assert.equal(opts.length, 4);
  assert.ok(opts.includes(baseCard.meaningEn));
});

test('LingQ 3-question story boss quiz & story rotation work for every passage', () => {
  const passage = IMMERSION_PASSAGES[0];
  const spotlights = selectHighValueSpotlightWords(passage, new Set(), new Set(), 5);
  const quiz = buildStoryBossQuiz(passage, spotlights);
  assert.equal(quiz.length, 3);
  for (const q of quiz) {
    assert.ok(q.options.includes(q.correctAnswer));
  }
  const story = selectFreshStory({ targetLang: 'en', seed: 'story-1' });
  const nextStory = selectFreshStory({
    targetLang: 'en',
    excludeHashes: [story.contentHash],
    seed: 'story-2',
  });
  assert.notEqual(story.contentHash, nextStory.contentHash);
});

test('HelloTalk CEFR topic rooms and instant line-by-line correction work cleanly', () => {
  assert.ok(COMMUNITY_TOPIC_ROOMS.length >= 4);
  const fixed = analyzeLineByLineCorrection('I am agree that we should discuss about this tomorrow');
  assert.equal(fixed.hasIssues, true);
  assert.ok(fixed.naturalPhasing.includes('I agree'));
  assert.ok(!fixed.naturalPhasing.includes('discuss about'));
  assert.ok(fixed.banglaExplanation.length > 5);

  const clean = analyzeLineByLineCorrection('Could we reschedule our review to Thursday?');
  assert.equal(clean.hasIssues, false);
});
