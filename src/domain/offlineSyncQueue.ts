/**
 * Pure PWA Offline Sync Queue Engine (PRD v9.0 Part 20)
 * - Queues safe idempotent learning actions while offline without ever pretending
 *   a server-dependent action already succeeded on the backend.
 * - Supports deduplication by idempotencyKey, conflict handling (409 -> drop/resolved),
 *   bounded retries, and complete user-scoped purge on logout.
 */

export type OfflineSyncActionType =
  | 'vocabulary_review'
  | 'lesson_draft_save'
  | 'human_bridge_log';

export interface OfflineSyncItem {
  id: string;
  idempotencyKey: string;
  actionType: OfflineSyncActionType;
  endpoint: string;
  method: 'POST' | 'PUT';
  payload: Record<string, unknown>;
  createdAt: string;
  attempts: number;
  lastError?: string;
}

export interface OfflineFlushResult {
  syncedCount: number;
  conflictResolvedCount: number;
  failedCount: number;
  remainingQueue: OfflineSyncItem[];
}

export const OFFLINE_SYNC_MAX_ITEMS = 50;
export const OFFLINE_SYNC_MAX_ATTEMPTS = 5;

export function enqueueOfflineSyncItem(
  queue: OfflineSyncItem[],
  incoming: Omit<OfflineSyncItem, 'attempts'>
): OfflineSyncItem[] {
  const deduped = queue.filter((item) => item.idempotencyKey !== incoming.idempotencyKey);
  const next: OfflineSyncItem[] = [
    ...deduped,
    {
      ...incoming,
      attempts: 0,
    },
  ];
  return next.slice(-OFFLINE_SYNC_MAX_ITEMS);
}

export async function flushOfflineSyncQueue(
  queue: OfflineSyncItem[],
  sender: (item: OfflineSyncItem) => Promise<{ status: number; ok: boolean; error?: string }>
): Promise<OfflineFlushResult> {
  if (queue.length === 0) {
    return {
      syncedCount: 0,
      conflictResolvedCount: 0,
      failedCount: 0,
      remainingQueue: [],
    };
  }

  let syncedCount = 0;
  let conflictResolvedCount = 0;
  let failedCount = 0;
  const remainingQueue: OfflineSyncItem[] = [];

  for (const item of queue) {
    try {
      const res = await sender(item);
      if (res.ok) {
        syncedCount += 1;
        continue;
      }
      // 409 Conflict on an idempotent key means server already recorded it cleanly
      if (res.status === 409) {
        conflictResolvedCount += 1;
        continue;
      }
      // 400/401/403 non-retryable client auth/validation errors drop after recording failure
      if (res.status >= 400 && res.status < 500) {
        failedCount += 1;
        continue;
      }
      const nextAttempts = item.attempts + 1;
      failedCount += 1;
      if (nextAttempts < OFFLINE_SYNC_MAX_ATTEMPTS) {
        remainingQueue.push({
          ...item,
          attempts: nextAttempts,
          lastError: res.error ?? `HTTP ${res.status}`,
        });
      }
    } catch (err) {
      const nextAttempts = item.attempts + 1;
      failedCount += 1;
      if (nextAttempts < OFFLINE_SYNC_MAX_ATTEMPTS) {
        remainingQueue.push({
          ...item,
          attempts: nextAttempts,
          lastError: err instanceof Error ? err.message : 'Network unavailable',
        });
      }
    }
  }

  return {
    syncedCount,
    conflictResolvedCount,
    failedCount,
    remainingQueue,
  };
}

export function getOfflineQueueStorageKey(userId: string): string {
  return `linguaverse_offline_sync_v1:${userId}`;
}

export function readStoredOfflineQueue(userId: string): OfflineSyncItem[] {
  if (typeof window === 'undefined' || !userId) return [];
  try {
    const raw = window.localStorage.getItem(getOfflineQueueStorageKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as OfflineSyncItem[]) : [];
  } catch {
    return [];
  }
}

export function clearStoredOfflineQueue(userId?: string): void {
  if (typeof window === 'undefined') return;
  try {
    if (userId) {
      window.localStorage.removeItem(getOfflineQueueStorageKey(userId));
      return;
    }
    const keys: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (k && k.startsWith('linguaverse_offline_sync_v1:')) {
        keys.push(k);
      }
    }
    for (const k of keys) window.localStorage.removeItem(k);
  } catch {
    // Ignore storage access restrictions
  }
}
