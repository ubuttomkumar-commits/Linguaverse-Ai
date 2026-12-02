/**
 * Cloudflare Turnstile Server-Side Verification (PRD v9.0 Part 17)
 * - Strictly enforces bot verification when TURNSTILE_SECRET_KEY is configured.
 * - Never exposes TURNSTILE_SECRET_KEY to clients or logs.
 * - Fails closed on missing/invalid tokens or upstream rejection when enabled.
 */

export interface TurnstileVerificationResult {
  enforced: boolean;
  ok: boolean;
  errorCode?: string;
}

const TURNSTILE_VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

export async function verifyTurnstileToken(input: {
  secretKey?: string;
  token?: string;
  remoteIp?: string;
  fetchImpl?: typeof fetch;
}): Promise<TurnstileVerificationResult> {
  const secret = (input.secretKey ?? '').trim();
  if (!secret) {
    return { enforced: false, ok: true };
  }

  const token = (input.token ?? '').trim();
  if (!token) {
    return { enforced: true, ok: false, errorCode: 'MISSING_TURNSTILE_TOKEN' };
  }

  const fetcher = input.fetchImpl ?? fetch;
  try {
    const form = new URLSearchParams();
    form.set('secret', secret);
    form.set('response', token);
    if (input.remoteIp && input.remoteIp.trim()) {
      form.set('remoteip', input.remoteIp.trim());
    }

    const response = await fetcher(TURNSTILE_VERIFY_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: form.toString(),
    });

    if (!response.ok) {
      return { enforced: true, ok: false, errorCode: `TURNSTILE_HTTP_${response.status}` };
    }

    const payload = (await response.json().catch(() => null)) as {
      success?: boolean;
      'error-codes'?: string[];
    } | null;

    if (payload?.success === true) {
      return { enforced: true, ok: true };
    }

    return {
      enforced: true,
      ok: false,
      errorCode: payload?.['error-codes']?.[0] ?? 'TURNSTILE_VERIFICATION_FAILED',
    };
  } catch {
    return { enforced: true, ok: false, errorCode: 'TURNSTILE_NETWORK_ERROR' };
  }
}
