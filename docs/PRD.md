# LINGUAVERSE AI — Consolidated Master PRD Reference (v6.1 → v9.0)

**Status:** PRD v6.1 Stabilized + PRD v9.0 Upgrade Implemented Locally  
**Audience:** Bangla-speaking and global English learners (`Pre-A1` through `C2`) with full `EN` ⇄ `বাংলা` bilingual localization  
**Core Invariant:** Zero fake scores, zero fabricated completions, zero unverified claims, and server-authoritative validation across auth, games, AI evaluation, and admin operations.

---

## 1. Platform Architecture Summary

| Surface / Layer | Implementation | Notes |
| :--- | :--- | :--- |
| **Learner Web / PWA** | React 19 + TypeScript + Vite (`index.html` → `dist/`) | Bilingual EN/বাংলা, Service Worker v4 (`public/sw.js`), lazy-loaded chunks |
| **Separate Admin Application** | Isolated Vite build (`admin.html` → `dist-admin/`) | Zero public signup, one-time initial `super_admin` bootstrap, strict RBAC |
| **Production API Backend** | Cloudflare Workers + Hono (`worker/index.ts`, `worker/routes/*`) | D1 SQLite (`70` tables), KV rate-limiting, R2 private audio (optional), Cron |
| **Local Dev Parity Backend** | Express + TypeScript (`server.ts`, `server/*`) | Mirrors all `/api/v1/*` routes for local development and browser verification |
| **Database Schema & Migrations** | `schema.sql` + `migrations/0001`–`0007` + `db/rollbacks/ROLLBACK_0002`–`0007` | Verified via `npm run verify:db` (`70` tables, `100%` parity, `0` FK violations) |

---

## 2. Feature Traceability Matrix (PRD v6.1 + PRD v9.0)

| Domain | PRD Reference | Implemented Modules & Routes | Status |
| :--- | :--- | :--- | :--- |
| **Auth, Gmail 6-Digit OTP, Password Reset & Lockout** | v6.1 / v9.0 Part 13 | `/login`, `/register`, `/verify-email`, `/forgot-password`, `/reset-password`, `worker/index.ts`, `server/authStore.ts` | Complete locally (`RESEND_API_KEY` required for live inbox delivery) |
| **10-Step Onboarding & 5-Skill Initial Assessment** | v6.1 / v9.0 Part 4 | `/onboarding`, `/diagnostic`, `src/domain/onboardingCatalog.ts`, `src/domain/initialAssessmentEngine.ts` | Complete |
| **CEFR Academy & 7-Stage Spaced-Repetition Lessons** | v6.1 / v9.0 Part 5 | `/app/learn`, `/app/learn/course/:courseId`, `/app/learn/:lessonId`, `src/domain/academyEngine.ts` | Complete |
| **AI Speaking Studio & Transfer Lab + Pressure Ladder** | v6.1 / v9.0 Part 5 | `/app/speak`, `/app/transfer-lab`, `/app/replay`, `worker/routes/parts06To12Routes.ts` | Complete (Gemini API key required for live AI turns) |
| **Bangla-to-English Bridge, Shadowing, Writing & Human Bridge** | v6.1 / v9.0 Part 5 | `/app/writing?tab=bangla_bridge`, `src/domain/banglaBridgeEngine.ts`, `worker/routes/prd61Routes.ts` | Complete |
| **IELTS Practice & Mistake Memory + Communication DNA** | v6.1 / v9.0 Part 5 | `/app/ielts`, `/app/improve`, `/app/progress`, `src/domain/ieltsExamEngine.ts` | Complete |
| **Server-Validated Learning Games Engine** | v9.0 Part 6 | `/app/games`, `src/domain/learningGameEngine.ts`, `server/prd90Routes.ts`, `worker/routes/prd90Routes.ts` | Complete (8 built-in games across 7 skills, server grading, anti-cheat, 409 replay lock) |
| **Hybrid 3D Learning Universe (8 Realms + 2D Fallback)** | v9.0 Part 7 | `/app/world`, `src/domain/learningWorldEngine.ts`, `src/components/world/LearningWorld3DCanvas.tsx`, `src/pages/learner/LearningWorldPage.tsx` | Complete (Three.js 8 composite islands + instant 2D/2.5D fallback) |
| **Automatic Learning Content Intelligence Pipeline** | v9.0 Part 9 | `src/domain/contentPipelineEngine.ts`, `AdminContentPipelineTab.tsx`, `worker/routes/prd90Routes.ts` + Cron `publishDueScheduledPipelineItems()` | Complete (SSRF checks, license metadata, duplicate/safety screening, human approval, schedule, rollback) |
| **Expanded 10-Role RBAC & Separate Admin Surface** | v9.0 Part 14 | `admin.html`, `src/AdminApp.tsx`, `AdminControlCenterPage.tsx`, `AdminGamesTab.tsx`, `AdminContentPipelineTab.tsx` | Complete (`super_admin`, `admin`, `content_manager`, `learning_manager`, `ai_ops`, `moderator`, `support_agent`, `finance_manager`, `compliance_auditor`, `learner`) |
| **Community, Vocabulary Deck, Subscriptions & Notifications** | v6.1 / v9.0 Parts 10–12 | `/app/vocabulary`, `/app/community`, `/app/achievements`, `/app/subscription`, `/app/settings` | Complete locally (external payment gateway keys required for live checkout) |

---

## 3. Honest External Credential Boundaries

The following capabilities require operator-supplied production credentials and are **never simulated or fabricated**:
1. **GitHub Push**: Requires an authenticated remote / `GITHUB_TOKEN`.
2. **Cloudflare Production/Staging Deployment**: Requires `CLOUDFLARE_API_TOKEN` for `wrangler d1 migrations apply`, `wrangler deploy`, and `wrangler pages deploy`.
3. **Live Gmail/SMTP OTP Delivery**: Requires `RESEND_API_KEY` (or Brevo key) and a verified sender domain (`EMAIL_FROM`).
4. **Live Cloud R2 Audio Storage**: Requires R2 bucket activation on the Cloudflare account.
5. **External Payment Gateways & Social OAuth**: Require Stripe / SSLCommerz / Paddle / Google OAuth secrets.
