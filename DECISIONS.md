# Architectural Decisions Log: Tailor Engine

This file records all architectural decisions, ambiguity resolutions, and dependency rationales following Section 2 of `docs/MASTER_SPEC.md`.

---

## Decision D01: Phase 0 Zero Product Code Mutation
- **Context**: Master Spec Kickoff requires failing tests for B01–B20 to be written first before altering product code.
- **Decision**: Keep all product files (`src/lib/...`, `src/features/...`) unchanged during Phase 0. Tests must directly target existing parser, exporter, scoring, and UI helper functions to reproduce bugs B01 through B20 in their failing state.
- **Rationale**: Strict test-driven verification ensures every bug is reproduced faithfully before implementation begins.

## Decision D02: Unified Layout Tree vs Independent Exporters
- **Context**: B01, B03, B04, B14, and B20 stem from exporters making independent content and styling decisions.
- **Decision**: In Phase 4, preview, PDF, DOCX, and LaTeX will consume an identical intermediate `LayoutTree`. Exporters will be pure dumb translators that do not omit or reorder sections.
- **Rationale**: Satisfies Prime Directive P5 ("ONE LAYOUT TREE, MANY RENDERERS").

## Decision D03: Ambiguity Resolution on Missing Data
- **Context**: Users occasionally provide incomplete dates, missing locations, or unqualified claims.
- **Decision**: Never synthesize or fabricate missing data. Emit a `QUESTION` with an empty input and plain-language explanation.
- **Rationale**: Satisfies Prime Directive P3 ("NEVER FABRICATE. ASK, DON'T ANSWER").

## Decision D04: Cross-Fixture Property Test Harness
- **Context**: Property invariants must prevent regressions across arbitrary resume and JD combinations.
- **Decision**: Combinatorial harness in `src/__tests__/tailor/property-harness.test.ts` tests 12 fixtures against 10 diverse JDs for coverage (P2), zero fabrication (P3), and formatting integrity.
- **Rationale**: Meets Phase 1 exit criteria and ensures continuous quality enforcement.

## Decision D05: Fully Generalized Universal Fact Ledger (Phase 2)
- **Context**: User explicitly directed that candidate logic must be 100% universal and generalized for any profession (Engineering, Nursing, Design, Product, Marketing, Sales), not bespoke to any single individual or archetype.
- **Decision**: Fact ledger decomposes arbitrary text into atomic facts with tokenization, dynamic career stage inference (`student`, `early_career`, `experienced`, `career_changer`), and locale detection (`IN`, `US`, `UK`, `EU`, `GLOBAL`). Invariant P2 (Zero Loss) is proven green across all 12 diverse fixtures in `ledger-coverage.test.ts`.
- **Rationale**: Directly aligns with Prime Directive P2, P7, and user instruction.

## Decision D06: Cross-Discipline Section Recognition & Normalization (Phase 3)
- **Context**: Profiles in non-software domains (e.g., Registered Nurse with "Clinical Skills", Marketing Manager with "Skills & Tools", Healthcare with "Licenses & Certifications") must never have sections or skills dropped.
- **Decision**: Expanded `HEADING_DEFINITIONS` aliases and regex fallbacks across `skills`, `experience`, and `certifications` to natively support healthcare, marketing, design, and business terminology.
- **Rationale**: Eliminates domain bias, ensuring universal candidate applicability.

## Decision D08: Full Integration of 10 Master Knowledge Base Datasets
- **Context**: 10 comprehensive knowledge base files (`section_aliases.json`, `levels.json`, `skills_taxonomy.json`, `verbs.json`, `weak_phrases.json`, `locales.json`, `scoring.json`, `degrees.json`, `jd_rules.json`, `format_lint_rules.json`) were provided to establish the canonical reference system for the tailoring engine.
- **Decision**: Integrated all 10 datasets into both `src/kb/` and `kb/`, and built a typed central KB helper module (`src/lib/tailorEngine/kb/index.ts`) providing cross-discipline section aliasing, seniority fit determination, locale paper sizing, verb past tense lookup, and weak phrase polishing.
- **Rationale**: Provides domain-agnostic, deterministic foundations for all candidate professions with zero hardcoding.

## Decision D09: Multi-Format Exporter Parity & Formatting Guardrails
- **Context**: In Phase 4-7, regressions B01–B20 were resolved across DOCX, LaTeX, Preview, and the Suggestion Engine.
- **Decision**: 
  1. Synchronized DOCX and LaTeX exports to render Achievements, Leadership, and Certifications with identical section order.
  2. Replaced static tab stop positions with dynamic text width calculations based on candidate paper standard (A4 vs Letter).
  3. Corrected LaTeX hyphen handling to preserve lexical hyphens and en/em dashes while stripping leading bullet symbols.
  4. Implemented stateMachineReady with initial 'pending' states, unified scoring, and underfill suggestions for short resumes.
- **Rationale**: Guarantees Prime Directives P1–P7, with 21/21 regression tests passing and 128/128 total tests green across all 5 suites.

## Decision D10: Canonical 5-Pillar Scoring Unification for ATS Resume Roaster (Spec 3.0.0 / Engine 5.0.0)
- **Context**: Previously, TalentLens and MethodologyPage used the canonical 5-pillar engine (`CANONICAL_SCORING_SPEC`), whereas ATS Resume Roaster used a separate legacy v4 formula (`legacy/scorerV4.ts`), causing methodology divergence.
- **Decision**:
  1. **Adapter Over Swap (`pillarAdapter.ts`)**: Instead of replacing the Roaster's high-accuracy evidence layer with raw text tokenization, `pillarAdapter.ts` translates `skillMatcher`, `competencyMatcher` (including composite inference with `0.75` credit), `statementExtractor` negation/learning guards, `impactEval`, and `seniorityMatcher` into `ResolvedRoasterEvidence` consumed by `runScoringEngine`.
  2. **Shadow Migration (`docs/score-migration-ats-v5.md`)**: Ran a 65-pair corpus comparison (`legacy-v4` vs `pillar-v5`, mean delta `+1.54`, 15 band changes, 0 unexplained >10-pt shifts) prior to cutover.
  3. **Removal of `tierFit` and Legacy +5/+5 Redistribution**: Dropped the legacy `tierFit` dimension and ad-hoc weight redistribution so all tools share the exact 5 canonical pillars (`35/25/15/10/15`) and proportional N/A redistribution.
  4. **D2 Profile Follows JD Gate**: Canonical `with_jd` profile is activated only when `hasJD && jobRequirementsCount > 0`; otherwise `no_jd` applies cleanly without penalizing missing JD skills.
- **Rationale**: Single source of truth across MethodologyPage, TalentLens, and ATS Resume Roaster while preserving Roaster's superior evidence precision.

## Decision D12: Project Readiness Sub-Feature Applicability (Experienced Profile Without Projects)
- **Context**: Experienced engineers (`2+ yrs`) frequently omit a standalone `PROJECTS` section while demonstrating architecture depth and production rigor inside `EXPERIENCE` bullets. Scoring `sub_quantified_engineering_metrics` (20%) and `sub_practical_artifacts` (15%) as `0` penalized them by 35% of `project_readiness`.
- **Decision**: Added `rule_has_projects_or_fresher` in `CANONICAL_SCORING_SPEC.applicabilityRules` and attached it via `appliesWhen` to `sub_quantified_engineering_metrics` and `sub_practical_artifacts`. When `experienceLevel === '2+ yrs'` and no `projects` section/bullets exist, those two sub-features mark `applicable: false` and `sub_architecture_depth` / `sub_production_rigor` renormalize to `53.85%` / `46.15%` across experience + project bullets. Fresher profiles (`0-2 yrs`) remain unchanged.

## Decision D13: Role Signal Library Vocabulary Families & Word-Boundary Matching
- **Context**: `roleSignalLibraries` lacked common system-design vocabulary families and used substring `.includes()` matching.
- **Decision**: Expanded all 7 `roleSignalLibraries` tracks with 15 vocabulary families (caching, sharding/partitioning, replication, queues/streaming, load balancing, rate limiting, idempotency, consensus/CRDT, observability, CI/CD, containers/orchestration, data pipelines, model serving, mobile/offline sync, test automation) evaluated via word-boundary matching (`matchSignalWordBoundary`) with negation filtering.

## Decision D14: Implied Years from Title Level
- **Assumption check:** Verified `jdAnalyzer.ts:599-610` maps `min >= 7 -> 'lead'`, `min >= 4 -> 'senior'`, `min >= 1 -> 'mid'`, else `'entry'`.
- **Decision:** When a JD states no explicit years (`explicitRequiredYears === 0`) and `jobAnalysis.detectedLevel` is `mid`, `senior`, or `lead`, `pillarAdapter.ts` sets `requiredMonths` from `CANONICAL_SCORING_SPEC.roasterParameters.impliedYearsByLevel` (`{ mid: 1, senior: 4, lead: 7 }`), marks `requirementSource: 'implied_by_title'` with advisory `"implied by title; no years stated"`, applies the same shortfall curve, and NEVER uses implied years for `overqualified`. Explicit years always override; `entry`/`unknown` stays N/A.

## Decision D15: Experience Fit Shortfall Policy & Transparency
- **Assumption check:** Verified `seniorityMatcher.ts:646,765-766` excludes internship/co-op tenure from `PROFESSIONAL` and `PRODUCTION` scope unless the JD explicitly states `total` or `including internships`.
- **Decision:** Kept the shortfall curve (`<= 2m -> 1 - (shortfall/req)*0.5`, `> 2m -> max(0.10, 1 - shortfall/req)`) unchanged and added trace flag `"Below stated minimum: demonstrated X of required Y months"` plus a Fix-First advisory explaining non-internship counting.

## Decision D16: Layout Floors (Two-Column & Sidebar)
- **Assumption check:** Verified `Two-column` (`32` post-D20) and `Sidebar` (`21` post-D20) both score `100` on `parser_friendliness` (`sub_standard_section_structure=100`, `sub_layout_cleanliness=100`, `0` parse flags).
- **Decision:** Replaced legacy layout-risk attribution with the true trace cause: low `requirement_coverage` (`23` / `10`), weak `sub_measured_results` (`14` / `11`), zero `project_readiness` architecture/rigor/metric signals (`15`), and D20 domain relevance scaling (`f=0.533` / `f=0.486`).

## Decision D20: Domain Relevance Scaling
- **Assumption check:** Inspected `calculators/index.ts` and all wrong-domain corpus pairs (`p53..p64`). `Evidence Quality` (`sub_action_verbs`, `sub_measured_results`, `sub_tech_in_context`, `sub_outcome_impact`), `Project Readiness` (`sub_quantified_engineering_metrics`, `sub_practical_artifacts`), and `Experience Fit` (`sub_tenure_alignment`) do not gate on JD domain/skill relevance, allowing `p62` (`0/3` mandatory skills) to reach `51` (`Needs work`).
- **Decision:** Added `domainRelevanceScaling` (`relevanceFloor: 0.4`, `relevanceFullAt: 0.5`, `scaledPillars: ['evidence_quality', 'project_readiness', 'experience_fit']`) in `CANONICAL_SCORING_SPEC.roasterParameters`. Computes `f = relevanceFloor + (1 - relevanceFloor) * min(1, coverage / relevanceFullAt)` using credited mandatory coverage (`1.0` when no JD or `0` must-have requirements) and scales those three pillar contributions (`contribution = rawContribution * f`) while preserving ledger invariants C5 and C7.
- **Exception Note (Rule A3):** Mandatory coverage influences both the Requirement Coverage pillar and this scaling factor. This is a deliberate relevance gate (documented exception to Rule A3), not a re-scoring of coverage.

## Decision D21: Internship Tenure Credit
- **Assumption check:** Verified `tenureCalculator.ts` and `seniorityMatcher.ts` track `internshipMonths` (intern, co-op, summer associate/analyst) and `trainingMonths` (trainee) separately from `totalProfessionalMonths`.
- **Decision:** Added `internshipTenureCredit: 0.5` and `internshipCreditMaxRequiredMonths: 24` in `CANONICAL_SCORING_SPEC.roasterParameters`. When `requiredMonths` (explicit or D14 implied) is `<= 24` and the JD has no explicit internship inclusion/exclusion rule, internship/co-op/trainee months count at `50%` toward `demonstratedMonths` for the shortfall calculation (never for `overqualified`), emitting trace flag `"includes N months of internship at 50%"`.

## Decision D17: Low Mandatory Coverage Flag (Display-Only)
- **Decision:** Added `lowMandatoryCoverageThreshold: 0.5` in `roasterParameters`. When weighted mandatory coverage (`(verified + inferred * 0.75) / mustCount`) is below `0.5`, emits trace warning and Fix-First headline `"Low mandatory coverage: X of Y required skills evidenced"` with zero score/band/cap impact.

## Decision D18: Canonical Score Descriptor
- **Decision:** Added single shared `SCORE_DESCRIPTOR` in `src/scoring/spec/canonicalSpec.ts` and rendered it on `MethodologyPage`, `WhyThisScoreDrawer`, and PDF, DOCX, and Markdown dossier footers.

## Decision D19: Gaming Resistance in Project Readiness
- **Decision:** Added `projectReadinessGaming` (`minDistinctFamiliesForFullCredit: 2`, `minDistinctBulletsForFullCredit: 2`, `maxPerBulletShare: 0.5`, `targetDistinctFamilies: 3`) in `roasterParameters`. Pure comma-separated keyword dumps are ignored, per-bullet credit is capped at `50%`, and full credit requires `>= 2` distinct families across `>= 2` distinct real bullets.



## Decision D22: Assisted Activity Stays Weak
- **Assumption check:** Verified `pillarAdapter.ts:266-270` (`inferred` -> `0.75`, `weak` -> `cap: 0.50` `partialCreditCap`) and `skillMatcher.ts:1052-1058, 1193-1198` (`matchMethod: 'INFERRED'` forced `status: 'inferred'` even for `ASSISTED_ACTIVITY`).
- **Decision:** Single-statement `ASSISTED_ACTIVITY` experience bullets (`"contributed to"`, `"participated in"`, `"assisted with"`, `"helped"`) matching a tool-family composite rule now resolve to `status: 'weak'` (`PARTIALLY_SATISFIED`, credit capped at `partialCreditCap = 0.50`) with the experience bullet as the citation (never `SKILLS_SECTION`), while direct/strong verbs remain `inferred` and third-party delegation (`while|as they`) stays rejected.

## Decision D23: Skill-Specific Tenure (`SPECIFIC_COMPETENCY`)
- **Assumption check:** Verified `seniorityMatcher.ts:545-558` sets `demonstratedMonths = 0` (`scoreFactor = 0.7`) on `ROLE_BOUNDED_UNCERTAIN` for `"N years of experience in X"` (`SPECIFIC_COMPETENCY`), and `experienceParser.ts` stores per-entry dates, `employmentType`, and `bullets` (including entry-scoped `Technology:` lines).
- **Decision:** For `SPECIFIC_COMPETENCY` requirements in `pillarAdapter.ts`, `demonstratedMonths` is computed as the union of covered months (`calculateUniqueCoveredMonths`) across `PROFESSIONAL` entries (plus 50% `INTERNSHIP` months per D21 when `requiredMonths <= 24`) where the skill is evidenced in a positive, non-negated, non-familiarity, non-learning clause or entry-scoped `Technology:` line, capped at total demonstrated tenure. If absent from experience, existing neutral behavior is preserved.
