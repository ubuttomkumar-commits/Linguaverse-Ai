import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  canResendOtp,
  checkHourlyOtpQuota,
  generateSixDigitOtp,
  hashOtpCode,
  OTP_EXPIRY_MS,
  OTP_HOURLY_WINDOW_MS,
  OTP_MAX_ATTEMPTS,
  OTP_MAX_SENDS_PER_HOUR,
  OTP_RESEND_COOLDOWN_MS,
  timingSafeHexEqual,
  verifyOtpSubmission,
  type StoredOtpTokenRecord,
} from './otpVerification.ts';

describe('Real Gmail OTP Verification & Password Recovery Domain Engine', () => {
  it('generates uniformly distributed 6-digit numeric OTP codes and purpose-scoped SHA-256 hashes', async () => {
    for (let i = 0; i < 200; i++) {
      const code = generateSixDigitOtp();
      assert.match(code, /^\d{6}$/);
    }

    const sample = '583921';
    const hash1 = await hashOtpCode('User@Gmail.com', sample, 'email_verification');
    const hash2 = await hashOtpCode('user@gmail.com', sample, 'email_verification');
    const hashReset = await hashOtpCode('user@gmail.com', sample, 'password_reset');
    const hashOther = await hashOtpCode('user@gmail.com', '000000', 'email_verification');

    assert.equal(hash1, hash2);
    assert.equal(hash1.length, 64);
    assert.notEqual(hash1, hashReset, 'Verification and password-reset OTP hashes must be domain-separated');
    assert.notEqual(hash1, hashOther);
    assert.equal(timingSafeHexEqual(hash1, hash2), true);
    assert.equal(timingSafeHexEqual(hash1, hashReset), false);
    assert.equal(timingSafeHexEqual('', ''), false);
  });

  it('enforces 5-minute OTP expiry, rejects wrong codes, cross-purpose codes, and 5-attempt lockout', async () => {
    assert.equal(OTP_EXPIRY_MS, 5 * 60 * 1000);
    assert.equal(OTP_MAX_ATTEMPTS, 5);
    assert.equal(OTP_RESEND_COOLDOWN_MS, 60 * 1000);
    assert.equal(OTP_MAX_SENDS_PER_HOUR, 5);

    const now = Date.parse('2026-06-15T10:00:00.000Z');
    const code = '482913';
    const token: StoredOtpTokenRecord = {
      id: 'otp_1',
      userId: 'usr_1',
      email: 'learner@gmail.com',
      otpHash: await hashOtpCode('learner@gmail.com', code, 'email_verification'),
      expiresAt: new Date(now + OTP_EXPIRY_MS).toISOString(),
      resendAvailableAt: new Date(now + OTP_RESEND_COOLDOWN_MS).toISOString(),
      attempts: 0,
      createdAt: new Date(now).toISOString(),
      purpose: 'email_verification',
    };

    const okRes = await verifyOtpSubmission({
      token,
      submittedCode: '482913',
      nowMs: now + 4 * 60 * 1000,
      purpose: 'email_verification',
    });
    assert.equal(okRes.ok, true);

    // Cross-purpose submission must fail even with identical code
    const crossPurposeRes = await verifyOtpSubmission({
      token,
      submittedCode: '482913',
      nowMs: now + 60_000,
      purpose: 'password_reset',
    });
    assert.equal(crossPurposeRes.ok, false);
    if (!crossPurposeRes.ok) {
      assert.equal(crossPurposeRes.code, 'MISMATCH');
    }

    const wrongRes = await verifyOtpSubmission({
      token,
      submittedCode: '111111',
      nowMs: now + 60_000,
    });
    assert.equal(wrongRes.ok, false);
    if (!wrongRes.ok) {
      assert.equal(wrongRes.code, 'MISMATCH');
      assert.equal(wrongRes.remainingAttempts, OTP_MAX_ATTEMPTS - 1);
    }

    const expiredRes = await verifyOtpSubmission({
      token,
      submittedCode: code,
      nowMs: now + OTP_EXPIRY_MS + 1000,
    });
    assert.equal(expiredRes.ok, false);
    if (!expiredRes.ok) {
      assert.equal(expiredRes.code, 'EXPIRED');
      assert.match(expiredRes.messageEn, /5-minute/i);
    }

    const lockedRes = await verifyOtpSubmission({
      token: { ...token, attempts: OTP_MAX_ATTEMPTS },
      submittedCode: code,
      nowMs: now + 30_000,
    });
    assert.equal(lockedRes.ok, false);
    if (!lockedRes.ok) {
      assert.equal(lockedRes.code, 'TOO_MANY_ATTEMPTS');
    }
  });

  it('enforces 60-second resend cooldown and maximum 5 OTP sends per email per hour', () => {
    const now = Date.parse('2026-06-15T10:00:00.000Z');
    const token: StoredOtpTokenRecord = {
      id: 'otp_2',
      userId: 'usr_1',
      email: 'learner@gmail.com',
      otpHash: 'abc',
      expiresAt: new Date(now + OTP_EXPIRY_MS).toISOString(),
      resendAvailableAt: new Date(now + OTP_RESEND_COOLDOWN_MS).toISOString(),
      attempts: 0,
      createdAt: new Date(now).toISOString(),
    };

    const tooSoon = canResendOtp(token, now + 20_000);
    assert.equal(tooSoon.allowed, false);
    assert.equal(tooSoon.waitSeconds, 40);

    const ready = canResendOtp(token, now + 61_000);
    assert.equal(ready.allowed, true);
    assert.equal(ready.waitSeconds, 0);

    // Hourly 5-send quota
    const fourRecent = [
      now - 50 * 60_000,
      now - 40 * 60_000,
      now - 20 * 60_000,
      now - 5 * 60_000,
    ];
    const q4 = checkHourlyOtpQuota(fourRecent, now);
    assert.equal(q4.allowed, true);
    assert.equal(q4.remaining, 1);

    const fiveRecent = [...fourRecent, now - 60_000];
    const q5 = checkHourlyOtpQuota(fiveRecent, now);
    assert.equal(q5.allowed, false);
    assert.equal(q5.remaining, 0);
    assert.ok(q5.retryAfterSeconds > 0 && q5.retryAfterSeconds <= 600);

    // Once oldest ages out past 1 hour, sending is allowed again
    const qAfterHour = checkHourlyOtpQuota(
      fiveRecent,
      now - 50 * 60_000 + OTP_HOURLY_WINDOW_MS + 1000
    );
    assert.equal(qAfterHour.allowed, true);
  });
});
