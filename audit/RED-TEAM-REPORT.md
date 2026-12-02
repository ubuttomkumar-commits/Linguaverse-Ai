# LINGUAVERSE AI — Red-Team Security Audit & Hardening Report

**Scope**: PRD v6.1 Section 44.1–44.3 & PRD v9.0 Global Production Ecosystem  
**Surfaces Audited**: Learner PWA (`dist/`), Separate Admin Control Center (`dist-admin/`), Cloudflare Worker API (`worker/index.ts`, `worker/routes/*`), Express Local/SSR Parity Server (`server.ts`), D1 Schema (`migrations/0001`–`0007`, 70 tables), and R2/KV Storage Bindings.

---

## Executive Summary

| Attack Domain | Findings Identified | Remediations Applied | Post-Fix Verification |
| --- | --- | --- | --- |
| 1. Authentication, OTP & Sessions | Verified PBKDF2-SHA256 (`100k`), HttpOnly cookies, constant-time OTP comparison, 5-min TTL, 5-attempt lockout, hourly cap, and full session revocation on password reset | Preserved & verified fail-closed `JWT_SIGNING_SECRET` (`>= 32` chars in prod/staging), anti-enumeration generic responses, and zero OTP echo in production | **PASS** (`worker/authSystem.test.ts`, `worker/workerSecurity.test.ts`) |
| 2. Authorization, IDOR & Admin RBAC | Audited all `/api/v1/learners/:userId/*`, `/api/v1/games/*`, `/api/v1/community/*`, and `/api/v1/admin/*` routes | Verified strict `auth.id === userId` ownership guards on every learner route, role allowlists (`super_admin`, `admin`, `learning_manager`, `content_manager`, `compliance_auditor`), and mandatory D1 `audit_logs` on sensitive admin actions | **PASS** (`worker/workerParity.test.ts`, `worker/workerSecurity.test.ts`) |
| 3. AI Prompt Injection & Token Cost Abuse | Found missing global `maxOutputTokens` ceiling and centralized XML boundary breakout neutralization at the Worker Gemini service layer | Added `sanitizeAiPromptInput()` (NUL/control stripping, XML breakout tag neutralization, 12k char prompt cap) + `maxOutputTokens: 2048` cap inside `worker/services/gemini.ts` alongside route-level rate limits and D1 usage logging (`ai_usage_ledger`) | **PASS** (`src/domain/redTeamSecurityEngine.test.ts`) |
| 4. Audio Upload, Transcription & R2 Security | **Medium Finding**: `POST /api/v1/learners/:userId/recordings` and `POST /api/v1/transfer/transcribe` validated `Content-Type` allowlist & size cap, but did not inspect real binary magic-byte headers | Implemented `verifyAudioMagicBytes()` & `decodeBase64PrefixBytes()` in `src/domain/redTeamSecurityEngine.ts` checking WebM EBML (`1A 45 DF A3`), Ogg (`OggS`), WAV (`RIFF....WAVE`), MP3 (`ID3`/frame sync), and MP4 (`ftyp`), rejecting spoofed HTML/SVG/PE/ELF/PDF with HTTP `415 UNSUPPORTED_AUDIO_SIGNATURE` | **PASS** (`src/domain/redTeamSecurityEngine.test.ts`, `worker/workerParity.test.ts`, `worker/workerSecurity.test.ts`) |
| 5. Business Logic, Anti-Cheat & Billing Integrity | Audited XP awarding, game scoring, streak freezes, and subscription webhooks | Verified server-only grading (`gradeGameSubmissionServerSide`), `409 Conflict` replay blocking on `game_sessions`, server-validated Streak Freeze protection, bounded idempotency validation (`validateIdempotencyKey`), and strict `COMMUNITY_DIRECT_MESSAGING_ENABLED = false` | **PASS** (`src/domain/learningGameEngine.test.ts`, `src/domain/redTeamSecurityEngine.test.ts`) |

---

## Detailed Red-Team Scenarios & Test Results

### 1. Authentication & Session Hijacking Resistance
- **Brute-Force & Rate Limiting**: KV/in-memory rate limiters enforce per-IP and per-email limits with `429 Too Many Requests` + `Retry-After` headers across login, signup, forgot-password, and OTP verify endpoints.
- **Account Enumeration**: Forgot-password and OTP initiation routes return identical `200 OK` masked responses for registered and unregistered emails.
- **OTP Security**: 6-digit OTPs are scoped by purpose (`signup_verify` vs `password_reset`), hashed with SHA-256, compared in constant time (`timingSafeHexEqual`), invalidated on resend, expire after 5 minutes, lock after 5 bad guesses, and are never echoed back in staging/production (`shouldExposeDevPreviewOtp`).
- **Session Revocation**: Password resets and explicit logouts atomically mark active `sessions` rows as `revoked_at` in D1 and clear `HttpOnly; Secure; SameSite` cookies.

### 2. Authorization, IDOR & Admin RBAC
- **Learner Resource Isolation**: Every `/api/v1/learners/:userId/*` route verifies `auth.id === userId` (returning `403 Forbidden` on mismatch). Game sessions query `WHERE id = ? AND user_id = ?`, preventing cross-account submission or replay.
- **Admin Separation**: Admin surface builds cleanly into a separate bundle (`dist-admin/`, `admin.html`) and requires elevated RBAC roles verified against D1 on every `/api/v1/admin/*` route. All admin mutations append immutable records to `audit_logs`.

### 3. AI & Prompt Injection Hardening
- **Boundary Escaping**: Learner inputs are wrapped in explicit XML delimiters (`<learner_question>`, `<learner_message>`, `<learner_retry>`) and pre-filtered by `sanitizeAiPromptInput()` to neutralize closing tags (`</learner_input>`, `<system>`) and NUL/control characters.
- **Cost & Token Ceilings**: `worker/services/gemini.ts` enforces a 12,000-character user-prompt ceiling and `maxOutputTokens: 2048` on JSON responses, with automatic failover (`gemini-4-hydrogen` → `gemini-3.1-flash-lite`) and full D1 telemetry logging (`ai_telemetry_events`, `ai_provider_events`, `ai_usage_ledger`).
- **No Secret Exposure**: Gemini API keys exist solely in server/Worker secrets (`process.env` / `c.env`) and never appear in `dist/` or `dist-admin/` bundles.

### 4. File Upload & R2 Object Safety
- **Image Uploads**: `verifyImageMagicBytes()` validates PNG, JPEG, and WebP binary headers and explicitly blocks SVG/XML/HTML/script uploads (`src/domain/securityPolicy.ts`).
- **Audio Uploads & Transcription**: Upgraded `POST /api/v1/learners/:userId/recordings` and `POST /api/v1/transfer/transcribe` to enforce `verifyAudioMagicBytes()` in addition to explicit D1 consent (`store_mic_recordings`), MIME allowlist, and size/duration caps. Spoofed HTML/SVG/EXE/ELF/PDF files disguised as `audio/webm` are rejected with HTTP `415`.
- **R2 Privacy**: Objects are stored under non-public user-scoped keys (`users/{userId}/{assetId}.{ext}`), with retention expiry timestamps and user-triggered deletion (`DELETE /api/v1/replay/sessions/:sessionId/recording` and `DELETE /api/v1/learners/:userId/recordings`).

### 5. Business Logic & Anti-Cheat Controls
- **Evidence-Locked XP & Anti-Replay**: Game answers are graded exclusively server-side; re-submitting a completed `game_sessions` ID returns `409 Conflict` (`SESSION_ALREADY_SUBMITTED`).
- **Vocabulary Mastery Guard**: SRS mastery requires `>= 3` consecutive spaced recalls (`>= 14`-day interval) plus verified active sentence production (`validateActiveSentenceProduction`).
- **Community Safety**: Unmoderated direct messaging remains disabled (`COMMUNITY_DIRECT_MESSAGING_ENABLED = false`), enforcing topic-locked rooms, structured Peer-Fix cards, and one-tap block/report moderation queues.

---

## Verification Evidence
- Static TypeScript check (`npm run lint`): `0` errors
- Full Unit + Worker Security & Parity Suite (`npm test`): **100% PASS** (including `src/domain/redTeamSecurityEngine.test.ts`, `worker/authSystem.test.ts`, `worker/workerSecurity.test.ts`, `worker/workerParity.test.ts`)
- Dependency Audit (`bun audit`): `0` known vulnerabilities
- Client Bundle Secret Scan (`dist/` & `dist-admin/`): `CLEAN_ZERO_SECRETS`
