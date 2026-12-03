import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeWordDiff,
  getRotatingInspectorExamples,
  inspectSentenceDeterministically,
  mergeGeminiWithDeterministicInspection,
} from './sentenceInspectorEngine';
import { buildLivePlatformShowcase } from './liveShowcaseEngine';

test('Sentence Inspector catches live bug "I am eating ricee" with exact word diff and bilingual explanation', () => {
  const result = inspectSentenceDeterministically('I am eating ricee');
  assert.equal(result.hasDetectedMistake, true);
  assert.equal(result.correctedSentence, 'I am eating rice.');
  assert.equal(result.errorCategory, 'Spelling');
  assert.ok(result.issues.some((issue) => issue.type === 'spelling' && issue.originalSpan === 'ricee' && issue.correctedSpan === 'rice'));
  assert.ok(result.explanationEn.toLowerCase().includes('rice'));
  assert.ok(result.explanationBn.includes('rice'));

  const removed = result.wordDiff.find((t) => t.type === 'remove');
  const added = result.wordDiff.find((t) => t.type === 'add');
  assert.equal(removed?.text, 'ricee');
  assert.equal(added?.text, 'rice.');
  assert.ok(result.practiceHref.startsWith('/register'));
});

test('Sentence Inspector catches arbitrary typos, grammar, prepositions, articles, and Bangla-L1 errors', () => {
  const typoCase = inspectSentenceDeterministically('I will recieve the report tommorrow');
  assert.equal(typoCase.hasDetectedMistake, true);
  assert.equal(typoCase.correctedSentence, 'I will receive the report tomorrow.');
  assert.ok(typoCase.issues.length >= 2);

  const prepCase = inspectSentenceDeterministically('We discussed about the new project.');
  assert.equal(prepCase.hasDetectedMistake, true);
  assert.equal(prepCase.correctedSentence, 'We discussed the new project.');

  const articleCase = inspectSentenceDeterministically('I ate a apple before the meeting.');
  assert.equal(articleCase.hasDetectedMistake, true);
  assert.equal(articleCase.correctedSentence, 'I ate an apple before the meeting.');

  const skillPrepCase = inspectSentenceDeterministically('She is good in speaking English.');
  assert.equal(skillPrepCase.hasDetectedMistake, true);
  assert.equal(skillPrepCase.correctedSentence, 'She is good at speaking English.');

  const agreementCase = inspectSentenceDeterministically("He don't know the schedule.");
  assert.equal(agreementCase.hasDetectedMistake, true);
  assert.equal(agreementCase.correctedSentence, "He doesn't know the schedule.");

  const pastCase = inspectSentenceDeterministically('Yesterday I eat rice and go to office.');
  assert.equal(pastCase.hasDetectedMistake, true);
  assert.equal(pastCase.correctedSentence, 'Yesterday I ate rice and went to the office.');

  const tripleLetterCase = inspectSentenceDeterministically('I have a new bookk today.');
  assert.equal(tripleLetterCase.hasDetectedMistake, true);
  assert.equal(tripleLetterCase.correctedSentence, 'I have a new book today.');
});

test('Sentence Inspector marks clean natural English accurately without false alarms', () => {
  const clean = inspectSentenceDeterministically('I am eating rice.');
  assert.equal(clean.hasDetectedMistake, false);
  assert.equal(clean.correctedSentence, 'I am eating rice.');
  assert.equal(clean.errorCategory, 'Clean');
});

test('mergeGeminiWithDeterministicInspection prevents an LLM from echoing unedited typo "ricee" as Clean', () => {
  const merged = mergeGeminiWithDeterministicInspection('I am eating ricee', {
    hasDetectedMistake: false,
    correctedSentence: 'I am eating ricee',
    explanationEn: 'Looks good!',
    explanationBn: 'ঠিক আছে!',
  });

  assert.equal(merged.hasDetectedMistake, true);
  assert.equal(merged.correctedSentence, 'I am eating rice.');
  assert.equal(merged.analysisSource, 'hybrid');
  assert.ok(merged.wordDiff.some((t) => t.type === 'remove' && t.text === 'ricee'));
  assert.ok(merged.wordDiff.some((t) => t.type === 'add' && t.text === 'rice.'));
});

test('computeWordDiff and rotating inspector examples produce clean distinct batches', () => {
  const diff = computeWordDiff('I am agree with you.', 'I agree with you.');
  assert.ok(diff.some((t) => t.type === 'remove' && t.text === 'am'));
  assert.ok(diff.some((t) => t.type === 'equal' && t.text === 'agree'));

  const batch0 = getRotatingInspectorExamples(0, 4);
  const batch1 = getRotatingInspectorExamples(1, 4);
  assert.equal(batch0.length, 4);
  assert.equal(batch1.length, 4);
  assert.notEqual(batch0[0].id, batch1[0].id);
});

test('buildLivePlatformShowcase returns strictly verified positive counts and daily fresh content', () => {
  const showcase = buildLivePlatformShowcase({
    nowIso: '2026-12-02T10:00:00.000Z',
    dataSource: 'cloudflare_d1_live',
    dbGamesCount: 31,
    dbPublishedPipelineCount: 4,
    dbLessonsCount: 48,
  });

  assert.equal(showcase.ok, true);
  assert.equal(showcase.dataSource, 'cloudflare_d1_live');
  assert.ok(showcase.verifiedCounts.supportedTargetLanguages >= 8);
  assert.ok(showcase.verifiedCounts.playableGames >= 31);
  assert.ok(showcase.verifiedCounts.verifiedLessons >= 48);
  assert.ok(showcase.verifiedCounts.readingStories > 4);
  assert.ok(showcase.sentenceOfTheDay.targetText.length > 10);
  assert.ok(showcase.sentenceOfTheDay.nativeGlossBn.length > 2);
  assert.ok(showcase.wordOfTheMoment.lemma.length > 1);
  assert.ok(showcase.wordOfTheMoment.meaningBn.length > 2);
  assert.ok(showcase.rotatingMistakeExamples.length >= 8);
});
