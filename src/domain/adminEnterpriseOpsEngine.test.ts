import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildClonedLearningGame,
  sanitizeAcousticOpsConfig,
  sanitizeBilingualDialogues,
  sanitizeLiveOpsConfig,
  sanitizeSrsVaultConfig,
  sanitizeTrustSafetyPolicy,
} from './adminEnterpriseOpsEngine';
import { BUILTIN_LEARNING_GAMES } from './learningGameEngine';

test('sanitizeTrustSafetyPolicy hard-locks communityDirectMessagingEnabled to false', () => {
  const policy = sanitizeTrustSafetyPolicy({
    communityDirectMessagingEnabled: true as unknown as false,
    bannedWords: ['Scam', 'SCAM', '  phishing  ', ''],
    postsPerHourLimit: 999,
    autoHideReportThreshold: 0,
  });
  assert.equal(policy.communityDirectMessagingEnabled, false);
  assert.deepEqual(policy.bannedWords, ['scam', 'phishing']);
  assert.equal(policy.postsPerHourLimit, 60);
  assert.equal(policy.autoHideReportThreshold, 1);
});

test('sanitizeLiveOpsConfig clamps XP multiplier and streak freeze caps safely', () => {
  const cfg = sanitizeLiveOpsConfig({
    xpMultiplier: 25,
    maxStreakFreezesPerMonth: 99,
    dailyQuestTargetSessions: -2,
    weeklyQuestTargetXp: 50000,
    scheduledEventStatus: 'live',
  });
  assert.equal(cfg.xpMultiplier, 3);
  assert.equal(cfg.maxStreakFreezesPerMonth, 10);
  assert.equal(cfg.dailyQuestTargetSessions, 1);
  assert.equal(cfg.weeklyQuestTargetXp, 2000);
  assert.equal(cfg.scheduledEventStatus, 'live');
});

test('sanitizeSrsVaultConfig rejects javascript: or non-https audio URLs', () => {
  const srs = sanitizeSrsVaultConfig({
    intervalMultiplier: 1.5,
    decks: [
      {
        id: 'd1',
        titleEn: 'Test Deck',
        titleBn: 'টেস্ট',
        cefrLevel: 'B1',
        category: 'Collocation',
        items: [
          {
            id: 'i1',
            phraseEn: 'break the ice',
            glossBn: 'জড়তা কাটানো',
            ipa: '/breɪk ðə aɪs/',
            contextSentenceEn: 'A quick game helped break the ice.',
            audioClipUrl: 'javascript:alert(1)',
            cefrLevel: 'B1',
          },
          {
            id: 'i2',
            phraseEn: 'make progress',
            glossBn: 'অগ্রগতি করা',
            ipa: '/meɪk ˈprɒɡrɛs/',
            contextSentenceEn: 'Daily practice helps you make progress.',
            audioClipUrl: 'https://cdn.example.com/audio/progress.mp3',
            cefrLevel: 'A2',
          },
        ],
        updatedAt: '2026-11-30T00:00:00Z',
      },
    ],
  });
  assert.equal(srs.decks[0].items[0].audioClipUrl, '');
  assert.equal(srs.decks[0].items[1].audioClipUrl, 'https://cdn.example.com/audio/progress.mp3');
});

test('sanitizeBilingualDialogues and sanitizeAcousticOpsConfig normalize CEFR and thresholds', () => {
  const dialogues = sanitizeBilingualDialogues(
    [{ id: 'd1', titleEn: 'Airport Check-In', cefrLevel: 'INVALID' as never, turns: [] }],
    'admin@linguaverse.ai'
  );
  assert.equal(dialogues[0].cefrLevel, 'B1');
  assert.equal(dialogues[0].updatedBy, 'admin@linguaverse.ai');

  const acoustic = sanitizeAcousticOpsConfig({
    intelligibilityThresholdPercent: 10,
    accentFairnessMode: 'south_asian_inclusive',
    sttTimeoutMs: 500,
  });
  assert.equal(acoustic.intelligibilityThresholdPercent, 50);
  assert.equal(acoustic.sttTimeoutMs, 3000);
});

test('buildClonedLearningGame clones game questions safely as draft v1 with distinct IDs', () => {
  const source = BUILTIN_LEARNING_GAMES[0];
  const cloned = buildClonedLearningGame(source, 'game_clone_12345', 'Remix');
  assert.equal(cloned.id, 'game_clone_12345');
  assert.equal(cloned.publishedStatus, 'draft');
  assert.equal(cloned.version, 1);
  assert.equal(cloned.questions.length, source.questions.length);
  assert.notEqual(cloned.questions[0].id, source.questions[0].id);
  assert.match(cloned.titleEn, /\(Remix\)$/);
});
