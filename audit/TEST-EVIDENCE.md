# LINGUAVERSE AI — Verification & Test Evidence Log (PRD v6.1 → v9.0)

**Latest Verification Date:** 2026-11-29 (PRD v9.0 Full A-to-Z Audit, Build, Test & Deployment Verification)  
**Environment:** Local Node.js + Express (`http://localhost:3000`), Node 22 built-in `node:sqlite` (real SQLite D1 harness), Vite production bundler (`dist/` + `dist-admin/`), Bun audit, and headless Chromium via `playwright-cli`.

### Latest Verified Checkpoint (2026-11-29 — Ultimate Global Edition)
- **Automated Suite (`npm test`):** **261 / 261 PASS** (`0` failed, `0` skipped across `13` suites; includes Immersion Reader, Zero-to-Fluency Beginner Studio, Streak Freeze Protection, Turnstile policy, PWA `offlineSyncQueue`, Weekly Quest, `adminAnalyticsEngine`, and 20-scenario Auth System suites).
- **Database Verification (`npm run verify:db`):** **PASS** (`7` forward migrations `0001`–`0007`, `70` tables, `100%` parity with `schema.sql`, `0` FK violations, idempotent seed, non-destructive upgrade & rollbacks `0007`–`0002`).
- **Dual Production Builds (`npm run build:all`):** **PASS** (Learner `dist/` in `1.26s` + Separate Admin `dist-admin/` in `1.10s`), `npm run verify:smoke` (**6 / 6 PASS**), `bun audit` (`0` vulnerabilities / `219` packages), bundle secret scan (`CLEAN_ZERO_SECRETS`).
- **Playwright Visual & Performance Verification (`1440×900` & `390×844`):** **PASS** — Verified LingQ-style `/app/reader` (click word `"morning"` → Bangla meaning + save to real Vocabulary Bank + mark known), Zero-to-Fluency `/app/beginner` (Visual-First TPR match + Sentence Frames slot builder + mobile Bangla Support wrap fix verified `0px` overflow), `/app/games` (`Streak Freeze Bank` + Daily/Weekly Quests), `/app/community` (`Peer Fix` correction composer), and Separate Admin `/admin.html` 18-section Neural Command Center (`0` app console errors).
- **Critical User Journeys A–I:** All 9 journeys locally verified via automated domain/security/Worker parity suites, local smoke checks, and Playwright browser sessions (external inbox/AI/payment delivery gated strictly on owner secrets).
- **Live Remote Cloudflare Probe (Prior v6.1 Deploy, pre-Migration `0007`):** Worker `/api/health` `HTTP 200` (`265 ms`, `aiConfigured: false`, `emailConfigured: false`), Learner Pages `HTTP 200` (`147 ms`), Admin Pages `HTTP 200` (`266 ms` / `57 ms`). Remote v9.0 GitHub push & Cloudflare deployment remain `BLOCKED` on owner credentials (`hasGit: false`, `GITHUB_TOKEN: false`, `CLOUDFLARE_API_TOKEN: false`, `RESEND_API_KEY: false`, `GEMINI_API_KEY: false`, `TURNSTILE_SECRET_KEY: false`, `ADMIN_BOOTSTRAP_SECRET: false`).

---

## 1. Historical Baseline — Automated Unit, Storage, SQLite D1 Migration & Worker Parity Tests (`LOCALLY VERIFIED`)

- **Baseline Command:** `npm test` (`npx --yes tsx --test src/domain/*.test.ts src/services/storage/localRepository.test.ts worker/workerParity.test.ts worker/workerSecurity.test.ts`)
- **Historical Baseline (2026-11-27):** **191 / 191 PASS** (upgraded sequentially to `206` → `214` → `224` → `242` → **`248 / 248 PASS`** on 2026-11-28).
- **Verified Suites Include:**
  - `src/domain/pwaCompliance.test.ts` — 3/3 tests verifying `public/manifest.webmanifest` contract, PNG magic bytes & exact pixel dimensions for all 4 PNG icons + `icon.svg`, HTML separation between `index.html` and `admin.html`, and `public/sw.js` cache-isolation security guards (`/api/*`, `/admin*`, `Authorization`, `Set-Cookie`, `no-store`, `private`, `CLEAR_USER_CACHES`).
  - `src/domain/adminBootstrapEngine.test.ts` — 5/5 tests covering one-time initial Super Admin provisioning validation, production fail-closed secret policy (`503`), permanent bootstrap lock (`409`), and admin role gating.
  - `src/domain/aiProviderRegistry.test.ts` — 12-provider registry, masked fingerprints, strict model/timeout/retry/quota validation, feature flag bounds.
  - `src/domain/ieltsExamEngine.test.ts` — original IELTS task catalog, word counter, deterministic Reading/Listening objective grading, mandatory truth disclaimers.
  - `src/domain/advancedLearningLabsEngine.test.ts` — Writing Diary validation, Shadowing text-overlap comparison, Human Bridge `user_reported` enforcement, Learning Plateau & Communication Readiness engines.
  - `src/domain/notificationsEngine.test.ts` — notification preferences & quiet-hours validation.
  - `src/domain/paymentWebhookEngine.test.ts`, `authSecurityEngine.test.ts`, `adminGovernanceEngine.test.ts`, `communicationDnaEngine.test.ts`, `dashboardIntelligence.test.ts`, `diagnosticEngine.test.ts`, `mistakeMemoryEngine.test.ts`, `otpVerification.test.ts`, `spacedRepetition.test.ts`, `speakingEngine.test.ts`, `transferLabEngine.test.ts`, `vocabularyEngine.test.ts`.
  - `src/services/storage/localRepository.test.ts` — end-to-end local persistence lifecycle & anti-XP-farming idempotency.
  - `worker/workerParity.test.ts` — real SQLite D1 verification of:
    - `0001 -> 0002 -> 0003 -> 0004` matching canonical `schema.sql` 100% (`ROLLBACK_0004 -> ROLLBACK_0003 -> ROLLBACK_0002` preserving `users`).
    - Auth recovery, session revocation, Parts 06–12 parity, Gemini primary/fallback failover, WAV TTS, R2 owner-scoped delete.
    - P3 Vocabulary SRS, Community/Moderation RBAC, Subscriptions honest `$0` revenue, Gamification server-computed XP.
    - Signed HMAC-SHA256 payment webhooks (`503` unconfigured, `401` tampered, `200` valid, idempotent replay).
    - Full PRD v6.1 Worker parity: `/api/v1/system/status` + security headers, `403` learner RBAC on admin routes, feature flag toggles, 12-provider masked registry (zero raw key leakage), `501` on Worker `rotate-key`, system health (`4` migrations ready), admin suspend session revocation (`401`) & user delete (`200`), IELTS Reading objective grading (`100%`) & attempt history, Human Bridge CRUD (`user_reported`), notification preferences + admin broadcast + mark read.
    - Independent Re-Audit Parity Test #1: `POST /api/v1/admin/curriculum/courses|modules|lessons` + `GET /api/v1/curriculum/overlay` + `GET /api/v1/admin/overview` + `GET/POST /api/v1/admin/flagged-mistakes*` (learner `403`, content manager `200`, D1 persistence & immutable `audit_logs` record).
    - Independent Re-Audit Parity Test #2: `GET /api/health`, `GET /api/v1/auth/csrf`, `DELETE /api/v1/community/posts/:postId` (cross-user `403`, owner `200`), `POST /api/v1/subscriptions/:id/cancel` (cross-user `404`, owner `200`), `POST /api/v1/subscriptions/invoices/:id/refund-request` (`200`), `PATCH /api/v1/admin/support/:ticketId` (learner `403`, admin `200` + audit log), `POST /api/v1/mistakes/report-false-correction` + camelCase `GET /api/v1/admin/flagged-mistakes`, `GET /api/v1/admin/analytics`, and `POST /api/v1/admin/cms/reset`.
    - Worker R2 CMS Media & Cron Scheduled Maintenance Test (#152): `POST /api/v1/admin/media` (valid PNG `201` stored in R2 `MEDIA_BUCKET` + D1 `cms_documents` draft + `audit_logs`; spoofed SVG blocked `400`), `GET /api/v1/media/:filename` (`200` with `Content-Security-Policy: default-src 'none'; sandbox` & `X-Content-Type-Options: nosniff`; path traversal blocked), `DELETE /api/v1/admin/media/:mediaId` (`200` R2 + D1 cleanup), and `runWorkerScheduledMaintenance()` (purges expired sessions/tokens/R2 audio assets and creates idempotent daily `review_reminder` notifications strictly for opted-in verified learners with due SRS vocabulary).
  - `worker/workerSecurity.test.ts` — S6 fail-closed production JWT secret, S7 strict CORS allowlist, S10 D1 consent (`403`) + MIME allowlist (`415`), S11 rate limiting (`Retry-After`).

---

## 2. TypeScript Typecheck, D1 Verifier, Smoke Suite, Dual Builds, Dependency Audit & Secret Scan (`LOCALLY VERIFIED`)

| Check | Command | Exact Result |
| --- | --- | --- |
| TypeScript Lint | `npm run lint` (`tsc --noEmit`) | **PASS** — `0` errors |
| D1 Migration, Upgrade, Seed & Rollback Verifier | `npm run verify:db` (`node scripts/verify-d1-migrations.mjs`) | **PASS** — `forwardMigrationsOnly: true`, `migrationsApplied: 4`, `tablesVerified: 63`, `schemaParity: "100%"`, `integrityCheck: "ok"`, `foreignKeyViolations: 0`, `seedIdempotent: true`, `existingSchemaUpgradePreservedData: true`, `rollbackPreservedUsers: true` |
| Wrangler v4 Pre-Deployment Validation | `npx wrangler deploy --dry-run --env staging\|production` & `npx wrangler d1 migrations list linguaverse-db --local --env production` | **PASS** — Wrangler `4.168.0`, **`0` warnings** across both staging & production (`945.21 KiB` / `189.95 KiB` gzip), isolated D1/R2/KV/vars/crons verified, strictly 4 forward migrations listed |
| Deployment Smoke Suite | `npm run verify:smoke` (`node scripts/smoke-test-deployment.mjs`) | **PASS** — **6 / 6 PASS** (`/api/health`, `/api/v1/system/status`, CMS + Curriculum Overlay, `401` Admin Guard, Learner PWA Manifest/SW, Separate Admin `noindex`) |
| Dual Production Bundles | `npm run build:all` (`vite build` + `vite build --config vite.admin.config.ts`) | **PASS** — clean `dist/` (+ PWA manifest & SW) AND `dist-admin/` (`index.html` & `admin.html`) |
| Dependency Security Audit | `bun audit` | **PASS** — `No vulnerabilities found (checked 273 packages)` |
| Frontend Bundle Secret Scan | `grep -rnE "AIza[0-9A-Za-z_-]{20,}\|sk_live_\|sk_test_\|whsec_\|PRIVATE KEY" dist/ dist-admin/` | **PASS** — `0` raw API keys or secrets across both bundles |

---

## 3. Live Express HTTP Security, RBAC, CSRF & PRD v6.1 Route PoCs (`LOCALLY VERIFIED`)

Executed live against restarted `http://localhost:3000`:
- `GET /api/v1/system/status` -> `200` + `X-Request-Id`, `X-Content-Type-Options: nosniff`, `Permissions-Policy`.
- Spoofed admin headers (`X-Admin-Role: super_admin`, `X-Admin-Email: fake@admin.com`) on `/api/v1/admin/ai-providers`, `/api/v1/admin/feature-flags`, `/api/v1/admin/system-health`, `/api/v1/admin/users`, `/api/v1/examinations/catalog` -> **`401` on all 5**.
- `POST /api/v1/auth/register` without CSRF token -> **`403 INVALID_CSRF`**.
- `GET /api/v1/auth/csrf` -> `200` (32+ char token) -> `POST /api/v1/auth/register` -> **`201`** with `HttpOnly` session cookie + dev OTP -> `POST /api/v1/auth/verify-email` -> **`200`**.
- Verified learner on `/api/v1/admin/ai-providers`, `/api/v1/admin/feature-flags`, `/api/v1/admin/system-health`, `/api/v1/admin/users` -> **`403` on all 4**.
- `GET /api/v1/examinations/catalog` -> `200`; `POST /api/v1/examinations/evaluate` (Reading) -> **`201`** (`objectiveScorePct: 100`).
- `POST /api/v1/human-bridge/logs` -> **`201`** (`evidenceType: 'user_reported'`); `DELETE /api/v1/human-bridge/logs/:id` -> **`200`**.
- `PUT /api/v1/notifications/preferences` -> **`200`**; `GET /api/v1/auth/providers` -> **`200`**.
- **Total (Initial Pass):** **24 / 24 PASS**.
- **Follow-Up Live Admin & Security Parity Pass (2026-11-26, post-fix):** **16 / 16 PASS** against restarted `http://localhost:3000`:
  - `GET /api/health` (`200` + `X-Request-Id`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`), `GET /api/v1/system/status` (`200`), unauth/spoofed admin headers (`401`), missing CSRF mutation (`403`), learner RBAC blocked on `/api/v1/admin/system-health` (`403`).
  - Authenticated `super_admin` E2E verification (with full snapshot restore afterward): `GET /api/v1/admin/ai-providers` (`200`), `POST /api/v1/admin/ai-providers/gemini/health` (`200`), `POST /api/v1/admin/ai-providers/:id/rotate-key` (`200`, verified zero raw key leaked in response), `GET /api/v1/admin/system-health` (`200`, verified normalized `securityEvents[0].category`, `messageEn`, and `counts.persistedNotifications`), `GET /api/v1/admin/users` (`200`), `POST /api/v1/admin/notifications/broadcast` (`201`).
- **Independent Full Re-Audit Express Parity Pass (2026-11-26):**
  - Static PWA & Admin assets: `/manifest.webmanifest`, `/sw.js`, `/pwa-192x192.png`, `/pwa-512x512.png`, `/pwa-maskable-512x512.png`, `/apple-touch-icon.png`, `/admin.html` all `HTTP 200`.
  - Admin bootstrap (`201`) -> repeat lock (`409`) -> learner RBAC block on `/api/v1/admin/overview` & `/api/v1/admin/curriculum/courses` (`403`) -> Admin course publish (`201`) -> public `GET /api/v1/curriculum/overlay` sync (`200`, contains published course) -> learner mistake report (`201`) -> Admin mistake review (`200`) -> server `/api/v1/admin/audit-logs` (`3` recorded server entries).

---

## 4. Real Headless Chromium Browser Verification (`LOCALLY VERIFIED`)

Executed via `playwright-cli` against live `http://localhost:3000`:
- **Auth & OTP UI E2E:** Registered fresh account on `/register`, extracted and entered real 6-digit OTP on `/verify-email`, verified redirect to `/auth/success?flow=verified` and `/onboarding` guard.
- **Desktop (`1440×900`) Verified Routes (all `overflowPx: 0`, `0` application console errors):**
  - `/app/ielts` — Heading `"IELTS & Examination Prep Lab"`, visible `Examination Truth Policy — Practice Estimate Only` banner, 4 skill tabs, original task cards, timer & word counter (`.playwright-cli/final-ielts-desktop.png`).
  - `/app/writing` — Heading `"Writing Diary, Shadowing & Human Bridge"`, 3 tabs (`Writing & Language Diary`, `Shadowing & Chunks`, `Human Communication Bridge`), 8 writing modes, preserved original textarea (`.playwright-cli/final-writing-desktop.png`).
  - `/app/progress` — Verified PRD §33 Learning Plateau & §34 Independent Communication Readiness cards (`hasPlateau: true`, `hasReadiness: true`).
  - `/app/settings` — Verified PRD §35 Notifications & Quiet Hours preferences section (`hasNotifications: true`).
  - `/admin` — Verified RBAC Guard and `Access Restricted (403 — Learner Account Blocked)` view for learner accounts (`.playwright-cli/final-admin-desktop.png`).
- **Mobile (`390×844`) Verified Routes:**
  - `/app/ielts` (`overflowPx: 0`, `.playwright-cli/final-ielts-mobile.png`)
  - `/app/writing` (`overflowPx: 0`)
- **Separate Admin Application (`/admin.html`) Full E2E Verification (`1440×900` & `390×844`):**
  - Live Express HTTP lifecycle: `GET /api/v1/admin/auth/status` (`200`, `bootstrapAvailable: true`) -> `POST /api/v1/admin/auth/bootstrap` (`201`) -> repeat bootstrap (`409`) -> `GET /api/v1/admin/auth/me` (`200`) -> `POST /api/v1/admin/auth/logout` (`200`) -> revoked `/me` (`401`).
  - Real Chromium 12-tab verification (`Overview`, `Website CMS & Analytics`, `Users`, `Curriculum Builder`, `AI Ops & Cost`, `AI & API Providers`, `Reported Mistakes`, `Moderation & Appeals`, `Subscriptions & Support`, `System & Flags`, `Health & Broadcasts`, `Audit Log`): **12 / 12 tabs PASS** with `0` HTTP 4xx/5xx responses, `0` uncaught page errors, `0px` horizontal overflow, reload session persistence, and `Sign Out` -> permanently locked Admin Sign-In screen (`.playwright-cli/separate-admin-bootstrap.png`, `.playwright-cli/separate-admin-all12-tabs.png`, `.playwright-cli/separate-admin-mobile.png`).
  - **Independent Re-Audit Interactive Mutation & PWA Offline E2E (`1440×900`):** Bootstrapped initial `super_admin` in `/admin.html` -> published `"Executive Standup English"` in Curriculum Builder -> confirmed persistence in `/api/v1/curriculum/overlay` across full page reload (`Published Courses: 6`, `Catalog Version: v3`, `Audit Log (3)`, `.playwright-cli/reaudit-admin-curriculum.png`) -> signed out -> verified locked Sign-In screen -> navigated to `/` -> verified manifest (`standalone`, 3 icons, `0px` overflow) -> simulated offline (`context.setOffline(true)`) -> verified `OfflineIndicator` rendered cleanly (`.playwright-cli/reaudit-pwa-offline.png`) -> restored online -> verified indicator cleared (`0` HTTP 5xx, `0` app errors).
- **Console Check:** `0` React/application errors (only expected disabled Vite HMR WebSocket log on `ws://localhost:24678`).

---

## 5. Live Cloudflare Staging Verification & Pending Redeploy (`STAGING VERIFIED` / `FIX READY`)

- **Live Staging URLs (Cloudflare Account `fa6ffb91f755b6a7066cd0cf4ce70556`):**
  - **Learner App URL:** `https://staging.linguaverse-web-1s7.pages.dev` (Pages project: `linguaverse-web`)
  - **Admin Dashboard URL:** `https://staging.linguaverse-admin.pages.dev` (Pages project: `linguaverse-admin`)
  - **Admin Login URL:** `https://staging.linguaverse-admin.pages.dev/` (and `/admin.html`)
  - **Worker API Base URL:** `https://linguaverse-ai-api-staging.uttombarmon45.workers.dev`
  - **API Health Check URL:** `https://linguaverse-ai-api-staging.uttombarmon45.workers.dev/api/health`
- **Live Staging Checks Verified:**
  - `GET /api/health` -> `200 {"ok":true,"service":"linguaverse-ai-worker","env":"staging","aiConfigured":false,"emailConfigured":false}` with security headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, `X-Request-Id`).
  - `GET /api/v1/admin/auth/status` -> `200 {"ok":true,"hasAdminAccount":false,"bootstrapAvailable":true,"requiresBootstrapSecret":true}` (zero lingering default/test Admin account).
  - `POST /api/v1/admin/auth/bootstrap` with invalid secret -> `403 INVALID_BOOTSTRAP_SECRET`; spoofed `X-Admin-Role: super_admin` on `GET /api/v1/admin/overview` -> `401`.
  - Live Staging CORS preflight allows `https://staging.linguaverse-web-1s7.pages.dev` and `https://staging.linguaverse-admin.pages.dev`, and blocks `https://evil.example.com`.
  - Live Chromium E2E on `https://staging.linguaverse-admin.pages.dev/` (`1440×900` & `390×844`): `0px` horizontal overflow, `robots="noindex, nofollow"`, live `/api/v1/admin/auth/status => 200`, `0` uncaught JS errors.
- **Live Staging Bug Caught & Fixed Locally (Ready for Staging Redeploy + GitHub Push):**
  - Chromium E2E against Staging Learner PWA caught `GET /api/v1/cms/public` returning `{"config":null}` on fresh empty D1 (`TypeError: Cannot read properties of null (reading 'sections')` on `/register`).
  - Fixed across `worker/index.ts`, `src/context/CmsContext.tsx`, `src/services/cmsApi.ts`, `scripts/smoke-test-deployment.mjs`, and verified via regression Test #155 (`191 / 191 PASS`), `npx wrangler deploy --env staging --dry-run` (`0` warnings), local `6 / 6` smoke test (`CMS sections=8 + Overlay`), and local Chromium verification of `/` and `/register` (`1440×900` & `390×844`, `0px` overflow, manifest + SW active).
- **Remaining Account / Scope Items:**
  - Redeploying the fresh-D1 CMS fix to Staging Worker & Pages and pushing the new commit to `origin/main` requires fresh `CLOUDFLARE_API_TOKEN` and GitHub PAT after session compaction.
  - Cloudflare R2 requires activation in the Cloudflare Dashboard (`code: 10042`).
  - `GEMINI_API_KEY` and `RESEND_API_KEY` are optional Staging Worker secrets not yet configured (`aiConfigured: false`, `emailConfigured: false`).
  - **`PRODUCTION VERIFIED`:** Intentionally NOT deployed (STAGING-only scope).

---

## 6. High-Performance Optimization Benchmarks & Admin Auth Audit (`LOCALLY VERIFIED` / `READY TO REDEPLOY`)

- **Automated Verification After Optimizations:**
  - `npm run lint`: **0 errors**
  - `npm run verify:db`: **PASS** (`5` forward-only migrations including `0005_performance_indexes.sql`, `63` tables, `100%` parity, full rollback verified)
  - `npm test`: **192 / 192 PASS** (13 suites, including Test #156 verifying `X-Cache: MISS -> HIT`, instant KV invalidation on Admin mutations, and strict `Cache-Control: no-store, no-cache, must-revalidate, private` on `/api/v1/admin/*` and `/api/v1/auth/*`)
  - `npx wrangler deploy --env staging --dry-run`: **PASS** (`998.18 KiB` / `200.25 KiB` gzip, `0` warnings)
- **Bundle Size Comparison (BEFORE vs AFTER):**
  - **Learner PWA (`dist/`)**: Single monolithic entry `4,248.65 kB` (`979.18 kB` gzip) -> **46 lazy chunks**; entry `index-*.js` is `359.44 kB` (`85.15 kB` gzip, **-91.5%**); total desktop initial JS wire transfer `552.8 KB` (vs `983 KB` BEFORE, **-43.8%**); mobile `<768px` skips `vendor-three` (`599.79 kB` / `147.74 kB` gzip, `threeJsLoadedOnMobile: false`), reducing mobile initial JS transfer to ~`405 KB` (**-58.8%**).
  - **Separate Admin App (`dist-admin/`)**: Single monolithic entry `1,282.95 kB` (`328.77 kB` gzip) -> Login initial JS `569.35 kB` (`172.92 kB` gzip; `167.9 KB` wire transfer vs `326 KB` BEFORE, **-48.5%**); `AuthenticatedAdminPortal` (`718.39 kB` / `159.01 kB` gzip) only loads after server-verified Admin auth (`adminPortalLoadedBeforeLogin: false`).
- **Headless Chromium Load & Network Metrics (`playwright-cli`, Lighthouse CLI unavailable in container):**
  - **Learner Desktop (`1440×900`, `dist/`):** `DOMContentLoaded: 249 ms` (vs `802 ms` Staging BEFORE, **-69.0%**), `FCP: 1,520 ms` (vs `1,964 ms` Staging BEFORE, **-22.6%**; full-stack `1,016 ms` vs `2,616 ms` BEFORE, **-61.2%**), `overflowPx: 0` (`.playwright-cli/perf-learner-desktop.png`).
  - **Learner Mobile (`390×844`, `dist/`):** `threeJsLoadedOnMobile: false`, `overflowPx: 0` (`.playwright-cli/perf-learner-mobile.png`).
  - **Admin Login (`1440×900`, `dist-admin/` + full-stack):** Production `FCP: 220 ms` (vs `832 ms` Staging BEFORE, **-73.6%**), `DOMContentLoaded: 174 ms` (vs `717 ms` BEFORE, **-75.7%**), API calls reduced **`6 -> 1`** (`GET /api/v1/admin/auth/status` `200 OK` in `5 ms`, zero `401`s), `overflowPx: 0` (`.playwright-cli/perf-admin-desktop.png`).
- **Worker API Query Consolidation & KV Edge Caching Benchmark:**
  - Live Staging Baseline (BEFORE, no KV cache, Brotli `br`): `/api/health` warm `35 ms`, `/api/v1/system/status` warm `91 ms` (`2` serial D1 queries), `/api/v1/cms/public` warm `88 ms`, `/api/v1/curriculum/overlay` warm `64 ms`, `/api/v1/admin/auth/status` warm `81 ms`.
  - Optimized Worker (AFTER, real SQLite D1 + KV benchmark):
    - `GET /api/v1/cms/public`: `1` D1 query (`MISS`) -> **`0` D1 queries** (`KV HIT`, `public, max-age=30, s-maxage=60, stale-while-revalidate=300`)
    - `GET /api/v1/system/status`: `2 -> 1` D1 query (`MISS`, `0.586 ms` p50) -> **`0` D1 queries** (`KV HIT`, `0.406 ms` p50)
    - `GET /api/v1/curriculum/overlay`: `3` D1 queries (`MISS`, `0.376 ms` p50) -> **`0` D1 queries** (`KV HIT`, `0.199 ms` p50)
    - `GET /api/v1/admin/overview`: **`9 -> 1` data SQL query** (`3` total including session check, `0.823 ms` p50, strict `no-store, private`)
    - `GET /api/v1/admin/system-health`: **`7 -> 2` data SQL queries** (`4` total including session check, `0.837 ms` p50, strict `no-store, private`)
- **Cloudflare Pages `_headers` Verified:**
  - `dist/_headers`: `/assets/*` `public, max-age=31536000, immutable`; `/sw.js`, `/`, `/index.html` `max-age=0, must-revalidate`.
  - `dist-admin/_headers`: `/assets/*` `public, max-age=31536000, immutable`; `/`, `/index.html` `no-store, no-cache, must-revalidate, private` + `X-Robots-Tag: noindex, nofollow`.
- **Admin Login Audit (Live Staging D1 Truth):**
  - `GET https://linguaverse-ai-api-staging.uttombarmon45.workers.dev/api/v1/admin/auth/status` returns `{"ok":true,"hasAdminAccount":false,"bootstrapAvailable":true,"requiresBootstrapSecret":true}`.
  - **No Admin account or pre-seeded password exists on Staging.** One-time Super Admin provisioning at `https://staging.linguaverse-admin.pages.dev/` requires setting/using `ADMIN_BOOTSTRAP_SECRET` on Staging Worker `linguaverse-ai-api-staging`.

---

## 7. Live Staging Blank-Screen Root-Cause Reproduction & Post-Fix Mobile Verification (`FIXED LOCALLY` / `AWAITING CF & GITHUB AUTH`)

- **Live Mobile Chrome (`390×844`) Root-Cause Reproduction on Deployed Staging:**
  - `https://staging.linguaverse-web-1s7.pages.dev/` & `/login` reproduced solid `#05091F` blank screen (`rootChildCount: 0`, `rootTextLen: 0`, `.playwright-cli/live-diag-learner-home-mobile.png`):
    - Live Worker `GET /api/v1/cms/public` returned `{"config":null}` (pre-fix deployment).
    - Pre-fix `index-BNuKe6hs.js` threw uncaught `TypeError: Cannot read properties of null (reading 'sections')` on `/` and `Cannot destructure property 'seo' of 'e' as it is null` on `/login` with no root ErrorBoundary.
  - `https://staging.linguaverse-admin.pages.dev/` rendered `Claim Initial Super Admin` cleanly on mobile (`390×844`, `.playwright-cli/live-diag-admin-mobile.png`).
- **Post-Fix Built Production Verification (`dist/` + `dist-admin/` with `VITE_API_BASE_URL` targeting Staging Worker):**
  - `AuthContext` shrank **`453.13 kB (117.12 kB gzip)` → `59.96 kB (17.86 kB gzip)` (`-86.8%`)** via lazy `LocalPersistenceRepository` split (`localRepoLoaded: false`).
  - Mobile Learner initial JS gzip dropped **`979.18 kB` → `317.94 kB` (`-67.5%`)** (`threeJsLoaded: false`).
  - Desktop Learner built bundle (`1440×900`): `TTFB: 5 ms`, **`FCP: 76 ms`**, **`LCP: 920 ms`**, **`CLS: 0`**, `DCL: 91 ms`, `jsTransferKB: 472.5 KB`, `overflowPx: 0` (`.playwright-cli/fixed-learner-desktop-home.png`).
  - Mobile Learner (`390×844`): `/`, `/login`, `/register` and refreshed nested route `/app/learn` all render real interactive UI with `overflowPx: 0` even under total API/CORS failure (`.playwright-cli/fixed-learner-mobile-home.png`, `.playwright-cli/fixed-learner-mobile-login.png`).
  - Mobile Admin (`390×844`): Renders Admin Sign-In + network Retry Connection banner cleanly (`FCP: 1,188 ms`, `LCP: 1,464 ms`, `CLS: 0`, `jsTransferKB: 169.3 KB`, `apiCount: 1`, `overflowPx: 0`, `.playwright-cli/fixed-admin-mobile-home.png`).
  - Local full-stack smoke suite (`scripts/smoke-test-deployment.mjs`): **6 / 6 PASS**.
- **Remaining Blockers Requiring Owner Credentials:**
  - `wrangler whoami` confirms no `CLOUDFLARE_API_TOKEN` is loaded in this container, and no GitHub PAT/SSH key is configured (`~/.git-credentials` absent). Therefore live Cloudflare Worker/Pages redeploy, remote D1 migration `0005`, live Staging Admin provisioning (`POST /api/v1/admin/auth/bootstrap`), and `git push origin main` are blocked solely by missing cloud/GitHub authentication tokens.

---

## 8. Complete 298-File Project Autopsy & Security Hardening Verification (`LOCALLY VERIFIED`)

- **Automated Verification Gate:**
  - `npm run lint` (`tsc --noEmit`): **PASS (`0` errors)**
  - `npm run verify:db`: **PASS** (`5` forward-only migrations `0001`–`0005`, `63` tables, `100%` parity, `0` FK violations, rollback verified)
  - `npm test`: **194 / 194 PASS** (`0` fail, `0` skipped across `13` suites in `7.59s`), including new regression tests:
    - `worker/workerParity.test.ts` — Admin RBAC vertical privilege escalation, `super_admin` modification/deletion (`403`), invalid role/status (`400`), self-suspend (`400`), and session revocation on demotion to `learner` (`401`).
    - `worker/workerParity.test.ts` — Per-account brute-force lockout (`5` failures across distinct IPs -> `429 ACCOUNT_LOCKED` + `Retry-After`) on both `/api/v1/auth/login` and `/api/v1/admin/auth/login`, plus IP rate limiting (`5/min` -> `429 RATE_LIMITED`) on `/api/v1/admin/auth/bootstrap`.
    - `src/domain/cmsEngine.test.ts` — `sanitizeUrl('//evil.example/phish') === ''`.
  - `npm run build:all`: **PASS** (`dist/` 46 chunks + `dist-admin/`)
  - `npx wrangler deploy --env staging --dry-run`: **PASS** (Wrangler `4.169.0`, `1004.74 KiB` / `201.53 KiB` gzip, `0` warnings)
  - `node scripts/smoke-test-deployment.mjs`: **6 / 6 PASS** (`ok: true`)
  - `bun audit`: **0 vulnerabilities across 273 packages**
- **Headless Chromium Verification (`playwright-cli` on restarted `http://localhost:3000`):**
  - Learner Desktop (`1440×900`, `/`): `textLen: 5509`, `overflowPx: 0` (`.playwright-cli/autopsy-learner-desktop.png`)
  - Learner Mobile (`390×844`, `/`): `textLen: 5399`, `overflowPx: 0` (`.playwright-cli/autopsy-learner-mobile.png`)
  - Learner Login (`/login`): `hasEmailInput: true`, `overflowPx: 0`
  - Separate Admin App (`1440×900`, `/admin.html`): `textLen: 506`, `overflowPx: 0`, renders `"Claim Initial Super Admin"` (`.playwright-cli/autopsy-admin-desktop.png`)
  - Application console errors: **`0`** (only expected disabled-HMR Vite WebSocket connection refused log).

---

## 9. Global Ultra Performance, Realtime SSE, Load Benchmark & 12-Viewport CWV Verification (`LOCALLY VERIFIED`)

- **Automated Verification Gate:**
  - `npm run lint` (`tsc --noEmit`): **PASS (`0` errors)**
  - `npm run verify:db`: **PASS** (`forwardMigrationsOnly: true`, `migrationsApplied: 6`, `tablesVerified: 63`, `schemaParity: "100%"`, `integrityCheck: "ok"`, `foreignKeyViolations: 0`, `seedIdempotent: true`, `existingSchemaUpgradePreservedData: true`, `rollbackPreservedUsers: true`)
  - `npm test`: **204 / 204 PASS** (`0` failed, `0` skipped across `13` suites):
    - `src/domain/queryCache.test.ts` (**5 / 5 PASS**): TTL freshness, in-flight request deduplication, SWR stale serving + background revalidation, prefix invalidation, optimistic mutation commit & error rollback, and `fetchWithTimeout` abort enforcement.
    - `src/domain/realtimeSyncEngine.test.ts` (**4 / 4 PASS**): Bounded exponential backoff with jitter, FIFO event deduplicator eviction, monotonic sequence ordering + heartbeat watchdog staleness, and SSE frame envelope parsing.
    - `worker/workerParity.test.ts` (`Global Performance & Realtime Parity`): Asserts real SQLite `EXPLAIN QUERY PLAN` index usage (`idx_learner_mistakes_user_last_seen`, `idx_lesson_attempts_user_completed`, `idx_community_posts_status_created`, `idx_user_xp_events_user_verified`), parallelized `GET /api/v1/auth/me`, parameterized SQL-filtered `GET /api/v1/admin/users?q=...` + learner `403`, cursor-paginated `GET /api/v1/community/posts?limit=1&before=...`, and authenticated SSE `GET /api/v1/realtime/events` (`401` unauth, `200 text/event-stream`, `no-store` + `private`, `connected` + `notification.created` frames).
  - `npm run build:all`: **PASS**
    - Learner PWA (`dist/`): `dist/assets/index-*.js` **`366.88 kB` raw / `86.45 kB` gzip** (46+ lazy chunks, `vendor-three` `599.79 kB` / `147.74 kB` gzip isolated, `0` dynamic-import warnings, built in `1.30s`).
    - Separate Admin App (`dist-admin/`): `dist-admin/assets/admin-*.js` **`96.35 kB` raw / `26.17 kB` gzip**, **`0` Learner/Three.js chunk leakage**, `0` warnings, built in `1.03s`.
  - `npx wrangler deploy --env staging --dry-run` & `--env production --dry-run`: **PASS** (Wrangler `4.169.0`, `Total Upload: 1011.84 KiB / gzip: 203.25 KiB`, `[placement] mode = "smart"` accepted, `0` warnings on both environments).
  - `node scripts/smoke-test-deployment.mjs` (against `http://localhost:3000`): **6 / 6 PASS**.
- **Local Concurrent HTTP Load Benchmark (400 requests @ 20 concurrent connections on `http://127.0.0.1:3000`):**
  - `GET /api/v1/system/status`: **1,222.4 RPS** | `p50: 9.61ms` | `p95: 15.36ms` | `p99: 16.66ms` | `max: 17.10ms` | `0` errors
  - `GET /api/v1/cms/public`: **1,064.2 RPS** | `p50: 10.17ms` | `p95: 17.15ms` | `p99: 18.42ms` | `max: 18.73ms` | `0` errors
  - `GET /api/v1/curriculum/overlay`: **1,498.4 RPS** | `p50: 7.49ms` | `p95: 11.72ms` | `p99: 12.42ms` | `max: 12.62ms` | `0` errors
  - `GET /api/health`: **294.6 RPS** | `p50: 12.81ms` | `p95: 186.29ms` | `p99: 249.82ms` | `0` errors
  - Unauthenticated `GET /api/v1/realtime/events`: **`401`** (strictly blocked)
  - Post-load recovery `GET /api/health`: **`1.14ms`**, `ok: true`
- **Real Headless Chromium 12-Viewport & Core Web Vitals Matrix (`playwright-cli` on `http://localhost:3000`):**
  - **Learner PWA (`/`) — All 12 Viewports (`0px` horizontal overflow on every viewport):** `320×568`, `360×740`, `375×812`, `390×844`, `414×896`, `430×932`, `768×1024`, `1024×768`, `1280×800`, `1440×900`, `1920×1080`, and mobile landscape `844×390`.
  - **Separate Admin App (`/admin.html`) — All 4 Viewports (`0px` horizontal overflow):** `320×568`, `390×844`, `768×1024`, `1440×900`.
  - **Measured Core Web Vitals & Interaction Timing:**
    - Mobile (`390×844`): **TTFB `68.8ms`**, **FCP `148ms`**, **LCP `148ms`**, **CLS `0.044`** (`.playwright-cli/r1-mobile.png`).
    - Desktop (`1440×900`): **TTFB `25.7–97.8ms`**, **FCP `616ms`**, **CLS `0.0000–0.0056`** (`.playwright-cli/r1-desktop.png`).
    - Interactive Click-to-Paint Latency (INP proxy on Live Demo analyzer): **`50.8ms`**.
  - **Live Authenticated SSE Stream in Chromium:** `POST /api/v1/auth/register` (`201`) → `GET /api/v1/realtime/events` (`200`, `Content-Type: text/event-stream; charset=utf-8`, `Cache-Control: no-store, private`, `hasConnectedFrame: true`).
  - **External Scope Disclosure:** Multi-region WAN edge probes (US/EU/APAC/South Asia), real-device throttled Lighthouse runs, live Cloudflare Staging/Production redeploy, remote D1 migration `0005`/`0006`, and `git push origin main` are **BLOCKED** by missing external tokens/multi-region runners in this sandbox.

---

## 10. Critical Production Blank-Screen Recovery & Mandatory Scenarios A–M (`LOCALLY VERIFIED` / `EXTERNAL DEPLOY BLOCKED`)

- **Live Staging Reproduction (`https://staging.linguaverse-web-1s7.pages.dev`):**
  - Cold visit rendered full landing page at `[837ms]` from default CMS state, then crashed at `[11640ms]` (`[16719ms]` / `317ms` on reload) with `TypeError: Cannot read properties of null (reading 'sections')` because live Staging Worker `GET /api/v1/cms/public` still serves `{"config":null}` to the stale pre-fix `index-BNuKe6hs.js` bundle lacking `RootErrorBoundary`.
- **Automated Gate (Post-Hardening):**
  - `npm run lint` (`tsc --noEmit`): **PASS (`0` errors)**
  - `npm test`: **206 / 206 PASS** (`0` fail, `0` skipped, `13` suites — includes `src/domain/bootRecovery.test.ts` and expanded `src/domain/pwaCompliance.test.ts` SW v4 & watchdog checks)
  - `npm run verify:db`: **PASS** (`6` migrations `0001`–`0006`, `63` tables, `100%` parity)
  - `npm run build:all`: **PASS** (`dist/assets/index-*.js` `369.57 kB` / `87.64 kB` gzip; `dist-admin/assets/admin-*.js` `97.00 kB` / `26.42 kB` gzip)
  - `bun audit`: **0 vulnerabilities across 273 packages**
  - Bundle secret scan (`dist/` + `dist-admin/`): **`BUNDLE_SECRET_SCAN_CLEAN`** (`0` hits)
  - `npx wrangler deploy --env staging --dry-run` & `--env production --dry-run`: **PASS** (`1011.84 KiB` / `203.25 KiB` gzip, `0` warnings)
  - `node scripts/smoke-test-deployment.mjs`: **6 / 6 PASS**
- **Mandatory Deployment Regression Scenarios A–M (Built `dist/` served on `http://127.0.0.1:4173` in Headless Chromium):**
  - **A (Direct Homepage Load):** `mounted: true`, `rootChildren: 1`, `textLen: 5509` — **PASS** (`.playwright-cli/recovery-prod-desktop.png`)
  - **B (Repeated Reloads 5×):** `reloads: 5`, `allNonBlank: true` — **PASS**
  - **C (Fresh Browser Session `390×844`):** `mounted: true`, `textLen: 5414`, `overflowPx: 0` — **PASS**
  - **D (Internal Route Navigation `/` -> `/login` -> `/register`):** `loginPath: "/login"`, `hasEmailInput: true` — **PASS**
  - **E & F (Direct Nested Route `/app/learn` + Reload):** `finalPath: "/login"`, `mounted: true`, `textLen: 398` — **PASS**
  - **G (Language Switch `EN` -> `বাংলা` -> `EN`):** `bn: true`, `en: true` — **PASS**
  - **H (Mobile Nav `390×844`):** `overflowPx: 0`, `mobileMenuOpened: true` — **PASS** (`.playwright-cli/recovery-prod-mobile.png`)
  - **I (Simulated `{"config":null}` CMS + `500` Auth API):** `mounted: true`, `textLen: 5524` (zero blank screen) — **PASS**
  - **J (Simulated Slow Network API):** `nonBlocking: true` (rendered full landing page before API resolved) — **PASS**
  - **K (Blocked Entry JS Boot Watchdog Recovery):** `title: "Unable to Finish Loading"`, `hasRetryBtn: true` — **PASS**
  - **L (Production Assets HTTP/MIME Check):** `/` (`200 text/html`), `/assets/index-*.js` (`200 text/javascript`), `/assets/index-*.css` (`200 text/css`), `/sw.js` (`200 text/javascript`), `/manifest.webmanifest` (`200 application/manifest+json`) — **PASS**
  - **M (Zero Blank Screen & Zero Uncaught Page Errors):** `pageErrors: []` — **PASS**
- **External Blockers (Resolved on 2026-11-28 — see Section 11 below):** Resolved via authorized GitHub push and Cloudflare Staging + Production deployments.

---

## 11. Live GitHub CI, Staging & Production Verification Evidence (2026-11-28)

### GitHub & CI/CD
- **Repository:** `https://github.com/ubuttomkumar-commits/Linguaverse-Ai` (`main`)
- **Commit Pushed:** `9d4fc8dd8366d43892d11af54859cf639d2e191b` (prior to docs/SW follow-up commit)
- **GitHub Actions CI Run `#46124166122`:** `status: completed` | `conclusion: success` (`https://github.com/ubuttomkumar-commits/Linguaverse-Ai/actions/runs/46124166122`)

### Cloudflare Staging Deployment & Live Checks
- **D1 (`linguaverse-db-staging`, `19181902-a6d5-4d95-9d5f-a7e71016ecc9`):** `0005_performance_indexes.sql` (`✅`, 8 cmds / `1.91ms`), `0006_global_query_indexes.sql` (`✅`, 11 cmds / `1.88ms`).
- **Worker (`linguaverse-ai-api-staging`):** Version `4e404245-e170-4d5b-89ce-c4afc061d6ad`
  - `GET /api/health` -> `HTTP 200` (`146ms`), `{"ok":true,"service":"linguaverse-ai-worker","env":"staging","aiConfigured":false,"emailConfigured":false}`
  - `GET /api/v1/cms/public` -> `HTTP 200`, valid full CMS payload, `access-control-allow-origin: https://staging.linguaverse-web-1s7.pages.dev`, `cache-control: public, max-age=30, s-maxage=60, stale-while-revalidate=300`
- **Pages Deployments:**
  - `linguaverse-web` (branch `staging`): `9d3b3bcf` -> `https://staging.linguaverse-web-1s7.pages.dev`
  - `linguaverse-admin` (branch `staging`): `50659b66` -> `https://staging.linguaverse-admin.pages.dev`
- **Live Staging Browser Checks (Headless Chromium):**
  - Homepage: `mounted: true`, `rootChildren: 1`, `textLen: 5509` — **PASS**
  - Repeated Reloads (`5×`): `minTextLen: 5509`, `allNonBlank: true` — **PASS**
  - Simulated `{"config":null}` CMS: `mounted: true`, `textLen: 5509` — **PASS**
  - `/login` & `/register`: `hasEmailInput: true` on both — **PASS**
  - `EN ⇄ বাংলা`: `bnRendered: true`, `enRestored: true` — **PASS**
  - Mobile `390×844`: `textLen: 5414`, `overflowPx: 0` — **PASS**
  - Service Worker: `active: https://staging.linguaverse-web-1s7.pages.dev/sw.js`, `cacheKeys: ["linguaverse-shell-v4","linguaverse-fonts-v4"]`, `controlled: true` on reload — **PASS**
  - Admin Portal (`#admin-root`): `mounted: true`, `adminRootChildren: 1`, `textLen: 524`, `hasEmailInput: true` — **PASS**
  - Uncaught `pageErrors`: `[]`, `hasReactDevWarning: false` — **PASS**

### Cloudflare Production Deployment & Live Checks
- **D1 (`linguaverse-db`, `820f66eb-f97d-4b9a-a516-467d01578c4c`):** Migrations `0001`–`0006` + `db/seeds/seed_reference_data.sql` applied (`wrangler d1 migrations list`: `✅ No migrations to apply!`).
- **Worker (`linguaverse-ai-api-prod`):** Version `d5d22bdd-01ee-466e-9191-c96929af7a60`
  - `GET /api/health` -> `HTTP 200` (`155ms`), `{"ok":true,"service":"linguaverse-ai-worker","env":"production","aiConfigured":false,"emailConfigured":false}`
  - `GET /api/v1/cms/public` -> `HTTP 200`, `access-control-allow-origin: https://linguaverse-web-1s7.pages.dev`, `access-control-allow-credentials: true`
- **Pages Deployments:**
  - `linguaverse-web` (branch `main`): `6c24a980` -> `https://linguaverse-web-1s7.pages.dev`
  - `linguaverse-admin` (branch `main`): `15c9740b` -> `https://linguaverse-admin.pages.dev`
- **Live Production Asset HTTP/MIME Verification:**
  - `/` -> `HTTP 200 | text/html; charset=utf-8`
  - `/assets/index-DGRrbeSu.js` -> `HTTP 200 | application/javascript`
  - `/assets/index-nRVljr71.css` -> `HTTP 200 | text/css; charset=utf-8`
  - `/sw.js` -> `HTTP 200 | application/javascript`
  - `/manifest.webmanifest` -> `HTTP 200 | application/manifest+json`
  - `https://linguaverse-admin.pages.dev/` -> `HTTP 200 | text/html; charset=utf-8`
- **Live Production Browser Checks (Headless Chromium):**
  - Homepage: `mounted: true`, `rootChildren: 1`, `textLen: 5509` — **PASS**
  - Repeated Reloads (`5×`): `minTextLen: 5509`, `allNonBlank: true` — **PASS**
  - Service Worker: `active: https://linguaverse-web-1s7.pages.dev/sw.js`, `controlled: true`, `cacheKeys: ["linguaverse-shell-v4","linguaverse-fonts-v4"]` — **PASS**
  - `EN ⇄ বাংলা`: `bnRendered: true`, `enRestored: true` — **PASS**
  - `/login` & `/register`: `hasEmailInput: true` on both — **PASS**
  - Simulated `{"config":null}` CMS: `mounted: true`, `textLen: 5509` — **PASS**
  - Production Admin Portal (`#admin-root`): `mounted: true`, `adminRootChildren: 1`, `textLen: 716`, displays fail-closed `ADMIN_BOOTSTRAP_SECRET` notice cleanly — **PASS**
  - Uncaught `pageErrors`: `[]`, `hasReactDevWarning: false` — **PASS**

---

## 9. Critical Authentication & Registration System Repair Verification (2026-11-28)

### Read-Only Remote D1 Forensic Evidence
- **Production D1 (`linguaverse-db`, `820f66eb-f97d-4b9a-a516-467d01578c4c`)**: `SELECT COUNT(*) AS user_count FROM users` -> `0` rows; schema verified (`email TEXT NOT NULL UNIQUE`, `idx_users_email` present).
- **Staging D1 (`linguaverse-db-staging`, `19181902-a6d5-4d95-9d5f-a7e71016ecc9`)**: `SELECT COUNT(*) AS user_count FROM users` -> `3` rows; schema verified (`email TEXT NOT NULL UNIQUE`, `idx_users_email` present).

### 20-Scenario Automated Auth Suite (`worker/authSystem.test.ts` via `npm test`)
- **Result:** **214 / 214 PASS** (`0` failed, `0` cancelled, `0` skipped across `13` suites).
- **All 20 Mandatory Auth Scenarios Verified:**
  1. New Gmail registration (`fresh.learner.2026@gmail.com`) -> `201`, session cookie + JWT issued.
  2. Second valid email (`second.learner@outlook.com`) -> `201`, coexists independently.
  3. Uppercase email (`UpperCase.User@GMAIL.COM`) -> stored normalized lowercase.
  4. Whitespace-padded email (`   spaced.gmail@gmail.com   `) -> trimmed & lowercase.
  5. Existing email (exact, uppercase, whitespace variants) -> `409 EMAIL_EXISTS`, zero duplicate rows.
  6. Invalid emails (`not-an-email`, `missing@tld`, `bad space@gmail.com`, `@gmail.com`) -> `400 INVALID_EMAIL`.
  7. Weak/common passwords (`short1`, `12345678`, `password`, `onlyletters`, `qwerty123`) -> `400 WEAK_PASSWORD`.
  8. Mismatched password confirmation (`validateRegistrationFields`) -> field error returned.
  9. Valid login (mixed-case/whitespace email + `rememberMe: false` `Max-Age=86400`) -> `200`.
  10. Incorrect password -> `401 INVALID_CREDENTIALS` (generic anti-enumeration message).
  11. Password reset (`forgot-password` -> `reset-password/validate` -> weak password `400` -> valid `reset-password` `200`, all prior sessions revoked, old password `401`, new password `200`).
  12. Email OTP verification (bad OTP `400`, valid 6-digit OTP `200`, consumed OTP `400`, production never echoes `devPreviewOtp`).
  13. Session persistence (`GET /api/v1/auth/me` via both `Cookie: lv_session=...` and `Authorization: Bearer ...` -> `200`).
  14. Logout (`POST /api/v1/auth/logout` -> `204`, `Max-Age=0`, session `revoked_at` set, subsequent `/me` -> `401`).
  15. Concurrent duplicate registration (`Promise.all` bypassing pre-check -> atomic SQLite `UNIQUE` catch returns `[201, 409 EMAIL_EXISTS]`, zero `500`s, `1` row in `users`).
  16. Persistence across server/store restart (isolated disk store via `LINGUAVERSE_AUTH_STORE_PATH` -> session, login, duplicate `409`, and logout verified across fresh disk reads).
  17. Root-cause regression (`cloudflare-d1` mode via `orchestrateRegister`/`orchestrateLogin`/`orchestrateLogout` + real `CloudflareD1Repository`): verified `POST /api/v1/auth/register`, `/login`, and `/logout` are each called **EXACTLY ONCE** (`syncServer*` calls = `0`).
  18. Protected user routes (`/api/v1/auth/me`, `/api/v1/learners/:id/profile`): `401` unauth, `403` unverified, `403` cross-user, `200` own verified profile.
  19. Protected admin routes (`/api/v1/admin/overview`, `/api/v1/admin/users`): `401` unauth, `403` learner role.
  20. Auth rate limiting & brute-force lockout (`429 RATE_LIMITED` + `Retry-After: 60` on registration flood; `429 ACCOUNT_LOCKED` + `Retry-After` after 5 wrong login attempts).

### Build, Smoke, Wrangler & Live Browser Verification
- `npm run verify:db`: **PASS** (`6` migrations, `63` tables, `100%` parity, `0` FK violations).
- `npm run build:all`: **PASS** (`dist/` + `dist-admin/`); bundle secret scan: **CLEAN**.
- `npx wrangler deploy --env staging --dry-run` & `--env production --dry-run`: **PASS** (`0` warnings).
- `node scripts/smoke-test-deployment.mjs`: **6 / 6 PASS**.
- Headless Chromium live E2E (`http://localhost:3000`, `1440×900` & `390×844`): `registerStatuses: [201, 409]`, `duplicateErrorShown: true`, `recoveryLinkCount: 2` (`Sign in instead` & `Reset password`), `prefilledEmailMatches: true`, `mobileOverflowPx: 0`, screenshot `.playwright-cli/auth-duplicate-recovery-mobile.png` verified.
- **Pending Live Cloud Redeploy:** GitHub push and Cloudflare Staging/Production Worker & Pages redeploy require refreshed `GITHUB_TOKEN` and `CLOUDFLARE_API_TOKEN` credentials.







