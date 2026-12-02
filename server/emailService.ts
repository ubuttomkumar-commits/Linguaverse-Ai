/**
 * Server-side Transactional Email Delivery (Node/Express local & full-stack server)
 * - Supports Resend (`RESEND_API_KEY`) and Brevo (`EMAIL_PROVIDER_API_KEY`) via native fetch()
 * - Professional bilingual HTML + plain-text templates for Email Verification & Password Recovery
 * - Bounded retry on transient 5xx / 429 / network timeouts (zero retries on 4xx misconfiguration)
 * - Never exposes API credentials or logs OTP codes
 */

export type ServerEmailDeliveryStatus = 'sent' | 'provider_not_configured' | 'delivery_failed';

export interface OtpEmailRequest {
  toEmail: string;
  recipientName: string;
  otpCode: string;
}

export interface OtpEmailResult {
  delivered: boolean;
  provider: 'resend' | 'brevo' | 'none';
  status: ServerEmailDeliveryStatus;
  attempts: number;
  messageId?: string;
  error?: string;
}

const SERVER_EMAIL_TIMEOUT_MS = 10_000;
const SERVER_EMAIL_MAX_ATTEMPTS = 2;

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

export function buildBilingualOtpHtml(recipientName: string, otpCode: string): string {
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
        Hi ${safeName}, use the 6-digit verification code below to confirm your email and activate your LINGUAVERSE AI account.
        <br/><br/>
        প্রিয় ${safeName}, আপনার LINGUAVERSE AI অ্যাকাউন্ট সক্রিয় করতে নিচের ৬-সংখ্যার কোডটি ব্যবহার করুন।
      </p>
      <div style="background:#05091F;border:1px solid #00D9FF;border-radius:12px;padding:20px;text-align:center;margin:22px 0;">
        <span style="font-family:'SFMono-Regular',Consolas,'Liberation Mono',Menlo,monospace;font-size:34px;font-weight:700;letter-spacing:10px;color:#ffffff;">
          ${otpCode}
        </span>
      </div>
      <p style="margin:0 0 10px;font-size:13px;line-height:1.6;color:#94a3b8;">
        <strong style="color:#e2e8f0;">Security notice:</strong> This code expires in <strong>5 minutes</strong> (maximum 5 attempts). Never share this code with anyone.
      </p>
      <p style="margin:0;font-size:12px;line-height:1.6;color:#64748b;">
        এই কোডটি ৫ মিনিট কার্যকর থাকবে। আপনি যদি অ্যাকাউন্ট তৈরি না করে থাকেন তবে এই ইমেইলটি উপেক্ষা করুন।
      </p>
    </div>
  </body>
</html>`;
}

export function buildBilingualOtpText(recipientName: string, otpCode: string): string {
  const safeName = recipientName.trim() || 'Learner';
  return [
    'LINGUAVERSE AI — Verify Your Email',
    '',
    `Hi ${safeName},`,
    '',
    `Your 6-digit LINGUAVERSE AI verification code is: ${otpCode}`,
    '',
    'This code expires in 5 minutes (maximum 5 attempts) and can only be used once.',
    'If you did not create this account, you can safely ignore this email.',
  ].join('\n');
}

export function buildBilingualPasswordResetOtpHtml(recipientName: string, otpCode: string): string {
  const safeName = escapeHtml(recipientName.trim()) || 'Learner';
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
    <title>Password Recovery Code — LINGUAVERSE AI</title>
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
        Hi ${safeName}, enter the 6-digit security code below to reset your LINGUAVERSE AI password.
        <br/><br/>
        প্রিয় ${safeName}, আপনার LINGUAVERSE AI পাসওয়ার্ড রিসেট করতে নিচের ৬-সংখ্যার কোডটি লিখুন।
      </p>
      <div style="background:#05091F;border:1px solid #8B5CF6;border-radius:12px;padding:20px;text-align:center;margin:22px 0;">
        <span style="font-family:'SFMono-Regular',Consolas,'Liberation Mono',Menlo,monospace;font-size:34px;font-weight:700;letter-spacing:10px;color:#ffffff;">
          ${otpCode}
        </span>
      </div>
      <p style="margin:0 0 10px;font-size:13px;line-height:1.6;color:#94a3b8;">
        <strong style="color:#e2e8f0;">Security notice:</strong> This code expires in <strong>5 minutes</strong> (max 5 attempts). Resetting your password signs out all active sessions.
      </p>
      <p style="margin:0;font-size:12px;line-height:1.6;color:#64748b;">
        আপনি যদি এই অনুরোধ না করে থাকেন তবে এই ইমেইলটি নিরাপদে উপেক্ষা করুন।
      </p>
    </div>
  </body>
</html>`;
}

export function buildBilingualPasswordResetOtpText(recipientName: string, otpCode: string): string {
  const safeName = recipientName.trim() || 'Learner';
  return [
    'LINGUAVERSE AI — Password Recovery Code',
    '',
    `Hi ${safeName},`,
    '',
    `Your 6-digit LINGUAVERSE AI password recovery code is: ${otpCode}`,
    '',
    'This code expires in 5 minutes (maximum 5 attempts) and can only be used once.',
    'Resetting your password signs out all active sessions.',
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
    ? setTimeout(() => controller.abort(), SERVER_EMAIL_TIMEOUT_MS)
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

async function dispatchServerTransactionalEmail(params: {
  toEmail: string;
  recipientName: string;
  subject: string;
  html: string;
  text: string;
}): Promise<OtpEmailResult> {
  const resendKey = process.env.RESEND_API_KEY?.trim();
  const brevoKey = process.env.EMAIL_PROVIDER_API_KEY?.trim();
  const fromAddress =
    process.env.EMAIL_FROM?.trim() || 'LINGUAVERSE AI <noreply@linguaverse.ai>';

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

  for (let attempt = 1; attempt <= SERVER_EMAIL_MAX_ATTEMPTS; attempt += 1) {
    try {
      let response: Response;
      if (provider === 'resend') {
        response = await fetchWithTimeout('https://api.resend.com/emails', {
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
        response = await fetchWithTimeout('https://api.brevo.com/v3/smtp/email', {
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

      if (response.ok) {
        const body = (await response.json().catch(() => ({}))) as { id?: string; messageId?: string };
        return {
          delivered: true,
          provider,
          status: 'sent',
          attempts: attempt,
          messageId: body.id || body.messageId,
        };
      }

      lastError = `${provider === 'resend' ? 'Resend' : 'Brevo'} HTTP ${response.status}`;
      if (!isRetryableStatus(response.status) || attempt === SERVER_EMAIL_MAX_ATTEMPTS) {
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
      if (attempt === SERVER_EMAIL_MAX_ATTEMPTS) {
        return {
          delivered: false,
          provider,
          status: 'delivery_failed',
          attempts: attempt,
          error: lastError,
        };
      }
    }

    await new Promise((r) => setTimeout(r, 150 * attempt));
  }

  return {
    delivered: false,
    provider,
    status: 'delivery_failed',
    attempts: SERVER_EMAIL_MAX_ATTEMPTS,
    error: lastError,
  };
}

export async function sendOtpEmailFromServer(req: OtpEmailRequest): Promise<OtpEmailResult> {
  return dispatchServerTransactionalEmail({
    toEmail: req.toEmail,
    recipientName: req.recipientName,
    subject: 'Your LINGUAVERSE AI verification code',
    html: buildBilingualOtpHtml(req.recipientName, req.otpCode),
    text: buildBilingualOtpText(req.recipientName, req.otpCode),
  });
}

export async function sendPasswordResetOtpEmailFromServer(
  req: OtpEmailRequest
): Promise<OtpEmailResult> {
  return dispatchServerTransactionalEmail({
    toEmail: req.toEmail,
    recipientName: req.recipientName,
    subject: 'Your LINGUAVERSE AI password recovery code',
    html: buildBilingualPasswordResetOtpHtml(req.recipientName, req.otpCode),
    text: buildBilingualPasswordResetOtpText(req.recipientName, req.otpCode),
  });
}

export interface PasswordResetEmailRequest {
  toEmail: string;
  recipientName: string;
  resetUrl: string;
}

export function buildBilingualResetHtml(recipientName: string, resetUrl: string): string {
  const safeName = escapeHtml(recipientName.trim()) || 'Learner';
  const safeUrl = resetUrl.replace(/["<>]/g, '');
  return `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:24px;background:#05091F;color:#e2e8f0;font-family:Inter,Arial,sans-serif;">
    <div style="max-width:520px;margin:0 auto;background:#0B122C;border:1px solid #312e81;border-radius:16px;padding:32px;">
      <div style="font-size:13px;font-weight:700;letter-spacing:0.08em;color:#00D9FF;text-transform:uppercase;">
        LINGUAVERSE AI · THE LANGUAGE PORTAL
      </div>
      <h1 style="margin:14px 0 8px;font-size:22px;color:#ffffff;">
        Reset Your Password · পাসওয়ার্ড রিসেট করুন
      </h1>
      <p style="margin:0 0 18px;font-size:14px;line-height:1.6;color:#cbd5e1;">
        Hi ${safeName}, we received a request to reset your LINGUAVERSE AI password. Use the secure single-use button below within 15 minutes.
        <br/>
        প্রিয় ${safeName}, আপনার LINGUAVERSE AI পাসওয়ার্ড রিসেট করার অনুরোধ পাওয়া গেছে। আগামী ১৫ মিনিটের মধ্যে নিচের লিংকটি ব্যবহার করুন।
      </p>
      <div style="margin:24px 0;text-align:center;">
        <a href="${safeUrl}" style="display:inline-block;background:linear-gradient(95deg,#7C3AED,#00D9FF);color:#ffffff;text-decoration:none;font-weight:700;font-size:14px;padding:12px 28px;border-radius:10px;">
          Reset Password
        </a>
      </div>
      <p style="margin:0;font-size:12px;line-height:1.6;color:#94a3b8;">
        For your security, resetting your password revokes all active sessions. If you did not request this, you can safely ignore this email.
      </p>
    </div>
  </body>
</html>`;
}

export function buildBilingualResetText(recipientName: string, resetUrl: string): string {
  const safeName = recipientName.trim() || 'Learner';
  return [
    'LINGUAVERSE AI — Reset Your Password',
    '',
    `Hi ${safeName},`,
    '',
    'Use this single-use link within 15 minutes to reset your password:',
    resetUrl,
    '',
    'For your security, resetting your password revokes all active sessions.',
    'If you did not request this, you can safely ignore this email.',
  ].join('\n');
}

export async function sendPasswordResetEmailFromServer(
  req: PasswordResetEmailRequest
): Promise<OtpEmailResult> {
  return dispatchServerTransactionalEmail({
    toEmail: req.toEmail,
    recipientName: req.recipientName,
    subject: 'Reset your LINGUAVERSE AI password',
    html: buildBilingualResetHtml(req.recipientName, req.resetUrl),
    text: buildBilingualResetText(req.recipientName, req.resetUrl),
  });
}
