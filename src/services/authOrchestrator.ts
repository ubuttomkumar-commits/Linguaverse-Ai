import type {
  AuthResult,
  LinguaVerseRepository,
  LoginPayload,
  RegisterPayload,
} from './storage/repository';
import type { ServerAuthUser } from './authApi';

export interface AuthServerSyncAdapters {
  syncServerRegister: (payload: {
    id?: string;
    name: string;
    email: string;
    password: string;
    plan?: 'free' | 'pro' | 'institution';
  }) => Promise<void>;
  syncServerLogin: (payload: {
    email: string;
    password: string;
    rememberMe?: boolean;
  }) => Promise<{ ok: boolean; status?: number; error?: string; user?: ServerAuthUser }>;
  syncServerLogout: () => Promise<void>;
}

/**
 * Orchestrates registration without duplicating HTTP requests.
 *
 * - In `cloudflare-d1` mode, `repository.register` already submits directly to
 *   `POST /api/v1/auth/register` on the Cloudflare Worker. Calling `syncServerRegister`
 *   in addition would fire a duplicate registration request for the same email,
 *   causing the first call to create the row and the second call to fail with HTTP 409.
 * - In `local` mode, `syncServerRegister` mirrors the account into the local Express
 *   auth store (enforcing CSRF, scrypt hashing, and rate limiting) before updating
 *   browser-local repository state.
 */
export async function orchestrateRegister(
  repository: Pick<LinguaVerseRepository, 'mode' | 'register'>,
  payload: RegisterPayload,
  sync: Pick<AuthServerSyncAdapters, 'syncServerRegister'>
): Promise<AuthResult> {
  const normalizedPayload: RegisterPayload = {
    ...payload,
    name: payload.name.trim(),
    email: payload.email.trim().toLowerCase(),
  };

  if (repository.mode === 'local') {
    await sync.syncServerRegister({
      name: normalizedPayload.name,
      email: normalizedPayload.email,
      password: normalizedPayload.password,
      plan: normalizedPayload.plan,
    });
  }

  return repository.register(normalizedPayload);
}

/**
 * Orchestrates sign-in without duplicating HTTP requests or doubling lockout strikes.
 *
 * - In `cloudflare-d1` mode, `repository.login` is the single authoritative call to
 *   `POST /api/v1/auth/login`.
 * - In `local` mode, `syncServerLogin` checks Express rate limits/lockouts and allows
 *   hydrating an existing Express account into browser-local storage if cleared.
 */
export async function orchestrateLogin(
  repository: Pick<LinguaVerseRepository, 'mode' | 'login' | 'hydrateServerUser'>,
  payload: LoginPayload,
  sync: Pick<AuthServerSyncAdapters, 'syncServerLogin'>
): Promise<AuthResult> {
  const normalizedPayload: LoginPayload = {
    ...payload,
    email: payload.email.trim().toLowerCase(),
  };

  if (repository.mode === 'cloudflare-d1') {
    return repository.login(normalizedPayload);
  }

  const serverCheck = await sync.syncServerLogin({
    email: normalizedPayload.email,
    password: normalizedPayload.password,
    rememberMe: normalizedPayload.rememberMe,
  });

  if (!serverCheck.ok && serverCheck.status === 429) {
    const err = new Error(
      serverCheck.error || 'Too many sign-in attempts. Please wait and try again.'
    ) as Error & { status?: number; code?: string };
    err.status = 429;
    err.code = 'RATE_LIMITED';
    throw err;
  }

  try {
    return await repository.login(normalizedPayload);
  } catch (localErr) {
    if (serverCheck.ok && serverCheck.user && repository.hydrateServerUser) {
      return repository.hydrateServerUser({
        id: serverCheck.user.id,
        name: serverCheck.user.name,
        email: serverCheck.user.email,
        password: normalizedPayload.password,
        role: serverCheck.user.role,
        plan: serverCheck.user.plan,
        emailVerified: serverCheck.user.emailVerified,
        createdAt: serverCheck.user.createdAt,
        rememberMe: normalizedPayload.rememberMe,
      });
    }
    throw localErr;
  }
}

/**
 * Orchestrates logout without firing duplicate `/api/v1/auth/logout` requests.
 */
export async function orchestrateLogout(
  repository: Pick<LinguaVerseRepository, 'mode' | 'logout'>,
  sync: Pick<AuthServerSyncAdapters, 'syncServerLogout'>
): Promise<void> {
  if (repository.mode === 'local') {
    await sync.syncServerLogout();
  }
  await repository.logout();
}
