# 13 — Claude Code Handover Guide & Development Rules

> **Update 15 Dec 2026 (fix plan, PRs #33–#38).** `CLAUDE.md` now exists at the repo root and wins over this file.
> V6 (`src/features/ats/v6/`) is the only live scorer; V5 is the evidence layer; V5.1 is shadow-only.
> What the fix plan changed and what is left: `docs/fix-plan/SUMMARY.md`. Sections below that call V5 the
> live scorer, or mention Resume Tailor, Reach Out or "no generative AI", are out of date.


This document is the primary operational onboarding guide for **Claude Pro / Claude Code** taking over development on HireFlow from Google Antigravity.

---

## 1. Quick-Start Context Orientation (Read Order)

Before editing any code, Claude Code should inspect the repository in this order:
1. **Repository Instructions:** Read `.agent/rules/hireflow.md` and `.agent/rules/hireflow-v4.md` (existing project rules). Note: **No root `CLAUDE.md` exists yet** — create one only when authorized, anchored on this handover pack.
2. **Handover Pack (`docs/claude-handover/`):**
   - `02_CURRENT_IMPLEMENTATION_STATUS.md` — What is real vs partial vs stubbed/mocked.
   - `03_ARCHITECTURE_AND_DATAFLOW.md` & `05_MODULE_DEPENDENCY_MAP.md` — Entry points and duplicate UI/store paths.
   - `06_SCORING_AND_EVALUATION.md` & `04_V51_ENGINE_HANDOVER.md` — Strict V5 vs V5.1 boundary.
   - `09_KNOWN_DEFECTS_AND_TECHNICAL_DEBT.md` & `12_DEVELOPMENT_ROADMAP.md` — Active bugs (`P0`/`P1`/`P2`) and sequence.
3. **Current Dirty Tree Check:** Run `git status --short` and `git diff` to see the 6 uncommitted document-preview UI files before touching anything.

---

## 2. Section 16 — Mandatory Claude Code Development Rules

Claude Code MUST obey these engineering guardrails on every task in HireFlow:

### Rule 1 — Preserve V5 Scoring Authority & V5.1 Shadow Boundary
- `CANONICAL_SCORING_SPEC` (`3.0.0`/`5.0.0`) 5-pillar weights, redistribution logic, relevance scaling, penalties (`-5`/`-10`), caps, and bands are the **sole live numeric scoring authority**.
- Do **not** alter V5 formulas or Model A/B coefficients unless explicitly instructed for an approved V6 milestone.
- `src/features/ats/v51/` (Modules 0–11) MUST remain **opt-in and shadow-only**, never silently overriding live V5 scores or masquerading as official V5 outputs without explicit user authorization.

### Rule 2 — Zero Fabricated Data & Truth Gate Integrity
- Never fake metrics, candidate skills, evidence citations, PDF parse outputs, or AI responses in production code paths.
- Keep `Truth Gates` (4 gates), deterministic evidence matching (`findMatchingAliasPairs`), and AI vs deterministic boundaries intact.
- Respect `VITE_ENABLE_LOCAL_AI_FALLBACK` and clearly distinguish heuristic/local estimates from live LLM or verified parsed data.

### Rule 3 — Git Safety & Preservation of Existing Work
- **Never** run `git reset --hard`, `git clean -fd`, `git checkout -- .`, `git restore .`, or force pushes without explicit user authorization and verified diffs.
- Inspect and resolve the 6 uncommitted tracked files (`ResumePreviewModal.tsx`, `ResumeCheckerPage.tsx`, `FileDropzone.tsx`, `MatchingDemo.tsx`, `AnalysisResultView.tsx`, `ResumeChecker.tsx`) before branching, switching, or merging.
- Do **not** bulk-delete the local-only branches (`28` unpushed names incl. `,`) or `6` stashes (`stash@{0}`..`stash@{5}`) without verifying their diffs first.
- Keep `core.hooksPath=.githooks` active so `.githooks/pre-commit` enforces pre-commit checks, and never history-squash or shallow-clone (`verify.yml` checks historical SHAs `0e923b80...` and `3f418cc6...`).

### Rule 4 — Database, RLS & Cloud Connectivity Discipline
- Treat `supabase/migrations/0001` .. `0004` (`17` RLS tables + private `user-documents` bucket) as the **only** source of truth for schema changes; ignore stale `sql/0001_candidate_os.sql`.
- Test all query/schema/storage edits with RLS awareness and PGlite tests, and guard cloud mutations properly with `!isDemo` checks when running in demo/local mode.

### Rule 5 — Safe Vitest Execution & Baseline File Hygiene
- Always run the full Vitest suite in single-worker mode on Windows to avoid resource contention timeouts in `tests/recordBaseline.test.ts`:
  ```powershell
  npx vitest run --maxWorkers=1
  ```
- Beware that default Vitest runs execute `recordBaseline.test.ts` / `validatorAndCanaries.test.ts`, which mutate `docs/baseline*` (`docs/baseline.md`) and `docs/pathways/fetch-log.jsonl`. Inspect `git status --short` after test runs and avoid accidentally committing auto-generated test churn.
- Keep `.vitest` / `vitest.known-issues.config.ts` (`npm run test:known-issues`) distinct from `vitest.config.ts`; do not weaken assertions just to turn known-issue suites green.

### Rule 6 — Secrets & Environment Variable Security
- **Never** read, print, log, or commit `.env` contents or API keys.
- **Never** rename `GEMINI_API_KEY` to `VITE_GEMINI_API_KEY` or expose server-side secrets into the Vite browser bundle.

### Rule 7 — Dual-Theme Parity (Classic & Spruce Light/Dark)
- Every UI component edit affecting shared ATS, Resume Checker, Matching Demo, or Dossier components MUST be checked in:
  1. Classic theme
  2. Spruce Light Mode
  3. Spruce Dark Mode (specifically avoid pairing `bg-white` with theme ink tokens like `text-sp-ink`).

### Rule 8 — Honest Verification Reporting
- Always report the **exact scope** of checks run **after your final edit** (typecheck, Vitest file/test counts, `test:known-issues`, `npm run build`, and Playwright specs). Never extrapolate pre-edit test passes onto post-edit code.
- Windows environment note: PowerShell 5.1 is active locally (`;` instead of `&&` if running via Windows PowerShell); CI runs Linux Node `22.x`.
