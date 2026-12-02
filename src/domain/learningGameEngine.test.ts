import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BUILTIN_LEARNING_GAMES,
  GAME_SKILL_CATEGORIES,
  computeDailyQuestsState,
  computeWeeklyQuestsState,
  gradeGameSubmissionServerSide,
  normalizeAnswerForComparison,
  toPublicLearningGameView,
  validateAdminGamePayload,
} from './learningGameEngine.ts';

test('BUILTIN_LEARNING_GAMES covers all 7 PRD v9.0 skill categories with valid answer keys', () => {
  assert.ok(BUILTIN_LEARNING_GAMES.length >= 8);
  const coveredSkills = new Set(BUILTIN_LEARNING_GAMES.map((g) => g.skill));
  for (const skill of GAME_SKILL_CATEGORIES) {
    assert.ok(coveredSkills.has(skill), `Missing built-in game for skill: ${skill}`);
  }
  for (const game of BUILTIN_LEARNING_GAMES) {
    assert.ok(game.questions.length >= 3, `Game ${game.id} should have at least 3 questions`);
    for (const q of game.questions) {
      assert.ok(q.acceptedAnswers.length > 0, `Question ${q.id} missing acceptedAnswers`);
      assert.ok(q.explanationEn.length > 5, `Question ${q.id} missing explanationEn`);
    }
  }
});

test('toPublicLearningGameView strictly strips answer keys before sending to client', () => {
  const game = BUILTIN_LEARNING_GAMES[0];
  const pub = toPublicLearningGameView(game);
  assert.equal(pub.id, game.id);
  assert.equal(pub.questionCount, game.questions.length);
  for (const q of pub.questions) {
    assert.equal('acceptedAnswers' in q, false);
    assert.equal('explanationEn' in q, false);
  }
});

test('gradeGameSubmissionServerSide grades accurately, normalizes punctuation/casing, and bounds XP', () => {
  const game = BUILTIN_LEARNING_GAMES.find((g) => g.id === 'game_sentence_craft')!;
  const startedAt = new Date(Date.now() - 12_000).toISOString();
  const submittedAt = new Date().toISOString();

  const result = gradeGameSubmissionServerSide({
    game,
    startedAtIso: startedAt,
    submittedAtIso: submittedAt,
    answers: [
      { questionId: 'sc_1', response: '  RETURN. ' },
      { questionId: 'sc_2', response: 'into' },
      { questionId: 'sc_3', response: 'Schedule!' },
    ],
  });

  assert.equal(result.correctCount, 3);
  assert.equal(result.totalQuestions, 3);
  assert.equal(result.accuracyPercent, 100);
  assert.equal(result.passed, true);
  assert.equal(result.starsEarned, 3);
  assert.equal(result.antiCheatFlags.length, 0);
  assert.ok(result.serverVerifiedXp > 0 && result.serverVerifiedXp <= game.maxXpReward);
});

test('gradeGameSubmissionServerSide flags suspiciously fast bot-speed perfect runs and zeroes XP', () => {
  const game = BUILTIN_LEARNING_GAMES[0];
  const startedAt = new Date(Date.now() - 250).toISOString();
  const submittedAt = new Date().toISOString();

  const result = gradeGameSubmissionServerSide({
    game,
    startedAtIso: startedAt,
    submittedAtIso: submittedAt,
    answers: game.questions.map((q) => ({
      questionId: q.id,
      response: q.acceptedAnswers[0],
    })),
  });

  assert.equal(result.accuracyPercent, 100);
  assert.ok(result.antiCheatFlags.includes('suspiciously_fast_completion'));
  assert.equal(result.serverVerifiedXp, 0);
});

test('gradeGameSubmissionServerSide returns 0 XP and 0 stars when all answers are wrong or missing', () => {
  const game = BUILTIN_LEARNING_GAMES[0];
  const result = gradeGameSubmissionServerSide({
    game,
    startedAtIso: new Date(Date.now() - 15_000).toISOString(),
    submittedAtIso: new Date().toISOString(),
    answers: [{ questionId: game.questions[0].id, response: 'wrong answer' }],
  });

  assert.equal(result.correctCount, 0);
  assert.equal(result.passed, false);
  assert.equal(result.starsEarned, 0);
  assert.equal(result.serverVerifiedXp, 0);
});

test('validateAdminGamePayload enforces objectives, XP bounds, valid realm, and answer keys', () => {
  const invalid = validateAdminGamePayload({
    titleEn: 'Bad Game',
    descriptionEn: 'Too short',
    skill: 'vocabulary',
    cefrLevel: 'A2',
    realmId: 'word_island',
    learningObjectives: [],
    questions: [],
  });
  assert.equal(invalid.ok, false);

  const valid = validateAdminGamePayload({
    titleEn: 'Collocation Sprint B1',
    titleBn: 'কলোকেশন স্প্রিন্ট',
    descriptionEn: 'Practice natural English workplace collocations in short realistic sentences.',
    skill: 'vocabulary',
    cefrLevel: 'B1',
    difficulty: 'standard',
    realmId: 'word_island',
    learningObjectives: ['Apply accurate verb-noun workplace collocations'],
    maxXpReward: 75,
    passThresholdPercent: 70,
    publishedStatus: 'published',
    questions: [
      {
        format: 'multiple_choice',
        promptEn: 'Please ____ sure the invoice is attached.',
        options: ['make', 'do', 'put', 'go'],
        acceptedAnswers: ['make'],
        explanationEn: 'We say "make sure" to mean verify or ensure.',
      },
    ],
  });
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.data.slug, 'collocation-sprint-b1');
    assert.equal(valid.data.questions.length, 1);
  }
});

test('computeDailyQuestsState tracks honest progress from verified daily sessions', () => {
  const zero = computeDailyQuestsState({
    todayCompletedGameSessions: 0,
    todayHighAccuracySessions: 0,
    todayUniqueSkillsPlayed: 0,
  });
  assert.equal(zero.every((q) => !q.completed && q.currentCount === 0), true);

  const completed = computeDailyQuestsState({
    todayCompletedGameSessions: 2,
    todayHighAccuracySessions: 1,
    todayUniqueSkillsPlayed: 2,
  });
  assert.equal(completed.every((q) => q.completed), true);
});

test('computeWeeklyQuestsState tracks honest 7-day milestones with clamping', () => {
  const zero = computeWeeklyQuestsState({
    weekCompletedGameSessions: 0,
    weekHighAccuracySessions: 0,
    weekUniqueSkillsPlayed: 0,
  });
  assert.equal(zero.length, 3);
  assert.equal(zero.every((q) => !q.completed && q.currentCount === 0), true);

  const partial = computeWeeklyQuestsState({
    weekCompletedGameSessions: 3,
    weekHighAccuracySessions: 3,
    weekUniqueSkillsPlayed: 2,
  });
  assert.equal(partial[0].completed, false);
  assert.equal(partial[0].currentCount, 3);
  assert.equal(partial[1].completed, true);
  assert.equal(partial[2].completed, false);

  const done = computeWeeklyQuestsState({
    weekCompletedGameSessions: 9,
    weekHighAccuracySessions: 6,
    weekUniqueSkillsPlayed: 7,
  });
  assert.equal(done.every((q) => q.completed && q.currentCount === q.targetCount), true);
});

test('normalizeAnswerForComparison strips smart quotes, extra spaces, and trailing punctuation', () => {
  assert.equal(normalizeAnswerForComparison('  “Hello   world!”  '), 'hello world');
});

test('evaluateStreakProtection computes zero fake streaks and bridges a single missed day with an earned freeze', async () => {
  const { evaluateStreakProtection } = await import('./learningGameEngine');
  const empty = evaluateStreakProtection([], '2026-11-29');
  assert.equal(empty.currentStreakDays, 0);
  assert.equal(empty.freezesAvailable, 0);

  // 3 verified days earlier + 1 missed day (Nov 28) + active today (Nov 29) -> bridged by 1 earned freeze
  const bridged = evaluateStreakProtection(
    ['2026-11-25', '2026-11-26', '2026-11-27', '2026-11-29'],
    '2026-11-29'
  );
  assert.equal(bridged.currentStreakDays, 4);
  assert.equal(bridged.freezesUsedRecently, 1);
  assert.equal(bridged.freezesAvailable, 0);

  // Consecutive 6-day streak earns max 2 banked freezes without burning them
  const steady = evaluateStreakProtection(
    ['2026-11-24', '2026-11-25', '2026-11-26', '2026-11-27', '2026-11-28', '2026-11-29'],
    '2026-11-29'
  );
  assert.equal(steady.currentStreakDays, 6);
  assert.equal(steady.freezesAvailable, 2);
  assert.equal(steady.freezesUsedRecently, 0);
});

test('BUILTIN_LEARNING_GAMES ships all 31 requested games across 7 categories and all 8 3D realms', () => {
  assert.equal(BUILTIN_LEARNING_GAMES.length, 31);
  const ids = new Set(BUILTIN_LEARNING_GAMES.map((g) => g.id));
  const slugs = new Set(BUILTIN_LEARNING_GAMES.map((g) => g.slug));
  assert.equal(ids.size, 31, 'All 31 game IDs must be unique');
  assert.equal(slugs.size, 31, 'All 31 game slugs must be unique');

  const counts = BUILTIN_LEARNING_GAMES.reduce<Record<string, number>>((acc, g) => {
    acc[g.skill] = (acc[g.skill] ?? 0) + 1;
    return acc;
  }, {});
  assert.deepEqual(counts, {
    vocabulary: 7,
    grammar: 6,
    listening: 4,
    reading: 4,
    writing: 4,
    speaking: 4,
    mixed: 2,
  });

  const realmsCovered = new Set(BUILTIN_LEARNING_GAMES.map((g) => g.realmId));
  assert.equal(realmsCovered.size, 8, 'All 8 3D World realms must have linked playable games');
});
