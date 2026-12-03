# 08 — Testing Infrastructure & Verification Status

## 1. Repository Test Inventory (`491` Executable Test Files + `2,987` Fixture/Dataset/Kit Files)

| Runner / Config | Scope Included | Scope Excluded | Exact File Count |
|---|---|---|---:|
| **`vitest.config.ts`** (`npm run test`) | `tests/**/*` (excl. known-issues & e2e), `src/__guarantees__/*`, `src/__tests__/*`, `src/**/__tests__/*`, `src/designs/spruce/*.test.*`, `supabase/tests/migration.test.ts` | `tests/tailor/known-issues.spec.ts`, `e2e/**`, `node_modules/**`, `dist/**`, `.worktree*/**` | **470** |
| **`vitest.known-issues.config.ts`** (`npm run test:known-issues`) | `tests/tailor/known-issues.spec.ts` (targets legacy `src/lib/tailor/` modules) | Everything else | **1** |
| **`playwright.config.ts`** (`npm run test:e2e`) | `e2e/*.spec.ts` (runs `npx vite --mode e2e --port 4173`, Chrome, 1 worker, 1 retry) | Unit/Vitest suites | **20** |
| **Grand Total** | | | **491** |

**Category Breakdown (Mutually Exclusive Across All `491` Files):**
- **Unit (`128`):** `tests/unit/` (28), `tests/scoring/` (11), `tests/talentlens/` (15), other `tests/` (27, incl. `v51ShadowScorer.test.ts`), `src/` (47).
- **Integration (`44`):** `tests/candidate_os/` (13), `tests/ats/phase10_*` (11), `tests/phase11..15` (7), `tests/integration/`, `tests/e2e/syntheticFlow.test.ts` (Vitest), `supabase/tests/migration.test.ts` (PGlite DDL/RLS), `tests/workers/roasterWorker.test.ts`, etc.
- **Browser E2E (`20`):** `e2e/*.spec.ts` (`smoke`, `e1`..`e12`, `megaSet3ShadowDossier`, `mySpaceDemoApp`, `phase10_7*`, `phase10_8*`, `phase11_1*`, `phase12*`, `phase13*`, `phase14bResumeRoasterParity`).
- **Golden & Snapshot (`11`):** `generateGoldens.test.ts` (4 engines / 10 outputs), `intentAndMetamorphic.test.ts`, `goldenArithmetic.test.ts` (12 fixtures), `golden-resumes.test.ts` (32), `extendedGoldenResumes.test.ts` (20), `snapshotIntegrity.test.ts`, plus 3 disk-mutating baseline/snapshot generators.
- **Regression (`52`), Acceptance/Stage-Gate (`24`), Security/Privacy (`23`), Accessibility/Contrast/Tokens (`10`), Benchmarks/Calibration/Briefs-Kits (`179` = 15 benchmarks + 164 `tests/fixtures/briefs-kits/*/kit.test.ts`).**

---

## 2. Observed Verification Results (Honest Pre-Edit vs Post-Edit Split)

### Baseline Verification at Committed `HEAD` (`d7d5622a`, BEFORE the `6` uncommitted UI preview edits)
1. `npm run test -- --maxWorkers=1`: **`469/470`** passed in `862.50s` (`levelCalibrationImpact.test.ts` updated & passed standalone `1/1` in `61.91s` prior to commit `d7d5622a`, plus pre-commit hook `privacy-telemetry.test.ts` + `validateData.test.ts` `10/10` passed in `4.14s`). *Important behavior:* `vitest.config.ts` does **not** exclude disk-mutating suites (`recordBaseline.test.ts`, `record-baseline.test.ts`, `levelCalibrationImpact.test.ts`, `validatorAndCanaries.test.ts`), which mutate `docs/baseline-scores.json`, `docs/baseline.md`, `docs/level_normalization_impact.csv`, and `docs/pathways/fetch-log.jsonl` unless cleaned after running; furthermore, `tests/recordBaseline.test.ts` takes ~`3.6s` standalone and times out at `5000ms` when `maxWorkers > 1` under heavy worker CPU contention.
2. `npm run test:known-issues`: **`1 passed (1)`** file (`tests/tailor/known-issues.spec.ts`), **`12 passed (12)`** tests (`1.06s`). Note: test header says failures are expected on `src/lib/tailor/`, while `src/lib/resume/` resolved `I-01..I-28` and the suite currently passes `12/12`.
3. `npm run typecheck` (`tsc --noEmit`) & `npm run lint` (`tsc --noEmit` — **no independent ESLint exists**): Exit **`0`**.
4. `npm run build` (`tsc && vite build`): Exit **`0`** (`8.43s`).
5. **19 ATS / Golden / Release Hardening Vitest Suites** (`module0`–`module11`, `p20*`, `v51*`, `releaseReadinessHardening`, `generateGoldens`): **`19/19`** files, **`157/157`** tests passed (`51.62s`), including real `pdfjs-dist` PDF text extraction, DOCX XML verification, 12-domain coverage, and alias matcher parity/benchmarks.
6. **4 Playwright E2E Suites** (`smoke`, `phase14bResumeRoasterParity`, `megaSet3ShadowDossier`, `e12-export-readiness`): **`10/10`** passed (`1.6m`).

### Verification AFTER the `6` Uncommitted UI Document-Preview Edits (Current State)
- `npm run typecheck`: **PASSED** (exit `0`).
- `npx vitest run src/components/common/__tests__/resumePreviewModal.test.tsx`: **PASSED** (`2/2`, `713ms`).
- `npx playwright test e2e/phase14bResumeRoasterParity.spec.ts e2e/megaSet3ShadowDossier.spec.ts`: **PASSED** (`6/6`, `1.8m`).
- **NOT YET RE-RUN after the 6 UI edits:** Full `npm run test -- --maxWorkers=1`, `npm run build`, `e2e/smoke.spec.ts`, `e2e/e12-export-readiness.spec.ts`, the remaining `16` Playwright specs, `npm run audit:contrast`, and `npm run verify:talentlens`.

---

## 3. Critical Testing & CI Gaps
1. **No Independent Linter:** `npm run lint` runs `tsc --noEmit`; `tsconfig.json` has `strict: false`, `noUnusedLocals: false`, `noUnusedParameters: false`.
2. **Disk-Mutating Tests Inside Default `vitest run`:** CI (`ci.yml`, `verify.yml`) and local `npm test` run `record-baseline.test.ts` (overwrites `docs/baseline.md` with legacy-v4 `undefined` subscores) and `validatorAndCanaries.test.ts` (appends `docs/pathways/fetch-log.jsonl`).
3. **Contradiction in `tests/goldens/talentlens/goldenManifest.json`:** Claims `420` goldens (`14` roles) while `records/` & `pending/` hold `450` files (`15` roles). Note also `.github/workflows/verify.yml` checks 6 hardcoded historical SHAs and gates `golden:check` on `reviewStatus`.
4. **Spruce Dark-Mode Preview Contrast Untested:** No Vitest/Playwright check exercises `SpruceResumeCheckerPage` in `[data-design="spruce"][data-theme="dark"]` upload preview mode (where `bg-white` + `text-sp-ink` fails contrast).
5. **Cloud Supabase Runtime Untested Against Live Project:** `supabase/tests/migration.test.ts` validates DDL/RLS on PGlite, but live browser cloud sync (`scripts/demo-smoke.mjs` also has drifted column names) is not exercised in automated CI.
