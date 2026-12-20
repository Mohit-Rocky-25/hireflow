# HireFlow Build Briefs — V3 Recon Report (Phase 0)

> **Date:** 2026-12-20  
> **Scope:** Read-only inspection against `origin/main` (`aa19a717`). No source files, data files, or branches were modified.  
> **Repo sync heads-up:** Local `main` is **173 commits behind** `origin/main` (`0` local-only commits). Phase 1 should branch from `origin/main` (`feat/briefs-v3-method`) rather than stale local `main`. Untracked root files (`Claude outputs/`, `hireflow-update*.bundle`, `update-hireflow.cmd`, `update-log.txt`) were left untouched.

---

## 1. Current State Summary

| Metric | Value (from `origin/main`) | Notes |
|---|---|---|
| Total briefs in `src/data/suite/project-briefs.json` | **164** | `project-briefs.index.json` also has **164** entries |
| Full JSON size / Index JSON size | **1,775,380 B** / **318,311 B** | Index is ~17.9% of full catalogue |
| Unique domains in `project-briefs.json` | **12** | `STANDARD.md` falsely says "158 briefs across 18 tracks"; `CATALOG_HEALTH.md` shows 26 stale domain strings from 2026-10-28 |
| Difficulty counts | `beginner`: **12**, `intermediate`: **82**, `advanced`: **70** | 7.3% beginner / 50.0% intermediate / 42.7% advanced |
| `estimatedHours` | min **45**, median **70**, max **135** | No short (<40 h) foundation briefs exist |
| `milestones` count per brief | min **5**, max **5**, zero: **0** | Uniform 5-milestone structure |
| Duplicate IDs | **0** | |
| `lastReviewed` / `reviewBy` | **164 / 164** = `2026-12-05` / `2027-12-05` | Single bulk stamp on all 164 briefs |
| URLs across all 164 briefs | **3** total (**3** localhost/example, **0** external) | Zero checkable official sources |
| Briefs with ≥1 unpinned `techStack` item | **163 / 164** | Fails `RULE-UNPINNED-VERSIONS` (no digit in string) |
| Bullet starting verbs | `"Built"`: **149 / 164 (90.9%)** | `"Implemented"` (8), `"Deployed"` (2), 5 singletons. Violates `gate.ts`'s 40% verb-diversity cap |
| Absolute claims in `portfolioBulletFormula` | **5 briefs** | `brief-cdc-pg-elasticsearch` (`zero data loss`), `brief-ephemeral-dev-sandbox` (`100%`), `brief-otel-apm-collector` (`100%`), `brief-fuse-virtual-filesystem` (`100%`), `brief-kafka-order-saga` (`100%`) |
| Absolute claims in any field | **41 briefs** | Includes `100%`, `zero downtime`, `zero data loss`, `never fails`, `always`, etc. |
| Pre-filled numbers in `portfolioBulletFormula` | **6 briefs** | e.g., `1% target`, `50% rollouts`, `80% intervals`, `100%` (see §5) |
| `docs/briefs/reviews/<briefId>/` dirs | **158** | Missing 6 newest briefs (`brief-fintech-idempotent-ledger`, `brief-multitenant-saas-rls`, `brief-kafka-order-saga`, `brief-nextjs-ecommerce-webhook`, `brief-spring-enterprise-rbac`, `brief-distributed-rate-limiter-redis`) |
| `tests/fixtures/briefs-kits/<briefId>/` dirs | **164** | 164/164 match catalog IDs; all check self-reported JSON results (`VerificationKitResult`), **not** student code |
| Live-verified TalentLens roles | **506** roles across **46** companies | Synced `2026-12-20T05:06:29.525Z` (`src/data/market/live-companies/`) |
| Taxonomy canonical skills (`skills-taxonomy.json`) | **178** canonical entries (**1,244** alias keys) | 157 of 178 appear in the 506 live roles |

### Current Domain Distribution (12 domains in `project-briefs.json`)

| Count | Domain |
|---:|---|
| 24 | Backend & Distributed Systems |
| 22 | Cloud, DevOps & Platform |
| 21 | GenAI & LLM Engineering |
| 15 | Data Engineering |
| 14 | CS Fundamentals & Algorithms |
| 14 | FinTech & Payments |
| 13 | Security & Cryptography |
| 11 | Systems Programming & Performance |
| 10 | Machine Learning |
| 10 | Full-Stack & Frontend |
| 8 | Mobile Development |
| 2 | Blockchain & Web3 |

### Key Findings in Existing Tooling & Docs

1. **AI R1–R5 "reviews" are heuristic scripts:** `scripts/briefs/run_stage3_reviews.ts` generates `R1..R5_*.json` using hardcoded string checks (e.g., checking for unpinned versions or missing `"decimal"` in FinTech) labeled as `DOMAIN EXPERT`, etc. They are **not** human reviews.
2. **Verification kits do not test student code:** `scripts/briefs/generate_verification_kits.ts` sets `isSpecOnly: false` and generates `verify.mjs` + `fixtures/*.json` that validate a self-reported `VerificationKitResult` JSON object rather than executing student repositories.
3. **Hardcoded dates in linter & gate:** Both `scripts/briefs/lint.ts` and `scripts/briefs/gate.ts` hardcode `const today = new Date('2026-10-28');` instead of reading the real date.
4. **Windows bug in `scripts/briefs/build-index.mjs`:** Uses `import.meta.url === \`file://${process.argv[1]}\``, which does not match Windows `C:\...` paths (`file:///C:/...`). Fix with `pathToFileURL(process.argv[1]).href` in Phase 1.
5. **Stale docs:** `docs/briefs/STANDARD.md`, `CATALOG_HEALTH.md`, `RISK_TIERS.md`, `SAFETY_LEGAL_AUDIT.md`, `SKILL_COVERAGE_MATRIX.md`, and `FINAL_CATALOG_STATUS.md` all describe the old **158-brief** pass from `2026-10-28` and contain conflicting claims (e.g., `SKILL_COVERAGE_MATRIX.md` claims "388 canonical skills" / "218.0% of all ATS skills" because it counted unnormalized free-text strings).
6. **Current UI honesty audit:** Checked `BuildBriefsPage.tsx`, `BriefCard.tsx`, `BriefDetailModal.tsx`, `JobRoleProjectBridge.tsx`, and `briefHelpers.ts`. Good news: `BriefDetailModal.tsx` already phrases self-checks honestly ("Check your own work" / "not something HireFlow runs"). Note `JobRoleProjectBridge.tsx` uses the label `"Verified"` / `"No verified skills detected"` for resume skill matching — double-check whether to clarify that wording or leave untouched as out-of-scope UI.

---

## 2. Field-by-Field Inventory (`src/data/suite/project-briefs.json`)

All **32** fields exist on **164/164** briefs (only `safetyNote` is non-empty on 74/164; every other field is non-empty on 164/164).

| Field | Present / Non-empty | In `index.json`? | Shown in UI (`BriefCard` / `BriefDetailModal` / Export)? | Phase 1 Status |
|---|---|:---:|---|---|
| `id` | 164 / 164 | Yes | Key, route query, download filename | Keep |
| `title` | 164 / 164 | Yes | Card, Modal, Export | Keep |
| `domain` | 164 / 164 | Yes | Card badge, Filter, Modal header, Export | Map to canonical `track` |
| `estimatedHours` | 164 / 164 | Yes | Card (`getBriefHoursRange`), Sort, Modal rail, Export | Keep |
| `difficulty` | 164 / 164 | Yes | Card badge, Filter, Sort, Modal rail, Export | Keep |
| `coveredSkills` | 164 / 164 | Yes | Card (gap match), Search, Modal rail | Keep for display; add `canonicalSkills` |
| `techStack` | 164 / 164 | Yes | Card (top 5), Search, Modal rail, Export | Keep (pin LTS versions) |
| `summary` | 164 / 164 | Yes | Card, Modal header, Export | Keep |
| `whoItsFor` | 164 / 164 | No | Modal header | Keep |
| `problemStatement` | 164 / 164 | Yes | Card (clamped), Search, Modal §1, Export | Keep |
| `prerequisites` | 164 / 164 | No | Modal §2, Export | Keep (align with `prerequisiteBriefIds` + `tier`) |
| `useCaseList` | 164 / 164 | No | Modal §3, Export | **Canonical** (drop `useCases`) |
| `useCases` | 164 / 164 | No | Fallback in Modal/Export; read by `scaffoldGenerator.ts`, `conceptTagValidator.ts` | **Duplicate — remove after migrating readers** |
| `hardParts` | 164 / 164 | No | Modal §4, Export | **Canonical** (drop `problemItSolves`) |
| `problemItSolves` | 164 / 164 | No | Fallback in Modal/Export; read by `jobRoleProjectMatcher.ts` | **Duplicate — remove after migrating readers** |
| `recruiterSignalList` | 164 / 164 | No | Modal §11, Export | **Canonical** (drop `recruiterSignal`) |
| `recruiterSignal` | 164 / 164 | No | Fallback in Modal; read by `jobRoleProjectMatcher.ts`, `scaffoldGenerator.ts`, `projectMatcherIntegrity.ts` | **Duplicate — remove after migrating readers** |
| `architectureDetail` | 164 / 164 | No | Modal §5, Export | **Canonical** (drop `architecture`) |
| `architecture` | 164 / 164 | No | Fallback in Modal/Export; read by `generate_verification_kits.ts`, etc. | **Duplicate — remove after migrating readers** |
| `milestones` | 164 / 164 | No | Modal §6, Export | Keep (link milestone IDs to `interviewConcepts`) |
| `selfChecks` | 164 / 164 | No | Modal §7, Export | **Canonical** (drop `verificationRubric` or verify `conceptTagValidator.ts` / `gate.ts` / `kit` mapping) |
| `verificationRubric` | 164 / 164 | No | Fallback in Modal/Export; read by `scaffoldGenerator.ts`, `conceptTagValidator.ts`, `lint.ts`, `gate.ts` | **Duplicate of `selfChecks` — decide canonical in Phase 1** |
| `suggestedTargets` | 164 / 164 | No | Modal §8, Export | **Canonical** (check parity with `scaleTargets` before dropping) |
| `scaleTargets` | 164 / 164 | Yes | Card fallback only; read by `lint.ts` | **Duplicate of `suggestedTargets` — migrate reader & drop** |
| `stretchGoals` | 164 / 164 | No | Modal §9, Export | Keep |
| `interviewTalkingPoints` | 164 / 164 | No | Modal §10, Export | Keep or supersede with structured `interviewConcepts` |
| `starterDirectory` | 164 / 164 | No | Modal §12, Export | Keep |
| `portfolioBulletFormula` | 164 / 164 | Yes | Card copy, Modal §13, Export | Keep (clean verbs, blanks, absolutes) |
| `safetyNote` | 164 / 74 non-empty | No | Modal footer, Export | Keep |
| `safetyLegal` | 164 / 164 | No | Not shown in UI; checked by `gate.ts` | Keep for structured audit metadata |
| `lastReviewed` | 164 / 164 | No | Not shown in UI | Replace with `provenance.lastChecked` |
| `reviewBy` | 164 / 164 | No | Not shown in UI; checked by `lint.ts`/`gate.ts` | Keep or compute from `provenance.lastChecked` + 12 months |

### Duplicate-Field Parity Check

| Pair | Identical across all 164 briefs? | Recommendation |
|---|---|---|
| `useCaseList` vs `useCases` (`" \| "` joined) | **YES** (0 diffs) | Keep `useCaseList`; remove `useCases` |
| `recruiterSignalList` vs `recruiterSignal` (`" \| "` joined) | **YES** (0 diffs) | Keep `recruiterSignalList`; remove `recruiterSignal` |
| `hardParts` vs `problemItSolves` (`" \| "` joined) | **YES** (0 diffs) | Keep `hardParts`; remove `problemItSolves` |
| `architectureDetail` vs `architecture` | Both populated on **164/164** | Keep `architectureDetail`; remove `architecture` |
| `selfChecks` vs `verificationRubric` | Both populated on **164/164** | Keep `selfChecks` (structured `{check, howToVerify, passWhen}`); migrate `conceptTagValidator.ts`, `scaffoldGenerator.ts`, `lint.ts`, `gate.ts`, and kit mapping |
| `suggestedTargets` vs `scaleTargets` | Both populated on **164/164** | Verify string equality in Phase 1 migration, keep `suggestedTargets`, remove `scaleTargets` |

### All Readers of Brief Fields in `src/` (to update in Phase 1)

- `src/features/suite/briefs/briefCore.ts` — types, `getBriefHoursRange`, set-cover bundler
- `src/features/suite/briefs/bundleBriefs.ts` — full catalog wrapper
- `src/features/suite/briefs/briefIndex.ts` — `BRIEF_LIST` + lazy `loadFullBrief`
- `src/features/suite/briefs/briefSkillMatch.ts` — skill-to-brief matching
- `src/features/suite/briefs/BuildBriefsPage.tsx` — main page (note: no separate Spruce `BuildBriefsPage` exists on `origin/main`; single shared page)
- `src/features/suite/briefs/components/BriefCard.tsx`
- `src/features/suite/briefs/components/BriefDetailModal.tsx`
- `src/features/suite/briefs/components/briefHelpers.ts` — `buildBriefText`, `DOMAIN_COLORS`, `DIFFICULTY_BADGE`
- `src/features/suite/briefs/components/JobRoleProjectBridge.tsx`
- `src/features/suite/briefs/engine/jobRoleProjectMatcher.ts` — reads `recruiterSignal`, `problemItSolves`
- `src/features/suite/briefs/scaffoldGenerator.ts` — reads `useCases`, `recruiterSignal`, `verificationRubric`
- `src/pages/demo/engine/conceptTagValidator.ts` — reads `useCases`, `verificationRubric`
- `src/pages/demo/engine/projectMatcherIntegrity.ts` — reads `recruiterSignal`
- `src/pages/demo/engine/reportValidator.ts` — imports `project-briefs.json`
- `src/features/suite/skillResources.ts` — imports `ALL_PROJECT_BRIEFS`
- `scripts/data/build-platform-meta.ts` — counts `ALL_PROJECT_BRIEFS.length`
- `scripts/audit/build-data-provenance.mjs` — reads `project-briefs.json`
- `scripts/briefs/*` (`build-index.mjs`, `lint.ts`, `gate.ts`, etc.)
- `tests/briefs/*` (`briefIndex.test.ts`, `bundler.test.ts`, `scaffold.test.ts`)
- `tests/talentlens/*` (7 tests import `project-briefs.json`)

*(No separate `src/designs/spruce/pages/BuildBriefs/` exists on `origin/main`.)*

---

## 3. Existing Link Health Infrastructure (Plan to Reuse)

- **Workflow:** `.github/workflows/daily-data-check.yml` (runs daily at `00:47 UTC` / `06:17 IST`).
- **Script:** `scripts/daily/run-daily-check.ts` + pure helpers in `scripts/daily/dailyCore.ts`.
- **Output:** `src/data/linkHealth.generated.json` (currently `checkedOn: "2026-12-20"`, `checked: 606` links, records `problems[url]` with `{ state, httpStatus, firstFailedOn, failCount }`).
- **How `classifyLink` works today:**
  - `200–399` → `ok`
  - `404`, `410`, `ENOTFOUND`, `EAI_NONAME`, `ERR_INVALID_URL` → `broken`
  - `401`, `403`, `429`, `451`, `503`, `999` → `blocked`
  - timeouts, other 5xx, network errors → `error`
- **Phase 1 reuse plan:** Add brief source URLs (`realWorldAnchor.sources` + `conceptReferences[].sources`) into `linkOwners` in `scripts/daily/run-daily-check.ts` (zero duplicate checker!). Note: the Master Prompt defines a brief link failure more strictly (any `4xx`/`5xx`, DNS failure, timeout, or redirect to an unrelated page). We will keep `dailyCore.ts` compatible with existing opportunity checks and add a dedicated strict check / flag for brief source URLs (`--briefs-only` CLI mode + redirect-target check + 4xx/5xx failure reporting).

---

## 4. Skills Taxonomy Mapping & Live-Role Demand Reality Check

### Existing `coveredSkills` vs `src/data/ats/skills-taxonomy.json` (178 canonical skills, 1,244 aliases)

- Total `coveredSkills` entries across 164 briefs: **1,503**
- Mapped to taxonomy (exact/normalized canonical or alias): **483 (32.1%)**
- **Unmapped:** **1,020 (67.9%)** — **967** unique unmapped phrases out of **1,041** unique strings!
- Why? Most `coveredSkills` are prose descriptions rather than skill tags (e.g., `"Bayesian inference with conjugate priors"`, `"IAM users, roles and policies"`, `"Startup metrics (time to initial display, time to full display)"`).
- **6 briefs have 0 mapped skills:**
  1. `brief-blockchain-defi` (Blockchain & Web3)
  2. `cert-aws-ccp` (Cloud, DevOps & Platform)
  3. `brief-mobile-perf-tracer` (Mobile Development)
  4. `brief-malloc-freelist-allocator` (Systems Programming & Performance)
  5. `brief-epoll-async-eventloop` (Systems Programming & Performance)
  6. `brief-zerocopy-tcp-proxy` (Systems Programming & Performance)
- **77 briefs have `< 3` mapped skills** (below the Phase 1 target of 3–8 `canonicalSkills`).
- **Top unmapped technical terms that may belong in taxonomy or be mapped via aliases:** `Load testing` (6), `Pydantic` (4), `LocalStack` (4), `NumPy` (3), `DuckDB` (3), `Experiment tracking` (3), `CUDA` (3), `Model serving` (3), `Rate limiting` (3), `Property-based testing` (3), `cgroups` (2), `XGBoost` (2), `Qdrant` (2), `Maven` (2), `Audit logging` (2), `Whisper` (2), `Celery` (2), `Sentence-Transformers` (2).

### Live-Verified Roles (`isLiveVerified`) & Early Demand Gate Warning for Phase 4

`isLiveVerified: true` is set exclusively in `src/data/market/liveDataLoader.ts` for synced Greenhouse/Lever job postings stored under `src/data/market/live-companies/*.json`. Current snapshot (`2026-12-20`): **506 live-verified roles across 46 companies**.

Top live-role canonical skills (extracted from `requiredSkills`, `preferredSkills`, `toolsAndTech`):
`Python` (239), `AWS` (223), `Machine Learning` (210), `Azure` (153), `Java` (134), `System Design` (134), `Distributed Systems` (133), `CI/CD Pipelines` (130), `GCP` (123), `Kubernetes` (110), `Prometheus` (100), `Generative AI` (91), `OAuth2 & JWT` (89), `Feature Engineering` (85), `Grafana` (83), `SQL` (83), `Docker` (75), `Root Cause Analysis & Debugging` (74), `Computer Science Fundamentals` (73), `Go` (73), `Linux` (71), `Terraform` (68), `MongoDB` (66), `Microservices` (65).

**Early warning for Phase 4 target tracks** (text mentions across all 506 live roles' title/desc/skills/tools):

| Candidate Track Probe Skill | In `skills-taxonomy.json`? | Live Role Text Mentions (of 506) | Implication for Phase 4 Demand Gate |
|---|---|---:|---|
| `Solidity` / `Blockchain` / `Web3` | MISSING | **0 / 0 / 0** | Fails demand gate on current dataset — recommend merging or dropping |
| `Power BI` / `Tableau` / `Excel` / `Looker` / `Metabase` | MISSING | **0 / 0 / 0 / 0 / 0** | BI tool terms absent from taxonomy & current 46 product-tech ATS feeds, though `SQL` = **87** and `Data Modeling` = **28** |
| `Embedded C` / `RTOS` / `STM32` / `IoT` / `MQTT` | MISSING | **0 / 0 / 0 / 0 / 0** (`Firmware`: 1) | Fails demand gate on current 46 ATS feeds — requires owner decision before adding 14 briefs |
| `Playwright` / `Selenium` / `Cypress` | alias → `End-to-End Testing` | **1 / 1 / 0** | Check canonical `End-to-End Testing` & `Integration Testing` demand before sizing QA/SDET |
| `OpenCV` / `Computer Vision` | alias / canonical | **0 / 3** (`PyTorch`: 9) | Low direct CV count; check broader ML overlap |
| `MLflow` / `MLOps` | alias / canonical | **0 / 30** | Strong (`MLOps` = 30) |
| `OpenTelemetry` / `Grafana` / `Prometheus` | alias / canonical / canonical | **0 / 83 / 100** | Very strong SRE & Observability demand |
| `ClickHouse` / `Airflow` / `dbt` / `Data Modeling` | alias / canonical / alias / canonical | **0 / 9 / 0 / 28** | Solid Data Engineering demand |
| `Rust` / `WebAssembly` | canonical / MISSING | **14 / 0** | Moderate Rust demand |
| `Terraform` / `Kubernetes` / `Kafka` / `Redis` | canonical | **68 / 110 / 44 / 22** | Very strong |
| `React` / `Next.js` / `Spring Boot` | canonical | **46 / 15 / 33** | Very strong |
| `Flutter` / `Kotlin` / `Swift` | canonical | **0 / 6 / 1** | Low mobile count in current 46 feeds |

---

## 5. Pre-filled Numbers & Absolute Claims Found in `portfolioBulletFormula`

- **6 briefs with pre-filled numbers outside `[...]` brackets:**
  - `brief-time-series-forecasting` (`80% intervals`)
  - `brief-bloom-filter-engine` (`1% target`)
  - `brief-dynamic-feature-gate` (`50% rollouts`)
  - `brief-ephemeral-dev-sandbox` (`100% of resources`)
  - `brief-fuse-virtual-filesystem` (`100% of [N]`)
  - `brief-kafka-order-saga` (`100% of orders`)
- **5 briefs with absolute claims (`100%` / `zero data loss`):**
  - `brief-cdc-pg-elasticsearch`, `brief-ephemeral-dev-sandbox`, `brief-otel-apm-collector`, `brief-fuse-virtual-filesystem`, `brief-kafka-order-saga`

*(Note: some terms like "1% target" or "50% rollout" are design parameters rather than claimed results; Phase 2 will inspect each sentence carefully and fix all claimed results and absolutes.)*

---

## 6. Sitemap & Route Details

- Route definition: `src/App.tsx` (`/tools/build-briefs`, redirects from `/briefs`, `/tools/project-briefs`, `/tools/briefs`).
- Sitemap array: `SITEMAP_ROUTES` lives in **`vite.config.ts:373`**. Phase 3's new "How we build and check project briefs" page should be registered in both `src/App.tsx` and `vite.config.ts` (`SITEMAP_ROUTES`).
- Bundle size guard: `scripts/check-bundle-size.ts` caps `project-briefs-*` chunk at **2 MB**. Note `src/data/suite/brief-demand.generated.json` must stay lightweight and separate from the initial route if large (or ~10–20 KB for 250 brief IDs — tiny!).

---

## 7. Migration Plan (Phases 1 → 5)

1. **Branching:** Create `feat/briefs-v3-method` from `origin/main` (`aa19a717`). Do not touch `main`.
2. **Phase 1 (PR 1 — Method, schema, tooling, no brief rewrites yet):**
   - Rewrite `docs/briefs/STANDARD.md` as **HireFlow Brief Method v3** (keep v2 feasibility/pinning/synthetic/lawful-use rules; add G1–G6, evidence levels, no global 1–N ranking).
   - Update `docs/briefs/AUTHORING.md` to match.
   - Extend `ProjectBrief` TypeScript types in `src/features/suite/briefs/briefCore.ts` with `track`, `tier`, `prerequisiteBriefIds`, `realWorldAnchor`, `conceptReferences`, `interviewConcepts`, `canonicalSkills`, `provenance`, `SourceLink`.
   - De-duplicate `useCases`, `recruiterSignal`, `problemItSolves`, `architecture`, `verificationRubric`, and `scaleTargets` (verify parity on `suggestedTargets` vs `scaleTargets` and `selfChecks` vs `verificationRubric` first), and update all 10+ reader files listed in §2.
   - Fix `scripts/briefs/build-index.mjs` Windows URL check; add `track`, `tier`, `realWorldAnchor` (system + 1-line summary), and `canonicalSkills` to `BRIEF_LIST_FIELDS`.
   - Add `scripts/briefs/build-demand.ts` reading `src/data/market/live-companies/*.json` (`isLiveVerified`) and outputting `src/data/suite/brief-demand.generated.json` with `--check` mode + npm scripts (`briefs:demand`, `briefs:demand:check`).
   - Plug brief source URLs into `scripts/daily/run-daily-check.ts` with a strict check mode for brief links (4xx/5xx, DNS, timeout, unrelated redirect).
   - Update `scripts/briefs/lint.ts` and `scripts/briefs/gate.ts`: replace hardcoded `'2026-10-28'` with real current date, enforce G1–G6 schema/URL/official-source/canonical-skill/tier/no-absolute/no-prefilled-number rules. Keep a transitional flag or baseline mode during Phase 1 PR so CI passes before Phase 2 rewrites content, or confirm strictness with the owner.
   - Relabel anything user-facing that implies AI R1–R5 are human reviews or kits test student code. Keep `docs/briefs/reviews/` untouched as internal QA history.
3. **Phase 2 (Batched by domain, starting with 10-brief Backend + Data Engineering pilot):**
   - For every brief: keep/rewrite/merge/remove (log in `docs/briefs/V3_CHANGELOG.md`), attach verified live official `realWorldAnchor` + `conceptReferences` URLs, map 3–8 `canonicalSkills`, run `build-demand.ts`, assign `track`/`tier`/`prerequisiteBriefIds`, clean bullets/versions/targets/safety, record real `lastChecked` and `gateResults`, run link check.
   - Stop at **Checkpoint 2** after the 10-brief pilot.
4. **Phase 3 (UI & UX + Methodology page):**
   - Track picker with counts; Foundation → Core → Signature path view with prerequisite labels; fact-based sort controls (resume gaps when scan exists, live-role demand, hours, difficulty); filters (hours band, difficulty, evidence badge, skill).
   - Detail page order: "Why this is worth building" first → What you build → Milestones + interview concepts → Architecture/stack/hard parts + concept references → Self-check rubric + stretch goals → Resume bullet with blanks → Safety note → Honest provenance footer.
   - New page "How we build and check project briefs" added to `src/App.tsx` and `vite.config.ts` (`SITEMAP_ROUTES`).
   - Check Classic, Spruce Light, Spruce Dark, and mobile (375 px); black buttons with bold white text; `npm run check:design` = 0 violations; `npm run check:bundle`.
5. **Phase 4 (Expansion toward ~250 — gated by live-role demand numbers):**
   - Run demand script on every proposed new track first and get owner confirmation on tracks with 0/low live-role mentions (`Data Analytics & BI`, `Embedded & IoT`, `QA / SDET`, `Blockchain & Web3`, `Computer Vision`).
   - Batch by track (1–2 tracks per PR), stop at **Checkpoint 4** after the first new track.
6. **Phase 5 (Final cross-catalog audit + `docs/briefs/V3_FINAL_REPORT.md`).**

---

## 8. Open Decisions Needed Before Starting Phase 1

1. **Duplicate fields:** Confirm dropping `useCases`, `recruiterSignal`, `problemItSolves`, `architecture`, `scaleTargets`, and `verificationRubric` in favour of `useCaseList`, `recruiterSignalList`, `hardParts`, `architectureDetail`, `suggestedTargets`, and `selfChecks`.
2. **Phase 1 strict gate behaviour:** Since the existing 164 briefs don't have anchors/URLs yet, should `briefs:lint` / `briefs:gate` in PR 1 enforce v3 rules via `--v3-strict` (applied per migrated brief in Phase 2, then made mandatory for all once Phase 2 finishes) so PR 1 CI stays green?
3. **Phase 4 demand gate preview:** Given our 46 live ATS feeds are heavily product/cloud/ML-skewed (`SQL`: 87, `MLOps`: 30, `Grafana`: 83, `Prometheus`: 100, **0** for `Power BI`/`Tableau`/`Excel`/`Embedded C`/`RTOS`/`Solidity`/`Blockchain`), keep those tracks parked until demand is confirmed or taxonomy is extended?
4. **Suggested unrelated follow-up (not touching now):** `JobRoleProjectBridge.tsx` uses the label `"Verified"` for resume skill evidence; worth checking later if you want it softened to `"Found on resume"`.
