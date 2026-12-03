# 03 — Architecture and Dataflow

## 1. Authoritative ATS Evaluation Flow (Resume Upload -> Final User Output)

```
User Input (Resume File / Paste + JD File / Paste + TargetTier + ExperienceLevel)
  │
  ▼ [src/pages/tools/ResumeChecker.tsx | SpruceResumeCheckerPage.tsx]
  │ -> [src/features/ats/hooks/useAtsRoasterController.ts]
  │
  ├─(File Upload)──► extractFromFile() [src/lib/ats/fileExtractor.ts]
  │                    ├─ secureFileValidator.ts (5MB cap, magic bytes, zip-bomb/XXE, 8s timeout)
  │                    ├─ PDF: pdfjs-dist Y-clustering, gutter scan, header/footer strip, annotations
  │                    ├─ DOCX: JSZip + XMLDOM (+ parseResumeFile fallback [features/ats/fileParser.ts])
  │                    ├─ Emits: { text, v51Text (p2NormalizeExtractedText), extractionMeta }
  │                    └─ BUG/GAP: controller stores `text` only; drops `v51Text` & raw file bytes
  │
  ├─(Validation)───► validateAtsInputs() [src/lib/config/limits.ts] + validateResumeAuthenticity()
  │
  ▼ [Authoritative Live V5 Path: executeAnalysis()]
  runAtsEngine(resumeText, jdText, options) [src/features/ats/engine/index.ts]
    ├── 1. Contact Info ─────────► extractContactInfo() [contactExtractor.ts]
    ├── 2. JD Classification ────► classifyJdStateAndDomain() [domainClassifier.ts] (7 jdStates, 12 domains)
    ├── 3. JD Parsing & AST ─────► analyzeJobDescription() [jdAnalyzer.ts]
    │                                ├─ logicalExpression.ts (AND/OR AST, UNRESOLVED)
    │                                ├─ roles.json -> inferredRecommendations ONLY (not scored)
    │                                └─ GOVERNED_KB_FOR_JD.isAliasMatchValidInContext() (V5.1 hook!)
    ├── 4. Section Splitting ────► splitResumeSections() [sectionSplitter.ts] (char/line SourceLocators)
    ├── 5. Work/Project Parsing ─► parseExperienceSection() + parseProjectSection()
    │                                └─ Per bullet: bulletAnalyzer.ts, statementExtractor.ts, metricExtractor.ts
    ├── 6. Evidence & Citations ─► extractStructuredCandidateProfile() [evidenceExtractor.ts]
    │                                └─ validateCitationLedger() [citationValidator.ts]
    ├── 7. Skill Matching ───────► matchRequiredSkills() [skillMatcher.ts]
    │                                ├─ Local Bm25Engine [bm25.ts]
    │                                ├─ Pass 1: exact/regex/negation/older(0.85x)
    │                                ├─ Pass 2: IMPLIES_MAP + SUBSTITUTE_GRAPH
    │                                └─ Pass 3: matchRequirementsWithContext() [competencyMatcher.ts]
    ├── 8. Tenure & Seniority ───► estimateCandidateExperience() [tenureCalculator.ts, anchor 2026-11-24]
    │                                └─ evaluateSeniorityFit() [seniorityMatcher.ts] + senioritySignals.ts
    ├── 9. Canonical 5-Pillar ───► computeAtsScore() [scorer.ts]
    │                                ├─ buildPillarInputsFromRoaster() [pillarAdapter.ts]
    │                                ├─ runScoringEngine({ tool:'roaster', spec:CANONICAL_SCORING_SPEC }) [scoring/core/traceBuilder.ts]
    │                                └─ V5 Penalties (-5 contact, -10 stuffing), zero-match override, clamping
    ├── 10. Guidance & Rewrites ─► rankFixes() [features/suite/engine/simulateFix.ts] + generateLearningPath() [learningPath.ts]
    └── 11. State & Snapshot ────► buildReportState() [reportState.ts] -> createAuthoritativeReportSnapshot() [deepFreeze]
          │
          ├─► React UI State (OverviewTab, SkillsTab, AuditTab, LearningPathTab, FixTheseFirst)
          └─► atsToAuditInput() [journalAdapter.ts] -> useAuditStore -> cloudRepository (if Supabase authed)

  ▼ [Opt-In Shadow V5.1 Path: runShadowDiagnostics() button click]
  runAtsWithShadowDiagnostics(resumeText, jdText) [engine/index.ts]
    └─► runAtsEngine() (unmutated) + executeV51ShadowSafe()
          └─► runV51Evaluation() [src/features/ats/v51/index.ts] (Modules 0–11 -> NormalizedCompetencyReport)
                └─► Attached to in-memory `shadowNormalizedReport` + `effectiveAudit.findingsJson.normalizedCompetencyReport`
                └─► Exported via ExportDossierButton -> buildDossierModel() -> exportPdf / exportDocx / exportDossier (.md/.txt/.json)
```

---

## 2. TalentLens Execution Flow (`/demo` & `/demo/company/:companySlug`)

```
MatchingDemo.tsx (Neon Volt) / SpruceTalentLensPage.tsx (Spruce)
  ├─ Input: Paste Text or parseResumeFile() [features/ats/fileParser.ts] -> useTalentLensStore (NO-OP persist!)
  ▼
CompanyRolesPage.tsx (selected company + role)
  └─► analyzeRoleMatch(resumeText, company, role) [src/pages/demo/talentLensEngine.ts]
        ├─ validateResumeAuthenticity() -> parseResumeToScoringInput()
        ├─ getEffectiveResumeData() (evidence gate strips ungrounded keyword lists)
        ├─ runScoringEngine(ctx, effectiveData, { tool:'talentlens', spec:CANONICAL_SCORING_SPEC })
        ├─ deepAnalyzeCompetency() + buildSkillStates() [skillStateEngine.ts]
        ├─ matchProjectsWithIntegrity() + generateEvidenceSafeRewrites() [bulletRewriteEngine.ts]
        ├─ runMarketIntelligenceEngine() + reportValidator.ts (Checks 1–25)
        └─ Recorded to useAuditStore (Neon Volt only; omitted in SpruceCompanyRolesPage)
```

---

## 3. Cloud & Storage Connectivity Architecture

```
Browser UI (Zustand Stores in Memory)
  ├─ AuthProvider [src/features/auth/AuthProvider.tsx]
  │    ├─ If VITE_SUPABASE_URL + ANON_KEY absent ─► DemoAuthProvider (sessionStorage `hireflow:demo:session`) or Guest
  │    └─ If configured ─► Supabase Auth (PKCE Google OAuth / Email-Pass)
  ├─ Cloud Hydration [src/lib/cloud/cloudHydrator.ts] -> cloudRepository [src/lib/cloud/cloudRepository.ts]
  ├─ Write Synchronization [src/sync/syncCoordinator.ts] -> LiveSupabaseGateway [src/sync/supabaseGateway.ts]
  │    └─ Targets 17 RLS Postgres tables + private `user-documents` Storage bucket (5MB limit)
  └─ Export Pipeline [src/features/dossier/exportDossier.ts]
       └─ Fetches missing snapshots via cloudRepository (2s timeout) -> buildDossierModel() -> pdf-lib / docx / md / json
```

---

## 4. Architectural Duplications & Disconnected Paths

1. **Four Parallel Scoring Engines**: Live V5 (`scorer.ts`), retired `legacy/scorerV4.ts`, retired `lib/ats/pipeline.ts` + `scoreAggregator.ts` (still backing `vite.config.ts` dev middleware and dead `roaster.worker.ts`), retired v3 `engine/roaster/roaster.ts`, plus shadow `v51ShadowScorer.ts`.
2. **Four Separate JD Analyzers**: `features/ats/engine/jdAnalyzer.ts` (live V5), `v51/jd/canonicalJdLedger.ts` (V5.1), `scoring/core/jdParser.ts` (no-JD seeding / TalentLens), `lib/tailor/parser/jobParser.ts` (Tailor), plus retired `engine/matching/jdParser.ts`.
3. **Two Resume Extraction Modules**: Live UI calls `src/lib/ats/fileExtractor.ts:extractFromFile`, while `MatchingDemo` & fallback paths call `src/features/ats/fileParser.ts:parseResumeFile`.
4. **Two Tailor Stacks**: Active `/tools/tailor` uses `src/features/tailor/` + `src/lib/tailor/` + `src/lib/resume/`, while orphaned `src/features/suite/tailor/TailorResumePage.tsx` uses legacy `useTailorStore`.
5. **Three Candidate Profile Implementations**: `features/profile/useProfileStore` (cloud Postgres), `features/suite/profile/ProfileContext` + `SuiteStorage` (`Map` in-memory), and legacy `store/profileStore`.
