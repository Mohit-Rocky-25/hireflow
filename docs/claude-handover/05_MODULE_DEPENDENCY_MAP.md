# 05 — Module-by-Module Audit & Dependency Map

Every distinct module across ATS V5, V5.1 Shadow Modules 0–11, Product Suite tools, Cloud/Auth, and Legacy subsystems is catalogued below without collapsing modules together.

---

## 1. V5 Live ATS & Shared Core Modules

### M-V5-PARSE: Client File Extraction & Security Validation
- **Business Responsibility:** Safe browser-side extraction of PDF/DOCX/TXT/MD resumes and JDs with layout awareness and anti-abuse validation.
- **Status:** Implemented & Connected (V5) / Partially Connected (P2.0 `v51Text` dropped by ATS controller).
- **Files:** `src/lib/ats/fileExtractor.ts`, `src/lib/secureFileValidator.ts`, `src/features/ats/fileParser.ts`, `src/lib/text/normalize.ts`, `src/config/thresholds.ts`, `src/config/limits.ts`.
- **Entry Points:** `extractFromFile(file)` (ATS Roaster UI), `parseResumeFile(file)` (TalentLens & DOCX fallback), `resolveV5CompatibleResumeText()`.
- **Dependencies:** `pdfjs-dist`, `jszip`, `@xmldom/xmldom`, `mammoth`.
- **Data Consumed -> Produced:** `File` -> `ExtractionResult { text, v51Text, rawText, pageCount, extractionMeta }` or `FileParseResult`.
- **Upstream -> Downstream:** Browser `<input type="file">`/dropzone -> `useAtsRoasterController` / `MatchingDemo` -> `runAtsEngine` / `analyzeRoleMatch`.
- **Tests:** `tests/ats/p20BinaryAndProvenance.test.ts`, `src/features/ats/__tests__/fileParser.test.ts`, `src/__tests__/security/file-parser.test.ts`.
- **Known Defects / Remaining Work:** `useAtsRoasterController.ts:291` ignores `outcome.data.v51Text` and never uploads raw file bytes to `user-documents` bucket; two parallel extractors (`fileExtractor` vs `fileParser`) exist; `MAX_PDF_PAGES` (`25`) vs `LIMITS.maxPdfPages` (`6`) differ.
- **Change Risk:** **High** (layout or whitespace changes shift V5 token matching and SHA-256 snapshot hashes).

### M-V5-ENGINE: ATS Resume Roaster Engine (V5 Live Scorer)
- **Business Responsibility:** Deterministic resume-vs-JD parsing, evidence citation, skill matching, tenure/seniority estimation, canonical 5-pillar scoring, and fix simulation.
- **Status:** Implemented & Connected (Sole live ATS scoring authority).
- **Files:** `src/features/ats/engine/index.ts`, `scorer.ts`, `pillarAdapter.ts`, `jdAnalyzer.ts`, `skillMatcher.ts`, `competencyMatcher.ts`, `logicalExpression.ts`, `sectionSplitter.ts`, `experienceParser.ts`, `projectParser.ts`, `bulletAnalyzer.ts`, `statementExtractor.ts`, `metricExtractor.ts`, `metricModel.ts`, `evidenceExtractor.ts`, `evidenceModel.ts`, `citationModel.ts`, `citationValidator.ts`, `contactExtractor.ts`, `domainClassifier.ts`, `experienceEstimator.ts`, `tenureCalculator.ts`, `seniorityMatcher.ts`, `senioritySignals.ts`, `trainingRoleUtils.ts`, `bm25.ts`, `companyExtractor.ts`, `numberParser.ts`, `sourceLocator.ts`, `learningPath.ts`, `reportState.ts`, `scanIdentity.ts`, `authoritativeSnapshot.ts`, `types.ts`, `src/features/ats/hooks/useAtsRoasterController.ts`, `src/features/ats/journalAdapter.ts`.
- **Entry Points:** `runAtsEngine(resumeText, jdText, options)`, `previewJdRequirementsForModal`, `createAuthoritativeReportSnapshot`.
- **Dependencies:** `src/scoring/core/traceBuilder.ts`, `src/scoring/spec/canonicalSpec.ts`, `src/features/ats/knowledge/*`, `GOVERNED_KB_FOR_JD` (`v51/knowledge/knowledgeGovernance.ts`), `src/features/suite/engine/simulateFix.ts`.
- **Data Consumed -> Produced:** Raw resume + JD text + `TargetTierId`/`ExperienceLevelId` + `confirmedRequirements` -> `AtsEngineResponse { success, result: AtsEngineResult }` + frozen `AuthoritativeReportSnapshot`.
- **Upstream -> Downstream:** `useAtsRoasterController` / `compareJDs` -> `ResumeChecker` / `SpruceResumeCheckerPage` / `useAuditStore` / `DossierModel`.
- **Tests:** `tests/ats/phase16*`–`phase18_0PillarInvariants.test.ts`, `tests/__goldens__/generateGoldens.test.ts`, `src/features/ats/__tests__/{canonicalConsistency,engine,golden-resumes,extendedGoldenResumes,learningPath}.test.ts`.
- **Known Defects / Remaining Work:** Version labels diverge (`engine/index.ts:593` `'4.0.0'`, `reportState.ts:586` `'2.5.0'`, `canonicalSpec.ts` `'3.0.0'/'5.0.0'`); when JD is `<=30` chars, `pillarAdapter.ts:294-337` seeds `roleSignalLibraries` baseline requirements; `experienceParser.ts:87` uses `new Date().getFullYear()` on `"Present"`; `atsToAuditInput` drops `workspaceId`/`resumeVersionId`; Spruce UI misses JD file upload, ConfirmModal, Watchlist, QuickSummary, FixFirst; V5 KB only partially hooks governed KB (`isAliasMatchValidInContext`).
- **Change Risk:** **Critical** (protected live authority; golden and invariant tests pin behavior).

### M-SCORE-CORE: Canonical 5-Pillar Scoring Core
- **Business Responsibility:** Single declarative spec (`CANONICAL_SCORING_SPEC` `3.0.0` / `5.0.0`) and pure scoring trace calculators shared by ATS Roaster (V5) and TalentLens.
- **Status:** Implemented & Connected.
- **Files:** `src/scoring/spec/{canonicalSpec,index,types,validator}.ts`, `src/scoring/core/{traceBuilder,calculators/index,applicability,band,bulletScorer,composite,context,eligibility,evidenceCredit,fingerprint,jdParser,reportPayload,resumeParser,tokenizer,types}.ts`.
- **Entry Points:** `runScoringEngine(context, resumeData, options)`, `computeSpecFingerprint(spec)`.
- **Dependencies:** `src/lib/text/normalize.ts`, `src/config/`.
- **Data Consumed -> Produced:** `ScoringContext + ParsedResumeInput + ScoringSpec` -> `ScoreTrace` (pillar scores, effective weights, subscores, band, specFingerprint).
- **Upstream -> Downstream:** `scorer.ts` (`pillarAdapter.ts`), `talentLensEngine.ts` (`analyzeRoleMatch`), `src/lib/ai/matching.ts` -> UI & `ReportPayload`.
- **Tests:** `tests/scoring/*.test.ts` (14 files), `tests/validation/validateScoring.test.ts`.
- **Known Defects / Remaining Work:** `scoring/core/context.ts:61-74` seeds `baselineRequirements` from `roleSignalLibraries` when no JD text is provided; `calculators/index.ts` has dual sub-weight paths (non-resolved `bulletScorer` `20/30/25/25` vs resolved `10/35/30/25` blending `metricScoreFactor`).
- **Change Risk:** **Critical** (shared math core across ATS Roaster & TalentLens).

### M-TLENS: TalentLens Role & Company Simulator
- **Business Responsibility:** Calibrates candidate resume against 246 companies / 2,064 roles, explains gaps, recommends <=2 project briefs, and generates evidence-safe bullet rewrites.
- **Status:** Implemented & Connected (Neon Volt) / Partial Mock (Spruce).
- **Files:** `src/pages/demo/{MatchingDemo,CompanyRolesPage,talentLensEngine,talentLensData,useTalentLensStore}.ts(x)`, `src/pages/demo/engine/*` (9 files), `src/pages/demo/components/*` (8 files), `src/designs/spruce/pages/TalentLens/{TalentLensPage,CompanyRolesPage}.tsx`, `src/pages/tools/TalentLens.tsx` (legacy store route).
- **Entry Points:** `analyzeRoleMatch`, `deepAnalyzeCompetency`, `matchProjectsWithIntegrity`, `generateEvidenceSafeRewrites`, `validateReport`.
- **Dependencies:** `src/scoring/core`, `src/data/{companies100*,companyCatalog}`, `src/careers-core`, `src/features/ats/fileParser.ts`, `useAuditStore`.
- **Data Consumed -> Produced:** Resume text + `Company` + `Role` -> `AnalysisResult` + `AuditEntry` (Neon Volt only).
- **Upstream -> Downstream:** `MatchingDemo` / `CompanyRolesPage` -> `AnalysisResultView` / `ExportDossierButton` / `ResumeChecker` ("Use TalentLens" & `?company=&role=` handoffs).
- **Tests:** `tests/talentlens/*.test.ts` (23 files), `tests/goldens/talentlens/intentAndMetamorphic.test.ts`, `src/pages/demo/__tests__/talentlens.test.ts`.
- **Known Defects / Remaining Work:** `useTalentLensStore.ts:165-170` uses a no-op persist adapter (`getItem: () => null`); Spruce `TalentLensPage` omits upload/paste UI & deduplication and `SpruceCompanyRolesPage` hardcodes static mock results in Tabs 2–6 without recording to `useAuditStore`.
- **Change Risk:** **High** (verified against CI `goldenManifest.json` & `verify:talentlens`).

### M-DOSSIER: Technical Dossier Builder & Exporters
- **Business Responsibility:** Normalizes ATS/TalentLens audit records + optional V5.1 `NormalizedCompetencyReport` into exportable PDF, DOCX, Markdown, TXT, and JSON dossiers while preserving identity & report-validator invariants.
- **Status:** Implemented & Connected.
- **Files:** `src/features/dossier/{dossierModel,exportDossier,exportPdf,exportDocx,ExportDossierButton}.ts(x)`.
- **Entry Points:** `buildDossierModel`, `exportDossier`, `generatePdfDossier`, `generateDocxDossier`, `generateMarkdownDossier`.
- **Dependencies:** `pdf-lib`, `docx`, `reportValidator.ts`, `authoritativeSnapshot.ts`, `cloudRepository.ts`, `runAtsEngine` (last-resort fallback).
- **Data Consumed -> Produced:** `DossierInputs` (`AuditEntry` + texts + `normalizedCompetencyReport`) -> `DossierModel` -> downloadable `.pdf` / `.docx` / `.md` / `.txt` / `.json` blobs.
- **Upstream -> Downstream:** `ResumeChecker`, `SpruceResumeCheckerPage`, `AnalysisResultView`, `HistoricalResumeInspector` -> Browser file download.
- **Tests:** `tests/ats/module11DossierIntegration.test.ts`, `releaseReadinessHardening.test.ts`, `tests/candidate_os/dossier-export.test.ts`, `tests/ats/phase18_0PillarInvariants.test.ts` (#9), `e2e/megaSet3ShadowDossier.spec.ts`, `e2e/e12-export-readiness.spec.ts`.
- **Known Defects / Remaining Work:** `.txt` export invokes `generateMarkdownDossier` (writes Markdown syntax inside `.txt`); `exportPdf.ts` uses `StandardFonts.Helvetica` (WinAnsi Latin-1 fixed locally; CJK/Cyrillic/Devanagari still fall back to spaces) and caps V5.1 rendering at 20 skills / 15 requirements; MD/TXT omits `jd_evaluation.requirement_assessments`.
- **Change Risk:** **Medium-High**.

---

## 2. V5.1 Shadow Modules (`src/features/ats/v51/`)

*(All V5.1 modules are **Opt-In Shadow-Only** via `runAtsWithShadowDiagnostics` -> `runV51Evaluation`, label outputs `HEURISTIC_EXPERIMENTAL — NOT HUMAN_CALIBRATED`, and never feed back into V5 scores.)*

- **Module 0 (Execution Isolation):** `engine/index.ts` (`runAtsWithShadowDiagnostics`, `executeV51ShadowSafe`). Upstream: `useAtsRoasterController`. Downstream: `runV51Evaluation`, `compareV5VsV51Shadow`. Tests: `module0ExecutionIsolation.test.ts`. Risk: **High**.
- **Source Ledger (Phase 1):** `v51/source/sourceDocumentLedger.ts` (`ingestSourceDocument`, `locateQuoteInSource`). Consumes raw text -> `SourceDocumentRecord`. Downstream: JD/Resume ledgers, Shadow Scorer. Tests: `v51P0Architecture.test.ts`, `module2UniversalEvidence.test.ts`. Risk: **Medium**.
- **Module 1 (Governed Knowledge Graph) & Module 10 (Domain Packs):** `v51/knowledge/{knowledgeGovernance,knowledgePackLoader,relationshipPolicy,domainKnowledgePacks}.ts`. Unifies taxonomy, ontology, 9 JSON skill packs, 11 Module 10 packs, `roles.json` (`ROLE_TYPICAL`). Downstream: `canonicalJdLedger`, `resumeFactLedger`, `proficiencyEvaluationEngine`, and partially V5 `jdAnalyzer.ts:467`. Tests: `module1KnowledgeGraph.test.ts`, `module10DomainKnowledge.test.ts`, `releaseReadinessHardening.test.ts`. Risk: **Medium**.
- **Module 2 (Universal Resume Evidence):** `v51/resume/resumeFactLedger.ts` (`buildResumeFactLedger`). Depends on V5 structural parsers (`sectionSplitter`, `experienceParser`, `projectParser`, `contactExtractor`, `evidenceExtractor`) + `KnowledgeGovernanceRegistry`. Produces JD-independent `ResumeFactLedger`. Downstream: Modules 3–9. Tests: `module2UniversalEvidence.test.ts`. Risk: **Medium**.
- **Module 3 (Claim Integrity & Controller):** `v51/integrity/{claimIntegrityEngine,integrityController}.ts`. Produces `ClaimIntegrityReport` & `IntegrityControllerResult` (`criticalBlocked`). Downstream: `matchingLedger`, `metricOutcomeLedger`, `proficiencyEvaluationEngine`, `requirementEvaluator`, `evidenceAllocationEngine`, `scoringAuthorizationGate`, `normalizedCompetencyReport`. Tests: `module3ClaimIntegrity.test.ts`, `v51AcceptanceAudit.test.ts`. Risk: **Medium**.
- **Central Matching (Phase 7):** `v51/matching/matchingLedger.ts`. Matches `CanonicalJdLedger` vs `ResumeFactLedger` + `ClaimIntegrityReport` -> `CentralMatchingLedger`. Downstream: `scoringAuthorizationGate`, `v51ShadowScorer`, `gatedRecommendations`, `evidenceAllocationEngine`. Tests: `v51P0Architecture.test.ts`. Risk: **Low-Medium**.
- **Module 4 (Metric Intelligence):** `v51/metrics/{v51MetricExtractor,metricOutcomeLedger}.ts`. Consumes `ResumeFactLedger` + `ClaimIntegrityReport` -> `MetricLedgerRecord[]` (independent of V5 `metricExtractor`). Downstream: Modules 6, 8, `v51ShadowScorer`. Tests: `module4MetricIntelligence.test.ts`. Risk: **Low-Medium**.
- **Module 5 (Domain Evidence Adapters):** `v51/adapters/domainEvidenceAdapters.ts`. Only `dsaEvidenceAdapter` & `gitGithubEvidenceAdapter` exist. Consumes `ResumeFactLedger`, `kb`, `ClaimIntegrity` -> `DomainEvidenceReport`. Downstream: Modules 6, 8, 9. Tests: `module5DomainEvidence.test.ts`. Defect: Only 2 domains have dedicated adapters. Risk: **Low**.
- **Module 6 (Proficiency Evaluation):** `v51/proficiency/{proficiencyProfiles,proficiencyEvaluationEngine}.ts` (`15` profiles). Produces `CandidateCompetencyReport`. Downstream: Modules 7, 8, 9. Tests: `module6ProficiencyEvaluation.test.ts`, `module10DomainKnowledge.test.ts`. Risk: **Low-Medium**.
- **Module 7 (Requirement Intelligence):** `v51/jd/{canonicalJdLedger,requirementLogicEngine,jdValidationLedger,requirementEvaluator}.ts`. Produces `CanonicalJdLedger`, `JdValidationReport`, `RequirementEvaluationReport`. Downstream: Matching, Modules 8, 9, `v51ShadowScorer`. Tests: `module7RequirementIntelligence.test.ts`, `v51P0Architecture.test.ts`. Risk: **Medium**.
- **Module 8 (Evidence Allocation & P1.2 Shadow Scorer):** `v51/allocation/evidenceAllocationEngine.ts`, `v51/scoring/{scoringAuthorizationGate,v51ShadowScorer}.ts`. Produces `PreScoringAllocationPlan` -> `V51ShadowScoreResult` -> `EvidenceAllocationReport`. Tests: `module8EvidenceAllocation.test.ts`, `v51ShadowScorer.test.ts`. Defect: Detailed trace/allocations hidden from UI/Dossier. Risk: **Medium**.
- **Gated Recommendations (Phase 11):** `v51/recommendations/gatedRecommendations.ts`. Produces `GatedLearningPath` & `TruthGatedRewrite[]`. Tests: `v51P0Architecture.test.ts`. Defect: **Unwired from UI & Dossier** (never returned by `runShadowDiagnostics` or `DossierModel`). Risk: **Low**.
- **Module 9 (Identity & Normalized Report) + Versioning:** `v51/report/normalizedCompetencyReport.ts`, `v51/versioning/evaluationSnapshot.ts`. Enforces 5-identity isolation & referential integrity. Downstream: `useAtsRoasterController` -> UI & `DossierModel`. Tests: `module9IdentityAndReport.test.ts`, `v51P0Architecture.test.ts`. Risk: **Medium**.
- **Module 11 (Product & Export Integration):** `useAtsRoasterController.ts`, `ResumeChecker.tsx`, `ResumeCheckerPage.tsx`, `dossierModel.ts`, `export{Pdf,Docx,Dossier}.ts`. Downstream: Screen + Export Blobs. Tests: `module11DossierIntegration.test.ts`, `e2e/megaSet3ShadowDossier.spec.ts`. Defects: Controller drops `override.candidateProfileId`, `'Auto'`/`'Top Product'` label mapping, `v51Text`, and cloud persistence. Risk: **Medium**.

---

## 3. Product Suite, Cloud OS & Legacy Modules

| Module | Files & Entry Points | Persistence & Connections | Key Defects / Risks |
|---|---|---|---|
| **Auth & Cloud Sync (`M-CLOUD`)** | `src/features/auth/*` (`AuthProvider`, `useAuthStore`, `authErrors`, `e2eHarness`), `src/lib/supabase/{client,env,database.types}.ts`, `src/lib/cloud/{cloudRepository,cloudHydrator,storageService,legacyMigration}.ts`, `src/sync/{syncCoordinator,supabaseGateway}.ts` | Conditional Supabase Auth + 17 RLS tables + `user-documents` bucket; Demo (`sessionStorage`) / Guest when Supabase env absent | Missing `!isDemo` checks in 5 stores + `PublicNavbar` + `YourDataPage`; `supabaseGateway.ts:185` selects non-existent `storage_path` on `export_artifacts` |
| **My Space / Resume Matrix / Inspector (`M-MYSPACE`)** | `src/features/my-space/*`, `resumes/*` (`useResumeStore`, `ResumePicker`, `ResumeMatrixPage`), `inspector/*`, `journal/*` (`useAuditStore`) | Reads/writes `useResumeStore`, `useAuditStore`, `useSavedJdStore`, `useProfileStore`, `useMySpaceStore` | `ResumePicker:48` loads head snapshot instead of selected version hash; `SavedJdsSection`/`TargetsSection` Scan links drop JD context; embedded `HistorySection` uses legacy `useScanHistoryStore` |
| **Tailor Workspace (`M-TAILOR`)** | `src/features/tailor/*` (`useTailorWorkspaceStore`, `intelligencePipeline`, `tailorExportAdapter`), `src/lib/tailor/*`, `src/lib/resume/*` (`32` files) | Syncs `tailoring_sessions`, `tailoring_changes`, `export_artifacts`, `resume_versions`, `audit_entries`; exports PDF/DOCX/MD | No `DesignGate` (`SpruceTailorPage` unused); `?skill=` query param from `SkillsTab` ignored; `/jd-library` Compare handoff broken |
| **Compare JDs (`M-COMPARE`)** | `src/features/suite/compare/{compareJDs,types}.ts`, `src/pages/tools/CompareJDsPage.tsx`, `SpruceCompareJDsPage.tsx` | In-memory; calls V5 `runAtsEngine` + `simulateFix` -> launches `/tools/tailor` | Not persisted to Supabase; `/jd-library` Compare double-navigation bug |
| **Reach Out Studio (`M-REACHOUT`)** | `src/features/reach-out/*`, `useReachOutStudio.ts`, `ReachOutPage.tsx`, `SpruceReachOutPage.tsx` | Reads Profile, Resume, Tailor, SavedJDs, Watchlist -> persists to `useMySpaceStore.outreachDrafts` | Best Spruce/Neon-Volt parity across suite; dependent on `ProfileContext` vs `useProfileStore` split |
| **Build Briefs & Credentials (`M-BRIEFS`, `M-CREDS`)** | `src/features/suite/briefs/*`, `credentials/*`, `BuildBriefsPage.tsx`, `CredentialOpportunityEnginePage.tsx` | Static JSON catalogs (`ALL_PROJECT_BRIEFS`, `ALL_OPPORTUNITIES`) -> in-memory `useState([])` / `Map` | Saved briefs & credentials vanish on reload and never sync to `plan_items`; Spruce pages omit URL query/save/modal tabs |
| **Career Path & Pathways (`M-PATHWAYS`)** | `src/features/career-path/*`, `src/pathways/*` | Static `careerLadders` / `careers-core` + in-memory `usePathwaysProfileStore` + optional `useAtsToolStore` | Sub-routes omit `DesignGate`; `CareerPathSimulator` mutates `document.body` to dark mode; `/dev/careers-data` exposed in prod |
| **DesignGate & Theme (`M-THEME`)** | `src/components/common/DesignGate.tsx`, `src/lib/theme/useTheme.ts`, `src/designs/spruce/*`, `src/index.css` | `localStorage` `hireflow:v4:{design,theme-mode}` | One-way switcher (`PublicNavbar` lacks switcher), orphaned `slush` option, `index.css:146-169` `!important` dark `<select>` bleed into Spruce, Spruce dark-mode contrast bug on `ResumeCheckerPage` upload preview |
| **Legacy / Dead Subsystems (`M-LEGACY`)** | `src/engine/*` (v3), `scorerV4.ts`, `lib/ats/{pipeline,scoreAggregator,analyzeDeterministic}.ts`, `workers/roaster.{worker,client}.ts`, `store/useStore.ts`, `store/tools/{coverLetter,interview,jobTracker,outreach,portfolio,salary}Store.ts`, `features/suite/tailor/*` | Retirees / test-only or zero UI callers | Increase maintenance confusion & false positives if an agent edits `src/engine/` or `src/lib/ats/pipeline.ts` thinking they are live |
