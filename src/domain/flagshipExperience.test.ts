import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MULTI_LANGUAGE_ZERO_TRACKS,
  buildZeroStartRoundOptions,
  evaluateZeroStartPick,
  getZeroStartTrack,
} from './multiLanguageZeroStartEngine.ts';
import {
  buildDynamicPublicGameQuestions,
  buildFreshTodayFeed,
  shuffleItemsWithSeed,
} from './freshContentEngine.ts';

test('Multi-Language Zero-to-Fluency covers all 7 global target languages with phonetic scaffolding', () => {
  assert.equal(MULTI_LANGUAGE_ZERO_TRACKS.length, 7);
  const codes = MULTI_LANGUAGE_ZERO_TRACKS.map((t) => t.code);
  assert.deepEqual(codes, ['en', 'es', 'fr', 'de', 'ja', 'ko', 'ar']);

  for (const track of MULTI_LANGUAGE_ZERO_TRACKS) {
    assert.ok(track.speechLocale.includes('-'), `speechLocale valid for ${track.code}`);
    assert.ok(track.cards.length >= 4, `at least 4 zero-start cards for ${track.code}`);
    for (const card of track.cards) {
      assert.ok(card.romanization.length > 0);
      assert.ok(card.meaningEn.length > 0);
      assert.ok(card.meaningBn.length > 0);
      const opts = buildZeroStartRoundOptions(card);
      assert.equal(opts.length, 3);
      assert.ok(opts.includes(card.targetText));
    }
  }

  const ja = getZeroStartTrack('ja');
  assert.equal(ja.englishName, 'Japanese');
  assert.equal(evaluateZeroStartPick(ja.cards[0], ja.cards[0].targetText).correct, true);
  assert.equal(evaluateZeroStartPick(ja.cards[0], ja.cards[0].distractors[0]).correct, false);
});

test('Fresh Today Engine rotates daily drops by date and promotes published D1 pipeline items', () => {
  const dayA = buildFreshTodayFeed({ dateKey: '2026-11-30', targetLang: 'en' });
  const dayB = buildFreshTodayFeed({ dateKey: '2026-12-01', targetLang: 'en' });

  assert.equal(dayA.vocabDrops.length, 3);
  assert.ok(dayA.dailyStory.sentences.length >= 3);
  assert.ok(dayA.trendingDialogue.suggestedReplies.length >= 2);
  assert.notEqual(
    JSON.stringify({ story: dayA.dailyStory.id, vocab: dayA.vocabDrops.map((v) => v.id), boss: dayA.rotatingBossGameId }),
    JSON.stringify({ story: dayB.dailyStory.id, vocab: dayB.vocabDrops.map((v) => v.id), boss: dayB.rotatingBossGameId })
  );

  // Live published D1 pipeline story takes priority automatically
  const withPipeline = buildFreshTodayFeed({
    dateKey: '2026-11-30',
    targetLang: 'en',
    publishedPipelineItems: [
      {
        id: 'pipe_live_1',
        title: 'Live Climate Tech Summit Brief',
        contentType: 'reading',
        cefrLevel: 'B1',
        bodyText: 'Engineers from Dhaka and Berlin shared clean microgrid results today. Their open protocol reduced village downtime by forty percent.',
        attribution: 'Open EdTech Commons',
      },
    ],
  });
  assert.equal(withPipeline.pipelinePublishedCount, 1);
  assert.equal(withPipeline.dailyStory.id, 'pipeline_pipe_live_1');
  assert.equal(withPipeline.dailyStory.titleEn, 'Live Climate Tech Summit Brief');
  assert.equal(withPipeline.dailyStory.sentences.length, 2);
});

test('Dynamic game shuffler yields fresh deterministic order per session without mutating source', () => {
  const original = [
    { id: 'q1', format: 'multiple_choice' as const, promptEn: 'A', promptBn: 'A', options: ['1', '2', '3'], objectiveTag: 'vocab' },
    { id: 'q2', format: 'multiple_choice' as const, promptEn: 'B', promptBn: 'B', options: ['4', '5', '6'], objectiveTag: 'vocab' },
    { id: 'q3', format: 'multiple_choice' as const, promptEn: 'C', promptBn: 'C', options: ['7', '8', '9'], objectiveTag: 'vocab' },
    { id: 'q4', format: 'multiple_choice' as const, promptEn: 'D', promptBn: 'D', options: ['10', '11', '12'], objectiveTag: 'vocab' },
  ];
  const run1 = buildDynamicPublicGameQuestions(original, 'sess_alpha_1');
  const run2 = buildDynamicPublicGameQuestions(original, 'sess_beta_999');
  assert.equal(run1.length, 4);
  assert.equal(run2.length, 4);
  assert.deepEqual(
    original.map((q) => q.id),
    ['q1', 'q2', 'q3', 'q4']
  );
  // Seeded shuffle is deterministic for same seed
  assert.deepEqual(
    shuffleItemsWithSeed(['a', 'b', 'c', 'd', 'e'], 'same_seed'),
    shuffleItemsWithSeed(['a', 'b', 'c', 'd', 'e'], 'same_seed')
  );
});
