import type {
  AccountStatus,
  ActivityLedgerSummary,
  AdminOverviewStats,
  AdminRole,
  AdminUserSummary,
  DiagnosticUserAnswer,
  EmailOtpDeliveryInfo,
  EvidenceStartingProfile,
  ExerciseAttemptRecord,
  LearnerProfile,
  LessonAttemptRecord,
  LessonMasteryRecord,
  MistakeDrillAttemptRecord,
  MistakeMemoryItem,
  SpeakingSessionRecord,
  TransferAttemptRecord,
  UserAccount,
  XpLedgerEntry,
} from '../../types/domain';
import type {
  AuthResult,
  LinguaVerseRepository,
  LoginPayload,
  RecordExerciseAttemptPayload,
  RecordLessonAttemptPayload,
  RecordMistakeDrillPayload,
  RecordTransferAttemptPayload,
  RegisterPayload,
  ReportFalseCorrectionPayload,
  ReviewFlaggedMistakePayload,
  SaveSpeakingSessionPayload,
  SubmitDiagnosticOptions,
  UpdateProfilePayload,
} from './repository';

import {
  clearInMemorySessionToken,
  getInMemorySessionToken,
  purgeLegacyStoredTokens,
  setInMemorySessionToken,
} from '../sessionTokenMemory';

/**
 * Cloudflare Workers + D1 HTTP Repository Adapter.
 * Automatically activated when VITE_API_BASE_URL is configured.
 * Matches the exact LinguaVerseRepository contract used by LocalPersistenceRepository.
 *
 * Security (S9): Never persists bearer JWTs in localStorage. Sessions rely on
 * server-issued HttpOnly cookies (`credentials: 'include'`) with an ephemeral
 * in-memory bearer token fallback for the current tab lifecycle only.
 */
export class CloudflareD1Repository implements LinguaVerseRepository {
  public readonly mode = 'cloudflare-d1' as const;
  private readonly baseUrl: string;

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl.replace(/\/+$/, '');
    purgeLegacyStoredTokens();
  }

  private getToken(): string | null {
    return getInMemorySessionToken();
  }

  private setToken(token: string | null): void {
    if (token) {
      setInMemorySessionToken(token);
    } else {
      clearInMemorySessionToken();
    }
  }

  private async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const token = this.getToken();
    const headers = new Headers(init.headers);
    headers.set('Content-Type', 'application/json');
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }

    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timeoutId =
      controller && !init.signal
        ? setTimeout(() => controller.abort(), 10_000)
        : null;

    let response: Response;
    try {
      response = await fetch(`${this.baseUrl}${path}`, {
        ...init,
        signal: init.signal ?? controller?.signal,
        credentials: 'include',
        headers,
      });
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        const timeoutErr = new Error(
          'Request timed out. Please check your connection and try again.'
        ) as Error & { code?: string };
        timeoutErr.code = 'REQUEST_TIMEOUT';
        throw timeoutErr;
      }
      const networkErr = new Error(
        'Unable to connect to the server. Please check your internet connection and try again.'
      ) as Error & { code?: string };
      networkErr.code = 'NETWORK_ERROR';
      throw networkErr;
    } finally {
      if (timeoutId !== null) clearTimeout(timeoutId);
    }

    if (!response.ok) {
      let message = `Request failed (${response.status})`;
      let code: string | undefined;
      let retryAfterSeconds: number | undefined;
      try {
        const errBody = (await response.json()) as {
          error?: string;
          code?: string;
          retryAfterSeconds?: number;
        };
        if (errBody.error) message = errBody.error;
        if (typeof errBody.code === 'string') code = errBody.code;
        if (typeof errBody.retryAfterSeconds === 'number') {
          retryAfterSeconds = errBody.retryAfterSeconds;
        }
      } catch {
        // Ignore non-JSON error responses
      }
      const apiErr = new Error(message) as Error & {
        status?: number;
        code?: string;
        retryAfterSeconds?: number;
      };
      apiErr.status = response.status;
      if (code) apiErr.code = code;
      if (retryAfterSeconds !== undefined) apiErr.retryAfterSeconds = retryAfterSeconds;
      throw apiErr;
    }

    if (response.status === 204) {
      return undefined as T;
    }

    return (await response.json()) as T;
  }

  async register(payload: RegisterPayload): Promise<AuthResult> {
    const result = await this.request<AuthResult>('/api/v1/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        ...payload,
        name: payload.name.trim(),
        email: payload.email.trim().toLowerCase(),
      }),
    });
    this.setToken(result.session.token);
    return result;
  }

  async login(payload: LoginPayload): Promise<AuthResult> {
    const result = await this.request<AuthResult>('/api/v1/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        ...payload,
        email: payload.email.trim().toLowerCase(),
      }),
    });
    this.setToken(result.session.token);
    return result;
  }

  async logout(): Promise<void> {
    try {
      await this.request<void>('/api/v1/auth/logout', { method: 'POST' });
    } finally {
      this.setToken(null);
    }
  }

  async restoreSession(): Promise<AuthResult | null> {
    purgeLegacyStoredTokens();
    try {
      return await this.request<AuthResult>('/api/v1/auth/me', { method: 'GET' });
    } catch {
      this.setToken(null);
      return null;
    }
  }

  async verifyEmailOtp(_userId: string, code: string): Promise<{ user: UserAccount }> {
    return this.request<{ user: UserAccount }>('/api/v1/auth/verify-email', {
      method: 'POST',
      body: JSON.stringify({ code }),
    });
  }

  async resendEmailOtp(_userId: string): Promise<EmailOtpDeliveryInfo> {
    return this.request<EmailOtpDeliveryInfo>('/api/v1/auth/resend-otp', {
      method: 'POST',
    });
  }

  async changePendingEmail(
    _userId: string,
    newEmail: string
  ): Promise<{ user: UserAccount; otpDelivery: EmailOtpDeliveryInfo }> {
    const res = await this.request<{
      user: UserAccount;
      session?: { token?: string };
      otpDelivery: EmailOtpDeliveryInfo;
    }>('/api/v1/auth/change-email', {
      method: 'POST',
      body: JSON.stringify({ newEmail: newEmail.trim().toLowerCase() }),
    });
    if (res.session?.token) {
      this.setToken(res.session.token);
    }
    return {
      user: res.user,
      otpDelivery: res.otpDelivery,
    };
  }

  async updateProfile(
    userId: string,
    patch: UpdateProfilePayload
  ): Promise<{
    user: UserAccount;
    profile: LearnerProfile;
    lessonMastery: Record<string, LessonMasteryRecord>;
  }> {
    return this.request(
      `/api/v1/learners/${encodeURIComponent(userId)}/profile`,
      {
        method: 'PATCH',
        body: JSON.stringify(patch),
      }
    );
  }

  async submitDiagnostic(
    userId: string,
    answers: DiagnosticUserAnswer[],
    options?: SubmitDiagnosticOptions
  ): Promise<{
    profile: LearnerProfile;
    diagnostic: EvidenceStartingProfile;
    mistakes: MistakeMemoryItem[];
  }> {
    return this.request(
      `/api/v1/learners/${encodeURIComponent(userId)}/diagnostic`,
      {
        method: 'POST',
        body: JSON.stringify({ answers, ...(options ?? {}) }),
      }
    );
  }

  async recordExerciseAttempt(
    userId: string,
    payload: RecordExerciseAttemptPayload
  ): Promise<{
    exerciseAttempt: ExerciseAttemptRecord;
    mistakes: MistakeMemoryItem[];
    loggedMistake: MistakeMemoryItem | null;
  }> {
    return this.request(
      `/api/v1/learners/${encodeURIComponent(userId)}/exercise-attempts`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
  }

  async recordLessonAttempt(
    userId: string,
    payload: RecordLessonAttemptPayload
  ): Promise<{
    lessonAttempt: LessonAttemptRecord;
    lessonAttempts: LessonAttemptRecord[];
    lessonMastery: Record<string, LessonMasteryRecord>;
    xpLedger: XpLedgerEntry[];
    newlyAwardedXp: XpLedgerEntry[];
    activitySummary: ActivityLedgerSummary;
  }> {
    return this.request(
      `/api/v1/learners/${encodeURIComponent(userId)}/lesson-attempts`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
  }

  async saveSpeakingSession(
    userId: string,
    payload: SaveSpeakingSessionPayload
  ): Promise<{
    session: SpeakingSessionRecord;
    speakingSessions: SpeakingSessionRecord[];
    mistakes: MistakeMemoryItem[];
    xpLedger: XpLedgerEntry[];
    newlyAwardedXp: XpLedgerEntry[];
    activitySummary: ActivityLedgerSummary;
  }> {
    return this.request(
      `/api/v1/learners/${encodeURIComponent(userId)}/speaking-sessions`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
  }

  async recordMistakeDrillAttempt(
    userId: string,
    payload: RecordMistakeDrillPayload
  ): Promise<{
    drillAttempt: MistakeDrillAttemptRecord;
    mistakeDrillAttempts: MistakeDrillAttemptRecord[];
    updatedMistake: MistakeMemoryItem;
    mistakes: MistakeMemoryItem[];
    xpLedger: XpLedgerEntry[];
    newlyAwardedXp: XpLedgerEntry[];
    activitySummary: ActivityLedgerSummary;
  }> {
    return this.request(
      `/api/v1/learners/${encodeURIComponent(userId)}/mistakes/${encodeURIComponent(payload.mistakeId)}/drill-attempts`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
  }

  async reportFalseCorrection(
    userId: string,
    payload: ReportFalseCorrectionPayload
  ): Promise<{
    updatedMistake: MistakeMemoryItem;
    mistakes: MistakeMemoryItem[];
  }> {
    return this.request(
      `/api/v1/learners/${encodeURIComponent(userId)}/mistakes/${encodeURIComponent(payload.mistakeId)}/false-correction`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
  }

  async recordTransferAttempt(
    userId: string,
    payload: RecordTransferAttemptPayload
  ): Promise<{
    transferAttempt: TransferAttemptRecord;
    transferAttempts: TransferAttemptRecord[];
    mistakes: MistakeMemoryItem[];
    xpLedger: XpLedgerEntry[];
    newlyAwardedXp: XpLedgerEntry[];
    activitySummary: ActivityLedgerSummary;
  }> {
    return this.request(
      `/api/v1/learners/${encodeURIComponent(userId)}/transfer-attempts`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
  }

  async getMistakes(userId: string): Promise<MistakeMemoryItem[]> {
    return this.request<MistakeMemoryItem[]>(
      `/api/v1/learners/${encodeURIComponent(userId)}/mistakes`,
      { method: 'GET' }
    );
  }

  async getFlaggedMistakes(): Promise<MistakeMemoryItem[]> {
    return this.request<MistakeMemoryItem[]>('/api/v1/admin/flagged-mistakes', {
      method: 'GET',
    });
  }

  async reviewFlaggedMistake(payload: ReviewFlaggedMistakePayload): Promise<{
    updatedMistake: MistakeMemoryItem;
    flaggedMistakes: MistakeMemoryItem[];
    userMistakes?: MistakeMemoryItem[];
  }> {
    return this.request(
      `/api/v1/admin/flagged-mistakes/${encodeURIComponent(payload.mistakeId)}/review`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
  }

  async getAdminOverviewStats(): Promise<AdminOverviewStats> {
    return this.request<AdminOverviewStats>('/api/v1/admin/overview', {
      method: 'GET',
    });
  }

  async listAdminUsers(searchQuery = ''): Promise<AdminUserSummary[]> {
    const qs = searchQuery.trim()
      ? `?q=${encodeURIComponent(searchQuery.trim())}`
      : '';
    return this.request<AdminUserSummary[]>(`/api/v1/admin/users${qs}`, {
      method: 'GET',
    });
  }

  async updateAdminUserAccount(
    targetUserId: string,
    patch: {
      role?: AdminRole;
      accountStatus?: AccountStatus;
      emailVerified?: boolean;
    }
  ): Promise<AdminUserSummary> {
    return this.request<AdminUserSummary>(
      `/api/v1/admin/users/${encodeURIComponent(targetUserId)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(patch),
      }
    );
  }

  async clearLocalAccountData(userId: string): Promise<void> {
    await this.request<void>(`/api/v1/learners/${encodeURIComponent(userId)}`, {
      method: 'DELETE',
    });
    this.setToken(null);
  }
}
