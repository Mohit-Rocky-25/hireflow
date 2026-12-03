# 07 — Knowledge and Evidence System

## 1. Knowledge Sources & Dual-Layer Governance

HireFlow has two knowledge layers during the V5 -> V5.1 transition:

1. **V5 Knowledge Assets (`src/features/ats/knowledge/` & `config/`):**
   - `knowledge/taxonomy/*.ts` (9 typed category modules + `index.ts` & `types.ts`: software languages, frontend/web, backend frameworks, databases/data, cloud/DevOps, data/ML/AI, core engineering tools, mobile/security/embedded, product/business/design).
   - `knowledge/ontology/{competencies,coverageAnalyzer,index,types,validator}.ts`.
   - `knowledge/skills.json`, `roles.json`, `compositeInferenceRules.json`, `prerequisites.json`, `action-verbs.json`, `section-headings.json`, `scoring-config.json`, `tiers.json`, `learningData.ts`.
   - `config/skills/*.json` (9 domain skill packs), `config/roles/*.json` (9 role packs), `config/profiles/*.json` (6 profiles), `config/presets/*.json` (7), `config/knowledge/{learning-skills,work-types}.json`, `config/{exclusions,format-rules,glossary,proof-sources,regions,resources,seniority,tiers}.json`.
   - *Limitation:* Live V5 `skillMatcher.ts`, `evidenceExtractor.ts`, and `learningPath.ts` still read `skills.json`, `taxonomy/index.ts`, and `compositeInferenceRules.json` directly rather than querying the V5.1 registry (only `jdAnalyzer.ts:467` hooks `GOVERNED_KB_FOR_JD.isAliasMatchValidInContext()`).

2. **V5.1 Unified Governed Knowledge Graph (`src/features/ats/v51/knowledge/`):**
   - `KnowledgeGovernanceRegistry` (`knowledgeGovernance.ts`, 1,154L) unifies taxonomy, ontology, 9 validated JSON `config/skills/*.json` packs (`knowledgePackLoader.ts`), `roles.json` strictly as `ROLE_TYPICAL` (non-mandatory), and **11 Module 10 declarative domain packs** (`domainKnowledgePacks.ts`: core CS, security, embedded, mobile, data/AI, finance, business/product, operations/supply chain, UX design, research, leadership/comm).
   - **Non-Transitive Relationship Policy (`relationshipPolicy.ts`):** Enforces explicit relationship types (`EXACT_ALIAS`, `EXPLICIT_ALTERNATIVE`, `SUBSKILL_OF`, `PREREQUISITE_OF`, `COMPLEMENTARY_TO`, `CONFLICTS_WITH`, `RELATED_TO`) — preventing unsafe transitive auto-substitution (e.g., `Next.js` does not auto-prove `React`; Python project does not imply `DSA`).
   - **Ambiguity & Case/Context Guards:** Protects short/ambiguous tokens (`can` vs CAN bus, `go`, `c`, `r`, `rust`, `swift`, `excel`, `git`, `rest`, etc.) via `isAliasMatchValidInContext()`.
   - **Precompiled Alias Matcher Optimization (`findMatchingAliasPairs`):** Caches deterministic boundary `RegExp`s + ASCII substring prefilter in `KnowledgeGovernanceRegistry`, invalidated on `registerKnowledgePack()`. Verified in `tests/ats/releaseReadinessHardening.test.ts` Test 6 across `1,374` indexed alias pairs: 100% parity with unindexed `new RegExp` reference matching across boundary punctuation, overlaps, and post-registration cache invalidation, with `1.08x` (`xlarge`) to `12.00x` (`small`) warm matcher-only speedup.
   - **Proficiency Coverage:** Module 6 defines **15** declarative `VALIDATED_PROFICIENCY_PROFILES` (`proficiencyProfiles.ts`), achieving zero `NO_COMPETENCY_PROFILE` gaps across >360 governed approved skills (`module10DomainKnowledge.test.ts`). Only **2 domain adapters** (`dsa`, `git_github`) exist in `domainEvidenceAdapters.ts`.

---

## 2. Evidence Provenance, Normalization & Truth Gates

### Evidence Provenance & Claim Integrity
- **V5 Evidence & Citations (`evidenceExtractor.ts`, `citationValidator.ts`, `metricExtractor.ts`):** Extracts `CandidateEvidenceRecord[]` linked by `SourceLocator` line/character offsets to resume sections (`PROFESSIONAL_EXPERIENCE`, `INTERNSHIP`, project origins, `SKILLS_SECTION`, etc.), enforces `verbatimQuote` slicing, separates `INTERNSHIP` from `PRODUCTION` maturity, and blocks weak-worded or negated claims.
- **V5.1 Universal Evidence & Claim Integrity (`resumeFactLedger.ts`, `claimIntegrityEngine.ts`, `metricOutcomeLedger.ts`):**
  - Models `CanonicalWorkUnit` contexts independently of JD, marks block duplicates (`is_duplicate`), separates `SUMMARY_DURATION_CLAIM` from demonstrated bullets, detects header identity conflicts, separates `CLAIM_POLARITY` (`AFFIRMED`/`NEGATED`/`CONDITIONAL`), `ClaimModality` (`DEMONSTRATED`/`ASSISTED`/`PLANNED`/`HYPOTHETICAL`), ownership, contradictions, and metric/calculation inconsistencies (`EvidenceDispositionStatus`).
  - `evidenceAllocationEngine.ts` allocates evidence + deduplicated metrics + domain signals to JD requirements (`PreScoringAllocationPlan` -> `computeV51ShadowScore` -> `reconcileAllocationWithScoreTrace`).

### Truth Gate Implementations (4 Separate Gates in Repo)
1. **`src/features/ats/engine/learningPath.ts` & `src/pages/demo/engine/bulletRewriteEngine.ts` + `reportValidator.ts` (Live ATS & TalentLens):** Truth-gated templates (`[add observed outcome or scale if directly measured...]`), no fabricated `[X%]`/`[N]`, enforced by `validateReport` Checks 1–25 (ownership preservation, no-new-digits, max 5 rewrites, verified citation substring).
2. **`src/lib/tailor/engine/truthGate.ts` (`verifyFactualIntegrity`) & `src/lib/resume/gate/evaluator.ts` (Live Tailor Workspace `/tools/tailor`):** Prevents metric/skill invention or ownership verb escalation against the candidate's fact ledger.
3. **`src/engine/tailor/truthGate.ts` (`evaluateTruthGate`) (Retired v3 / Golden Test):** `CLAIM_STRENGTH_LADDER` (`1..5`), `maxKeywordMentionsPerTerm = 2`, reverts to `originalBullet` on violation.
4. **`src/features/ats/v51/recommendations/gatedRecommendations.ts` (`buildGatedLearningPath`, `buildTruthGatedRewrites` — V5.1 Shadow, Unwired to UI):** Suppresses rewrites missing `evidence_id`, inflating `ASSISTED`/`TEAM_CONTRIBUTOR` to `architected`/`led`, inflating non-prod to prod, or fabricating numbers. Also `src/features/suite/credentials/engine/truthGate.ts` validates credential claims.

---

## 3. Deterministic vs AI-Dependent Boundaries

- **100% Deterministic (Live Production):** File extraction (`fileExtractor.ts`, `fileParser.ts`), V5 ATS (`runAtsEngine`), Canonical Scoring (`src/scoring/`), V5.1 Shadow (`runV51Evaluation`), TalentLens (`analyzeRoleMatch`, `lib/ai/matching.ts`), Tailor (`src/lib/tailor/*`, `src/lib/resume/*`), Compare JDs (`compareJDs.ts`), Reach Out (`useReachOutStudio`), and Dossier Exports (`pdf-lib`, `docx`, `.md`).
- **Stubbed AI Layer:** `src/lib/ai/AIProvider.ts` (`LocalAIProvider` only; `'gemini'`/`'openai'` warn & fall back locally). Even Spruce UI `"Run Deep AI Analysis"` runs deterministic local scoring.
- **Dev-Only Optional Gemini:** `vite.config.ts` mounts `POST /api/ats/analyze` in `serve` mode only (`GEMINI_API_KEY`, 15s timeout) solely for the `@deprecated` `src/lib/ats/index.ts:analyzeResume()` path (unused by live UI and blocked by production CSP).
