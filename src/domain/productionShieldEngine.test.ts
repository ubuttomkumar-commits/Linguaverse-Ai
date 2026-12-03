import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildTotpOtpAuthUri,
  evaluateProductionSecurityShield,
  generateBase32Secret,
  generateMfaRecoveryCodes,
  generateTotpCode,
  redactSensitiveObject,
  redactSensitiveString,
  verifyTotpCode,
} from './productionShieldEngine.ts';

describe('Production Security Shield Engine — 4 Layers · 20 Controls', () => {
  it('Shield #19: redacts JWTs, Bearer tokens, API keys, passwords, OTPs, emails, and phones', () => {
    const fakeJwt = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJ1c3JfMTIzNCJ9.abcDEF1234567890';
    const rawLog = `Auth failed for user admin@example.com phone +8801712345678 password=SuperSecret123! Bearer ${fakeJwt} key=cfat_TestSyntheticTokenValue123456`;
    const redacted = redactSensitiveString(rawLog);

    assert.equal(redacted.includes('SuperSecret123!'), false);
    assert.equal(redacted.includes(fakeJwt), false);
    assert.equal(redacted.includes('cfat_TestSyntheticTokenValue123456'), false);
    assert.equal(redacted.includes('admin@example.com'), false);
    assert.equal(redacted.includes('+8801712345678'), false);
    assert.ok(redacted.includes('[REDACTED]'));
    assert.ok(redacted.includes('[REDACTED_API_KEY]'));
    assert.ok(redacted.includes('a***@example.com'));

    const obj = redactSensitiveObject({
      action: 'login',
      password: 'plain-password',
      otpCode: '123456',
      nested: {
        token: 'secret-token-value',
        safeCount: 42,
      },
    }) as Record<string, unknown>;

    assert.equal(obj.password, '[REDACTED]');
    assert.equal(obj.otpCode, '[REDACTED]');
    assert.equal((obj.nested as Record<string, unknown>).token, '[REDACTED]');
    assert.equal((obj.nested as Record<string, unknown>).safeCount, 42);
  });

  it('Shield #9: generates and verifies RFC 6238 TOTP codes with ±1 window and rejects bad codes', async () => {
    // Official RFC 6238 SHA-1 test secret ("12345678901234567890" -> Base32: GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ)
    const rfcSecret = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';
    // At t = 59s (59_000ms), RFC 6238 6-digit TOTP (mod 10^6 of 94287082) === "287082"
    const rfcCode = await generateTotpCode(rfcSecret, 59_000);
    assert.equal(rfcCode, '287082');

    const secret = generateBase32Secret(20);
    assert.ok(secret.length >= 32);

    const uri = buildTotpOtpAuthUri({
      issuer: 'LINGUAVERSE AI Admin',
      accountEmail: 'ops@linguaverse.ai',
      secretBase32: secret,
    });
    assert.ok(uri.startsWith('otpauth://totp/'));
    assert.ok(uri.includes(`secret=${secret}`));

    const nowMs = Date.now();
    const validCode = await generateTotpCode(secret, nowMs);
    assert.match(validCode, /^\d{6}$/);
    assert.equal(await verifyTotpCode(secret, validCode, nowMs), true);
    assert.equal(await verifyTotpCode(secret, validCode, nowMs + 30_000), true);
    assert.equal(await verifyTotpCode(secret, '000000', nowMs + 600_000), false);
    assert.equal(await verifyTotpCode(secret, 'not-a-code', nowMs), false);

    const recovery = generateMfaRecoveryCodes(6);
    assert.equal(recovery.length, 6);
    assert.match(recovery[0], /^[0-9A-F]{5}-[0-9A-F]{5}$/);
  });

  it('evaluates all 4 layers (20 controls) accurately for SHIELDED, HARDENED, and ATTENTION grades', () => {
    const baseSignals = {
      environment: 'production',
      jwtSecretStrong: true,
      corsAllowlistConfigured: true,
      kvEdgeCacheBound: true,
      rateLimitKvBound: true,
      d1DatabaseBound: true,
      r2MediaBucketBound: false,
      cronAutoIngestionActive: true,
      webhooksConfigured: true,
      adminMfa: { enrolled: true, verifiedAt: '2026-12-03T00:00:00.000Z', recoveryCodesRemaining: 6 },
      edgeCacheHits: 120,
      edgeCacheMisses: 12,
      geminiCircuit: {
        state: 'closed' as const,
        consecutiveFailures: 0,
        lastFailureAt: null,
        cooldownUntil: null,
        failoverModel: 'gemini-3.1-flash-lite',
        totalFailovers: 0,
      },
      sourcemapDisabled: true,
      auditRedactionEnabled: true,
      cspHeaderEnabled: true,
      npmAuditVulnerabilities: 0,
    };

    const fullReport = evaluateProductionSecurityShield(baseSignals);
    assert.equal(fullReport.maxScore, 20);
    assert.equal(fullReport.overallScore, 20);
    assert.equal(fullReport.grade, 'SHIELDED');
    assert.equal(fullReport.layers.length, 4);
    assert.deepEqual(
      fullReport.layers.map((l) => l.total),
      [5, 6, 4, 5]
    );

    const withoutMfa = evaluateProductionSecurityShield({
      ...baseSignals,
      adminMfa: { enrolled: false, verifiedAt: null, recoveryCodesRemaining: 0 },
    });
    assert.equal(withoutMfa.overallScore, 19);
    assert.equal(withoutMfa.grade, 'HARDENED');

    const degraded = evaluateProductionSecurityShield({
      ...baseSignals,
      jwtSecretStrong: false,
      npmAuditVulnerabilities: 2,
    });
    assert.equal(degraded.grade, 'ATTENTION');
  });
});
