# LINGUAVERSE AI — Production Verification, GitHub Sync & Cloudflare Deployment Script (PowerShell)
# Security Rule: Reads $env:GITHUB_TOKEN and $env:CLOUDFLARE_API_TOKEN strictly from environment variables.
# NEVER hardcode tokens in this file or commit secrets to Git.

param(
  [ValidateSet("staging", "production")]
  [string]$Environment = "production",
  [string]$GithubRepoUrl = "https://github.com/ubuttomkumar-commits/Linguaverse-Ai.git",
  [string]$GithubBranch = "main"
)

$ErrorActionPreference = "Stop"

if (-not $env:CLOUDFLARE_API_TOKEN) {
  Write-Error "CLOUDFLARE_API_TOKEN environment variable is required."
  exit 1
}

Write-Host "==> [1/6] Running TypeScript lint, automated tests, and D1 migration verification..."
npm run lint
npm test
npm run verify:db

$d1DbName = if ($Environment -eq "staging") { "linguaverse-db-staging" } else { "linguaverse-db" }
$pagesBranch = if ($Environment -eq "staging") { "staging" } else { "main" }
$apiUrl = if ($Environment -eq "staging") { "https://linguaverse-ai-api-staging.uttombarmon45.workers.dev" } else { "https://linguaverse-ai-api-prod.uttombarmon45.workers.dev" }

Write-Host "==> [2/6] Building Learner PWA (dist/) and Separate Admin Control Center (dist-admin/)..."
$env:VITE_API_BASE_URL = $apiUrl
npm run build:all

Write-Host "==> [3/6] Scanning client bundles for accidental secret leakage..."
$matches = Select-String -Path "dist\*\*","dist-admin\*\*" -Pattern "(cfat_|ghp_|AIzaSy|JWT_SIGNING_SECRET)" -ErrorAction SilentlyContinue
if ($matches) {
  Write-Error "Potential secret detected in client bundle! Aborting deployment."
  exit 1
}
Write-Host "Bundle secret scan: CLEAN_ZERO_SECRETS"

if ($env:GITHUB_TOKEN) {
  Write-Host "==> [4/6] Pushing verified commit to GitHub ($GithubBranch)..."
  $bytes = [System.Text.Encoding]::UTF8.GetBytes("x-access-token:$($env:GITHUB_TOKEN)")
  $authB64 = [Convert]::ToBase64String($bytes)
  git -c "http.extraheader=AUTHORIZATION: basic $authB64" push $GithubRepoUrl "HEAD:$GithubBranch"
} else {
  Write-Host "==> [4/6] Skipping GitHub push (GITHUB_TOKEN not set)."
}

Write-Host "==> [5/6] Applying remote D1 migrations, idempotent reference seed, and deploying Cloudflare Worker + Pages ($Environment)..."
npx wrangler d1 migrations apply $d1DbName --remote --env $Environment
npx wrangler d1 execute $d1DbName --remote --env $Environment --file=db/seeds/seed_reference_data.sql
npx wrangler deploy --env $Environment
npx wrangler pages deploy dist --project-name linguaverse-web --branch $pagesBranch
npx wrangler pages deploy dist-admin --project-name linguaverse-admin --branch $pagesBranch

Write-Host "==> [6/6] Running live health & games catalog smoke checks against $apiUrl..."
$health = Invoke-RestMethod -Uri "$apiUrl/api/v1/health" -Method Get
$health | ConvertTo-Json -Depth 4
$games = Invoke-RestMethod -Uri "$apiUrl/api/v1/games" -Method Get
Write-Host "Live games published: $($games.totalGames)"
Write-Host "Deployment complete ($Environment)."
