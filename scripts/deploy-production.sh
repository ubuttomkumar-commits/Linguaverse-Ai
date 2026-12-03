#!/usr/bin/env bash
set -euo pipefail

# LINGUAVERSE AI — Production Verification, GitHub Sync & Cloudflare Deployment Script
# Security Rule: Reads GITHUB_TOKEN and CLOUDFLARE_API_TOKEN strictly from environment variables.
# NEVER hardcode tokens in this file or commit secrets to Git.

ENVIRONMENT="${1:-production}" # "staging" or "production"
GITHUB_REPO_URL="${GITHUB_REPO_URL:-https://github.com/ubuttomkumar-commits/Linguaverse-Ai.git}"
GITHUB_BRANCH="${GITHUB_BRANCH:-main}"

if [[ -z "${CLOUDFLARE_API_TOKEN:-}" ]]; then
  echo "ERROR: CLOUDFLARE_API_TOKEN environment variable is required." >&2
  exit 1
fi

echo "==> [1/6] Running TypeScript lint, unit/security tests, and D1 migration verification..."
npm run lint
npm test
npm run verify:db

if [[ "${ENVIRONMENT}" == "staging" ]]; then
  D1_DB_NAME="linguaverse-db-staging"
  PAGES_BRANCH="staging"
  API_URL="https://linguaverse-ai-api-staging.uttombarmon45.workers.dev"
else
  D1_DB_NAME="linguaverse-db"
  PAGES_BRANCH="main"
  API_URL="https://linguaverse-ai-api-prod.uttombarmon45.workers.dev"
fi

echo "==> [2/6] Building Learner PWA (dist/) and Separate Admin Control Center (dist-admin/)..."
VITE_API_BASE_URL="${API_URL}" npm run build:all

echo "==> [3/6] Scanning client bundles for accidental secret or source-map leakage..."
if grep -rnE '(cfat_|ghp_|AIzaSy|re_[A-Za-z0-9]{16,}|JWT_SIGNING_SECRET)' dist/ dist-admin/ >/dev/null 2>&1; then
  echo "ERROR: Potential secret detected in client bundle! Aborting deployment." >&2
  exit 1
fi
MAP_COUNT="$(find dist dist-admin -name '*.map' 2>/dev/null | wc -l | tr -d ' ')"
if [[ "${MAP_COUNT}" != "0" ]]; then
  echo "ERROR: Found ${MAP_COUNT} .map source-map file(s) in production bundle! Aborting deployment." >&2
  exit 1
fi
echo "Bundle security scan: CLEAN_ZERO_SECRETS_ZERO_SOURCEMAPS"

if [[ -n "${GITHUB_TOKEN:-}" ]]; then
  echo "==> [4/6] Pushing verified commit to GitHub (${GITHUB_BRANCH})..."
  AUTH_B64="$(printf 'x-access-token:%s' "${GITHUB_TOKEN}" | base64 | tr -d '\n')"
  git -c "http.extraheader=AUTHORIZATION: basic ${AUTH_B64}" push "${GITHUB_REPO_URL}" "HEAD:${GITHUB_BRANCH}"
else
  echo "==> [4/6] Skipping GitHub push (GITHUB_TOKEN not set)."
fi

echo "==> [5/6] Applying remote D1 migrations, idempotent reference seed, and deploying Cloudflare Worker + Pages (${ENVIRONMENT})..."
npx wrangler d1 migrations apply "${D1_DB_NAME}" --remote --env "${ENVIRONMENT}"
npx wrangler d1 execute "${D1_DB_NAME}" --remote --env "${ENVIRONMENT}" --file=db/seeds/seed_reference_data.sql
npx wrangler deploy --env "${ENVIRONMENT}"
npx wrangler pages deploy dist --project-name linguaverse-web --branch "${PAGES_BRANCH}"
npx wrangler pages deploy dist-admin --project-name linguaverse-admin --branch "${PAGES_BRANCH}"

echo "==> [6/6] Running live health & public showcase smoke checks against ${API_URL}..."
HEALTH_BODY="$(curl -fsS "${API_URL}/api/v1/health")"
printf '%s\n' "${HEALTH_BODY:0:400}"
SHOWCASE_BODY="$(curl -fsS "${API_URL}/api/v1/public/live-showcase")"
printf '%s\n' "${SHOWCASE_BODY:0:400}"
echo "Deployment complete (${ENVIRONMENT})."
