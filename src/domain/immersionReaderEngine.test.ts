import test from 'node:test';
import assert from 'node:assert/strict';
import {
  IMMERSION_PASSAGES,
  calculatePassageComprehension,
  getWordKnowledgeState,
  lookupReaderWord,
  normalizeReaderWord,
  tokenizePassageSentence,
} from './immersionReaderEngine';

test('normalizeReaderWord strips punctuation and common English contractions cleanly', () => {
  assert.equal(normalizeReaderWord('Schedule,'), 'schedule');
  assert.equal(normalizeReaderWord('"Confident!"'), 'confident');
  assert.equal(normalizeReaderWord("team's"), 'team');
});

test('tokenizePassageSentence preserves punctuation while normalizing clickable words', () => {
  const tokens = tokenizePassageSentence('Good morning! Tea, please.');
  const words = tokens.filter((t) => t.isWord).map((t) => t.normalized);
  assert.deepEqual(words, ['good', 'morning', 'tea', 'please']);
  assert.equal(tokens.map((t) => t.raw).join(''), 'Good morning! Tea, please.');
});

test('lookupReaderWord resolves direct entries, inflected stems, and safe contextual fallbacks', () => {
  const direct = lookupReaderWord('schedule');
  assert.equal(direct.lemma, 'schedule');
  assert.equal(direct.meaningBn, 'সময়সূচি / রুটিন');
  assert.equal(direct.cefr, 'A2');

  const inflected = lookupReaderWord('milestones');
  assert.equal(inflected.lemma, 'milestone');

  const fallback = lookupReaderWord('harbor', 'Welcome to Harbor Café.');
  assert.equal(fallback.lemma, 'harbor');
  assert.equal(fallback.exampleEn, 'Welcome to Harbor Café.');
});

test('calculatePassageComprehension computes real known, learning, and unknown word counts without fabrication', () => {
  const passage = IMMERSION_PASSAGES[0];
  const emptyStats = calculatePassageComprehension(passage, new Set(), new Set());
  assert.ok(emptyStats.totalUniqueWords > 15);
  assert.equal(emptyStats.knownWordsCount, 0);
  assert.equal(emptyStats.learningWordsCount, 0);
  assert.equal(emptyStats.knownPercent, 0);

  const known = new Set(['morning', 'wake', 'breakfast', 'tea']);
  const saved = new Set(['fresh', 'habit', 'morning']); // known takes precedence over learning
  assert.equal(getWordKnowledgeState('morning', known, saved), 'known');
  assert.equal(getWordKnowledgeState('habit', known, saved), 'learning');
  assert.equal(getWordKnowledgeState('window', known, saved), 'unknown');

  const updated = calculatePassageComprehension(passage, known, saved);
  assert.equal(updated.knownWordsCount, 4);
  assert.equal(updated.learningWordsCount, 2);
  assert.equal(
    updated.knownWordsCount + updated.learningWordsCount + updated.unknownWordsCount,
    updated.totalUniqueWords
  );
  assert.ok(updated.knownPercent > 0 && updated.knownPercent <= 100);
});
