# 01 — Project Inventory & File Classification

**Repository:** `Mohit-Rocky-25/hireflow` (`c:\Users\yadav\.gemini\antigravity-ide\scratch\hireflow`)  
**Audited HEAD:** `d7d5622a3a09358ea37847680f808f0e5cc3b0c4` (`main`)  
**Totals Observed:** `6,634` Git-tracked files | `0` untracked non-ignored files (before creation of `docs/claude-handover/`) | `20,385` gitignored files | `40` root files | `31` top-level directories (incl. `.git`, `node_modules`)

---

## 1. Top-Level Directory Classification

| Path | Recursive Files | Git Status | Prod Relevant | Test Relevant | Handover Criticality & Purpose |
|---|---:|---|---|---|---|
| `src/` | 853 | Tracked (`6` modified uncommitted) | Yes | Yes | Active React/TS UI, V5 ATS, V5.1 Shadow Engine, Canonical Scoring, TalentLens, Dossier, Stores, Supabase client |
| `tests/` | 3,380 | Tracked | No | Yes | Vitest suites, parsing/skill/golden corpora (`2,208` parsing, `932` TalentLens goldens), `briefs-kits` (`1,476` files across `164` kits) |
| `docs/` | 1,437 | Tracked (`1` ignored CSV) | Partial | Partial | Architecture specs, phase closure reports, Companies-100 & Pathways ledgers, `docs/ats-engine/*`, `baseline*` |
| `briefs/` | 259 | Tracked | Partial | Yes | Raw text project/opp/cert/hack/oss brief sources (`153` brief, `42` opp, `30` cert, `19` hack, `15` oss) |
| `out/` | 254 | Tracked | Partial | No | Python brief redesign pipeline outputs (`audits`: 83, `design`: 83, `improved`: 83, `reports`: 3) |
| `scripts/` | 223 | Tracked | Partial | Yes | Verification gates (`validity`, `parse`, `skills`, `tailor`, `outreach`, `briefs`), Companies-100/Pathways builders, security scanners |
| `data-research/` | 57 | Tracked | No | No | Per-company JSON research files (e.g. `amazon.json`, `cognizant.json`) |
| `config/` | 43 | Tracked | Yes | Yes | Engine rules, glossaries, presets (`7`), profiles (`6`), roles (`9`), skill packs (`9`), `i18n/en.json`, `knowledge/` (`2`) |
| `tools/` | 43 | `25` tracked / `18` ignored `.pyc` | No | No | Python brief redesign/validation/scoring pipeline (`sync_to_app.py` -> `src/data/suite/project-briefs.json`) |
| `public/` | 25 | Tracked | Yes | No | Static assets, `manifest.webmanifest`, `sw.js`, `theme-init.js`, `_headers`, `download.html`, `downloads/*` |
| `e2e/` | 21 | Tracked | No | Yes | `20` Playwright `*.spec.ts` suites + `e2e/helpers/syntheticFixtures.ts` |
| `projects/` | 6 | Tracked | Partial | No | Project brief `registry.json` & `distributed-rate-limiter` specification pack |
| `supabase/` | 5 | Tracked | Yes | Yes | Authoritative SQL migrations `0001`–`0004` + PGlite `supabase/tests/migration.test.ts` |
| `fixtures/` | 4 | Tracked | No | Yes | `fixtures/ats/audit-2026-11-30/{jd,resume}.md` & `fixtures/gold/{jeswanth_gold.json,jeswanth_raw.txt}` |
| `data/` | 3 | Tracked | No | Yes | `data/calibration/schema.json`, `synthetic-cases.json`, `real/README.md` |
| `design/` | 1 | Tracked | No | No | Reference HTML mockup (`design/my-space-reference.html`) |
| `security/` | 1 | Tracked | No | Yes | `security/redteam/fixtures.json` |
| `sql/` | 1 | Tracked | Superseded | No | Older copy of `0001_candidate_os.sql` (omits `default auth.uid()` on `user_id`; use `supabase/migrations/` instead) |
| `.agent/` | 3 | Tracked | No | No | Prior Antigravity rules (`hireflow.md`, `hireflow-v4.md`) & `/verify` workflow |
| `.github/` | 3 | Tracked | CI/CD | Yes | `ci.yml`, `verify.yml`, `sync-market-data.yml` |
| `.githooks/` | 1 | Tracked | Dev Gate | Yes | Active `pre-commit` (`core.hooksPath=.githooks`) |
| `.vscode/` | 1 | Tracked | No | No | Editor `settings.json` |
| `.verify/` | 482 | Ignored | No | Cache | Local verification logs (`last-run.txt`, `pending/`) |
| `dist/` | 185 | Ignored | Build | No | Production Vite output (reproducible via `npm run build`) |
| `node_modules/` | 19,637 | Ignored | Build/Runtime | Yes | Installed npm deps (`npm ci` reproduces) |
| `scratch/`, `.snapshots/`, `.progress/`, `.agent-notes/`, `.evidence-cache/`, `.screens/`, `test-results/` | ~51 | Ignored | No | Local only | Local phase artifacts, contrast/refactor notes, fixture before/after snapshots, Playwright output, Chrome/fetch caches |

---

## 2. Root Files Classification (40 Files)

| File Path | Type | Purpose | Git State | Prod | Test | Handover Note |
|---|---|---|---|---|---|---|
| `package.json`, `package-lock.json` | JSON | Manifest (`75` scripts), `lockfileVersion: 3` | Tracked, Clean | Yes | Yes | Critical |
| `vite.config.ts`, `tsconfig.json`, `tailwind.config.js`, `postcss.config.js` | Config | Build, dev middleware (`/api/ats/analyze`), TS/Tailwind v4 (`postcss.config.js` legacy) | Tracked, Clean | Yes | Yes | Critical |
| `vitest.config.ts`, `vitest.known-issues.config.ts`, `playwright.config.ts` | Config | Test runner configs | Tracked, Clean | No | Yes | Critical |
| `vercel.json`, `index.html` | Deploy/HTML | SPA rewrite + CSP headers + font/theme bootstrap | Tracked, Clean | Yes | Yes | Critical (`vercel.json` CSP differs from `vite.config.ts`) |
| `.env.example`, `.gitignore` | Config | Public env schema + ignore rules | Tracked, Clean | Yes | Partial | Preserve |
| `.env` | Env Secrets | Local Vite demo/fallback flags (Supabase keys commented out; NOT read/exposed) | Ignored | Local | Local | Not in fresh clone |
| `ARCHITECTURE.md`, `DECISIONS.md`, `METRICS_SPEC.md`, `KNOWLEDGE_BASE_SPEC.md`, `CHANGELOG.md`, `PRODUCT_SPEC.md`, `TEST_STRATEGY.md`, `README.md`, `DATA_DICTIONARY.md`, `DATA_SOURCES.md`, `SECURITY.md`, `SECURITY_AND_PRIVACY.md` | Markdown | Historical/hybrid architecture, calibration decisions (`D01–D23`), partially stale docs | Tracked, Clean | No | No | Read with caution (see Doc 08/09 for stale sections) |
| `HIREFLOW_V51_P0_WORKLOG.md`, `PHASE_16_2_{2,3,4}_CLOSURE_REPORT.md` | Markdown | P0 worklog (predates V5.1 Modules 0–11) & pre-V5 Phase 16 closure snapshots | Tracked, Clean | No | No | Historical reference |
| `HANDOFF_PHASE{1,2,25,3A,3B,3B1,3B2}.txt`, `final_prompt*.txt`, `.agent-progress.md` | Text/MD | Local TalentLens & V5 calibration progress logs (lost in fresh clone unless backed up) | Ignored | No | No | Preserve locally if needed |

---

## 3. Source Code Inventory (`src/` — 853 Files)

| Subdirectory | Files | Primary Modules & Architectural Classification |
|---|---:|---|
| `src/features/` | 322 | `ats/` (113: V5 engine `34`, V5.1 shadow `26`, taxonomy/ontology/packs `24`, UI components `14`, hooks/parser/adapter `7`, tests `8`), `suite/` (105: `briefs`, `credentials`, `compare`, `tailor` legacy v4, `profile`, `components`, `engine/simulateFix`), `reach-out/` (28), `my-space/` (17), `career-path/` (12), `auth/` (11), `tailor/` (9: active workspace), `inspector/` (7), `dossier/` (5), `resumes/` (5), `journal/` (4), `demo/` (2), `profile/` (2), `handoff/` (1), `talentlens/` (1) |
| `src/lib/` | 113 | `resume/` (32: active v4.0 tailor layout/gate/exporter), `tailor/` (21: active Tailor parser/engine/store), `ats/` (20: `fileExtractor.ts`, V5 re-export `index.ts`, plus deprecated v3/v4 `pipeline.ts` used by dev middleware & tests), `cloud/` (7), `careers/`/`career-path/`/company search/`theme/`/`supabase/`/`text/`/`ai/`/`crypto/`/`storage/` |
| `src/data/` | 111 | `market/live-companies/` (51 JSONs synced by `.github/workflows/sync-market-data.yml`), `companies100*`, `companyCatalog.ts`, `careerLadders.ts`, `pathways/` (`careerPaths.ts` etc.), `ats/` (v4/legacy JSONs), `suite/` (`project-briefs.json`, `opportunitiesData.ts`), `outreach/` |
| `src/components/` | 50 | Shared UI (`ResumePreviewModal.tsx` [modified], `PublicNavbar.tsx`, `DesignGate.tsx`, `ExportDossier` helpers, `LocalhostNavigator.tsx`, `CloudSyncBanner.tsx`, `auth/SignInDialog.tsx`, `scoring/`, `tailor/`, `ui/`) |
| `src/designs/` | 49 | `spruce/` theme pack (`pages/`, `layout/`, `ui/`, `tokens.ts`, `tokens.css`, `tokens.test.ts`, `smoke.test.tsx`; includes modified `ResumeCheckerPage.tsx` and unused `SpruceTailorPage`) |
| `src/pages/` | 35 | Page routes: `LandingPage`, `demo/` (`MatchingDemo.tsx` [modified], `CompanyRolesPage.tsx`, `talentLensEngine.ts`, `talentLensData.ts`, `useTalentLensStore.ts`, `engine/` [9], `components/` [8]), `tools/` (`ResumeChecker.tsx` [modified], `CompareJDsPage.tsx`, `ReachOutPage.tsx`, `BuildBriefsPage.tsx`, `CredentialOpportunityEnginePage.tsx`, `TailorWorkspacePage.tsx`, `TalentLens.tsx`, `career-path/*`, `ToolsHubPage.tsx`), `my-space/`, `data/`, `history/`, `jd-library/`, `methodology/`, `auth/` |
| `src/engine/` | 29 | **Retired v3** engines (`compare/`, `ingestion/`, `ledger/`, `matching/`, `roaster/`, `tailor/`); zero live UI callers (tested only by `tests/matcher`, `tests/roaster`, `tests/tailor`, `tests/__goldens__`) |
| `src/store/` | 24 | Active in-memory stores (`tools/atsStore.ts`, `savedJdStore.ts`, `profileStore.ts`, `scanHistoryStore.ts`, `feedbackStore.ts`, `briefProgressStore.ts`), legacy B2B `useStore.ts` + `seed*` (6 files), and orphaned `store/tools/*` (6 stores) |
| `src/pathways/` | 22 | Pathways campus radar pages, engine, types, data |
| `src/scoring/` | 21 | **Canonical Scoring Core** (`spec/canonicalSpec.ts` `3.0.0`/`5.0.0`, `core/traceBuilder.ts`, `calculators/index.ts`, `band.ts`, `composite.ts`, `applicability.ts`, `evidenceCredit.ts`, `bulletScorer.ts`, `eligibility.ts`, `jdParser.ts`, `resumeParser.ts`, `context.ts`, `fingerprint.ts`, `tokenizer.ts`, `reportPayload.ts`, `__fixtures__/syntheticFixtures.ts`) |
| `src/__tests__/` | 21 | `a11y` (2), `careers` (4), `security` (9), `tailor` (6) |
| `src/careers-core/` | 18 | Shared career ladder catalog & dev `CareersDataExplorer.tsx` |
| `src/config/` | 10 | Typed thresholds & limits (`thresholds.ts`, `limits.ts`, `scoring.ts`, `versions.ts`, `flags.ts`, `briefs.ts`, `outreach.ts`, `roleMap.ts`, `atsConfig.ts`, `env.ts`) |
| `src/__guarantees__/` | 8 | Architectural invariants (`determinism`, `zeroEgress.engines`, `immutability`, `snapshotIntegrity`, `tokens`, `noUserContentLogging`, `bundleExclusions`, `importBoundaries`) |
| `src/assets/`, `domain/`, `types/`, `styles/`, `sync/`, `workers/` | 17 | `domain/` (`types.ts`, `ids.ts`, `audit.ts`, `privacy.ts`), `sync/` (`supabaseGateway.ts`, `syncCoordinator.ts`), `styles/` (`tokens.css`, `tokens.ts`), `workers/` (`roaster.worker.ts` + `roasterClient.ts` — dead legacy code) |

---

## 4. Current Uncommitted Changes (`6` Modified Tracked Files)

These uncommitted edits live ONLY on the local working tree on top of `d7d5622a`:
1. `src/components/common/ResumePreviewModal.tsx` — Added `documentType?: 'resume' | 'jd'` and light-paper modal body (`bg-white text-neutral-900`).
2. `src/features/ats/components/FileDropzone.tsx` — Defaulted `showPreview` to `true`, styled inline preview as white paper, passed `documentType`.
3. `src/pages/tools/ResumeChecker.tsx` — Added side-by-side Resume & JD preview banners after evaluation.
4. `src/designs/spruce/pages/ResumeChecker/ResumeCheckerPage.tsx` — Added upload inline paper preview & post-eval Resume/JD banners (contains a dark-mode contrast defect on the upload preview card; see Doc 09).
5. `src/pages/demo/MatchingDemo.tsx` — Added inline paper preview + modal trigger in TalentLens upload mode.
6. `src/pages/demo/components/AnalysisResultView.tsx` — Added post-evaluation Resume preview banner in TalentLens results.
