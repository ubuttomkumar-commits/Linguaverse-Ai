import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import workerApp from './index.ts';
import { signSessionJwt } from './services/crypto.ts';
import {
  getGeminiCircuitBreakerSnapshot,
  recordPrimaryCircuitFailure,
  resetGeminiCircuitBreaker,
} from './services/gemini.ts';
import { resetEdgeCacheMetrics } from './routes/prd90Routes.ts';
import { generateTotpCode } from '../src/domain/productionShieldEngine.ts';
import type { WorkerEnv } from './types.ts';

const TEST_JWT_SECRET = 'shield-20-point-worker-test-secret-minimum-32-chars-ok!';

function createShieldTestEnv() {
  const kvStore = new Map<string, string>();
  const settingsStore = new Map<string, string>();
  const auditRows: Array<{ summaryEn: string; summaryBn: string; metadataJson: string | null }> = [];
  const customGames = new Map<string, Record<string, unknown>>();

  const users: Record<string, { id: string; email: string; role: string; name: string }> = {
    usr_admin: { id: 'usr_admin', email: 'admin@linguaverse.ai', role: 'super_admin', name: 'Ops Admin' },
    usr_learner: { id: 'usr_learner', email: 'learner@linguaverse.ai', role: 'learner', name: 'Rafi Learner' },
  };

  const mockDb = {
    prepare(sql: string) {
      let args: unknown[] = [];
      const stmt = {
        bind(...bound: unknown[]) {
          args = bound;
          return stmt;
        },
        async first<T>() {
          if (sql.includes('FROM sessions')) {
            return {
              id: String(args[0] || 'ses_1'),
              revoked_at: null,
              expires_at: new Date(Date.now() + 3600_000).toISOString(),
            } as T;
          }
          if (sql.includes('FROM users WHERE id = ?')) {
            const u = users[String(args[0])] ?? users.usr_learner;
            return {
              id: u.id,
              name: u.name,
              email: u.email,
              plan: 'pro',
              role: u.role,
              email_verified: 1,
              account_status: 'active',
              created_at: new Date().toISOString(),
            } as T;
          }
          if (sql.includes('SELECT value_json FROM system_settings WHERE key = ?')) {
            const val = settingsStore.get(String(args[0]));
            return (val ? { value_json: val } : null) as T;
          }
          if (sql.includes('SELECT COUNT(*) AS cnt')) {
            return { cnt: 12 } as T;
          }
          return null as T;
        },
        async all<T>() {
          if (sql.includes('FROM learning_games')) {
            return { results: Array.from(customGames.values()) as T[] };
          }
          return { results: [] as T[] };
        },
        async run() {
          if (sql.includes('INSERT INTO system_settings')) {
            settingsStore.set(String(args[0]), String(args[1]));
          } else if (sql.includes('INSERT INTO audit_logs')) {
            auditRows.push({
              summaryEn: String(args[8] ?? ''),
              summaryBn: String(args[9] ?? ''),
              metadataJson: args[10] ? String(args[10]) : null,
            });
          } else if (sql.includes('INSERT INTO learning_games')) {
            customGames.set(String(args[0]), {
              id: String(args[0]),
              title_en: String(args[1] ?? ''),
            });
          }
          return { success: true };
        },
      };
      return stmt;
    },
    async batch() {
      return [];
    },
  };

  const mockKv = {
    async get(key: string) {
      return kvStore.get(key) ?? null;
    },
    async put(key: string, value: string) {
      kvStore.set(key, value);
    },
    async delete(key: string) {
      kvStore.delete(key);
    },
  };

  const env: WorkerEnv = {
    DB: mockDb as unknown as WorkerEnv['DB'],
    LINGUAVERSE_KV: mockKv as unknown as WorkerEnv['LINGUAVERSE_KV'],
    RATE_LIMIT_KV: mockKv as unknown as WorkerEnv['RATE_LIMIT_KV'],
    APP_ENV: 'production',
    CORS_ALLOWED_ORIGIN: 'https://linguaverse-web-1s7.pages.dev,https://linguaverse-admin.pages.dev',
    JWT_SIGNING_SECRET: TEST_JWT_SECRET,
    GEMINI_FALLBACK_MODEL: 'gemini-3.1-flash-lite',
  };

  return { env, kvStore, auditRows };
}

async function issueToken(userId: 'usr_admin' | 'usr_learner', role: 'super_admin' | 'learner') {
  return signSessionJwt(
    {
      sub: userId,
      sid: `ses_${userId}`,
      role,
      email: userId === 'usr_admin' ? 'admin@linguaverse.ai' : 'learner@linguaverse.ai',
      iat: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + 3600,
    },
    TEST_JWT_SECRET
  );
}

describe('Worker 20-Point Security Shield & Million-User Edge Caching Integration', () => {
  beforeEach(() => {
    resetEdgeCacheMetrics();
    resetGeminiCircuitBreaker();
  });

  it('enforces strict API CSP header, KV edge caching (MISS -> HIT), private no-store, and instant admin invalidation', async () => {
    const { env, kvStore } = createShieldTestEnv();
    const adminToken = await issueToken('usr_admin', 'super_admin');
    const learnerToken = await issueToken('usr_learner', 'learner');

    // 1. Public live-showcase: MISS -> HIT with public Cache-Control & strict CSP
    const res1 = await workerApp.request('https://api.linguaverse.ai/api/v1/public/live-showcase', {}, env);
    assert.equal(res1.status, 200);
    assert.equal(res1.headers.get('X-LV-Edge-Cache'), 'MISS');
    assert.ok(res1.headers.get('Cache-Control')?.includes('s-maxage=60'));
    assert.ok(res1.headers.get('Content-Security-Policy')?.includes("default-src 'none'"));

    const res2 = await workerApp.request('https://api.linguaverse.ai/api/v1/public/live-showcase', {}, env);
    assert.equal(res2.status, 200);
    assert.equal(res2.headers.get('X-LV-Edge-Cache'), 'HIT');

    // 2. Public /api/v1/games caches in KV; authenticated learner request bypasses cache with no-store
    const pubGames1 = await workerApp.request('https://api.linguaverse.ai/api/v1/games', {}, env);
    assert.equal(pubGames1.headers.get('X-LV-Edge-Cache'), 'MISS');
    const pubGames2 = await workerApp.request('https://api.linguaverse.ai/api/v1/games', {}, env);
    assert.equal(pubGames2.headers.get('X-LV-Edge-Cache'), 'HIT');

    const authGames = await workerApp.request(
      'https://api.linguaverse.ai/api/v1/games',
      { headers: { Authorization: `Bearer ${learnerToken}` } },
      env
    );
    assert.equal(authGames.status, 200);
    assert.equal(authGames.headers.get('X-LV-Edge-Cache'), 'BYPASS-AUTH');
    assert.ok(authGames.headers.get('Cache-Control')?.includes('no-store'));

    // 3. Public /api/v1/world caches in KV
    const world1 = await workerApp.request('https://api.linguaverse.ai/api/v1/world', {}, env);
    assert.equal(world1.status, 200);
    assert.equal(world1.headers.get('X-LV-Edge-Cache'), 'MISS');
    const world2 = await workerApp.request('https://api.linguaverse.ai/api/v1/world', {}, env);
    assert.equal(world2.headers.get('X-LV-Edge-Cache'), 'HIT');

    // 4. Admin mutation (Daily Drop publish) instantly invalidates public KV caches
    assert.ok(kvStore.has('public_cache:live_showcase_v1'));
    const dropRes = await workerApp.request(
      'https://api.linguaverse.ai/api/v1/admin/content-pipeline/generate-daily',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${adminToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ targetLanguage: 'en', cefrLevel: 'B1' }),
      },
      env
    );
    assert.equal(dropRes.status, 201);
    assert.equal(kvStore.has('public_cache:live_showcase_v1'), false);
    assert.equal(kvStore.has('public_cache:games_catalog_v1'), false);

    // Next public read is a fresh MISS
    const res3 = await workerApp.request('https://api.linguaverse.ai/api/v1/public/live-showcase', {}, env);
    assert.equal(res3.headers.get('X-LV-Edge-Cache'), 'MISS');
  });

  it('protects security-shield telemetry with RBAC and runs full Admin TOTP MFA enrollment, verification, and disable', async () => {
    const { env } = createShieldTestEnv();
    const adminToken = await issueToken('usr_admin', 'super_admin');
    const learnerToken = await issueToken('usr_learner', 'learner');

    // Learner gets 403 Forbidden
    const learnerRes = await workerApp.request(
      'https://api.linguaverse.ai/api/v1/admin/security-shield/status',
      { headers: { Authorization: `Bearer ${learnerToken}` } },
      env
    );
    assert.equal(learnerRes.status, 403);

    // Admin gets 19/20 HARDENED before MFA enrollment
    const beforeRes = await workerApp.request(
      'https://api.linguaverse.ai/api/v1/admin/security-shield/status',
      { headers: { Authorization: `Bearer ${adminToken}` } },
      env
    );
    assert.equal(beforeRes.status, 200);
    const beforeBody = (await beforeRes.json()) as {
      report: { overallScore: number; grade: string; adminMfa: { enrolled: boolean } };
    };
    assert.equal(beforeBody.report.overallScore, 19);
    assert.equal(beforeBody.report.grade, 'HARDENED');
    assert.equal(beforeBody.report.adminMfa.enrolled, false);

    // Start MFA setup
    const setupRes = await workerApp.request(
      'https://api.linguaverse.ai/api/v1/admin/mfa/setup',
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      },
      env
    );
    assert.equal(setupRes.status, 200);
    const setupBody = (await setupRes.json()) as {
      secretBase32: string;
      otpauthUri: string;
      recoveryCodes: string[];
    };
    assert.ok(setupBody.secretBase32.length >= 32);
    assert.equal(setupBody.recoveryCodes.length, 6);

    // Wrong 6-digit code -> 400
    const badVerify = await workerApp.request(
      'https://api.linguaverse.ai/api/v1/admin/mfa/verify',
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: '000001' }),
      },
      env
    );
    assert.equal(badVerify.status, 400);

    // Valid RFC 6238 code -> 200 and 20/20 SHIELDED
    const liveTotp = await generateTotpCode(setupBody.secretBase32);
    const goodVerify = await workerApp.request(
      'https://api.linguaverse.ai/api/v1/admin/mfa/verify',
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: liveTotp }),
      },
      env
    );
    assert.equal(goodVerify.status, 200);

    const afterRes = await workerApp.request(
      'https://api.linguaverse.ai/api/v1/admin/security-shield/status',
      { headers: { Authorization: `Bearer ${adminToken}` } },
      env
    );
    const afterBody = (await afterRes.json()) as {
      report: { overallScore: number; grade: string; adminMfa: { enrolled: boolean } };
    };
    assert.equal(afterBody.report.overallScore, 20);
    assert.equal(afterBody.report.grade, 'SHIELDED');
    assert.equal(afterBody.report.adminMfa.enrolled, true);

    // Disable MFA using one of the recovery codes
    const disableRes = await workerApp.request(
      'https://api.linguaverse.ai/api/v1/admin/mfa/disable',
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: setupBody.recoveryCodes[0] }),
      },
      env
    );
    assert.equal(disableRes.status, 200);
    const disableBody = (await disableRes.json()) as { mfa: { enrolled: boolean } };
    assert.equal(disableBody.mfa.enrolled, false);
  });

  it('tracks Gemini AI circuit breaker state transitions and redacts secrets in D1 audit logs', async () => {
    const { env, auditRows } = createShieldTestEnv();
    const adminToken = await issueToken('usr_admin', 'super_admin');

    // Circuit breaker opens after 3 consecutive failures
    assert.equal(getGeminiCircuitBreakerSnapshot().state, 'closed');
    recordPrimaryCircuitFailure();
    recordPrimaryCircuitFailure();
    assert.equal(getGeminiCircuitBreakerSnapshot().state, 'closed');
    recordPrimaryCircuitFailure();
    assert.equal(getGeminiCircuitBreakerSnapshot().state, 'open');

    // Audit log redaction test: create prompt with synthetic secret-like string in version/notes
    const promptRes = await workerApp.request(
      'https://api.linguaverse.ai/api/v1/admin/enterprise/prompts',
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          promptKey: 'speaking_evaluate',
          version: 'v9-cfat_SyntheticSecretValue123456789',
          systemPrompt: 'Evaluate spoken clarity strictly without leaking secrets.',
          modelTarget: 'gemini-3.1-flash-lite',
        }),
      },
      env
    );
    assert.equal(promptRes.status, 201);
    assert.ok(auditRows.length >= 1);
    const lastAudit = auditRows[auditRows.length - 1];
    assert.equal(lastAudit.summaryEn.includes('cfat_SyntheticSecretValue123456789'), false);
    assert.ok(lastAudit.summaryEn.includes('[REDACTED_API_KEY]'));
  });
});
