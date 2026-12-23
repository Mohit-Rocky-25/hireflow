# 02 — Current Implementation Status

**Legend:**  
- **A. Implemented & Connected** — Active in live routes/stores/exports and tested.  
- **B. Implemented, Not Fully Integrated** — Built and tested (e.g., V5.1 Shadow Modules 0–11), but opt-in/partial or missing UI/export wiring.  
- **C. Partially Implemented / Fragmented** — Split across themes, stores, or missing handoffs.  
- **D. Insufficiently Tested** — Limited automated runtime verification (especially cloud Supabase mode & recent UI preview dark mode).  
- **E. Planned / Unimplemented** — Live LLM providers, server-side ATS API in prod.  
- **F. Deprecated / Superseded / Dead** — Retained in repo for tests or history; bypassed by live UI.

> **23 Dec 2026.** `/tools/pathways` (20 campus programs) and the action plan were removed: none of their figures was
> confirmed on an official page. The offer calculator moved to `/tools/offer-calculator`, the CGPA calculator to
> `/tools/cgpa-calculator`; old links redirect. Campus programs on company pages and the roadmap show a figure only when
> `careers-core/data/campusOfficialChecks.ts` says the employer's page states it (`careers-core/derive/shownPrograms.ts`).
> Project, certificate and open source suggestions everywhere come from `src/features/suggest/`, for one post and one resume.

---

## 1. Capability Classification Matrix

| Capability / Area | Status | Actual Observed Reality |
|---|---|---|
| **ATS Resume Roaster Core (V5)** | **A** | `useAtsRoasterController` -> `runAtsEngine` -> `scorer.ts` (`pillar_v5`) -> `runScoringEngine` (`CANONICAL_SCORING_SPEC` `3.0.0`, `engineVersion: 5.0.0`). Deterministic, live, connected to AuthoritativeSnapshot & Dossier. |
| **Client Document Parsing (PDF/DOCX/TXT)** | **A / C** | `extractFromFile` (`src/lib/ats/fileExtractor.ts`) + `secureFileValidator.ts` enforce magic bytes, 5MB/8s/XXE/zip-bomb guards, column clustering, and header/footer stripping. Emit `text` and P2.0 `v51Text`; **gap:** `useAtsRoasterController` drops `v51Text` and never uploads raw file bytes from ResumeChecker to Supabase Storage. |
| **V5.1 Shadow Engine (Modules 0–11)** | **B** | `src/features/ats/v51/` (26 files) executes complete 12-phase deterministic shadow competency analysis via opt-in `runAtsWithShadowDiagnostics()`. **Only** `NormalizedCompetencyReport` reaches UI (`v51-experimental-panel`), `DossierModel` (`experimentalCompetencyIntelligence`), and exports (`json/md/docx/pdf`). `shadowScore`, `claimIntegrity`, `metricLedger`, `domainEvidence`, `evidenceAllocation`, `gatedRecommendations` (`learningPath`/`rewrites`), and `evaluationSnapshot` stay internal and unpersisted. |
| **TalentLens Simulator (`/demo`)** | **A / C** | Neon Volt (`MatchingDemo` + `CompanyRolesPage` -> `analyzeRoleMatch` -> `runScoringEngine`) is live & connected to `useAuditStore`. **Gaps:** `useTalentLensStore` uses a no-op persist adapter (`getItem: () => null`); Spruce `SpruceTalentLensPage` lacks upload/paste UI and `SpruceCompanyRolesPage` hardcodes static mock results in Tabs 2–6. |
| **Technical Dossier & Exports (PDF/DOCX/MD/JSON)** | **A** | `ExportDossierButton` -> `buildDossierModel` -> `exportPdf` (`pdf-lib`, WinAnsi Latin-1 fixed locally), `exportDocx` (`docx`), `exportDossier` (`.md`/`.json`; note `.txt` exports Markdown syntax). Runs `validateReport` (Checks 1–25). |
| **Document Paper Previews (`6` uncommitted files)** | **B / C** | Working-tree edits add white-paper preview & Resume+JD post-eval banners across Neon Volt & Spruce. **Incomplete:** Spruce `ResumeCheckerPage` still lacks JD file upload, `ConfirmRequirementsModal`, `QuickSummaryCard`, etc.; `SpruceResumeCheckerPage` dark mode has white-on-white contrast bug (`bg-white` + `text-sp-ink`). |
| **Tailor Workspace (`/tools/tailor`)** | **A / C** | Active via `TailorWorkspacePage` -> `useTailorWorkspaceStore` -> `src/lib/tailor/*` + `src/lib/resume/*` (`truthGate` + PDF/DOCX). Syncs `tailoring_sessions`/`tailoring_changes`/`export_artifacts`. **Gaps:** Not wrapped in `DesignGate` (`SpruceTailorPage` unused); `?skill=` links from ATS `SkillsTab` ignored; `supabaseGateway.ts:185` selects missing `storage_path` column on `export_artifacts`. |
| **My Space / Candidate OS (`/my-space`)** | **A / C** | Auth-gated (`RequireAuth`) cloud-synced workspace (`profile`, `scans`, `resumes`, `jds`, `targets`, `plan`, `outreach`). **Gaps:** `ResumePicker` loads head snapshot instead of selected version's `snapshotHash`; `SavedJdsSection` & `TargetsSection` Scan links drop JD context; embedded `HistorySection` reads `useScanHistoryStore` instead of `useAuditStore`. |
| **Compare JDs (`/tools/jd-compare`)** | **A / C** | Deterministic comparison (`compareJDs.ts` using V5 `runAtsEngine` + `simulateFix`) -> `/tools/tailor` dual launch pair. No Supabase persistence; `/jd-library` Compare button navigates twice, clobbering state. |
| **Reach Out Studio (`/tools/reach-out`)** | **A** | Full Neon Volt & Spruce parity via shared `useReachOutStudio.ts` controller; persists drafts to `useMySpaceStore` (`outreach_drafts`). |
| **Build Briefs (`/tools/build-briefs`) & Credentials (`/tools/credential-engine`)** | **C** | Rich static catalogs (`ALL_PROJECT_BRIEFS`, `ALL_OPPORTUNITIES`, `JobRoleProjectBridge`), **but** `BuildBriefsPage` keeps `savedBriefIds` in component `useState([])` and `CredentialsStorage` uses an in-memory `Map` (lost on reload, no Supabase sync). |
| **Career Path (`/tools/career-path/*`) & Pathways (`/tools/pathways/*`)** | **C** | Deterministic views on `careerLadders` / `careers-core`; sub-routes bypass `DesignGate`; `CareerPathSimulator` forces `colorScheme='dark'` & `#0a0a0a` on `document.body`. |
| **Cloud Auth & Supabase Sync** | **B / D** | Schema (`0001`–`0004`, 17 RLS tables + `user-documents` bucket), `AuthProvider`, `cloudRepository`, `LiveSupabaseGateway`, `cloudHydrator` are implemented & PGlite-tested. **Currently inactive in local `.env`** (runs Demo mode); 5 stores & `PublicNavbar`/`YourDataPage` lack `!isDemo` guards when Supabase env vars ARE present. |
| **Design System (`DesignGate`)** | **C** | `neon-volt` (default) vs `spruce` (`light`/`dark`), plus broken selectable `slush` entry (`DESIGN_REGISTRY`), one-way switcher (missing on Neon Volt `PublicNavbar`), and global `!important` dark `<select>` rule in `src/index.css`. |
| **External AI / LLM Providers** | **E / F** | `AIProvider.ts` only implements deterministic `LocalAIProvider`; Gemini/OpenAI paths log a warning and fall back locally. `vite.config.ts` dev middleware (`/api/ats/analyze`) optionally calls Gemini (`GEMINI_API_KEY`) only for retired `lib/ats/index.ts:analyzeResume`. |
| **Legacy v3/v4 Engines & Dead Workers** | **F** | `src/engine/*` (v3), `src/features/ats/engine/legacy/scorerV4.ts` (`legacy_v4`), `src/lib/ats/{pipeline,scoreAggregator,analyzeDeterministic}.ts`, `src/workers/roaster.worker.ts`, `src/features/suite/tailor/*`, `src/store/tools/*` (6 unused stores), `src/store/useStore.ts` (B2B legacy seed still booted in `App.tsx`). |
