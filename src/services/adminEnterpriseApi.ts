import { buildCsrfHeaders } from './authApi';
import { attachAuthBearerHeader, getApiCredentialsMode, resolveApiUrl } from './apiBase';
import { fetchWithTimeout } from './queryCache';
import type { LearningGameDefinition } from '../domain/learningGameEngine';
import type {
  AdminEnterpriseConfigBundle,
  AdminEnterpriseHudTelemetry,
  EnterpriseConfigSection,
  PromptVersionRecord,
} from '../domain/adminEnterpriseOpsEngine';
import type {
  AdminMfaStatus,
  ProductionShieldReport,
} from '../domain/productionShieldEngine';

async function enterpriseFetchJson<T>(
  path: string,
  options: { method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'; body?: unknown } = {}
): Promise<T> {
  const method = options.method ?? 'GET';
  const isMutation = method !== 'GET';
  let headers: Record<string, string> = isMutation
    ? await buildCsrfHeaders({ 'Content-Type': 'application/json' })
    : {};
  headers = attachAuthBearerHeader(headers);

  const response = await fetchWithTimeout(
    resolveApiUrl(path),
    {
      method,
      credentials: getApiCredentialsMode(),
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    },
    12_000
  );

  const data = (await response.json().catch(() => ({}))) as { error?: string } & T;
  if (!response.ok) {
    throw new Error(data.error || `Request failed (${response.status})`);
  }
  return data;
}

export async function fetchAdminEnterpriseHud(): Promise<{
  ok: boolean;
  hud: AdminEnterpriseHudTelemetry;
}> {
  return enterpriseFetchJson('/api/v1/admin/enterprise/hud');
}

export async function fetchAdminEnterpriseConfig(): Promise<{
  ok: boolean;
  config: AdminEnterpriseConfigBundle;
}> {
  return enterpriseFetchJson('/api/v1/admin/enterprise/config');
}

export async function saveAdminEnterpriseSection<K extends EnterpriseConfigSection>(
  section: K,
  data: AdminEnterpriseConfigBundle[K]
): Promise<{
  ok: boolean;
  section: K;
  data: AdminEnterpriseConfigBundle[K];
  config: AdminEnterpriseConfigBundle;
}> {
  return enterpriseFetchJson(`/api/v1/admin/enterprise/config/${section}`, {
    method: 'PUT',
    body: { data },
  });
}

export async function cloneAdminManagedGame(
  gameId: string,
  suffix = 'Copy'
): Promise<{ ok: boolean; game: LearningGameDefinition }> {
  return enterpriseFetchJson(`/api/v1/admin/games/${encodeURIComponent(gameId)}/clone`, {
    method: 'POST',
    body: { suffix },
  });
}

export async function revokeAdminUserSessions(
  userId: string,
  suspendAccount = false
): Promise<{ ok: boolean; userId: string; revokedSessions: number; suspended: boolean }> {
  return enterpriseFetchJson(
    `/api/v1/admin/enterprise/users/${encodeURIComponent(userId)}/revoke-sessions`,
    {
      method: 'POST',
      body: { suspendAccount },
    }
  );
}

export async function fetchAdminPromptVersions(): Promise<{
  ok: boolean;
  prompts: PromptVersionRecord[];
}> {
  return enterpriseFetchJson('/api/v1/admin/enterprise/prompts');
}

export async function createAdminPromptVersion(payload: {
  promptKey: string;
  version: string;
  systemPrompt: string;
  modelTarget: string;
  notes?: string;
  activateNow?: boolean;
}): Promise<{ ok: boolean; prompt: PromptVersionRecord; prompts: PromptVersionRecord[] }> {
  return enterpriseFetchJson('/api/v1/admin/enterprise/prompts', {
    method: 'POST',
    body: payload,
  });
}

export async function activateAdminPromptVersion(promptId: string): Promise<{
  ok: boolean;
  prompt: PromptVersionRecord;
  prompts: PromptVersionRecord[];
}> {
  return enterpriseFetchJson(
    `/api/v1/admin/enterprise/prompts/${encodeURIComponent(promptId)}/activate`,
    {
      method: 'POST',
      body: {},
    }
  );
}

export async function fetchAdminSecurityShieldStatus(): Promise<{
  ok: boolean;
  report: ProductionShieldReport;
}> {
  return enterpriseFetchJson('/api/v1/admin/security-shield/status');
}

export async function setupAdminMfa(): Promise<{
  ok: boolean;
  secretBase32: string;
  otpauthUri: string;
  recoveryCodes: string[];
}> {
  return enterpriseFetchJson('/api/v1/admin/mfa/setup', {
    method: 'POST',
    body: {},
  });
}

export async function verifyAdminMfa(code: string): Promise<{
  ok: boolean;
  mfa: AdminMfaStatus;
}> {
  return enterpriseFetchJson('/api/v1/admin/mfa/verify', {
    method: 'POST',
    body: { code },
  });
}

export async function disableAdminMfa(code: string): Promise<{
  ok: boolean;
  mfa: AdminMfaStatus;
}> {
  return enterpriseFetchJson('/api/v1/admin/mfa/disable', {
    method: 'POST',
    body: { code },
  });
}
