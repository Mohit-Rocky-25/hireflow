# 09 — Known Defects and Technical Debt

> **Update 15 Dec 2026.** Many items below were fixed after this file was written (V4/hybrid engines
> retired, dev routes hidden in production, Resume Tailor removed). The current list of fixed and open
> items is `docs/fix-plan/SUMMARY.md`; trust the code and `CLAUDE.md` over this file where they differ.


All items below are directly verified in the current repository (`d7d5622a` + 6 uncommitted UI files).

---

## 1. Status Matrix of the 9 Previously Identified ATS Defects

| # | Defect | Current Status | Files & Evidence | Remaining Gap / Weakness |
|---|---|---|---|---|
| **1** | Identity Decoupling | **Mostly Resolved (UI Binding Gap)** | V5 `scanIdentity.ts`; V5.1 `resumeFactLedger.ts` & `normalizedCompetencyReport.ts` (5-ID separation); `dossierModel.ts:1192-1205` (`session_user_id: null`). `p20ResumeIntelligence`, `module9IdentityAndReport`, `module11DossierIntegration` pass. | `useAtsRoasterController.ts:520-527` accepts `override.candidateProfileId` / `DisplayName` in `runShadowDiagnostics` but never passes them to `runAtsWithShadowDiagnostics`; UI shadow runs stay `UNBOUND` (`null`). Also `scanIdentity.ts:72` hardcodes timestamp `'2026-01-01T00:00:00.000Z'`. |
| **2** | Dual / Desynchronized Scoring Engines | **Unresolved (Multiple Engines Still Coexist)** | Live Roaster & TalentLens share `CANONICAL_SCORING_SPEC` `3.0.0`/`5.0.0` (`scorer.ts`, `talentLensEngine.ts`). | `legacy/scorerV4.ts` (`legacy_v4`), `lib/ats/pipeline.ts` + `scoreAggregator.ts` (dev middleware + dead `roaster.worker.ts`), `engine/roaster/roaster.ts` (v3 4-pillar), and `v51ShadowScorer.ts` (`scoringAuthorizationGate.ts` embeds legacy `PRESERVED_PILLAR_WEIGHTS`) all remain in repo. |
| **3** | Role-Archetype Hallucination & JD Seeding | **Resolved for Explicit JDs; Gaps When JD Absent** | V5 `jdAnalyzer.ts:482-499` routes `roles.json` to non-scoreable `inferredRecommendations`; V5.1 `jdValidationLedger.ts` rejects `KB_SUGGESTION`/`WORK_CONDITION` marked scoreable. | **Both** `scoring/core/context.ts:61-74` and `pillarAdapter.ts:294-337` STILL seed `roleSignalLibraries` as `'must'` requirements when JD text is missing or `<=30` chars; 4+ separate JD parsers exist. |
| **4** | Context Collapse | **Resolved (V5 & V5.1)** | `evidenceExtractor.ts`, `competencyMatcher.ts:807-995`, `resumeFactLedger.ts`, `claimIntegrityEngine.ts`, `proficiencyEvaluationEngine.ts`, `v51ShadowScorer.ts`. | `SKILLS_LIST` & `SUMMARY_DURATION_CLAIM` still require strict gating; V5 `experienceParser.ts:87` falls back to system `new Date().getFullYear()` for `"Present"`. |
| **5** | Brittle Metric Extraction | **Resolved in V5 & Rebuilt Independently in V5.1** | V5 `metricExtractor.ts`; V5.1 `v51MetricExtractor.ts` + `metricOutcomeLedger.ts` (units, timeframes, arithmetic, 3-stage semantic dedup). | Live V5 still uses `metricExtractor.ts` rather than V5.1's ledger. |
| **6** | Compound Requirement Neglect | **Resolved (V5 & V5.1)** | V5 `logicalExpression.ts:805-1006`, `competencyMatcher.ts:1034-1200`; V5.1 `requirementLogicEngine.ts`, `canonicalJdLedger.ts`, `requirementEvaluator.ts` (`ALL_OF`, `ANY_OF`, `AT_LEAST_N`, `PARENT_CHILD`, `EXPLICIT_NOT`, `UNRESOLVED`). | Only V5.1 catches full nested ASTs across `NormalizedCompetencyReport`; V5 Roaster still uses `logicalExpression.ts`. |
| **7** | Knowledge Base Architecture | **Resolved in V5.1; Partially Connected to V5** | `v51/knowledge/*` (`KnowledgeGovernanceRegistry`, 11 Module 10 packs, 15 proficiency profiles, non-transitive `RELATIONSHIP_POLICY`, fast `findMatchingAliasPairs`). | V5 `skillMatcher.ts` & `learningPath.ts` still read `skills.json`/`taxonomy/index.ts` directly (only `jdAnalyzer.ts:467` hooks `isAliasMatchValidInContext`); only **2 domain adapters** (`dsa`, `git_github`) exist; `HEURISTIC_EXPERIMENTAL — NOT HUMAN_CALIBRATED`. |
| **8** | Resume Parsing & Evidence | **Partially Resolved (P2.0 UI Handoff Missing)** | `fileExtractor.ts`, `fileParser.ts`, `secureFileValidator.ts`, `sourceDocumentLedger.ts`, `resumeFactLedger.ts`. | `useAtsRoasterController.ts:291` ignores `outcome.data.v51Text`; `resumeFactLedger.ts:156-177` still delegates structural parsing to V5 parsers. |
| **9** | Experience & Impact Evaluation | **Resolved in V5; V5.1 Recommendations Unwired** | V5 `seniorityMatcher.ts`, `tenureCalculator.ts`, `metricExtractor.ts`; V5.1 `gatedRecommendations.ts`, `v51ShadowScorer.ts`. | `gatedRecommendations.ts` (`learningPath`, truth-gated `rewrites`) and `shadowScore` Trace/Allocations are unwired from UI & Dossier exports. |

---

## 2. Active High/Medium Engineering Defects Discovered in Audit

### P1 — High-Priority Runtime & Data Integrity Bugs
1. **Spruce Dark-Mode Preview Contrast Defect (Uncommitted Edit):** `src/designs/spruce/pages/ResumeChecker/ResumeCheckerPage.tsx` (`L265, L274`) renders hardcoded `bg-white` + `text-sp-ink` (`#F4FAF7` in `[data-design="spruce"][data-theme="dark"]`), causing near-invisible white-on-white button text in Spruce Dark mode; banner cards inside `ResumePreviewModal` also hardcode Neon Volt `bg-black` / `text-volt`.
2. **Missing `!isDemo` Cloud Guards & Demo Delete Crash:** `PublicNavbar.tsx:313` (`Delete my cloud data`), `YourDataPage.tsx:75,187-189`, and 5 Zustand stores (`useResumeStore:73`, `useAuditStore:48`, `useSavedJdStore:42`, `useFeedbackStore:37`, `useProfileStore:43`) omit `!auth.isDemo`. Clicking cloud erase in Demo mode triggers an unauthenticated Supabase failure, and if Supabase env vars are active alongside Demo mode, those stores could attempt cloud writes with synthetic demo IDs.
3. **`ResumePicker.tsx:48` Version Mismatch Bug:** Selecting an older resume version calls `getHeadSnapshot(version.workspaceId)` instead of loading the selected `version.snapshotHash`, silently scanning the latest version instead. Additionally `useAtsRoasterController.ts:446-447` hardcodes `workspaceId: null, resumeVersionId: null` in `atsToAuditInput()`.
4. **`export_artifacts.storage_path` Schema Mismatch:** `src/sync/supabaseGateway.ts:185` selects non-existent `storage_path` from `export_artifacts` (column absent in `supabase/migrations/0004_tailoring_workspace.sql:104-118`).
5. **Volatile In-Memory Stores Masquerading as Persistent:**
   - `useTalentLensStore.ts:165-170`: No-op persist storage (`getItem: () => null`) wipes resume/state on page refresh.
   - `CredentialsStorage` (`src/features/suite/credentials/storage.ts:10-19`) & `SuiteStorage` (`ProfileContext`): In-memory `Map` only (lost on reload, zero Supabase sync).
   - `BuildBriefsPage.tsx:70,95-103`: Keeps saved briefs in `useState([])` rather than `useMySpaceStore.planItems`.

### P2 — Product Parity, Routing, Env, Theme & Debt Items
6. **Severe Spruce Theme Parity Gaps & Global CSS Leaks:**
   - `SpruceResumeCheckerPage` lacks JD file upload, `ConfirmRequirementsModal`, `ResumePicker`, watchlist selector, `QuickSummaryCard`, `FixTheseFirst`, `JobRoleProjectBridge`, `SkillsTab` Tailor links, `Save to Watchlist`, and passes raw `'Top Product'`/`'Fresher'` labels in `runShadowDiagnostics`.
   - `SpruceTalentLensPage` omits resume upload/paste UI, and `SpruceCompanyRolesPage` hardcodes static mock results in Tabs 2–6 (including `"Shortlist Recommended"` regardless of score) without recording to `useAuditStore`.
   - `SpruceTailorPage` is orphaned (`App.tsx:292` renders Neon Volt `TailorWorkspacePage` only).
   - `src/index.css:146-169` applies `!important` dark `select, input, textarea` rules bleeding dark `<select>` backgrounds into Spruce Light mode.
   - `PublicNavbar.tsx` has no design switcher (locking users out of Spruce once in Neon Volt), while `DESIGN_REGISTRY` exposes an unimplemented `'slush'` option.
   - `CareerPathSimulator.tsx:81-91` mutates `document.body.style` & `document.documentElement.style.colorScheme = 'dark'`.
7. **Broken Cross-Tool Handoffs:**
   - `/jd-library` (`SavedJdLibraryPage.tsx`): `Scan` passes router state ignored by `ResumeChecker`; `Compare` navigates to non-existent `/tools/compare` and immediately overwrites with `/tools/jd-compare`.
   - `SkillsTab.tsx:355`: Links to `/tools/tailor?skill=...`, ignored by `TailorWorkspacePage.tsx:35-36` (`ctx`/`draft` only).
   - `MySpace` `SavedJdsSection.tsx:151` & `TargetsSection.tsx:92-99` drop JD text/hash when routing to `/tools/resume-checker`; embedded `HistorySection.tsx:14` reads `useScanHistoryStore` rather than `useAuditStore`.
8. **Production Route/Overlay & Deployment Inconsistencies:**
   - `/dev/careers-data` (`App.tsx`) & `LocalhostNavigator.tsx:258` are mounted in production builds, and `LocalhostNavigator` overlaps `CloudSyncBanner.tsx:86` (`fixed bottom-4 left-4 z-40`).
   - `vercel.json` CSP (`'unsafe-inline' 'unsafe-eval'`, Google/Supabase/Gemini) conflicts with `vite.config.ts` strict production CSP and `public/_headers`.
   - `postcss.config.js` is malformed/legacy (bypassed by `@tailwindcss/vite`); `tsconfig.json` has `strict: false`.
   - `sql/0001_candidate_os.sql` diverges from `supabase/migrations/0001_candidate_os.sql`; `scripts/demo-smoke.mjs` queries obsolete column names.
9. **Export Edge Limitations:** `exportDossier.ts` emits Markdown syntax for `.txt` format; `exportPdf.ts` preserves WinAnsi Latin-1 (`José Álvarez-García`) after our fix, but non-Latin-1 scripts (CJK/Cyrillic/Devanagari) still map to spaces under `StandardFonts.Helvetica`.
10. **Test & Doc Hygiene:** Disk-mutating tests run inside default `npm test`; `recordBaseline.test.ts` nears the 5s timeout with `maxWorkers > 1`; `scripts/docs-scoring.mjs` prints stale `2.4.0` weights into `docs/scoring-spec.md`; `CHANGELOG.md` & `docs/ats-engine/CURRENT_ATS_ARCHITECTURE.md` contain outdated/wrong pillar IDs and storage references.
