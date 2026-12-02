import test from 'node:test';
import assert from 'node:assert/strict';
import {
  LEARNING_WORLD_REALMS,
  detectPreferredWorldMode,
  hydrateWorldUniverseState,
  isValidWorldRealmId,
} from './learningWorldEngine.ts';

test('LEARNING_WORLD_REALMS defines all 8 required PRD v9.0 realms with valid connections & routes', () => {
  assert.equal(LEARNING_WORLD_REALMS.length, 8);
  const expectedIds = [
    'word_island',
    'grammar_kingdom',
    'listening_forest',
    'sentence_city',
    'speaking_mountain',
    'conversation_universe',
    'story_valley',
    'knowledge_castle',
  ];
  for (const id of expectedIds) {
    assert.equal(isValidWorldRealmId(id), true, `Missing realm: ${id}`);
  }
  assert.equal(isValidWorldRealmId('nonexistent_realm'), false);

  for (const realm of LEARNING_WORLD_REALMS) {
    assert.ok(realm.primaryGameRoute.startsWith('/app/games'));
    assert.ok(realm.primaryCoreRoute.startsWith('/app/'));
    assert.ok(realm.connectedTo.length >= 2);
    for (const neighbor of realm.connectedTo) {
      assert.equal(isValidWorldRealmId(neighbor), true, `Invalid neighbor ${neighbor} on ${realm.id}`);
    }
  }
});

test('hydrateWorldUniverseState starts honestly at 0 stars while keeping all realms reachable', () => {
  const empty = hydrateWorldUniverseState([]);
  assert.equal(empty.realms.length, 8);
  assert.equal(empty.totalStarsEarned, 0);
  assert.equal(empty.maxStarsAvailable, 24);
  assert.equal(empty.totalMissionsCompleted, 0);
  assert.equal(empty.visitedRealmCount, 0);
  assert.equal(empty.realms.every((r) => r.progress.unlocked), true);

  const hydrated = hydrateWorldUniverseState([
    {
      realmId: 'word_island',
      missionsCompleted: 2,
      bestAccuracyPercent: 95,
      starsEarned: 3,
      unlocked: true,
      lastVisitedAt: '2026-11-28T10:00:00.000Z',
    },
    {
      realmId: 'grammar_kingdom',
      missionsCompleted: 1,
      bestAccuracyPercent: 80,
      starsEarned: 2,
      unlocked: true,
      lastVisitedAt: '2026-11-28T10:05:00.000Z',
    },
  ]);

  assert.equal(hydrated.totalStarsEarned, 5);
  assert.equal(hydrated.totalMissionsCompleted, 3);
  assert.equal(hydrated.visitedRealmCount, 2);
});

test('detectPreferredWorldMode automatically falls back to 2D accessible mode for low-end or reduced-motion devices', () => {
  assert.equal(
    detectPreferredWorldMode({ webglAvailable: false, prefersReducedMotion: false }).mode,
    '2d_accessible'
  );
  assert.equal(
    detectPreferredWorldMode({ webglAvailable: true, prefersReducedMotion: true }).mode,
    '2d_accessible'
  );
  assert.equal(
    detectPreferredWorldMode({ webglAvailable: true, prefersReducedMotion: false, saveDataEnabled: true }).mode,
    '2d_accessible'
  );
  assert.equal(
    detectPreferredWorldMode({ webglAvailable: true, prefersReducedMotion: false, deviceMemoryGb: 2 }).mode,
    '2d_accessible'
  );
  assert.equal(
    detectPreferredWorldMode({ webglAvailable: true, prefersReducedMotion: false, hardwareConcurrency: 2 }).mode,
    '2d_accessible'
  );
  assert.equal(
    detectPreferredWorldMode({
      webglAvailable: true,
      prefersReducedMotion: false,
      deviceMemoryGb: 8,
      hardwareConcurrency: 8,
    }).mode,
    '3d_interactive'
  );
});
