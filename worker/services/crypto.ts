import type { SessionJwtPayload } from '../types';

/**
 * Pure Web Crypto API security primitives for Cloudflare Workers (zero Node-only dependencies)
 * - PBKDF2-SHA256 password hashing
 * - Cryptographically uniform 6-digit OTP generation (rejection sampling)
 * - Purpose-scoped SHA-256 OTP & token hashing with constant-time comparison
 * - HMAC-SHA256 JWT signing & verification
 */

const UINT32_MAX_UNBIASED_OTP = Math.floor(0x1_0000_0000 / 1_000_000) * 1_000_000;

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function fromHex(hex: string): Uint8Array<ArrayBuffer> {
  const clean = hex.trim();
  const out = new Uint8Array(new ArrayBuffer(Math.floor(clean.length / 2)));
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function base64UrlEncode(input: Uint8Array | string): string {
  const bytes = typeof input === 'string' ? new TextEncoder().encode(input) : input;
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlDecodeToString(input: string): string {
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
  const pad = normalized.length % 4 === 0 ? '' : '='.repeat(4 - (normalized.length % 4));
  const binary = atob(normalized + pad);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export function generateRandomId(prefix: string): string {
  return `${prefix}_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
}

export function generateSaltHex(byteLength = 16): string {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return toHex(bytes);
}

/**
 * Generates a cryptographically secure, uniformly distributed 6-digit numeric OTP
 * using rejection sampling to eliminate modulo bias.
 */
export function generateSixDigitOtp(): string {
  const arr = new Uint32Array(1);
  while (true) {
    crypto.getRandomValues(arr);
    if (arr[0] < UINT32_MAX_UNBIASED_OTP) {
      return (arr[0] % 1_000_000).toString().padStart(6, '0');
    }
  }
}

export async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return toHex(new Uint8Array(digest));
}

export type WorkerOtpPurpose = 'email_verification' | 'password_reset';

export async function hashScopedOtp(
  email: string,
  code: string,
  purpose: WorkerOtpPurpose
): Promise<string> {
  const tag = purpose === 'password_reset' ? 'lv_pw_reset_otp_v1' : 'lv_otp_v5';
  return sha256Hex(`${email.trim().toLowerCase()}::${code.trim()}::${tag}`);
}

export async function hashOtp(email: string, code: string): Promise<string> {
  return hashScopedOtp(email, code, 'email_verification');
}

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

export async function hashPasswordPbkdf2(
  password: string,
  saltHex: string,
  iterations = 100_000
): Promise<string> {
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const derived = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: fromHex(saltHex),
      iterations,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );
  return `pbkdf2_v1$${iterations}$${toHex(new Uint8Array(derived))}`;
}

export async function verifyPasswordPbkdf2(
  password: string,
  saltHex: string,
  storedHash: string
): Promise<boolean> {
  if (!storedHash.startsWith('pbkdf2_v1$')) {
    return false;
  }
  const parts = storedHash.split('$');
  const iterations = Number(parts[1]) || 100_000;
  const expected = await hashPasswordPbkdf2(password, saltHex, iterations);
  return timingSafeHexEqual(expected, storedHash);
}

export async function signSessionJwt(
  payload: SessionJwtPayload,
  secret: string
): Promise<string> {
  const headerB64 = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payloadB64 = base64UrlEncode(JSON.stringify(payload));
  const signingInput = `${headerB64}.${payloadB64}`;

  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const signature = await crypto.subtle.sign(
    'HMAC',
    key,
    new TextEncoder().encode(signingInput)
  );
  return `${signingInput}.${base64UrlEncode(new Uint8Array(signature))}`;
}

export async function verifySessionJwt(
  token: string,
  secret: string
): Promise<SessionJwtPayload | null> {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const [headerB64, payloadB64, sigB64] = parts;
    const signingInput = `${headerB64}.${payloadB64}`;

    const key = await crypto.subtle.importKey(
      'raw',
      new TextEncoder().encode(secret),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['sign']
    );
    const expectedSig = await crypto.subtle.sign(
      'HMAC',
      key,
      new TextEncoder().encode(signingInput)
    );
    const expectedB64 = base64UrlEncode(new Uint8Array(expectedSig));
    if (!timingSafeHexEqual(expectedB64, sigB64)) return null;

    const parsed = JSON.parse(base64UrlDecodeToString(payloadB64)) as SessionJwtPayload;
    if (!parsed.sub || !parsed.sid || !parsed.exp) return null;
    if (Math.floor(Date.now() / 1000) >= parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}
