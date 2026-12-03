# 11 — Environment, Build, CI/CD & Deployment

> **Security Guarantee:** Secret values from `.env` were **never** read or exposed in this handover documentation. Only `.env.example`, safe key names, and code/config structure are documented.

---

## 1. Local Toolchain & Runtime

| Component | Local Workspace Version | CI Target / Notes |
| :--- | :--- | :--- |
| **Node.js** | `v24.18.0` | CI (`ci.yml`) targets Node `22.x` |
| **npm** | `11.16.0` | Package lockfile is tracked in repo |
| **Test Runners** | Vitest (`vitest.config.ts`, `vitest.known-issues.config.ts`) + Playwright (`e2e/`) | See `08_TESTING_AND_ACCEPTANCE.md` for exact worker constraints |
| **Build Tooling** | Vite (`vite.config.ts`) | Outputs production bundle to `dist/` |
| **Pre-commit Hook** | `.githooks/pre-commit` (`core.hooksPath=.githooks`) | Active automatically in this local clone; must be configured manually (`git config core.hooksPath .githooks`) on a fresh clone |
| **Active Dev Process Note** | Background Vite dev server daemon started during pre-audit session (`task-1603`, `npm run dev` on port `5173` / bridge `5176`) | Verify process state before starting duplicate dev servers on this workstation |

---

## 2. Environment Variables Registry

Key names declared in `.env.example` and referenced across runtime/test code:

| Key Name | Purpose / Scope |
| :--- | :--- |
| `VITE_SUPABASE_URL` | Supabase project URL for client initialization (`supabase-js`). |
| `VITE_SUPABASE_ANON_KEY` | Public anonymous key for Supabase Auth, PostgREST, and Storage. |
| `VITE_PUBLIC_SITE_URL` | Canonical frontend URL used for auth redirects and callback URLs. |
| `VITE_AI_PROVIDER` | Selects AI provider routing in client configuration. |
| `GEMINI_API_KEY` | Server/dev-middleware API key (used by Vite dev middleware only; **must never** be exposed as a `VITE_*` browser variable). |
| `GEMINI_MODEL` | Target Gemini model identifier for AI calls. |
| `VITE_DEMO_LOGIN` | Enables demo login mode (`1` in local `.env`; Supabase vars commented out locally). |
| `VITE_DEMO_EMAIL` | Optional demo account email preset. |
| `VITE_DEMO_PASSWORD` | Optional demo account password preset. |
| `VITE_ENABLE_LOCAL_AI_FALLBACK` | Enables local fallback behavior when remote AI providers are unavailable or unconfigured. |
| `VITE_E2E_AUTH_BYPASS` | Enables auth bypass specifically for Playwright E2E runs. |
| `BASE_URL` | Target URL used by Playwright E2E runner. |
| `STRICT_REPORT_VALIDATOR` | Enforces strict validation in V5.1 / report validator scripts. |
| `HIREFLOW_UPDATE_VALIDATION_REPORT` | Opt-in flag controlling regeneration of validation report artifacts during tests. |
| `HIREFLOW_UPDATE_GOLDENS` | Opt-in flag controlling snapshot/golden regeneration. |
| `VITEST` | Vitest runtime flag detected by conditional guards. |
| `CI` | CI environment detection flag. |
| `NODE_ENV` | Standard Node environment mode (`development`, `test`, `production`). |

> **Important Local Mode Caveat:** Because `.env` in the local workspace has `VITE_DEMO_LOGIN=1` and Supabase variables commented out, local development and E2E runs default to **demo/local mode** unless valid Supabase credentials are provided in `.env` or Vercel environment settings.

---

## 3. Database & Storage Topology (`supabase/`)

### Authoritative Migrations (`supabase/migrations/0001` .. `0004`)
- **Schema Scope:** `17` tables protected by Row-Level Security (RLS), plus private storage bucket `user-documents`.
- **Verification:** Covered by local PGlite schema/RLS tests in Vitest (zero live Supabase network mutations executed during this audit).
- **Known Schema Discrepancies (see `09_KNOWN_DEFECTS_AND_TECHNICAL_DEBT.md`):**
  1. `sql/0001_candidate_os.sql` is a **stale copy** relative to `supabase/migrations/0001..0004` — do **not** treat `sql/` as canonical.
  2. `export_artifacts.storage_path` has a recorded schema/path mismatch requiring reconciliation before cloud export persistence is enabled in production.

---

## 4. CI/CD & Hosting Infrastructure

### GitHub Actions (`.github/workflows/`)
Three workflow files govern automated checks and scheduled data updates:
1. `.github/workflows/ci.yml` — Primary CI pipeline (Node `22.x`).
2. `.github/workflows/verify.yml` — Runs `npx tsc --noEmit`, `npm run lint`, `npm run build`, `npx vitest run`, `Verify Historical Git References` (requires `fetch-depth: 0` and checks historical SHAs `0e923b8082d7f4ebaddfdfcfb18a178d615c0fbc`, `3f418cc68652f773bb706f222fa3e96aecfaeb4d`, `31b4daa`, `8ae1e18`, `0ac8792`, `dd6369b3`), `npm run verify:talentlens`, and `npm run golden:check` (conditional `continue-on-error` when `tests/goldens/talentlens/goldenManifest.json` has `reviewStatus === 'pending-human-review'`).
3. `.github/workflows/sync-market-data.yml` — Scheduled every 3 days at `02:00 UTC` (`cron: '0 2 */3 * *'`) + manual `workflow_dispatch`; runs `npm run market:sync`, `npx tsc --noEmit`, and commits/pushes changes under `src/data/market/live-companies/` as `github-actions[bot]` with `[skip ci]` (such as commit `243a9d6c`).

### Production Hosting (`vercel.json` & `vite.config.ts`)
- `vercel.json` configures static/SPA hosting rules, headers, and routing for Vercel deployment.
- `vite.config.ts` exports `getProductionCspPolicy()` / `applyProductionCspToHtml()` (`default-src 'self'`, `script-src 'self'`, `worker-src 'self' blob:`, `connect-src 'self' https://*.supabase.co wss://*.supabase.co`, `object-src 'none'`) and enforces dev-middleware payload caps (`ATS_MAX_BODY_BYTES = 256 * 1024`, `ATS_MAX_RESUME_CHARS = 100_000`, `ATS_MAX_JD_CHARS = 50_000`).
- **Recorded Security / Config Gap:** CSP policy headers diverge between `vercel.json` and Vite/local configuration, and there is no ESLint step enforced in package scripts (`lint` uses `tsc --noEmit` rather than ESLint).

---

## 5. Fresh Environment Setup Checklist (For Claude Code / New Workstation)

1. Ensure Node `22.x` or compatible Node `24.x` (`v24.18.0` tested locally) and `npm`.
2. **Clone with full Git history (`fetch-depth: 0`, never `--depth=1`)** because `.github/workflows/verify.yml` asserts historical TalentLens commit ancestry (`0e923b80...`, `3f418cc6...`).
3. Recreate `.env` from `.env.example` (or copy the local `.env` securely out-of-band — never commit it).
4. Run `git config core.hooksPath .githooks` to activate repository pre-commit checks on a fresh clone.
5. Run `npm ci` (or `npm install` only if intentional — preserve `package-lock.json`).
6. Run verification with worker control to prevent timeouts in `recordBaseline.test.ts`:
   ```powershell
   npx vitest run --maxWorkers=1
   ```
   and immediately check `git status --short` for test-generated writes to `docs/baseline*` or `docs/pathways/fetch-log.jsonl`.
