import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildHeroTryoutChallenge,
  computeIllustrativeDnaForStage,
  evaluateHeroTryoutAnswer,
  getNextMemoryNodeStage,
  HONEST_TRUST_PILLARS,
  MEMORY_NODE_PATHWAYS,
  PRESSURE_LADDER_PREVIEW,
  resolveInitialLiteMode,
  SEVEN_PLATFORM_SYNTHESIS,
} from './flagshipLandingShowcase';
import type { ZeroStartTargetLangCode } from './multiLanguageZeroStartEngine';

test('buildHeroTryoutChallenge generates valid 3-option tryouts for all 7 target languages', () => {
  const langs: ZeroStartTargetLangCode[] = ['en', 'es', 'fr', 'de', 'ja', 'ko', 'ar'];
  for (const code of langs) {
    const challenge = buildHeroTryoutChallenge(code, 0);
    assert.equal(challenge.targetLang, code);
    assert.equal(challenge.options.length, 3);
    const uniqueEn = new Set(challenge.options.map((o) => o.labelEn));
    const uniqueBn = new Set(challenge.options.map((o) => o.labelBn));
    assert.equal(uniqueEn.size, 3);
    assert.equal(uniqueBn.size, 3);
    const correctOptions = challenge.options.filter((o) => o.isCorrect);
    assert.equal(correctOptions.length, 1);

    const win = evaluateHeroTryoutAnswer(challenge, correctOptions[0].id);
    assert.equal(win.isCorrect, true);
    assert.ok(win.feedbackEn.includes(challenge.card.targetText));

    const wrongOpt = challenge.options.find((o) => !o.isCorrect)!;
    const retry = evaluateHeroTryoutAnswer(challenge, wrongOpt.id);
    assert.equal(retry.isCorrect, false);
    assert.equal(retry.correctLabel, challenge.card.meaningEn);
  }
});

test('Memory Node pathway advances deterministically through all 4 mastery stages and scales DNA metrics', () => {
  assert.equal(getNextMemoryNodeStage('detected'), 'explained');
  assert.equal(getNextMemoryNodeStage('explained'), 'transfer');
  assert.equal(getNextMemoryNodeStage('transfer'), 'mastered');
  assert.equal(getNextMemoryNodeStage('mastered'), 'detected');

  const pathway = MEMORY_NODE_PATHWAYS[0];
  const detectedDna = computeIllustrativeDnaForStage(pathway, 'detected');
  const masteredDna = computeIllustrativeDnaForStage(pathway, 'mastered');
  assert.ok(masteredDna.grammar > detectedDna.grammar);
  assert.ok(masteredDna.transfer > detectedDna.transfer);
  assert.equal(masteredDna.retention, pathway.dnaFocus.retention);
});

test('7-Platform Synthesis covers all 7 global benchmarks with real /app routes', () => {
  assert.equal(SEVEN_PLATFORM_SYNTHESIS.length, 7);
  const names = SEVEN_PLATFORM_SYNTHESIS.map((i) => i.benchmarkName);
  for (const expected of [
    'Duolingo',
    'Busuu',
    'Babbel',
    'ELSA Speak',
    'Memrise',
    'HelloTalk',
    'LingQ',
  ]) {
    assert.ok(names.includes(expected), `Missing benchmark: ${expected}`);
  }
  for (const item of SEVEN_PLATFORM_SYNTHESIS) {
    assert.ok(item.appRoute.startsWith('/app/'));
  }
});

test('Pressure Ladder has 5 ordered levels and Honest Trust Pillars contain no fabricated user counts', () => {
  assert.equal(PRESSURE_LADDER_PREVIEW.length, 5);
  assert.deepEqual(
    PRESSURE_LADDER_PREVIEW.map((p) => p.level),
    [1, 2, 3, 4, 5]
  );
  assert.equal(HONEST_TRUST_PILLARS.length, 4);
  for (const pillar of HONEST_TRUST_PILLARS) {
    assert.ok(!/\b100k\b|\b1M\b|users\s+love/i.test(pillar.detailEn));
  }
});

test('resolveInitialLiteMode respects explicit stored preference and device/accessibility fallbacks', () => {
  assert.equal(
    resolveInitialLiteMode({
      storedPreference: 'true',
      prefersReducedMotion: false,
      saveData: false,
      hardwareConcurrency: 16,
    }),
    true
  );
  assert.equal(
    resolveInitialLiteMode({
      storedPreference: 'false',
      prefersReducedMotion: true,
      saveData: true,
      hardwareConcurrency: 2,
    }),
    false
  );
  assert.equal(
    resolveInitialLiteMode({
      storedPreference: null,
      prefersReducedMotion: true,
      saveData: false,
      hardwareConcurrency: 8,
    }),
    true
  );
  assert.equal(
    resolveInitialLiteMode({
      storedPreference: null,
      prefersReducedMotion: false,
      saveData: false,
      hardwareConcurrency: 2,
    }),
    true
  );
  assert.equal(
    resolveInitialLiteMode({
      storedPreference: null,
      prefersReducedMotion: false,
      saveData: false,
      hardwareConcurrency: 8,
      deviceMemory: 8,
    }),
    false
  );
});
