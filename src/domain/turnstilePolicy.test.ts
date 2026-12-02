import test from 'node:test';
import assert from 'node:assert/strict';
import { verifyTurnstileToken } from '../../worker/services/turnstile';

test('verifyTurnstileToken bypasses gracefully when TURNSTILE_SECRET_KEY is not configured', async () => {
  const res = await verifyTurnstileToken({ secretKey: '', token: '' });
  assert.equal(res.enforced, false);
  assert.equal(res.ok, true);
});

test('verifyTurnstileToken fails closed on missing token when secret key is configured', async () => {
  const res = await verifyTurnstileToken({ secretKey: '1x0000000000000000000000000000000AA', token: '' });
  assert.equal(res.enforced, true);
  assert.equal(res.ok, false);
  assert.equal(res.errorCode, 'MISSING_TURNSTILE_TOKEN');
});

test('verifyTurnstileToken validates against Cloudflare siteverify payload accurately', async () => {
  const okRes = await verifyTurnstileToken({
    secretKey: 'secret-test',
    token: 'valid-token',
    remoteIp: '203.0.113.5',
    fetchImpl: (async () =>
      new Response(JSON.stringify({ success: true }), { status: 200 })) as typeof fetch,
  });
  assert.equal(okRes.enforced, true);
  assert.equal(okRes.ok, true);

  const badRes = await verifyTurnstileToken({
    secretKey: 'secret-test',
    token: 'bad-token',
    fetchImpl: (async () =>
      new Response(JSON.stringify({ success: false, 'error-codes': ['invalid-input-response'] }), {
        status: 200,
      })) as typeof fetch,
  });
  assert.equal(badRes.enforced, true);
  assert.equal(badRes.ok, false);
  assert.equal(badRes.errorCode, 'invalid-input-response');
});
