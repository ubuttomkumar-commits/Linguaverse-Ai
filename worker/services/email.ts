import type { WorkerEnv } from '../types';

/**
 * Cloudflare Workers Transactional Email Service (Zero Node-only deps; native fetch)
 * - Supports Resend (`RESEND_API_KEY`) and Brevo (`EMAIL_PROVIDER_API_KEY`)
 * - Verified sender via `EMAIL_FROM` secret/env var (never exposed to frontend)
 * - Professional bilingual HTML + plain-text templates for Email Verification & Password Recovery OTPs
 * - Bounded retry on transient 5xx / 429 / network timeout (never retries 4xx misconfiguration)
 * - Never logs OTP codes or API credentials
 */

export type EmailDeliveryStatus = 'sent' | 'provider_not_configured' | 'delivery_failed';

export interface WorkerEmailResult {
  delivered: boolean;
  provider: 'resend' | 'brevo' | 'none';
  status: EmailDeliveryStatus;
  attempts: number;
  messageId?: string;
  error?: string;
}

const EMAIL_REQUEST_TIMEOUT_MS = 10_000;
const EMAIL_MAX_ATTEMPTS = 2;

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function parseSenderAddress(fromAddress: string): { name: string; email: string } {
  const match = fromAddress.match(/^(.*?)<([^>]+)>$/);
  if (match) {
    return {
      name: match[1].trim().replace(/^"|"$/g, '') || 'LINGUAVERSE AI',
      email: match[2].trim(),
    };
  }
  return { name: 'LINGUAVERSE AI', email: fromAddress.trim() };
}

export function buildWorkerOtpHtml(recipientName: string, otpCode: string): string {
  const safeName = escapeHtml(recipientName.trim()) || 'Learner';
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
    <title>Verify Your Email — LINGUAVERSE AI</title>
  </head>
  <body style="margin:0;padding:24px;background:#050914;color:#e2e8f0;font-family:Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;">
    <div style="max-width:540px;margin:0 auto;background:#0B122B;border:1px solid #1e3a5f;border-radius:16px;padding:32px;">
      <div style="font-size:12px;font-weight:700;letter-spacing:0.12em;color:#00D9FF;text-transform:uppercase;">
        LINGUAVERSE AI · EMAIL VERIFICATION
      </div>
      <h1 style="margin:14px 0 10px;font-size:22px;line-height:1.3;color:#ffffff;">
        Verify Your Email · আপনার ইমেইল যাচাই করুন
      </h1>
      <p style="margin:0 0 18px;font-size:14px;line-height:1.65;color:#cbd5e1;">
        Hi ${safeName}, enter this 6-digit one-time verification code to confirm your email address and activate your LINGUAVERSE AI account.
        <br/><br/>
        প্রিয় ${safeName}, আপনার ইমেইল ঠিকানা নিশ্চিত করতে এবং LINGUAVERSE AI অ্যাকাউন্ট সক্রিয় করতে নিচের ৬-সংখ্যার কোডটি ব্যবহার করুন।
      </p>
      <div style="background:#05091F;border:1px solid #00D9FF;border-radius:12px;padding:20px;text-align:center;margin:22px 0;">
        <span style="font-family:'SFMono-Regular',Consolas,'Liberation Mono',Menlo,monospace;font-size:34px;font-weight:700;letter-spacing:10px;color:#ffffff;">
          ${otpCode}
        </span>
      </div>
      <p style="margin:0 0 10px;font-size:13px;line-height:1.6;color:#94a3b8;">
        <strong style="color:#e2e8f0;">Security notice:</strong> This code expires in <strong>5 minutes</strong> and allows at most 5 verification attempts. Never share this code with anyone.
      </p>
      <p style="margin:0;font-size:12px;line-height:1.6;color:#64748b;">
        মেয়াদ ৫ মিনিট (সর্বোচ্চ ৫ বার চেষ্টা)। আপনি এই অ্যাকাউন্টটি তৈরি না করে থাকলে এই ইমেইলটি নিরাপদে উপেক্ষা করতে পারেন।
      </p>
    </div>
  </body>
</html>`;
}

export function buildWorkerOtpText(recipientName: string, otpCode: string): string {
  const safeName = recipientName.trim() || 'Learner';
  return [
    'LINGUAVERSE AI — Verify Your Email',
    '',
    `Hi ${safeName},`,
    '',
    `Your 6-digit LINGUAVERSE AI verification code is: ${otpCode}`,
    '',
    'This code expires in 5 minutes (maximum 5 verification attempts) and can only be used once.',
    'Never share this code with anyone.',
    '',
    'If you did not create a LINGUAVERSE AI account, you can safely ignore this email.',
  ].join('\n');
}

export function buildWorkerPasswordResetOtpHtml(recipientName: string, otpCode: string): string {
  const safeName = escapeHtml(recipientName.trim()) || 'Learner';
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
    <title>Password Reset Verification Code — LINGUAVERSE AI</title>
  </head>
  <body style="margin:0;padding:24px;background:#050914;color:#e2e8f0;font-family:Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;">
    <div style="max-width:540px;margin:0 auto;background:#0B122B;border:1px solid #4c1d95;border-radius:16px;padding:32px;">
      <div style="font-size:12px;font-weight:700;letter-spacing:0.12em;color:#A78BFA;text-transform:uppercase;">
        LINGUAVERSE AI · PASSWORD RECOVERY
      </div>
      <h1 style="margin:14px 0 10px;font-size:22px;line-height:1.3;color:#ffffff;">
        Reset Your Password · পাসওয়ার্ড রিসেট কোড
      </h1>
      <p style="margin:0 0 18px;font-size:14px;line-height:1.65;color:#cbd5e1;">
        Hi ${safeName}, we received a request to reset your LINGUAVERSE AI password. Enter the 6-digit security code below to continue.
        <br/><br/>
        প্রিয় ${safeName}, আপনার LINGUAVERSE AI পাসওয়ার্ড রিসেট করার অনুরোধ পাওয়া গেছে। এগিয়ে যেতে নিচের ৬-সংখ্যার কোডটি লিখুন।
      </p>
      <div style="background:#05091F;border:1px solid #8B5CF6;border-radius:12px;padding:20px;text-align:center;margin:22px 0;">
        <span style="font-family:'SFMono-Regular',Consolas,'Liberation Mono',Menlo,monospace;font-size:34px;font-weight:700;letter-spacing:10px;color:#ffffff;">
          ${otpCode}
        </span>
      </div>
      <p style="margin:0 0 10px;font-size:13px;line-height:1.6;color:#94a3b8;">
        <strong style="color:#e2e8f0;">Security notice:</strong> This code expires in <strong>5 minutes</strong> (max 5 attempts). Completing a password reset automatically signs out all active sessions.
      </p>
      <p style="margin:0;font-size:12px;line-height:1.6;color:#64748b;">
        আপনি যদি পাসওয়ার্ড রিসেট অনুরোধ না করে থাকেন তবে এই ইমেইলটি উপেক্ষা করুন — আপনার অ্যাকাউন্ট সুরক্ষিত রয়েছে।
      </p>
    </div>
  </body>
</html>`;
}

export function buildWorkerPasswordResetOtpText(recipientName: string, otpCode: string): string {
  const safeName = recipientName.trim() || 'Learner';
  return [
    'LINGUAVERSE AI — Password Recovery Code',
    '',
    `Hi ${safeName},`,
    '',
    `Your 6-digit LINGUAVERSE AI password recovery code is: ${otpCode}`,
    '',
    'This code expires in 5 minutes (maximum 5 attempts) and can only be used once.',
    'Completing a password reset signs out all active sessions for your security.',
    '',
    'If you did not request a password reset, you can safely ignore this email.',
  ].join('\n');
}

function isRetryableStatus(status: number): boolean {
  return status === 408 || status === 429 || status >= 500;
}

async function fetchWithTimeout(url: string, init: RequestInit): Promise<Response> {
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller
    ? setTimeout(() => controller.abort(), EMAIL_REQUEST_TIMEOUT_MS)
    : null;
  try {
    return await fetch(url, {
      ...init,
      signal: controller?.signal,
    });
  } finally {
    if (timer !== null) clearTimeout(timer);
  }
}

async function sleepMs(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

async function dispatchWorkerTransactionalEmail(
  env: WorkerEnv,
  params: {
    toEmail: string;
    recipientName: string;
    subject: string;
    html: string;
    text: string;
  }
): Promise<WorkerEmailResult> {
  const resendKey = env.RESEND_API_KEY?.trim();
  const brevoKey = env.EMAIL_PROVIDER_API_KEY?.trim();
  const fromAddress =
    env.EMAIL_FROM?.trim() || 'LINGUAVERSE AI <noreply@linguaverse.ai>';

  if (!resendKey && !brevoKey) {
    return {
      delivered: false,
      provider: 'none',
      status: 'provider_not_configured',
      attempts: 0,
      error: 'Transactional email provider secret (RESEND_API_KEY or EMAIL_PROVIDER_API_KEY) is not configured.',
    };
  }

  const provider: 'resend' | 'brevo' = resendKey ? 'resend' : 'brevo';
  let lastError = 'Email delivery failed.';

  for (let attempt = 1; attempt <= EMAIL_MAX_ATTEMPTS; attempt += 1) {
    try {
      let res: Response;
      if (provider === 'resend') {
        res = await fetchWithTimeout('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${resendKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from: fromAddress,
            to: [params.toEmail],
            subject: params.subject,
            html: params.html,
            text: params.text,
          }),
        });
      } else {
        const sender = parseSenderAddress(fromAddress);
        res = await fetchWithTimeout('https://api.brevo.com/v3/smtp/email', {
          method: 'POST',
          headers: {
            'api-key': brevoKey!,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            sender,
            to: [{ email: params.toEmail, name: params.recipientName.trim() || 'Learner' }],
            subject: params.subject,
            htmlContent: params.html,
            textContent: params.text,
          }),
        });
      }

      if (res.ok) {
        const body = (await res.json().catch(() => ({}))) as { id?: string; messageId?: string };
        return {
          delivered: true,
          provider,
          status: 'sent',
          attempts: attempt,
          messageId: body.id || body.messageId,
        };
      }

      lastError = `${provider === 'resend' ? 'Resend' : 'Brevo'} HTTP ${res.status}`;
      if (!isRetryableStatus(res.status) || attempt === EMAIL_MAX_ATTEMPTS) {
        return {
          delivered: false,
          provider,
          status: 'delivery_failed',
          attempts: attempt,
          error: lastError,
        };
      }
    } catch (err) {
      lastError =
        err instanceof Error && err.name === 'AbortError'
          ? 'Email provider request timed out'
          : err instanceof Error
            ? err.message
            : 'Email provider network error';
      if (attempt === EMAIL_MAX_ATTEMPTS) {
        return {
          delivered: false,
          provider,
          status: 'delivery_failed',
          attempts: attempt,
          error: lastError,
        };
      }
    }

    await sleepMs(150 * attempt);
  }

  return {
    delivered: false,
    provider,
    status: 'delivery_failed',
    attempts: EMAIL_MAX_ATTEMPTS,
    error: lastError,
  };
}

export async function sendWorkerOtpEmail(
  env: WorkerEnv,
  params: { toEmail: string; recipientName: string; otpCode: string }
): Promise<WorkerEmailResult> {
  return dispatchWorkerTransactionalEmail(env, {
    toEmail: params.toEmail,
    recipientName: params.recipientName,
    subject: 'Your LINGUAVERSE AI verification code',
    html: buildWorkerOtpHtml(params.recipientName, params.otpCode),
    text: buildWorkerOtpText(params.recipientName, params.otpCode),
  });
}

export async function sendWorkerPasswordResetOtpEmail(
  env: WorkerEnv,
  params: { toEmail: string; recipientName: string; otpCode: string }
): Promise<WorkerEmailResult> {
  return dispatchWorkerTransactionalEmail(env, {
    toEmail: params.toEmail,
    recipientName: params.recipientName,
    subject: 'Your LINGUAVERSE AI password recovery code',
    html: buildWorkerPasswordResetOtpHtml(params.recipientName, params.otpCode),
    text: buildWorkerPasswordResetOtpText(params.recipientName, params.otpCode),
  });
}
