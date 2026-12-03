# 12 — Development Roadmap & Next Priorities

> **Baseline Note:** V5 (`CANONICAL_SCORING_SPEC` `3.0.0`/`5.0.0`) is the sole live numeric scoring authority. V5.1 (`src/features/ats/v51/`, Modules 0–11) is implemented in shadow mode (`opt-in`, labelled as heuristic estimates) and intentionally excluded from live V5 numbers.

---

## Priority 0 — Immediate Pre-Migration & Stabilization (Before Feature Work)

These items resolve currently uncommitted work, newly introduced UI regressions, and unverified post-edit state:

1. **Fix Spruce Dark Mode Contrast Defect (`ResumeCheckerPage.tsx:265,274`)**
   - Uncommitted edit uses `bg-white` paired with `text-sp-ink`, breaking readability when Spruce Dark Mode is active.
   - Switch to theme-safe tokens (`bg-white text-slate-900` for intentional paper preview containers or dark-aware surface tokens verified across both Spruce light and dark modes).
2. **Audit & Commit the 6 Dirty Tracked UI Files**
   - Review `ResumePreviewModal.tsx`, `ResumeCheckerPage.tsx`, `FileDropzone.tsx`, `MatchingDemo.tsx`, `AnalysisResultView.tsx`, and `ResumeChecker.tsx` (`+133 / -46` lines).
3. **Run Full Post-Edit Regression Gate**
   - Re-run the full suite **after** the final UI contrast fix (currently only `typecheck`, `resumePreviewModal.test.tsx` (`2/2`), and 2 Playwright specs (`6/6`) have run after those 6 edits; full `470`-file Vitest suite, `npm run build`, and remaining `18` Playwright specs are from pre-edit `d7d5622a`).
   - Run `npx vitest run --maxWorkers=1` + `npm run test:known-issues` + `npm run build` + Playwright E2E, reverting any `docs/baseline*` / `docs/pathways/fetch-log.jsonl` mutations generated solely by `recordBaseline.test.ts` / `validatorAndCanaries.test.ts` if unneeded.
4. **Preserve / Reconcile Local-Only Git History**
   - Audit the `28` named local-only branch refs (including the stray `,` branch) and `6` stashes (`stash@{0}`..`stash@{5}`). Export bundles/patches or push archival branches before moving workspaces.

---

## Priority 1 — Active Product & Data Persistence Defects (P1)

Derived directly from `09_KNOWN_DEFECTS_AND_TECHNICAL_DEBT.md`:

1. **Add Missing `!isDemo` Guards & Fix Cloud Sync Holes**
   - Prevent demo/local sessions from firing unguarded cloud mutations or hitting broken Supabase paths when running in demo mode.
2. **Fix `ResumePicker` Head-Snapshot Selection Bug**
   - Ensure selected/loaded resumes do not silently fall back to or stale-bind the head snapshot incorrectly.
3. **Reconcile `export_artifacts.storage_path` Schema Mismatch**
   - Align TypeScript/frontend export persistence code with `supabase/migrations/0001..0004` (`user-documents` bucket & `export_artifacts` table) so PDF/JSON/dossier exports persist cleanly in cloud mode.
4. **Replace Volatile In-Memory Persistence Where Cloud/Local Durability Is Expected**
   - Address volatile stores in `useTalentLensStore`, `CredentialsStorage`, and `BuildBriefsPage` so user progress survives reloads in authenticated/local workflows.

---

## Priority 2 — UI Theme Parity, V5.1 Integration Wiring & Security Hygiene (P2)

1. **Close Classic vs Spruce UI Theme Parity Gaps**
   - Resolve remaining Spruce omissions and mocked/placeholder panels so Classic and Spruce deliver consistent ATS, TalentLens, Dossier, and Candidate OS features.
2. **Complete V5.1 Shadow UI/Store Wiring Gaps**
   - Wire remaining UI inputs (`v51Text` and `candidateProfileId` propagation) across ATS/Dossier surfaces while keeping V5.1 strictly opt-in / shadow-only until V6 sign-off.
3. **Harmonize Security & Tooling Configurations**
   - Align CSP directives between `vercel.json` and Vite dev/preview config.
   - Add or formalize static linting (currently `lint` runs a custom script with no ESLint configured).
   - Isolate test-mutating baseline checks (`recordBaseline.test.ts` / `validatorAndCanaries.test.ts`) to a dedicated temp dir or explicit opt-in env flag so ordinary `vitest run` stays clean.
   - Clean up or archive `sql/0001_candidate_os.sql` (stale copy) and mark historical root/`docs/` planning files vs active documentation.

---

## Priority 3 — Future V6 Consolidation Gate (Explicit Approval Required)

**Do NOT start automatically.** Only proceed when the user explicitly authorizes V6:
1. Validate V5.1 `NormalizedCompetencyReport` + Knowledge Governance (`KnowledgeGovernanceRegistry`, 11 Module 10 packs, 15 proficiency profiles, 4 Truth Gates) against V5 shadow telemetry.
2. Obtain explicit user sign-off to retire V5 Models A/B coefficients or promote normalized competency scoring into live numeric scoring.
3. Unify dual/duplicate evaluation paths across Classic, Spruce, TalentLens, and Demo pages under one maintained controller contract.
