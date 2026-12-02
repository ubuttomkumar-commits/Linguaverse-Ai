import test from 'node:test';
import assert from 'node:assert/strict';
import {
  enqueueOfflineSyncItem,
  flushOfflineSyncQueue,
  OFFLINE_SYNC_MAX_ATTEMPTS,
  type OfflineSyncItem,
} from './offlineSyncQueue';

test('enqueueOfflineSyncItem deduplicates by idempotencyKey without duplicating payloads', () => {
  const first = enqueueOfflineSyncItem([], {
    id: 'q1',
    idempotencyKey: 'vocab:w1:2026-11-29',
    actionType: 'vocabulary_review',
    endpoint: '/api/v1/vocabulary/review',
    method: 'POST',
    payload: { wordId: 'w1', quality: 4 },
    createdAt: '2026-11-29T00:00:00Z',
  });
  const second = enqueueOfflineSyncItem(first, {
    id: 'q2',
    idempotencyKey: 'vocab:w1:2026-11-29',
    actionType: 'vocabulary_review',
    endpoint: '/api/v1/vocabulary/review',
    method: 'POST',
    payload: { wordId: 'w1', quality: 5 },
    createdAt: '2026-11-29T00:01:00Z',
  });
  assert.equal(second.length, 1);
  assert.equal(second[0].id, 'q2');
  assert.equal(second[0].attempts, 0);
});

test('flushOfflineSyncQueue handles 200 sync, 409 idempotent conflict, and transient 503 retry honestly', async () => {
  const queue: OfflineSyncItem[] = [
    {
      id: 'item_ok',
      idempotencyKey: 'k1',
      actionType: 'vocabulary_review',
      endpoint: '/api/v1/vocabulary/review',
      method: 'POST',
      payload: {},
      createdAt: '2026-11-29T00:00:00Z',
      attempts: 0,
    },
    {
      id: 'item_conflict',
      idempotencyKey: 'k2',
      actionType: 'lesson_draft_save',
      endpoint: '/api/v1/academy/draft',
      method: 'PUT',
      payload: {},
      createdAt: '2026-11-29T00:01:00Z',
      attempts: 0,
    },
    {
      id: 'item_retry',
      idempotencyKey: 'k3',
      actionType: 'human_bridge_log',
      endpoint: '/api/v1/human-bridge/logs',
      method: 'POST',
      payload: {},
      createdAt: '2026-11-29T00:02:00Z',
      attempts: OFFLINE_SYNC_MAX_ATTEMPTS - 2,
    },
  ];

  const result = await flushOfflineSyncQueue(queue, async (item) => {
    if (item.id === 'item_ok') return { status: 200, ok: true };
    if (item.id === 'item_conflict') return { status: 409, ok: false };
    return { status: 503, ok: false, error: 'Temporarily unavailable' };
  });

  assert.equal(result.syncedCount, 1);
  assert.equal(result.conflictResolvedCount, 1);
  assert.equal(result.failedCount, 1);
  assert.equal(result.remainingQueue.length, 1);
  assert.equal(result.remainingQueue[0].id, 'item_retry');
  assert.equal(result.remainingQueue[0].attempts, OFFLINE_SYNC_MAX_ATTEMPTS - 1);
});
