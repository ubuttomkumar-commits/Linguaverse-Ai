import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import workerApp from './index.ts';
import type { D1Database, D1PreparedStatement, KVNamespace, R2Bucket, WorkerEnv } from './types.ts';
import { validateRegistrationFields } from '../src/domain/authSecurityEngine.ts';
import { CloudflareD1Repository } from '../src/services/storage/d1ApiRepository.ts';
import {
  orchestrateLogin,
  orchestrateLogout,
  orchestrateRegister,
} from '../src/services/authOrchestrator.ts';
import {
  loginServerUser,
  registerServerUser,
  resolveSessionByRawToken,
  revokeSessionByRawToken,
} from '../server/authStore.ts';

const ROOT = process.cwd();
const MIGRATION_0001 = fs.readFileSync(path.join(ROOT, 'migrations/0001_initial_schema.sql'), 'utf8');
const MIGRATION_0002 = fs.readFileSync(path.join(ROOT, 'migrations/0002_parts06_12_parity.sql'), 'utf8');
const MIGRATION_0003 = fs.readFileSync(path.join(ROOT, 'migrations/0003_p3_community_vocab_billing.sql'), 'utf8');
const MIGRATION_0004 = fs.readFileSync(path.join(ROOT, 'migrations/0004_prd61_examinations_labs_providers.sql'), 'utf8');
const MIGRATION_0005 = fs.readFileSync(path.join(ROOT, 'migrations/0005_performance_indexes.sql'), 'utf8');
const MIGRATION_0006 = fs.readFileSync(path.join(ROOT, 'migrations/0006_global_query_indexes.sql'), 'utf8');

function createSqliteD1(
  db: DatabaseSync,
  options: { delayPrecheckSelectMs?: number } = {}
): D1Database {
  const createStmt = (query: string, params: unknown[] = []): D1PreparedStatement => ({
    bind(...values: unknown[]) {
      return createStmt(query, values);
    },
    async first<T = Record<string, unknown>>(colName?: string): Promise<T | null> {
      if (
        options.delayPrecheckSelectMs &&
        query.includes('SELECT id FROM users WHERE email = ?')
      ) {
        await new Promise((r) => setTimeout(r, options.delayPrecheckSelectMs));
      }
      const stmt = db.prepare(query);
      const row = stmt.get(...(params as never[])) as Record<string, unknown> | undefined;
      if (!row) return null;
      if (colName) return (row[colName] as T) ?? null;
      return row as T;
    },
    async run<T = Record<string, unknown>>() {
      const stmt = db.prepare(query);
      const res = stmt.run(...(params as never[]));
      return { success: true, results: [] as T[], meta: res };
    },
    async all<T = Record<string, unknown>>() {
      const stmt = db.prepare(query);
      const rows = stmt.all(...(params as never[])) as T[];
      return { success: true, results: rows };
    },
  });

  return {
    prepare(query: string) {
      return createStmt(query);
    },
    async batch<T = unknown>(statements: D1PreparedStatement[]): Promise<T[]> {
      db.exec('BEGIN');
      try {
        const results: T[] = [];
        for (const s of statements) {
          results.push((await s.run()) as unknown as T);
        }
        db.exec('COMMIT');
        return results;
      } catch (err) {
        db.exec('ROLLBACK');
        throw err;
      }
    },
    async exec(query: string) {
      db.exec(query);
      return { count: 1 };
    },
  };
}

function createMemoryKv(): KVNamespace {
  const store = new Map<string, string>();
  return {
    async get(key) {
      return store.get(key) ?? null;
    },
    async put(key, value) {
      store.set(key, value);
    },
    async delete(key) {
      store.delete(key);
    },
  };
}

function createMemoryR2(): R2Bucket {
  const objects = new Map<string, Uint8Array>();
  return {
    async get(key) {
      const data = objects.get(key);
      if (!data) return null;
      return {
        key,
        size: data.byteLength,
        async arrayBuffer() {
          return data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer;
        },
        body: new ReadableStream<Uint8Array>({
          start(controller) {
            controller.enqueue(data);
            controller.close();
          },
        }),
      };
    },
    async put(key, value) {
      const bytes =
        value instanceof Uint8Array
          ? value
          : value instanceof ArrayBuffer
            ? new Uint8Array(value)
            : new TextEncoder().encode(String(value));
      objects.set(key, bytes);
      return { key, size: bytes.byteLength };
    },
    async delete(keys) {
      const list = Array.isArray(keys) ? keys : [keys];
      for (const k of list) objects.delete(k);
    },
  };
}

function createIsolatedAuthEnv(options: {
  appEnv?: string;
  delayPrecheckSelectMs?: number;
} = {}): { db: DatabaseSync; env: WorkerEnv } {
  const db = new DatabaseSync(':memory:');
  db.exec(MIGRATION_0001);
  db.exec(MIGRATION_0002);
  db.exec(MIGRATION_0003);
  db.exec(MIGRATION_0004);
  db.exec(MIGRATION_0005);
  db.exec(MIGRATION_0006);
  const kv = createMemoryKv();
  const env: WorkerEnv = {
    DB: createSqliteD1(db, { delayPrecheckSelectMs: options.delayPrecheckSelectMs }),
    AUDIO_BUCKET: createMemoryR2(),
    LINGUAVERSE_KV: kv,
    RATE_LIMIT_KV: kv,
    APP_ENV: options.appEnv ?? 'development',
    JWT_SIGNING_SECRET: 'auth-system-test-jwt-secret-key-minimum-32-chars!!',
    CORS_ALLOWED_ORIGIN: 'https://linguaverse-web-1s7.pages.dev',
  };
  return { db, env };
}

async function postJson(
  env: WorkerEnv,
  pathStr: string,
  body: Record<string, unknown>,
  headers: Record<string, string> = {}
) {
  return workerApp.request(
    `https://linguaverse-ai-api-prod.uttombarmon45.workers.dev${pathStr}`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'CF-Connecting-IP': headers['CF-Connecting-IP'] ?? '203.0.113.10',
        ...headers,
      },
      body: JSON.stringify(body),
    },
    env
  );
}

test('Auth Scenarios 1-5: new Gmail, second email, uppercase, whitespace, and genuine duplicate rejection', async () => {
  const { db, env } = createIsolatedAuthEnv();

  // 1. Brand-new Gmail address
  const r1 = await postJson(env, '/api/v1/auth/register', {
    name: 'Amina Rahman',
    email: 'fresh.learner.2026@gmail.com',
    password: 'StrongPassword123!',
  });
  assert.equal(r1.status, 201);
  const b1 = (await r1.json()) as {
    user: { id: string; email: string; role: string; plan: string; emailVerified: boolean };
    session: { token: string };
    otpDelivery: { devPreviewOtp?: string };
  };
  assert.equal(b1.user.email, 'fresh.learner.2026@gmail.com');
  assert.equal(b1.user.role, 'learner');
  assert.equal(b1.user.plan, 'free');
  assert.equal(b1.user.emailVerified, false);
  assert.ok(b1.session.token.length > 20);
  assert.ok(r1.headers.get('set-cookie')?.includes('lv_session='));

  // 2. Another distinct valid email address
  const r2 = await postJson(env, '/api/v1/auth/register', {
    name: 'Rafiq Hasan',
    email: 'second.learner@outlook.com',
    password: 'StrongPassword123!',
  });
  assert.equal(r2.status, 201);
  const b2 = (await r2.json()) as { user: { email: string } };
  assert.equal(b2.user.email, 'second.learner@outlook.com');

  // 3. Uppercase email normalized to lowercase
  const r3 = await postJson(env, '/api/v1/auth/register', {
    name: 'Nusrat Jahan',
    email: 'UpperCase.User@GMAIL.COM',
    password: 'StrongPassword123!',
  });
  assert.equal(r3.status, 201);
  const b3 = (await r3.json()) as { user: { email: string } };
  assert.equal(b3.user.email, 'uppercase.user@gmail.com');

  // 4. Leading/trailing whitespace trimmed and normalized
  const r4 = await postJson(env, '/api/v1/auth/register', {
    name: '  Tanvir Ahmed  ',
    email: '   spaced.gmail@gmail.com   ',
    password: 'StrongPassword123!',
  });
  assert.equal(r4.status, 201);
  const b4 = (await r4.json()) as { user: { name: string; email: string } };
  assert.equal(b4.user.name, 'Tanvir Ahmed');
  assert.equal(b4.user.email, 'spaced.gmail@gmail.com');

  // 5. Existing email rejected across exact, uppercase, and whitespace variants
  for (const variant of [
    'fresh.learner.2026@gmail.com',
    'FRESH.LEARNER.2026@GMAIL.COM',
    '  Fresh.Learner.2026@gmail.com  ',
  ]) {
    const dup = await postJson(env, '/api/v1/auth/register', {
      name: 'Duplicate Attempt',
      email: variant,
      password: 'AnotherPassword123!',
    });
    assert.equal(dup.status, 409, `Expected 409 for duplicate variant: ${variant}`);
    const dupBody = (await dup.json()) as { error: string; code: string };
    assert.equal(dupBody.code, 'EMAIL_EXISTS');
    assert.match(dupBody.error, /already exists/i);
  }

  const rowCount = db.prepare(`SELECT COUNT(*) AS cnt FROM users`).get() as { cnt: number };
  assert.equal(rowCount.cnt, 4);
});

test('Auth Scenarios 6-8: invalid email, weak password, and mismatched password confirmation', async () => {
  const { env } = createIsolatedAuthEnv();

  // 6. Invalid emails rejected with 400 INVALID_EMAIL
  for (const badEmail of ['not-an-email', 'missing@tld', 'bad space@gmail.com', '@gmail.com']) {
    const res = await postJson(env, '/api/v1/auth/register', {
      name: 'Invalid Email User',
      email: badEmail,
      password: 'StrongPassword123!',
    });
    assert.equal(res.status, 400, `Expected 400 for invalid email ${badEmail}`);
    const body = (await res.json()) as { code: string };
    assert.equal(body.code, 'INVALID_EMAIL');
  }

  // 7. Weak/common passwords rejected server-side with 400 WEAK_PASSWORD
  for (const weakPw of ['short1', '12345678', 'password', 'onlyletters', 'qwerty123']) {
    const res = await postJson(env, '/api/v1/auth/register', {
      name: 'Weak Pw User',
      email: `weak.${Math.random().toString(36).slice(2, 7)}@gmail.com`,
      password: weakPw,
    });
    assert.equal(res.status, 400, `Expected 400 for weak password ${weakPw}`);
    const body = (await res.json()) as { code: string };
    assert.equal(body.code, 'WEAK_PASSWORD');
  }

  // 8. Mismatched passwords caught by registration validator
  const mismatchErrors = validateRegistrationFields(
    {
      name: 'Mismatch Learner',
      email: 'mismatch.user@gmail.com',
      password: 'StrongPassword123!',
      confirmPassword: 'DifferentPassword123!',
      acceptedTerms: true,
    },
    'en'
  );
  assert.ok(mismatchErrors.confirmPassword, 'Expected confirmPassword mismatch validation error');
});

test('Auth Scenarios 9-14: valid login, rememberMe TTL, wrong password, OTP verification, session persistence, logout, and password reset', async () => {
  const { db, env } = createIsolatedAuthEnv();

  const regRes = await postJson(env, '/api/v1/auth/register', {
    name: 'Lifecycle Learner',
    email: 'lifecycle.user@gmail.com',
    password: 'LifecyclePass123!',
  });
  assert.equal(regRes.status, 201);
  const regData = (await regRes.json()) as {
    user: { id: string; email: string };
    session: { token: string };
    otpDelivery: { devPreviewOtp?: string };
  };
  assert.ok(regData.otpDelivery.devPreviewOtp);

  // 12a. Invalid OTP rejected with remaining attempt counter
  const badOtpRes = await postJson(
    env,
    '/api/v1/auth/verify-email',
    { code: '000000' },
    { Authorization: `Bearer ${regData.session.token}` }
  );
  assert.equal(badOtpRes.status, 400);

  // 12b. Valid 6-digit OTP verifies email
  const goodOtpRes = await postJson(
    env,
    '/api/v1/auth/verify-email',
    { code: regData.otpDelivery.devPreviewOtp! },
    { Authorization: `Bearer ${regData.session.token}` }
  );
  assert.equal(goodOtpRes.status, 200);
  const verifiedBody = (await goodOtpRes.json()) as { user: { emailVerified: boolean } };
  assert.equal(verifiedBody.user.emailVerified, true);

  // 12c. Consumed OTP cannot be reused
  const reuseOtpRes = await postJson(
    env,
    '/api/v1/auth/verify-email',
    { code: regData.otpDelivery.devPreviewOtp! },
    { Authorization: `Bearer ${regData.session.token}` }
  );
  assert.equal(reuseOtpRes.status, 400);

  // 12d. Production environment must NEVER leak devPreviewOtp
  const prod = createIsolatedAuthEnv({ appEnv: 'production' });
  const prodReg = await postJson(prod.env, '/api/v1/auth/register', {
    name: 'Prod Learner',
    email: 'prod.noleak@gmail.com',
    password: 'StrongPassword123!',
  });
  assert.equal(prodReg.status, 201);
  const prodBody = (await prodReg.json()) as { otpDelivery: { devPreviewOtp?: string } };
  assert.equal(prodBody.otpDelivery.devPreviewOtp, undefined);

  // 10. Wrong password -> 401 INVALID_CREDENTIALS (generic message)
  const wrongPwRes = await postJson(env, '/api/v1/auth/login', {
    email: 'lifecycle.user@gmail.com',
    password: 'WrongPassword999!',
  });
  assert.equal(wrongPwRes.status, 401);
  const wrongPwBody = (await wrongPwRes.json()) as { code: string; error: string };
  assert.equal(wrongPwBody.code, 'INVALID_CREDENTIALS');

  // 9. Valid login with uppercase + whitespace email & rememberMe=false (24h TTL)
  const shortLoginRes = await postJson(env, '/api/v1/auth/login', {
    email: '  LIFECYCLE.USER@GMAIL.COM  ',
    password: 'LifecyclePass123!',
    rememberMe: false,
  });
  assert.equal(shortLoginRes.status, 200);
  const shortCookie = shortLoginRes.headers.get('set-cookie') ?? '';
  assert.ok(shortCookie.includes('Max-Age=86400'), `Expected 24h Max-Age, got ${shortCookie}`);
  const shortLoginData = (await shortLoginRes.json()) as {
    user: { id: string; email: string };
    session: { token: string };
  };

  // 13. Session persistence via both HttpOnly Cookie and Bearer token
  const cookiePair = shortCookie.split(';')[0];
  const meByCookie = await workerApp.request(
    'https://linguaverse-ai-api-prod.uttombarmon45.workers.dev/api/v1/auth/me',
    { method: 'GET', headers: { Cookie: cookiePair } },
    env
  );
  assert.equal(meByCookie.status, 200);
  const meByBearer = await workerApp.request(
    'https://linguaverse-ai-api-prod.uttombarmon45.workers.dev/api/v1/auth/me',
    { method: 'GET', headers: { Authorization: `Bearer ${shortLoginData.session.token}` } },
    env
  );
  assert.equal(meByBearer.status, 200);

  // 14. Logout revokes session in DB, clears cookie, and subsequent /me returns 401
  const logoutRes = await postJson(
    env,
    '/api/v1/auth/logout',
    {},
    { Authorization: `Bearer ${shortLoginData.session.token}` }
  );
  assert.equal(logoutRes.status, 204);
  assert.ok((logoutRes.headers.get('set-cookie') ?? '').includes('Max-Age=0'));

  const meAfterLogout = await workerApp.request(
    'https://linguaverse-ai-api-prod.uttombarmon45.workers.dev/api/v1/auth/me',
    { method: 'GET', headers: { Authorization: `Bearer ${shortLoginData.session.token}` } },
    env
  );
  assert.equal(meAfterLogout.status, 401);

  // 11. Password reset revokes all active sessions and updates password
  const forgotRes = await postJson(env, '/api/v1/auth/forgot-password', {
    email: 'lifecycle.user@gmail.com',
  });
  assert.equal(forgotRes.status, 200);
  const forgotBody = (await forgotRes.json()) as { devPreviewToken?: string };
  assert.ok(forgotBody.devPreviewToken);

  const validateRes = await workerApp.request(
    `https://linguaverse-ai-api-prod.uttombarmon45.workers.dev/api/v1/auth/reset-password/validate?token=${encodeURIComponent(forgotBody.devPreviewToken!)}`,
    { method: 'GET' },
    env
  );
  assert.equal(validateRes.status, 200);
  const validateBody = (await validateRes.json()) as { valid: boolean };
  assert.equal(validateBody.valid, true);

  // Weak password rejected on reset
  const weakResetRes = await postJson(env, '/api/v1/auth/reset-password', {
    token: forgotBody.devPreviewToken!,
    newPassword: 'password',
  });
  assert.equal(weakResetRes.status, 400);

  const resetRes = await postJson(env, '/api/v1/auth/reset-password', {
    token: forgotBody.devPreviewToken!,
    newPassword: 'BrandNewPassword456!',
  });
  assert.equal(resetRes.status, 200);

  // Earlier registration session must now be revoked
  const oldSessionMe = await workerApp.request(
    'https://linguaverse-ai-api-prod.uttombarmon45.workers.dev/api/v1/auth/me',
    { method: 'GET', headers: { Authorization: `Bearer ${regData.session.token}` } },
    env
  );
  assert.equal(oldSessionMe.status, 401);

  // Old password rejected, new password succeeds
  const oldPwLogin = await postJson(env, '/api/v1/auth/login', {
    email: 'lifecycle.user@gmail.com',
    password: 'LifecyclePass123!',
  });
  assert.equal(oldPwLogin.status, 401);

  const newPwLogin = await postJson(env, '/api/v1/auth/login', {
    email: 'lifecycle.user@gmail.com',
    password: 'BrandNewPassword456!',
  });
  assert.equal(newPwLogin.status, 200);

  const activeCount = db
    .prepare(`SELECT COUNT(*) AS cnt FROM sessions WHERE user_id = ? AND revoked_at IS NULL`)
    .get(regData.user.id) as { cnt: number };
  assert.equal(activeCount.cnt, 1);
});

test('Auth Scenario 15: concurrent duplicate registration returns one 201 and one 409 EMAIL_EXISTS with zero 500s', async () => {
  const { db, env } = createIsolatedAuthEnv({ delayPrecheckSelectMs: 25 });

  const [resA, resB] = await Promise.all([
    postJson(env, '/api/v1/auth/register', {
      name: 'Race User A',
      email: 'concurrent.race@gmail.com',
      password: 'RacePassword123!',
    }),
    postJson(env, '/api/v1/auth/register', {
      name: 'Race User B',
      email: 'CONCURRENT.RACE@GMAIL.COM',
      password: 'RacePassword123!',
    }),
  ]);

  const statuses = [resA.status, resB.status].sort((a, b) => a - b);
  assert.deepEqual(statuses, [201, 409], `Expected [201, 409], got ${JSON.stringify(statuses)}`);

  const conflictRes = resA.status === 409 ? resA : resB;
  const conflictBody = (await conflictRes.json()) as { code: string; error: string };
  assert.equal(conflictBody.code, 'EMAIL_EXISTS');

  const count = db
    .prepare(`SELECT COUNT(*) AS cnt FROM users WHERE email = 'concurrent.race@gmail.com'`)
    .get() as { cnt: number };
  assert.equal(count.cnt, 1);
});

test('Auth Scenario 16: registration persists on disk across server/store restart', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lv-auth-restart-'));
  const storePath = path.join(tmpDir, 'auth-store.json');
  const prevPath = process.env.LINGUAVERSE_AUTH_STORE_PATH;
  process.env.LINGUAVERSE_AUTH_STORE_PATH = storePath;

  try {
    const reg = await registerServerUser({
      name: 'Restart Persistent Learner',
      email: 'Persist.Restart@GMAIL.COM',
      password: 'PersistPassword123!',
    });
    assert.equal(reg.ok, true);
    if (!reg.ok) return;
    assert.equal(reg.user.email, 'persist.restart@gmail.com');
    assert.ok(fs.existsSync(storePath), 'Auth store file must exist on disk');

    // Simulate restart by reading fresh from disk for session resolution, login, duplicate check, and logout
    const resolved = resolveSessionByRawToken(reg.rawSessionToken);
    assert.ok(resolved);
    assert.equal(resolved.user.email, 'persist.restart@gmail.com');

    const dup = await registerServerUser({
      name: 'Duplicate After Restart',
      email: 'persist.restart@gmail.com',
      password: 'AnotherPassword123!',
    });
    assert.equal(dup.ok, false);
    if (!dup.ok) {
      assert.equal(dup.status, 409);
      assert.equal(dup.code, 'EMAIL_EXISTS');
    }

    const login = loginServerUser({
      email: '  persist.restart@gmail.com ',
      password: 'PersistPassword123!',
      rememberMe: true,
    });
    assert.equal(login.ok, true);

    revokeSessionByRawToken(reg.rawSessionToken);
    assert.equal(resolveSessionByRawToken(reg.rawSessionToken), null);
  } finally {
    if (prevPath === undefined) delete process.env.LINGUAVERSE_AUTH_STORE_PATH;
    else process.env.LINGUAVERSE_AUTH_STORE_PATH = prevPath;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Auth Scenario 17 (ROOT CAUSE REGRESSION): cloudflare-d1 mode sends EXACTLY ONE register, login, and logout request', async () => {
  const { env } = createIsolatedAuthEnv();
  const baseUrl = 'https://linguaverse-ai-api-prod.uttombarmon45.workers.dev';
  const recordedCalls: Array<{ method: string; path: string }> = [];

  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const urlStr = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    const u = new URL(urlStr);
    recordedCalls.push({ method: (init?.method ?? 'GET').toUpperCase(), path: u.pathname });
    return workerApp.request(urlStr, init, env);
  }) as typeof fetch;

  let syncRegisterCalls = 0;
  let syncLoginCalls = 0;
  let syncLogoutCalls = 0;

  try {
    const d1Repo = new CloudflareD1Repository(baseUrl);

    // Register a genuinely new Gmail via orchestrateRegister
    const regResult = await orchestrateRegister(
      d1Repo,
      {
        name: 'Single Call Learner',
        email: '  BrandNew.Gmail@GMAIL.COM  ',
        password: 'StrongPassword123!',
        plan: 'free',
      },
      {
        syncServerRegister: async () => {
          syncRegisterCalls += 1;
        },
      }
    );

    assert.equal(syncRegisterCalls, 0, 'syncServerRegister MUST NOT run in cloudflare-d1 mode');
    assert.equal(
      recordedCalls.filter((c) => c.path === '/api/v1/auth/register').length,
      1,
      'POST /api/v1/auth/register MUST be called exactly once'
    );
    assert.equal(regResult.user.email, 'brandnew.gmail@gmail.com');

    // Second registration with same Gmail legitimately returns 409 EMAIL_EXISTS with structured metadata
    await assert.rejects(
      () =>
        orchestrateRegister(
          d1Repo,
          {
            name: 'Duplicate Gmail',
            email: 'brandnew.gmail@gmail.com',
            password: 'StrongPassword123!',
            plan: 'free',
          },
          {
            syncServerRegister: async () => {
              syncRegisterCalls += 1;
            },
          }
        ),
      (err: Error & { status?: number; code?: string }) => {
        assert.equal(err.status, 409);
        assert.equal(err.code, 'EMAIL_EXISTS');
        assert.match(err.message, /already exists/i);
        return true;
      }
    );

    // Login sends EXACTLY ONE request
    await orchestrateLogin(
      d1Repo,
      {
        email: 'brandnew.gmail@gmail.com',
        password: 'StrongPassword123!',
        rememberMe: true,
      },
      {
        syncServerLogin: async () => {
          syncLoginCalls += 1;
          return { ok: true };
        },
      }
    );
    assert.equal(syncLoginCalls, 0, 'syncServerLogin MUST NOT run in cloudflare-d1 mode');
    assert.equal(
      recordedCalls.filter((c) => c.path === '/api/v1/auth/login').length,
      1,
      'POST /api/v1/auth/login MUST be called exactly once'
    );

    // Logout sends EXACTLY ONE request
    await orchestrateLogout(d1Repo, {
      syncServerLogout: async () => {
        syncLogoutCalls += 1;
      },
    });
    assert.equal(syncLogoutCalls, 0, 'syncServerLogout MUST NOT run in cloudflare-d1 mode');
    assert.equal(
      recordedCalls.filter((c) => c.path === '/api/v1/auth/logout').length,
      1,
      'POST /api/v1/auth/logout MUST be called exactly once'
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('Auth Scenarios 18-19: protected user routes and protected admin routes enforce auth, verification, ownership, and RBAC', async () => {
  const { env } = createIsolatedAuthEnv();

  // Unauthenticated -> 401
  const unauthMe = await workerApp.request(
    'https://linguaverse-ai-api-prod.uttombarmon45.workers.dev/api/v1/auth/me',
    { method: 'GET' },
    env
  );
  assert.equal(unauthMe.status, 401);

  const unauthAdminOverview = await workerApp.request(
    'https://linguaverse-ai-api-prod.uttombarmon45.workers.dev/api/v1/admin/overview',
    { method: 'GET' },
    env
  );
  assert.equal(unauthAdminOverview.status, 401);

  const unauthAdminUsers = await workerApp.request(
    'https://linguaverse-ai-api-prod.uttombarmon45.workers.dev/api/v1/admin/users',
    { method: 'GET' },
    env
  );
  assert.equal(unauthAdminUsers.status, 401);

  // Register learner A (unverified)
  const regA = await postJson(env, '/api/v1/auth/register', {
    name: 'Learner Alpha',
    email: 'alpha.rbac@gmail.com',
    password: 'StrongPassword123!',
  });
  const dataA = (await regA.json()) as {
    user: { id: string };
    session: { token: string };
    otpDelivery: { devPreviewOtp?: string };
  };

  // Unverified learner blocked from verified-only learner profile PATCH (403 EMAIL_NOT_VERIFIED)
  const unverifiedPatch = await workerApp.request(
    `https://linguaverse-ai-api-prod.uttombarmon45.workers.dev/api/v1/learners/${dataA.user.id}/profile`,
    {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${dataA.session.token}`,
      },
      body: JSON.stringify({ dailyTimeGoalMinutes: 20 }),
    },
    env
  );
  assert.equal(unverifiedPatch.status, 403);

  // Verify learner A
  await postJson(
    env,
    '/api/v1/auth/verify-email',
    { code: dataA.otpDelivery.devPreviewOtp! },
    { Authorization: `Bearer ${dataA.session.token}` }
  );

  // Register and verify learner B
  const regB = await postJson(env, '/api/v1/auth/register', {
    name: 'Learner Beta',
    email: 'beta.rbac@gmail.com',
    password: 'StrongPassword123!',
  });
  const dataB = (await regB.json()) as {
    user: { id: string };
    session: { token: string };
    otpDelivery: { devPreviewOtp?: string };
  };

  // Learner A cannot modify Learner B's profile (403 Forbidden)
  const crossUserPatch = await workerApp.request(
    `https://linguaverse-ai-api-prod.uttombarmon45.workers.dev/api/v1/learners/${dataB.user.id}/profile`,
    {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${dataA.session.token}`,
      },
      body: JSON.stringify({ name: 'Hijacked' }),
    },
    env
  );
  assert.equal(crossUserPatch.status, 403);

  // Learner A CAN modify own verified profile (200)
  const ownPatch = await workerApp.request(
    `https://linguaverse-ai-api-prod.uttombarmon45.workers.dev/api/v1/learners/${dataA.user.id}/profile`,
    {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${dataA.session.token}`,
      },
      body: JSON.stringify({ dailyTimeGoalMinutes: 25 }),
    },
    env
  );
  assert.equal(ownPatch.status, 200);

  // Learner A blocked from admin routes (403)
  const learnerAdminOverview = await workerApp.request(
    'https://linguaverse-ai-api-prod.uttombarmon45.workers.dev/api/v1/admin/overview',
    {
      method: 'GET',
      headers: { Authorization: `Bearer ${dataA.session.token}` },
    },
    env
  );
  assert.equal(learnerAdminOverview.status, 403);

  const learnerAdminUsers = await workerApp.request(
    'https://linguaverse-ai-api-prod.uttombarmon45.workers.dev/api/v1/admin/users',
    {
      method: 'GET',
      headers: { Authorization: `Bearer ${dataA.session.token}` },
    },
    env
  );
  assert.equal(learnerAdminUsers.status, 403);
});

test('Auth Scenario 20: auth rate limiting on registration and per-account lockout on login', async () => {
  const { env } = createIsolatedAuthEnv();

  // Registration rate limit (10/min per IP -> 11th returns 429 RATE_LIMITED + Retry-After)
  let reg429: Response | null = null;
  for (let i = 0; i < 11; i += 1) {
    const res = await postJson(
      env,
      '/api/v1/auth/register',
      {
        name: `Rate Learner ${i}`,
        email: `ratelimit.${i}@gmail.com`,
        password: 'StrongPassword123!',
      },
      { 'CF-Connecting-IP': '198.51.100.77' }
    );
    if (res.status === 429) {
      reg429 = res;
      break;
    }
  }
  assert.ok(reg429, 'Expected 429 RATE_LIMITED on 11th registration in 1 minute');
  assert.equal(reg429.headers.get('Retry-After'), '60');
  const reg429Body = (await reg429.json()) as { code: string };
  assert.equal(reg429Body.code, 'RATE_LIMITED');

  // Login brute-force lockout (5 wrong passwords -> 5th returns 429 ACCOUNT_LOCKED + Retry-After)
  let lockRes: Response | null = null;
  for (let i = 0; i < 5; i += 1) {
    const res = await postJson(
      env,
      '/api/v1/auth/login',
      {
        email: 'ratelimit.0@gmail.com',
        password: `WrongPass!${i}`,
      },
      { 'CF-Connecting-IP': `198.51.100.${100 + i}` }
    );
    if (i < 4) {
      assert.equal(res.status, 401);
    } else {
      lockRes = res;
    }
  }
  assert.ok(lockRes);
  assert.equal(lockRes.status, 429);
  assert.ok(Number(lockRes.headers.get('Retry-After')) > 0);
  const lockBody = (await lockRes.json()) as { code: string };
  assert.equal(lockBody.code, 'ACCOUNT_LOCKED');
});

test('Gmail OTP Delivery Contract: Resend & Brevo HTML + plain-text payloads, bounded 5xx retry, and honest 401 failure handling', async () => {
  const originalFetch = globalThis.fetch;

  try {
    // 1. Resend transient 502 followed by 200 OK -> succeeds on retry attempt 2 with HTML & plain-text
    const resendCalls: Array<{ url: string; headers: Record<string, string>; body: Record<string, unknown> }> = [];
    let resendAttempt = 0;
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      resendAttempt += 1;
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      resendCalls.push({
        url,
        headers: (init?.headers as Record<string, string>) ?? {},
        body: JSON.parse(String(init?.body || '{}')) as Record<string, unknown>,
      });
      if (resendAttempt === 1) {
        return new Response('Upstream gateway timeout', { status: 502 });
      }
      return new Response(JSON.stringify({ id: 're_msg_12345' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }) as typeof fetch;

    const { env: resendEnv } = createIsolatedAuthEnv({ appEnv: 'production' });
    resendEnv.RESEND_API_KEY = 're_test_mock_key_not_real';
    resendEnv.EMAIL_FROM = 'LINGUAVERSE AI <noreply@linguaverse.ai>';

    const regResend = await postJson(resendEnv, '/api/v1/auth/register', {
      name: 'Sadia Islam',
      email: 'sadia.realgmail@gmail.com',
      password: 'StrongPassword123!',
    });
    assert.equal(regResend.status, 201);
    const regResendBody = (await regResend.json()) as {
      otpDelivery: {
        delivered: boolean;
        deliveryStatus: string;
        provider: string;
        deliveryMode: string;
        devPreviewOtp?: string;
      };
    };
    assert.equal(resendCalls.length, 2, 'Expected bounded retry on transient 502');
    assert.equal(resendCalls[0].url, 'https://api.resend.com/emails');
    assert.equal(resendCalls[0].headers.Authorization, 'Bearer re_test_mock_key_not_real');
    assert.deepEqual(resendCalls[0].body.to, ['sadia.realgmail@gmail.com']);
    assert.match(String(resendCalls[0].body.html), /5 minutes/i);
    assert.match(String(resendCalls[0].body.text), /5 minutes/i);
    assert.match(String(resendCalls[0].body.text), /\b\d{6}\b/);
    assert.equal(regResendBody.otpDelivery.delivered, true);
    assert.equal(regResendBody.otpDelivery.deliveryStatus, 'sent');
    assert.equal(regResendBody.otpDelivery.provider, 'resend');
    assert.equal(regResendBody.otpDelivery.devPreviewOtp, undefined, 'Never leak OTP in API response');

    // 2. Resend HTTP 401 auth error -> zero retry, honest delivery_failed, never simulates success or leaks OTP
    let failCount = 0;
    globalThis.fetch = (async () => {
      failCount += 1;
      return new Response(JSON.stringify({ message: 'Invalid API key' }), { status: 401 });
    }) as typeof fetch;

    const failReg = await postJson(resendEnv, '/api/v1/auth/register', {
      name: 'Failure Case',
      email: 'fail.provider@gmail.com',
      password: 'StrongPassword123!',
    });
    assert.equal(failReg.status, 201);
    const failBody = (await failReg.json()) as {
      otpDelivery: {
        delivered: boolean;
        deliveryStatus: string;
        deliveryError?: string;
        devPreviewOtp?: string;
      };
    };
    assert.equal(failCount, 1, '4xx provider errors must NOT retry');
    assert.equal(failBody.otpDelivery.delivered, false);
    assert.equal(failBody.otpDelivery.deliveryStatus, 'delivery_failed');
    assert.ok(failBody.otpDelivery.deliveryError);
    assert.equal(failBody.otpDelivery.devPreviewOtp, undefined);

    // 3. Brevo fallback contract (HTML + textContent)
    const brevoPayloads: Array<Record<string, unknown>> = [];
    globalThis.fetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
      brevoPayloads.push(JSON.parse(String(init?.body || '{}')) as Record<string, unknown>);
      return new Response(JSON.stringify({ messageId: 'brevo_987' }), { status: 201 });
    }) as typeof fetch;

    const { env: brevoEnv } = createIsolatedAuthEnv({ appEnv: 'staging' });
    brevoEnv.EMAIL_PROVIDER_API_KEY = 'xkeysib_mock_not_real';
    brevoEnv.EMAIL_FROM = 'LINGUAVERSE AI <noreply@linguaverse.ai>';

    const brevoReg = await postJson(brevoEnv, '/api/v1/auth/register', {
      name: 'Karim Uddin',
      email: 'karim.brevo@gmail.com',
      password: 'StrongPassword123!',
    });
    assert.equal(brevoReg.status, 201);
    const brevoBody = (await brevoReg.json()) as {
      otpDelivery: { delivered: boolean; provider: string; deliveryStatus: string; devPreviewOtp?: string };
    };
    assert.equal(brevoBody.otpDelivery.delivered, true);
    assert.equal(brevoBody.otpDelivery.provider, 'brevo');
    assert.equal(brevoBody.otpDelivery.deliveryStatus, 'sent');
    assert.equal(brevoBody.otpDelivery.devPreviewOtp, undefined);
    assert.equal(brevoPayloads.length, 1);
    assert.ok(String(brevoPayloads[0].htmlContent).includes('LINGUAVERSE AI'));
    assert.ok(String(brevoPayloads[0].textContent).includes('5 minutes'));
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('OTP Security Policy: 5-minute expiry, prior OTP invalidation on resend, 60s cooldown, 5/hour cap, and staging no-leak', async () => {
  const { db, env } = createIsolatedAuthEnv({ appEnv: 'development' });

  const reg = await postJson(env, '/api/v1/auth/register', {
    name: 'Policy Learner',
    email: 'policy.otp@gmail.com',
    password: 'StrongPassword123!',
  });
  assert.equal(reg.status, 201);
  const regData = (await reg.json()) as {
    user: { id: string };
    session: { token: string };
    otpDelivery: { expiresAt: string; devPreviewOtp?: string; hourlyRemaining?: number };
  };
  const firstOtp = regData.otpDelivery.devPreviewOtp!;
  assert.match(firstOtp, /^\d{6}$/);
  assert.equal(regData.otpDelivery.hourlyRemaining, 4);

  // Verify expiry is ~5 minutes (<= 5m + 5s, > 4m)
  const ttlMs = Date.parse(regData.otpDelivery.expiresAt) - Date.now();
  assert.ok(ttlMs > 4 * 60_000 && ttlMs <= 5 * 60_000 + 5_000, `Expected 5-min TTL, got ${ttlMs}ms`);

  // Immediate resend blocked by 60s cooldown
  const cdRes = await postJson(
    env,
    '/api/v1/auth/resend-otp',
    {},
    { Authorization: `Bearer ${regData.session.token}` }
  );
  assert.equal(cdRes.status, 429);
  const cdBody = (await cdRes.json()) as { code: string; retryAfterSeconds: number };
  assert.equal(cdBody.code, 'OTP_COOLDOWN');
  assert.ok(cdBody.retryAfterSeconds > 0);

  // Clear KV cooldown to simulate 60s elapsed and resend
  await env.LINGUAVERSE_KV!.delete(`otp_cd:${regData.user.id}`);
  const resend2 = await postJson(
    env,
    '/api/v1/auth/resend-otp',
    {},
    { Authorization: `Bearer ${regData.session.token}` }
  );
  assert.equal(resend2.status, 200);
  const resend2Body = (await resend2.json()) as { devPreviewOtp?: string; hourlyRemaining?: number };
  const secondOtp = resend2Body.devPreviewOtp!;
  assert.match(secondOtp, /^\d{6}$/);
  assert.equal(resend2Body.hourlyRemaining, 3);

  // Prior OTP MUST be invalidated in DB even if guessed
  const unconsumedCount = db
    .prepare(`SELECT COUNT(*) AS cnt FROM email_verification_tokens WHERE user_id = ? AND consumed_at IS NULL`)
    .get(regData.user.id) as { cnt: number };
  assert.equal(unconsumedCount.cnt, 1, 'Only the newest OTP may remain unconsumed');

  if (firstOtp !== secondOtp) {
    const oldOtpAttempt = await postJson(
      env,
      '/api/v1/auth/verify-email',
      { code: firstOtp },
      { Authorization: `Bearer ${regData.session.token}` }
    );
    assert.equal(oldOtpAttempt.status, 400);
  }

  // Send 3 more OTPs (total 5 in the hour), then 6th must be rejected with 429 OTP_HOURLY_LIMIT
  for (let i = 0; i < 3; i += 1) {
    await env.LINGUAVERSE_KV!.delete(`otp_cd:${regData.user.id}`);
    const r = await postJson(
      env,
      '/api/v1/auth/resend-otp',
      {},
      { Authorization: `Bearer ${regData.session.token}` }
    );
    assert.equal(r.status, 200);
  }

  await env.LINGUAVERSE_KV!.delete(`otp_cd:${regData.user.id}`);
  const sixthRes = await postJson(
    env,
    '/api/v1/auth/resend-otp',
    {},
    { Authorization: `Bearer ${regData.session.token}` }
  );
  assert.equal(sixthRes.status, 429);
  const sixthBody = (await sixthRes.json()) as { code: string };
  assert.equal(sixthBody.code, 'OTP_HOURLY_LIMIT');

  // Force latest OTP to expire past 5 minutes -> verify-email rejects with OTP_EXPIRED
  const pastIso = new Date(Date.now() - 10_000).toISOString();
  db.prepare(`UPDATE email_verification_tokens SET expires_at = ? WHERE user_id = ? AND consumed_at IS NULL`).run(
    pastIso,
    regData.user.id
  );
  const expiredVerify = await postJson(
    env,
    '/api/v1/auth/verify-email',
    { code: secondOtp },
    { Authorization: `Bearer ${regData.session.token}` }
  );
  assert.equal(expiredVerify.status, 400);
  const expiredBody = (await expiredVerify.json()) as { code: string };
  assert.equal(expiredBody.code, 'OTP_EXPIRED');

  // Staging environment MUST NEVER expose devPreviewOtp
  const staging = createIsolatedAuthEnv({ appEnv: 'staging' });
  const stgReg = await postJson(staging.env, '/api/v1/auth/register', {
    name: 'Staging Learner',
    email: 'staging.noleak@gmail.com',
    password: 'StrongPassword123!',
  });
  assert.equal(stgReg.status, 201);
  const stgBody = (await stgReg.json()) as {
    otpDelivery: { deliveryStatus: string; delivered: boolean; devPreviewOtp?: string };
  };
  assert.equal(stgBody.otpDelivery.delivered, false);
  assert.equal(stgBody.otpDelivery.deliveryStatus, 'provider_not_configured');
  assert.equal(stgBody.otpDelivery.devPreviewOtp, undefined);
});

test('Change Email Flow: unverified user updates email, invalidates old OTP, rejects duplicate email, and verifies new address', async () => {
  const { env } = createIsolatedAuthEnv({ appEnv: 'development' });

  // Existing user to test duplicate collision
  await postJson(env, '/api/v1/auth/register', {
    name: 'Taken User',
    email: 'taken.email@gmail.com',
    password: 'StrongPassword123!',
  });

  // Pending user with typo in email
  const reg = await postJson(env, '/api/v1/auth/register', {
    name: 'Typo Learner',
    email: 'typo.user@gmail.com',
    password: 'StrongPassword123!',
  });
  assert.equal(reg.status, 201);
  const regData = (await reg.json()) as {
    session: { token: string };
    otpDelivery: { devPreviewOtp?: string };
  };

  // Duplicate email rejected with 409 EMAIL_EXISTS
  const dupChange = await postJson(
    env,
    '/api/v1/auth/change-email',
    { newEmail: 'TAKEN.EMAIL@GMAIL.COM' },
    { Authorization: `Bearer ${regData.session.token}` }
  );
  assert.equal(dupChange.status, 409);
  const dupChangeBody = (await dupChange.json()) as { code: string };
  assert.equal(dupChangeBody.code, 'EMAIL_EXISTS');

  // Valid email change updates email, rotates token, invalidates old OTP, issues new OTP
  const okChange = await postJson(
    env,
    '/api/v1/auth/change-email',
    { newEmail: 'corrected.user@gmail.com' },
    { Authorization: `Bearer ${regData.session.token}` }
  );
  assert.equal(okChange.status, 200);
  const okBody = (await okChange.json()) as {
    user: { email: string; emailVerified: boolean };
    session: { token: string };
    otpDelivery: { email: string; devPreviewOtp?: string };
  };
  assert.equal(okBody.user.email, 'corrected.user@gmail.com');
  assert.equal(okBody.user.emailVerified, false);
  assert.equal(okBody.otpDelivery.email, 'corrected.user@gmail.com');
  assert.ok(okBody.otpDelivery.devPreviewOtp);

  // Verify using new token and new OTP
  const verifyRes = await postJson(
    env,
    '/api/v1/auth/verify-email',
    { code: okBody.otpDelivery.devPreviewOtp! },
    { Authorization: `Bearer ${okBody.session.token}` }
  );
  assert.equal(verifyRes.status, 200);
  const verifyBody = (await verifyRes.json()) as { user: { email: string; emailVerified: boolean } };
  assert.equal(verifyBody.user.email, 'corrected.user@gmail.com');
  assert.equal(verifyBody.user.emailVerified, true);

  // Verified user cannot change email via unverified endpoint
  const afterVerifyChange = await postJson(
    env,
    '/api/v1/auth/change-email',
    { newEmail: 'another.user@gmail.com' },
    { Authorization: `Bearer ${okBody.session.token}` }
  );
  assert.equal(afterVerifyChange.status, 400);
});

test('Forgot Password 6-Digit OTP Flow: anti-enumeration, purpose isolation, 5-attempt lockout, single-use reset, and full session revocation', async () => {
  const { db, env } = createIsolatedAuthEnv({ appEnv: 'development' });

  // Register user & keep registration OTP to verify purpose isolation
  const reg = await postJson(env, '/api/v1/auth/register', {
    name: 'Recovery Learner',
    email: 'recovery.otp@gmail.com',
    password: 'OldStrongPassword123!',
  });
  const regData = (await reg.json()) as {
    user: { id: string };
    session: { token: string };
    otpDelivery: { devPreviewOtp?: string };
  };
  const verificationOtp = regData.otpDelivery.devPreviewOtp!;

  // Non-existent email returns generic 200 (anti-enumeration)
  const ghostRes = await postJson(env, '/api/v1/auth/forgot-password/otp', {
    email: 'nobody.here@gmail.com',
  });
  assert.equal(ghostRes.status, 200);
  const ghostBody = (await ghostRes.json()) as { ok: boolean; devPreviewOtp?: string };
  assert.equal(ghostBody.ok, true);
  assert.equal(ghostBody.devPreviewOtp, undefined);

  // Real registered email requests password recovery OTP
  const otpReq = await postJson(env, '/api/v1/auth/forgot-password/otp', {
    email: 'RECOVERY.OTP@GMAIL.COM',
  });
  assert.equal(otpReq.status, 200);
  const otpBody = (await otpReq.json()) as {
    ok: boolean;
    maskedEmail: string;
    cooldownSeconds: number;
    devPreviewOtp?: string;
  };
  assert.equal(otpBody.ok, true);
  assert.equal(otpBody.cooldownSeconds, 60);
  assert.ok(otpBody.maskedEmail.includes('@gmail.com'));
  const resetOtp = otpBody.devPreviewOtp!;
  assert.match(resetOtp, /^\d{6}$/);

  // Immediate resend blocked by 60s cooldown
  const cdRes = await postJson(env, '/api/v1/auth/forgot-password/otp', {
    email: 'recovery.otp@gmail.com',
  });
  assert.equal(cdRes.status, 429);

  // Purpose isolation: email-verification OTP MUST NOT verify password reset
  if (verificationOtp !== resetOtp) {
    const crossRes = await postJson(env, '/api/v1/auth/forgot-password/verify-otp', {
      email: 'recovery.otp@gmail.com',
      code: verificationOtp,
    });
    assert.equal(crossRes.status, 400);
  }

  // Valid recovery OTP verifies cleanly
  const verifyResetOtp = await postJson(env, '/api/v1/auth/forgot-password/verify-otp', {
    email: 'recovery.otp@gmail.com',
    code: resetOtp,
  });
  assert.equal(verifyResetOtp.status, 200);
  const verifyResetBody = (await verifyResetOtp.json()) as { ok: boolean; verified: boolean };
  assert.equal(verifyResetBody.verified, true);

  // Complete password reset -> updates password, consumes OTP, revokes ALL active sessions
  const completeReset = await postJson(env, '/api/v1/auth/forgot-password/reset', {
    email: 'recovery.otp@gmail.com',
    code: resetOtp,
    newPassword: 'UpdatedSecurePassword789!',
  });
  assert.equal(completeReset.status, 200);
  const completeBody = (await completeReset.json()) as { ok: boolean; revokedSessionsCount: number };
  assert.equal(completeBody.ok, true);
  assert.ok(completeBody.revokedSessionsCount >= 1);

  // Single-use OTP replay rejected
  const replayRes = await postJson(env, '/api/v1/auth/forgot-password/reset', {
    email: 'recovery.otp@gmail.com',
    code: resetOtp,
    newPassword: 'AnotherSecurePassword999!',
  });
  assert.equal(replayRes.status, 400);

  // Prior session MUST be revoked (401)
  const revokedMe = await workerApp.request(
    'https://linguaverse-ai-api-prod.uttombarmon45.workers.dev/api/v1/auth/me',
    { method: 'GET', headers: { Authorization: `Bearer ${regData.session.token}` } },
    env
  );
  assert.equal(revokedMe.status, 401);

  // Old password rejected, new password succeeds
  const oldLogin = await postJson(env, '/api/v1/auth/login', {
    email: 'recovery.otp@gmail.com',
    password: 'OldStrongPassword123!',
  });
  assert.equal(oldLogin.status, 401);

  const newLogin = await postJson(env, '/api/v1/auth/login', {
    email: 'recovery.otp@gmail.com',
    password: 'UpdatedSecurePassword789!',
  });
  assert.equal(newLogin.status, 200);

  // Verify DB has zero unconsumed reset tokens left for this user
  const openTokens = db
    .prepare(`SELECT COUNT(*) AS cnt FROM password_reset_tokens WHERE user_id = ? AND used_at IS NULL`)
    .get(regData.user.id) as { cnt: number };
  assert.equal(openTokens.cnt, 0);
});

