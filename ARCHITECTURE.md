# ARCHITECTURE & SYSTEM DESIGN — HIREFLOW AI RESUME TAILORING SAAS

## 1. System Overview & Architectural Invariants
HireFlow Resume Tailor is an evidence-first, deterministic-anchored AI resume tailoring system. It guarantees that candidates can tailor their resumes for high-ATS and recruiter relevance while enforcing an absolute **0% Hallucination Standard**.

```
+-----------------------------------------------------------------------------------+
|                                  USER INTERFACE                                    |
|   TailorResumePage (7 Guided Pipeline Stages: A -> B -> C -> D -> E -> F -> G)    |
|   + Candidate Workspace + Job Workspace + Knowledge Explorer + Privacy Center     |
+-----------------------------------------------------------------------------------+
                                         |
                                         v
+-----------------------------------------------------------------------------------+
|                        APPLICATION & ORCHESTRATION LAYER                         |
|   tailorStore (Zustand) + Session Storage + Immutable Candidate Fact Ledger       |
+-----------------------------------------------------------------------------------+
         |                                |                               |
         v                                v                               v
+------------------+             +------------------+             +-----------------+
| PARSING ENGINE   |             | MATCHING ENGINE  |             | TAILOR ENGINE   |
| PDF/DOCX/TXT     |             | Requirement Map  |             | Strategy Plan   |
| Structure Parser |             | ESCO/O*NET Graph |             | Bullet Tailor   |
| Fact Extractor   |             | Transferability  |             | Truth Sentinel  |
+------------------+             +------------------+             +-----------------+
         |                                |                               |
         +--------------------------------+-------------------------------+
                                         |
                                         v
+-----------------------------------------------------------------------------------+
|                           EXPORT & VALIDATION SENTINEL                            |
|     Real Binary DOCX Exporter (docx npm)  |  Print-Engine PDF Exporter            |
|     Height/Overflow Sentinel             |  Factual Integrity Audit Ledger        |
+-----------------------------------------------------------------------------------+
```

---

## 2. Invariants & Non-Negotiable Guarantees

1. **Factual Immutability**:
   - The candidate's original resume facts are extracted into an immutable `CandidateFactLedger`.
   - Each fact receives a permanent UUID and hash.
   - Tailored resumes are derived projections—they never overwrite or mutate the candidate's original fact ledger.

2. **Zero-Hallucination Gate (Truth Gate)**:
   - Any metric (number, percentage, monetary figure, timeframe) appearing in a tailored bullet must exist in the candidate's source fact.
   - Any technology or tool appearing in a tailored bullet must either exist in candidate facts or have explicit candidate confirmation.
   - If an unconfirmed claim is detected, document finalization/export is strictly blocked.

3. **Deterministic Local Fallback**:
   - The system works out of the box without paid external AI keys.
   - Built-in rule-based tailoring, action verb optimization, and skill matching operate deterministically.
   - When configured, backend LLMs can provide contextual enhancements, but all outputs pass through the identical Truth Gate.

4. **Presentation / Content Orthogonality**:
   - Switching templates (`Classic`, `Modern`, `Compact`, `Executive`) modifies layout, spacing, and styling ONLY.
   - Switching templates NEVER alters candidate facts, evidence mappings, or tailoring logic.

---

## 3. Core Modules & Data Flow

### Module A: Extraction & Ingestion (`src/lib/tailor/parser/`)
- Accepts PDF (`pdfjs-dist`), DOCX (`mammoth`), and TXT.
- Validates file size (up to 5MB) and checks for binary/malicious garbage (`isGarbageOrBinary`).
- Segments document into structural sections:
  - Header (name, email, phone, location, links)
  - Summary / Objective
  - Experience (Company, Title, Dates, Bullets)
  - Education (Degree, Institution, Dates, GPA/CGPA/%, Honours)
  - Projects (Name, Tools, Bullets, Links)
  - Skills (Categorized)
  - Certifications & Additional Sections

### Module B: Job Intelligence (`src/lib/tailor/parser/jobParser.ts`)
- Ingests raw job description text.
- Segments into structured requirements:
  - Role Title & Target Seniority (Intern, Junior, Mid, Senior, Lead, Staff, Principal, Executive).
  - Mandatory Requirements vs. Preferred Qualifications.
  - Required Skills, Tools, Frameworks, and Methodologies.
  - Years of experience & degree requirements.

### Module C: Knowledge Graph & Ontology (`src/lib/tailor/knowledge/`)
- Integrates canonical taxonomies derived from ESCO (European Skills/Competences) and O*NET standards.
- Canonical skill definitions with synonyms, aliases, and category taxonomy (Frontend, Backend, DevOps, Data Science, Security, Management).
- Directed transferable relations (e.g. `Docker` -> `Containerization`, `PostgreSQL` -> `Relational Databases`).

### Module D: Evidence Matching (`src/lib/tailor/matching/`)
- Maps each job requirement to candidate facts:
  - `DIRECT`: Exact skill or canonical alias found in candidate history.
  - `TRANSFERABLE`: Graph relationship found (e.g., JD asks for AWS, candidate has GCP; rationale documented).
  - `PARTIAL`: Partial qualification (e.g., JD asks for 5 years, candidate has 3 years).
  - `MISSING`: No evidence found in submitted resume (labeled "Missing from supplied evidence", never asserting lack of candidate capability).
  - `UNCERTAIN`: Contextually ambiguous claim requiring candidate clarification.

### Module E: Tailoring Engine & Strategy Planner (`src/lib/tailor/engine/`)
- Dynamic Section Sequencing:
  - **Student / Fresher**: Education -> Projects -> Skills -> Experience -> Certifications.
  - **Technical Mid-Level**: Skills -> Experience -> Projects -> Education.
  - **Senior / Executive**: Summary -> Experience -> Leadership -> Education.
- Bullet Point Tailoring:
  - Transforms passive or weak bullets into high-impact Google-style achievement statements (`Accomplished [X], as measured by [Y], by doing [Z]`).
  - Strengthens action verbs based on category (Leadership, Engineering, Optimization, Delivery).
  - Preserves 100% of candidate metrics.

### Module F: Export & Validation Sentinel (`src/lib/tailor/export/`)
- Binary DOCX generation using `docx` npm package: ATS-compatible typography, standard paragraph styles, bullet margins.
- Clean PDF rendering with printable styling and layout height sentinels.
- Quality report evaluating ATS parseability, readability, and page count sentinel.

---

## 4. Scoring Architecture (Canonical 5-Pillar Engine + Roaster Evidence Adapter)

HireFlow unifies **MethodologyPage**, **TalentLens**, and **ATS Resume Roaster** on a single canonical 5-pillar specification (`CANONICAL_SCORING_SPEC` `3.0.0`, `ENGINE_VERSION` `5.0.0`).

```
  Resume + Optional JD
         │
         ▼
  Roaster Evidence Layer (src/features/ats/engine/)
  [sectionSplitter, skillMatcher, competencyMatcher, statementExtractor, impactEval, seniorityMatcher]
         │
         ▼
  Pillar Adapter (src/features/ats/engine/pillarAdapter.ts)
  [Maps evidence tiers, negation/learning guards, composite inferences (0.75), skills-only cap (0.5)]
         │
         ▼
  Canonical Scoring Engine (src/scoring/core/runScoringEngine)
  [5 Pillars (Experienced / Fresher): requirement_coverage 35%/40%, evidence_quality 25%/25%, project_readiness 15%/20%, parser_friendliness 10%/15%, experience_fit 15%/0%]
         │
         ▼
  Roaster Scorer & Report (scorer.ts -> reportState.ts -> authoritativeSnapshot.ts -> UI & PDF/DOCX/MD Exports)
  [D7 contact/stuffing penalties, overqualified flag, borderline indicator, scoreRange]
```

### Signal Ownership & D2 Profile Rules
- **Single-Owner Mapping** (`docs/scoring-ownership.md`): Every Roaster signal maps to exactly one canonical pillar or D7 penalty — no double-counting across pillars.
- **D2 Profile Selection**: `experienced` (`2+ yrs`) or `fresher` (`0-2 yrs` / `Student` / `Intern`); when `!jdPresent` or `requiredMonths === 0`, `requirement_coverage` (in No-JD mode) or `experience_fit` (when `requiredMonths === 0`) marks `applicable: false` and redistributes its weight proportionally across applicable pillars.
- **Tenure N/A Redistribution**: When `requiredMonths === 0` (`no_jd` or `0`-YOE JD), `experience_fit` marks `applicable: false` and redistributes its 15% weight proportionally.
- **D12 Project Readiness Sub-Feature Applicability**: In the `experienced` (`2+ yrs`) profile, when a resume has no `projects` section/bullets, `sub_quantified_engineering_metrics` and `sub_practical_artifacts` mark `applicable: false` via `rule_has_projects_or_fresher`, and `sub_architecture_depth` (`53.85%`) + `sub_production_rigor` (`46.15%`) renormalize within `project_readiness` across experience and project bullets.
- **D14 Implied Years & D19 Gaming Resistance**: When a JD omits explicit years but `detectedLevel` is `mid`/`senior`/`lead`, `impliedYearsByLevel` (`1/4/7`) applies for `experience_fit` shortfall (`requirementSource: 'implied_by_title'`) without triggering `overqualified`. `project_readiness` enforces `>= 2` distinct signal families across `>= 2` distinct non-negated engineering statements with a `50%` per-bullet cap.
- **D20 Domain Relevance Scaling & D21 Internship Tenure Credit**: When a JD has mandatory skills and credited mandatory coverage is below `50%` (`relevanceFullAt`), `evidence_quality`, `project_readiness`, and `experience_fit` contributions scale by `f = 0.4 + 0.6 * min(1, coverage / 0.5)` (`rawContribution`, `relevanceFactor`, `relevanceReason` recorded on `PillarTraceItem` and Layer 1 exports). For `requiredMonths <= 24` without an explicit JD internship rule, internship/co-op/trainee months count at `50%` (`internshipTenureCredit`) toward shortfall (never `overqualified`).
- **D22 Assisted Activity & D23 Skill-Specific Tenure**: Single-statement `ASSISTED_ACTIVITY` tool-family matches stay `weak` (`partialCreditCap = 0.50`) while citing the experience bullet. `SPECIFIC_COMPETENCY` tenure (`"N years of experience in X"`) computes the union of non-overlapping months across qualifying `PROFESSIONAL` entries (plus D21 50% internship credit when `requiredMonths <= 24`), capped at total demonstrated tenure.
- **Legacy Quarantine**: The retired legacy v4 scorer is preserved exclusively in `src/features/ats/engine/legacy/scorerV4.ts` for regression comparison (`scoringEngine: 'legacy_v4'`).
