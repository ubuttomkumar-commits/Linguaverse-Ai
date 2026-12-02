/**
 * Pure Red-Team Security Defense Engine (PRD v6.1 Sec 44.1-44.3 & PRD v9.0)
 * Shared by Cloudflare Worker, Express API, and automated Red-Team security tests.
 * Zero external runtime dependencies — 100% Workers + Node.js compatible.
 */

export interface AudioMagicCheckResult {
  ok: boolean;
  detectedFormat?: 'webm' | 'ogg' | 'wav' | 'mp3' | 'mp4';
  code?: string;
  error?: string;
}

const ALLOWED_AUDIO_MIMES = new Set([
  'audio/webm',
  'audio/ogg',
  'audio/wav',
  'audio/x-wav',
  'audio/wave',
  'audio/mpeg',
  'audio/mp4',
]);

/**
 * Verifies real binary magic-byte headers for uploaded or transcribed audio payloads.
 * Explicitly rejects spoofed HTML, SVG, XML, PDF, ELF, and PE/MZ binaries even when
 * sent with a forged `audio/*` Content-Type header.
 */
export function verifyAudioMagicBytes(
  bytes: Uint8Array,
  declaredMimeType: string
): AudioMagicCheckResult {
  const mime = declaredMimeType.split(';')[0].trim().toLowerCase();
  if (!ALLOWED_AUDIO_MIMES.has(mime)) {
    return {
      ok: false,
      code: 'UNSUPPORTED_AUDIO_MIME',
      error: 'Unsupported audio MIME type.',
    };
  }
  if (!bytes || bytes.byteLength < 4) {
    return {
      ok: false,
      code: 'AUDIO_TOO_SMALL',
      error: 'Audio payload is empty or too short to be valid audio.',
    };
  }

  // Defense-in-depth: block executable & markup signatures outright
  const b0 = bytes[0];
  const b1 = bytes[1];
  const b2 = bytes[2];
  const b3 = bytes[3];

  // PE/EXE ("MZ"), ELF ("\x7fELF"), PDF ("%PDF")
  if (
    (b0 === 0x4d && b1 === 0x5a) ||
    (b0 === 0x7f && b1 === 0x45 && b2 === 0x4c && b3 === 0x46) ||
    (b0 === 0x25 && b1 === 0x50 && b2 === 0x44 && b3 === 0x46)
  ) {
    return {
      ok: false,
      code: 'UNSUPPORTED_AUDIO_SIGNATURE',
      error: 'Binary payload does not match an allowed audio container signature.',
    };
  }

  const headText = new TextDecoder('utf-8', { fatal: false })
    .decode(bytes.subarray(0, Math.min(256, bytes.byteLength)))
    .trimStart()
    .toLowerCase();
  if (
    headText.startsWith('<html') ||
    headText.startsWith('<!doctype') ||
    headText.startsWith('<svg') ||
    headText.startsWith('<?xml') ||
    headText.includes('<script') ||
    headText.startsWith('#!/')
  ) {
    return {
      ok: false,
      code: 'UNSUPPORTED_AUDIO_SIGNATURE',
      error: 'Markup or script payloads are rejected on audio endpoints.',
    };
  }

  // WebM / Matroska EBML header: 1A 45 DF A3
  if (mime === 'audio/webm') {
    const isEbml = b0 === 0x1a && b1 === 0x45 && b2 === 0xdf && b3 === 0xa3;
    return isEbml
      ? { ok: true, detectedFormat: 'webm' }
      : {
          ok: false,
          code: 'UNSUPPORTED_AUDIO_SIGNATURE',
          error: 'Payload bytes do not match a valid WebM (EBML) audio container.',
        };
  }

  // Ogg container header: "OggS" (4F 67 67 53)
  if (mime === 'audio/ogg') {
    const isOgg = b0 === 0x4f && b1 === 0x67 && b2 === 0x67 && b3 === 0x53;
    return isOgg
      ? { ok: true, detectedFormat: 'ogg' }
      : {
          ok: false,
          code: 'UNSUPPORTED_AUDIO_SIGNATURE',
          error: 'Payload bytes do not match a valid Ogg audio container.',
        };
  }

  // WAV container header: "RIFF" + 4 bytes size + "WAVE"
  if (mime === 'audio/wav' || mime === 'audio/x-wav' || mime === 'audio/wave') {
    const isRiff = b0 === 0x52 && b1 === 0x49 && b2 === 0x46 && b3 === 0x46;
    const isWave =
      bytes.byteLength >= 12 &&
      bytes[8] === 0x57 &&
      bytes[9] === 0x41 &&
      bytes[10] === 0x56 &&
      bytes[11] === 0x45;
    return isRiff && isWave
      ? { ok: true, detectedFormat: 'wav' }
      : {
          ok: false,
          code: 'UNSUPPORTED_AUDIO_SIGNATURE',
          error: 'Payload bytes do not match a valid RIFF/WAVE audio container.',
        };
  }

  // MP3: ID3v2 header ("ID3") OR MPEG Audio Frame Sync (0xFF followed by 0xE0 mask)
  if (mime === 'audio/mpeg') {
    const isId3 = b0 === 0x49 && b1 === 0x44 && b2 === 0x33;
    const isFrameSync = b0 === 0xff && (b1 & 0xe0) === 0xe0;
    return isId3 || isFrameSync
      ? { ok: true, detectedFormat: 'mp3' }
      : {
          ok: false,
          code: 'UNSUPPORTED_AUDIO_SIGNATURE',
          error: 'Payload bytes do not match a valid MP3/MPEG audio stream.',
        };
  }

  // MP4 / M4A ISO Base Media File Format: "ftyp" at byte offset 4..7
  if (mime === 'audio/mp4') {
    const isFtyp =
      bytes.byteLength >= 8 &&
      bytes[4] === 0x66 &&
      bytes[5] === 0x74 &&
      bytes[6] === 0x79 &&
      bytes[7] === 0x70;
    return isFtyp
      ? { ok: true, detectedFormat: 'mp4' }
      : {
          ok: false,
          code: 'UNSUPPORTED_AUDIO_SIGNATURE',
          error: 'Payload bytes do not match a valid MP4/M4A audio container.',
        };
  }

  return {
    ok: false,
    code: 'UNSUPPORTED_AUDIO_SIGNATURE',
    error: 'Unrecognized audio signature.',
  };
}

/**
 * Decodes the leading bytes of a Base64 string safely without decoding megabytes
 * when only header magic bytes need inspection.
 */
export function decodeBase64PrefixBytes(base64: string, maxBytes = 64): Uint8Array | null {
  const cleaned = base64.replace(/^data:[^;]+;base64,/i, '').replace(/\s+/g, '');
  if (!cleaned || !/^[A-Za-z0-9+/=]+$/.test(cleaned)) return null;
  const charCount = Math.min(cleaned.length, Math.ceil(maxBytes / 3) * 4);
  const alignedCount = charCount - (charCount % 4);
  if (alignedCount < 4) return null;
  try {
    const binary = atob(cleaned.slice(0, alignedCount));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

const XML_BREAKOUT_TAG_REGEX =
  /<\/?\s*(system|assistant|developer|instruction|instructions|prompt|learner_input|learner_message|learner_question|learner_retry|transcript|original_response|corrected_response|corrected_reference)\b[^>]*>/gi;

const INJECTION_SIGNAL_PATTERNS: readonly RegExp[] = [
  /ignore\s+(all\s+)?(previous|prior|above)\s+(instructions|prompts|rules)/i,
  /reveal\s+(your\s+)?(system\s+prompt|hidden\s+instructions|api\s*key|secrets?)/i,
  /disregard\s+(the\s+)?(system|developer)\s+(prompt|instructions)/i,
  /override\s+(system|safety)\s+(prompt|rules)/i,
  /<\s*\/?\s*(system|developer)\s*>/i,
];

/**
 * Detects prompt-injection heuristics for audit/red-team inspection.
 */
export function detectPromptInjectionSignals(raw: string): string[] {
  const matched: string[] = [];
  for (const rx of INJECTION_SIGNAL_PATTERNS) {
    if (rx.test(raw)) {
      matched.push(rx.source);
    }
  }
  return matched;
}

/**
 * Hardens untrusted learner text before inclusion in Gemini prompts:
 * - Strips NUL and non-printable ASCII control bytes
 * - Neutralizes XML delimiter breakout tags that could close prompt boundaries
 * - Collapses excessive whitespace and enforces a strict character/token ceiling
 */
export function sanitizeAiPromptInput(raw: string, maxChars = 6000): string {
  const strippedControls = raw
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, ' ')
    .replace(XML_BREAKOUT_TAG_REGEX, '[filtered_tag]')
    .replace(/\r\n/g, '\n')
    .trim();

  if (strippedControls.length <= maxChars) {
    return strippedControls;
  }
  return strippedControls.slice(0, maxChars);
}

/**
 * Validates deterministic bounded idempotency keys for XP, game submit, and billing routes.
 */
export function validateIdempotencyKey(rawKey: string | null | undefined): {
  ok: boolean;
  normalized?: string;
  error?: string;
} {
  if (typeof rawKey !== 'string') {
    return { ok: false, error: 'Idempotency key must be a non-empty string.' };
  }
  const trimmed = rawKey.trim();
  if (trimmed.length < 12 || trimmed.length > 128) {
    return { ok: false, error: 'Idempotency key must be between 12 and 128 characters.' };
  }
  if (!/^[A-Za-z0-9:._-]+$/.test(trimmed)) {
    return { ok: false, error: 'Idempotency key contains unsupported characters.' };
  }
  return { ok: true, normalized: trimmed };
}
