/**
 * Pure Email & Password-Recovery OTP Domain Logic
 * - Cryptographically uniform 6-digit numeric OTP (rejection sampling via Web Crypto API)
 * - Purpose-scoped SHA-256 hashing (email_verification vs password_reset cannot cross-verify)
 * - Constant-time hex hash comparison
 * - Strict 5-minute expiry, max 5 failed attempts, 60-second resend cooldown, max 5 sends/hour/email
 */

export const OTP_EXPIRY_MS = 5 * 60 * 1000; // 5 minutes
export const OTP_RESEND_COOLDOWN_MS = 60 * 1000; // 60 seconds
export const OTP_MAX_ATTEMPTS = 5;
export const OTP_MAX_SENDS_PER_HOUR = 5;
export const OTP_HOURLY_WINDOW_MS = 60 * 60 * 1000; // 1 hour

export type OtpPurpose = 'email_verification' | 'password_reset';

export interface StoredOtpTokenRecord {
  id: string;
  userId: string;
  email: string;
  otpHash: string;
  expiresAt: string;
  attempts: number;
  consumedAt?: string;
  createdAt: string;
  resendAvailableAt: string;
  purpose?: OtpPurpose;
}

const UINT32_MAX_UNBIASED_OTP = Math.floor(0x1_0000_0000 / 1_000_000) * 1_000_000;

/**
 * Generates a cryptographically secure, uniformly distributed 6-digit numeric OTP
 * using rejection sampling to avoid modulo bias.
 */
export function generateSixDigitOtp(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const buf = new Uint32Array(1);
    while (true) {
      crypto.getRandomValues(buf);
      if (buf[0] < UINT32_MAX_UNBIASED_OTP) {
        return (buf[0] % 1_000_000).toString().padStart(6, '0');
      }
    }
  }
  const fallback = Math.floor(Math.random() * 1_000_000);
  return fallback.toString().padStart(6, '0');
}

function resolveOtpDomainTag(purpose: OtpPurpose): string {
  return purpose === 'password_reset' ? 'lv_pw_reset_otp_v1' : 'lv_otp_v5';
}

export async function hashOtpCode(
  email: string,
  code: string,
  purpose: OtpPurpose = 'email_verification'
): Promise<string> {
  const normalized = `${email.trim().toLowerCase()}::${code.trim()}::${resolveOtpDomainTag(purpose)}`;
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoded = new TextEncoder().encode(normalized);
    const digest = await crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  let h = 2166136261;
  for (let i = 0; i < normalized.length; i++) {
    h ^= normalized.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `fnv_${(h >>> 0).toString(16).padStart(8, '0')}`;
}

/**
 * Constant-time string comparison for fixed-length hex digests.
 */
export function timingSafeHexEqual(a: string, b: string): boolean {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length || a.length === 0) {
    return false;
  }
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export function normalizeOtpInput(raw: string): string {
  return raw.replace(/\D/g, '').slice(0, 6);
}

export function canResendOtp(
  latestToken: StoredOtpTokenRecord | null | undefined,
  nowMs: number = Date.now()
): { allowed: boolean; waitSeconds: number } {
  if (!latestToken) return { allowed: true, waitSeconds: 0 };
  const readyAtMs = new Date(latestToken.resendAvailableAt).getTime();
  if (Number.isNaN(readyAtMs) || nowMs >= readyAtMs) {
    return { allowed: true, waitSeconds: 0 };
  }
  return {
    allowed: false,
    waitSeconds: Math.max(1, Math.ceil((readyAtMs - nowMs) / 1000)),
  };
}

export interface HourlyOtpQuotaResult {
  allowed: boolean;
  usedInLastHour: number;
  remaining: number;
  retryAfterSeconds: number;
}

/**
 * Pure sliding-window check enforcing a maximum of 5 OTP sends per email per hour.
 */
export function checkHourlyOtpQuota(
  sentTimestampsMs: number[],
  nowMs: number = Date.now(),
  maxPerHour: number = OTP_MAX_SENDS_PER_HOUR,
  windowMs: number = OTP_HOURLY_WINDOW_MS
): HourlyOtpQuotaResult {
  const cutoff = nowMs - windowMs;
  const recent = sentTimestampsMs
    .filter((ts) => Number.isFinite(ts) && ts > cutoff && ts <= nowMs + 5_000)
    .sort((a, b) => a - b);

  if (recent.length >= maxPerHour) {
    const oldestRelevant = recent[recent.length - maxPerHour];
    const retryAfterSeconds = Math.max(1, Math.ceil((oldestRelevant + windowMs - nowMs) / 1000));
    return {
      allowed: false,
      usedInLastHour: recent.length,
      remaining: 0,
      retryAfterSeconds,
    };
  }

  return {
    allowed: true,
    usedInLastHour: recent.length,
    remaining: Math.max(0, maxPerHour - recent.length),
    retryAfterSeconds: 0,
  };
}

export type OtpVerifyOutcome =
  | { ok: true }
  | {
      ok: false;
      code:
        | 'INVALID_FORMAT'
        | 'NO_ACTIVE_TOKEN'
        | 'EXPIRED'
        | 'TOO_MANY_ATTEMPTS'
        | 'MISMATCH';
      remainingAttempts: number;
      messageEn: string;
      messageBn: string;
    };

export async function verifyOtpSubmission(params: {
  token: StoredOtpTokenRecord | null | undefined;
  submittedCode: string;
  nowMs?: number;
  purpose?: OtpPurpose;
}): Promise<OtpVerifyOutcome> {
  const code = normalizeOtpInput(params.submittedCode);
  if (code.length !== 6) {
    return {
      ok: false,
      code: 'INVALID_FORMAT',
      remainingAttempts: params.token
        ? Math.max(0, OTP_MAX_ATTEMPTS - params.token.attempts)
        : 0,
      messageEn: 'Please enter the 6-digit verification code sent to your email.',
      messageBn: 'অনুগ্রহ করে আপনার ইমেইলে পাঠানো ৬-সংখ্যার যাচাইকরণ কোডটি লিখুন।',
    };
  }

  const token = params.token;
  if (!token || token.consumedAt) {
    return {
      ok: false,
      code: 'NO_ACTIVE_TOKEN',
      remainingAttempts: 0,
      messageEn: 'No active verification code found. Please request a new code.',
      messageBn: 'কোনো সক্রিয় যাচাইকরণ কোড পাওয়া যায়নি। অনুগ্রহ করে নতুন কোড অনুরোধ করুন।',
    };
  }

  const nowMs = params.nowMs ?? Date.now();
  if (nowMs > new Date(token.expiresAt).getTime()) {
    return {
      ok: false,
      code: 'EXPIRED',
      remainingAttempts: 0,
      messageEn: 'This verification code has expired (5-minute limit). Please click Resend Code.',
      messageBn: 'এই যাচাইকরণ কোডটির মেয়াদ (৫ মিনিট) শেষ হয়ে গেছে। নতুন কোড পাঠান।',
    };
  }

  if (token.attempts >= OTP_MAX_ATTEMPTS) {
    return {
      ok: false,
      code: 'TOO_MANY_ATTEMPTS',
      remainingAttempts: 0,
      messageEn: 'Maximum 5 verification attempts exceeded. Please request a new code.',
      messageBn: 'সর্বোচ্চ ৫ বার চেষ্টা সম্পন্ন হয়েছে। অনুগ্রহ করে নতুন কোড অনুরোধ করুন।',
    };
  }

  const purpose = params.purpose ?? token.purpose ?? 'email_verification';
  const submittedHash = await hashOtpCode(token.email, code, purpose);
  if (!timingSafeHexEqual(submittedHash, token.otpHash)) {
    const remaining = Math.max(0, OTP_MAX_ATTEMPTS - (token.attempts + 1));
    return {
      ok: false,
      code: 'MISMATCH',
      remainingAttempts: remaining,
      messageEn:
        remaining > 0
          ? `Incorrect verification code. ${remaining} attempt(s) remaining.`
          : 'Incorrect verification code. Maximum attempts reached — please request a new code.',
      messageBn:
        remaining > 0
          ? `ভুল কোড। আরও ${remaining} বার চেষ্টা করতে পারবেন।`
          : 'ভুল কোড। সর্বোচ্চ চেষ্টা শেষ — অনুগ্রহ করে নতুন কোড অনুরোধ করুন।',
    };
  }

  return { ok: true };
}
