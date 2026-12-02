# LINGUAVERSE AI — Real Gmail OTP Email Delivery & Cloudflare Secrets Setup

This guide documents how to enable live Gmail/inbox delivery for **Email Verification OTP** and **Forgot Password OTP** on Cloudflare Workers (`linguaverse-ai-api-staging` and `linguaverse-ai-api-prod`).

## 1. Architecture Overview

- **Runtime**: Cloudflare Workers native `fetch()` (`worker/services/email.ts`) and Express parity (`server/emailService.ts`) — zero Node-only email dependencies.
- **Supported Providers**:
  1. **Resend** (Recommended primary): `RESEND_API_KEY` -> `POST https://api.resend.com/emails`
  2. **Brevo** (Fallback/alternative): `EMAIL_PROVIDER_API_KEY` -> `POST https://api.brevo.com/v3/smtp/email`
- **Templates**: Professional bilingual HTML + plain-text (`text` / `textContent`) templates for both Email Verification OTP and Password Recovery OTP.
- **Security Controls**:
  - Unbiased cryptographically random 6-digit OTP (`crypto.getRandomValues` rejection sampling)
  - SHA-256 purpose-scoped hashing (`email_verification` vs `password_reset` cannot cross-verify) with constant-time comparison
  - 5-minute OTP expiry, maximum 5 failed attempts, 60-second resend cooldown, maximum 5 OTP sends per email per hour
  - Previous unconsumed OTPs are immediately invalidated whenever a new OTP is issued or the pending email is changed
  - Rate limiting by both IP and email address
  - Zero OTP leakage in staging/production responses or logs
  - Bounded retry (max 2 attempts) on transient `5xx`/`429`/timeout errors; immediate honest failure reporting on `4xx` credential/domain errors (never simulates success)

## 2. Configure Verified Sender Domain (Required for Gmail Deliverability)

Before sending to `@gmail.com` inboxes, verify your sending domain (e.g., `linguaverse.ai` or `mail.linguaverse.ai`) with your chosen provider:

1. Create a Resend account (or Brevo account) and add your sending domain.
2. Add the provider's DNS records in Cloudflare DNS:
   - **SPF** (`TXT`): authorize Resend/Brevo sending hosts.
   - **DKIM** (`TXT` / `CNAME`): cryptographic signature keys provided by Resend/Brevo.
   - **DMARC** (`TXT` on `_dmarc.<yourdomain>`): e.g., `v=DMARC1; p=quarantine; rua=mailto:dmarc@linguaverse.ai`.
3. Confirm the domain status is **Verified** in your provider dashboard.
4. Choose a verified sender address matching that domain, e.g.:
   `LINGUAVERSE AI <noreply@linguaverse.ai>`

## 3. Set Cloudflare Worker Secrets (Never Commit Keys to Git)

### Staging Worker (`linguaverse-ai-api-staging`)
```bash
npx wrangler secret put RESEND_API_KEY --env staging
# (Optional alternative to Resend)
# npx wrangler secret put EMAIL_PROVIDER_API_KEY --env staging
```
Verify `EMAIL_FROM` in `wrangler.toml` `[env.staging.vars]` matches your verified sender domain.

### Production Worker (`linguaverse-ai-api-prod`)
```bash
npx wrangler secret put RESEND_API_KEY --env production
# (Optional alternative to Resend)
# npx wrangler secret put EMAIL_PROVIDER_API_KEY --env production
```
Verify `EMAIL_FROM` in `wrangler.toml` `[env.production.vars]` matches your verified sender domain.

## 4. Deploy Workers & Frontend

```bash
npm test
npm run build:all

# Deploy staging API & verify health
npx wrangler deploy --env staging
curl -s https://linguaverse-ai-api-staging.uttombarmon45.workers.dev/api/v1/health
# Confirm: "emailConfigured": true

# Deploy production API & verify health
npx wrangler deploy --env production
curl -s https://linguaverse-ai-api-prod.uttombarmon45.workers.dev/api/v1/health
# Confirm: "emailConfigured": true
```

## 5. Live Gmail Acceptance Checklist

Once `RESEND_API_KEY` (or `EMAIL_PROVIDER_API_KEY`) is configured and deployed:
1. Open `/register` and sign up with a real `@gmail.com` address.
2. Confirm `/verify-email` shows **"Verify Your Email"** and the masked email address without any unconfigured warning.
3. Confirm the real email arrives in Gmail with both HTML styling and plain-text fallback.
4. Test an incorrect 6-digit code -> confirm clear remaining-attempts error.
5. Test **Change email** -> confirm old code is rejected and a fresh OTP arrives at the new email.
6. Enter the valid 6-digit OTP -> confirm email is verified and the account activates.
7. Open `/forgot-password` -> request a 6-digit recovery OTP -> verify -> set a new password -> confirm previous sessions are signed out and login succeeds with the new password.
