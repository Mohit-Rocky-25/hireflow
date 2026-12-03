# 06 — Scoring and Evaluation Architecture

**Authority Statement:** Only `CANONICAL_SCORING_SPEC` (`3.0.0` / `5.0.0`) via V5 `scorer.ts` (ATS Resume Roaster) and `talentLensEngine.ts` (`analyzeRoleMatch`, TalentLens) owns live user-facing numeric scores. V5.1 shadow scores are strictly `HEURISTIC_EXPERIMENTAL — NOT HUMAN_CALIBRATED`.

---

## 1. Canonical 5-Pillar Mathematical Flow (`src/scoring/`)

### Nominal Pillar Weights (`src/scoring/spec/canonicalSpec.ts`)
All weights sum to `100` before redistribution:

| Profile | `requirement_coverage` | `evidence_quality` | `project_readiness` | `parser_friendliness` | `experience_fit` |
|---|---:|---:|---:|---:|---:|
| Roaster `fresher` (`requiredYears === 0`) | 40 | 25 | 20 | 15 | 0 |
| Roaster `experienced` (`requiredYears > 0`) | 35 | 25 | 15 | 10 | 15 |
| TalentLens `big_tech_product` | 40 | 30 | 20 | 10 | 0 |
| TalentLens `quant_trading` | 35 | 35 | 20 | 10 | 0 |
| TalentLens `indian_high_growth` | 35 | 25 | 25 | 15 | 0 |
| TalentLens `product_mnc_gcc` | 35 | 25 | 20 | 20 | 0 |
| TalentLens `service_track` | 40 | 20 | 15 | 25 | 0 |
| TalentLens `early_growth_startup` | 30 | 25 | 35 | 10 | 0 |

### Applicability & Redistribution (`applicability.ts`, `composite.ts`)
- `experience_fit` applies ONLY when `requiredYears > 0` (`rule_requires_experience`).
- `evidence_quality` applies ONLY when `totalBullets > 0` (`rule_has_bullets`).
- For every inapplicable pillar, nominal weight = `0` and all applicable pillars are re-normalized:  
  `effectiveWeight_i = nominalWeight_i / sum(applicable nominalWeight)`.

### Pillar Calculations (`src/scoring/core/calculators/index.ts`, `traceBuilder.ts`)
1. **Pillar 1 — Requirement Coverage:**
   - Priority multipliers: `mandatory = 3.0`, `preferred = 1.5`, `mentioned = 1.0`.
   - Context multipliers: `experience = 1.0`, `projectWithLink = 0.8`, `academicProject = 0.6`, `skillsBlockOnly = 0.35`.
   - Inference credit (`roasterParameters.inferenceCredit`): **`0.75`** (`STRONG` implication edges in `canonicalSpec.ts`: `Next.js->React`, `TypeScript->JavaScript`, `Kotlin->Java`, `FastAPI->Python`, `Spring Boot->Java` carry `0.5`; `WEAK` edges carry `0.0`).
   - Unresolved/partial compound expressions cap at `partialCreditCap = 0.5`.
   - Raw score `0..100`; subscores report `sub_must_have_skills (75)` & `sub_preferred_skills (25)`.
2. **Pillar 2 — Evidence Quality:**
   - In non-resolved TalentLens path (`bulletScorer.ts`): `actionVerbMax=20`, `measuredResultMax=30`, `techInContextMax=25`, `outcomeClasses=25` (`keyword dump` collapses to `8`).
   - In resolved V5 Roaster path (`calculators/index.ts:290-304`): uses spec sub-weights (`sub_action_verbs: 10`, `sub_measured_results: 35`, `sub_tech_in_context: 30`, `sub_outcome_impact: 25`), blending `metricScoreFactor` from `metricExtractor.ts`.
   - Individual bullet diagnostic scoring in `bulletAnalyzer.ts` (`20/30/25/25`, minus `-15` weak phrase, `-15` `<8` words, `-10` `>35` words, capped at `55` for `isWeakBulletWording`) feeds `fixFirst` and bullet rewrites.
3. **Pillar 3 — Project & Practical Readiness:**
   - Resolved mode (`35/30/20/15`): `archScore = min(100, (architectureSignalsCount/3)*100)`, `prodScore = min(100, (productionRigorSignalsCount/3)*100)`, `metricScore = clamp(projectMetricScoreFactor*100)`, `artifactScore = linkedArtifactsCount > 0 ? 100 : (projectBullets.length > 0 ? 40 : 0)`.
   - Anti-gaming (`project_readiness.roleVocabCaps`): `minDistinctFamiliesForFullCredit = 2`, `minDistinctBulletsForFullCredit = 2`, `maxPerBulletShare = 0.5`, `targetDistinctFamilies = 3`.
4. **Pillar 4 — Parser-Friendliness:**
   - Spec sub-weights: `sub_standard_section_structure (60)`, `sub_layout_cleanliness (40)`, `sub_regional_advisories (0)`. In resolved mode, `parserFriendliness` adapts section coverage & parse safety without penalizing missing-section/word-count in V5 deductions.
5. **Pillar 5 — Experience & Seniority Fit (`seniorityMatcher.ts`, `tenureCalculator.ts`):**
   - `DEFAULT_ANCHOR_DATE = new Date(2026, 10, 24)`.
   - `internshipTenureCredit = 0.5` up to `24` months unless JD excludes internships or requires `TOTAL`/`PRODUCTION` scope.
   - Ambiguous/missing duration cases: `0.95` (active-month boundary / lower-bound uncertainty) or `0.70` (wide year-only interval spanning `reqMonths`); shortfall `<= 2m` -> `1 - (shortfall/reqMonths)*0.50`, `> 2m` -> `max(0.10, 1 - shortfall/reqMonths)`.

### Domain Relevance Scaling (`traceBuilder.ts:160-183`)
When JD is present with `mustHaveCount > 0` in resolved mode:
- `relevanceFactor = 0.4 + 0.6 * min(1, coverage / 0.5)`
- Multiplies weighted contributions of `evidence_quality`, `project_readiness`, and `experience_fit` (`requirement_coverage` and `parser_friendliness` stay unscaled).

### V5 Penalties, Hard Zero Override & Clamping (`src/features/ats/engine/scorer.ts`)
- **Missing Contact (`-5`):** Only if `!contactInfo.email && !contactInfo.phone && !contactInfo.linkedin`.
- **Extreme Keyword Stuffing (`-10`):** Triggered only if `fresher`: `listedOnly/listedSkills > 0.85 && listedSkills >= 25`, or `experienced`: `listedOnly/listedSkills > 0.70 && listedSkills >= 20`.
- **Retired Deductions (NOT applied in V5 `scorer.ts`):** `missingStandardSection (-3)` and `wordCountOutlier (-4)` remain in `scoring-config.json` & `legacy/scorerV4.ts` only; V5 treats `<250`/`>1200` words and `>= +3y` overqualification as non-deducted advisories.
- **Hard Zero Override:** `mustSkills.length > 0 && mustMetCount === 0 && allBullets.length === 0 && totalFoundCount === 0` forces `finalScore = 0`.
- **Clamp:** `Math.max(0, Math.min(100, Math.round(rawSubtotal + totalBonuses - totalDeductions)))`.
- **Verdict Bands (`reportState.ts` / `scoring-config.json`):** `Strong >= 80`, `Competitive >= 65`, `Needs work >= 45`, `Weak match < 45`; sensitivity width (`band.ts`) perturbs applicable pillar weights ±`20%` (`<=6` Stable, `<=12` Moderate, `>12` Fragile).

---

## 2. TalentLens, Compare JDs, and Shadow V5.1 Formulas

- **TalentLens Per-Competency Breakdown (`deepAnalyzeCompetency`):** `0.20*L1 + 0.35*L2 + 0.20*L3 + 0.25*L4 - 25 (if stuffed) - 15*redFlags.length`, capped `[0, 100]`; Role Fit thresholds: `withinReach >= 75`, `stretch >= 50`, `far < 50`. Overall Role Score comes from `runScoringEngine(..., { tool: 'talentlens' })` with evidence gate `getEffectiveResumeData()` stripping ungrounded keyword lists if no bullet scores `>= 15`.
- **Legacy Recruiter `TalentLens.tsx` (`src/lib/ai/matching.ts`):** `0.45*Mandatory + 0.20*Preferred + 0.20*Experience + 0.15*Projects`.
- **JD Compare (`src/features/suite/compare/compareJDs.ts`):** Runs V5 `runAtsEngine` on JD A & JD B -> computes `0.65 * atsScore + 0.35 * (mustCov * 100)` (`+8` if `mustCov >= 0.85`, `-18` if `< 0.50`), clamped `[5, 95]`.
- **V5.1 Shadow Scorer (`v51ShadowScorer.ts`, Diagnostic Only):**
  - **Model A weights** across 5 seniority tiers: `graduate_entry` (`40/25/20/0/15`), `junior` (`38/25/17/10/10`), `mid_level` (`35/25/15/15/10`), `senior` (`32/26/14/18/10`), `lead_principal` (`30/25/12/23/10`).
  - **Model B:** Re-normalizes the 4 merit pillars omitting `parser_friendliness`.
  - Consumes `preScoringAllocationPlan` (`plan_applied: true`), applies ownership weights (`DIRECT_OWNER: 1.0`, `TEAM_CONTRIBUTOR: 0.55`, `UNKNOWN: 0.40`, `OBSERVER: 0.20`) and evidence caps (`listed_only: 0.30`, `assisted: 0.55`, non-prod: `0.60`, staging: `0.80`, prod/generic: `1.00`), returns `BLOCKED`/`INCOMPLETE` (`null` scores) if `criticalBlocked`, unreadable document, or `reqCompleteness < 0.60`.

---

## 3. Scoring Risks & Duplicated Paths Observed

1. **Pre-penalty vs Post-penalty `trace.composite`:** `runScoringEngine` computes `coreTrace.composite` before V5 `scorer.ts` subtracts `-5`/`-10` penalties; `scorer.ts:387-415` mutates `trace` adjustments and composite afterward.
2. **No-JD Baseline Seeding:** When JD text is absent (`<= 30` chars), `pillarAdapter.ts:294-337` & `scoring/core/context.ts:61-74` still seed requirements from `roleSignalLibraries`.
3. **Coexisting Legacy Formulas:** `legacy/scorerV4.ts` (7D `30/20/15/10/10/10/5`), `lib/ats/scoreAggregator.ts` (`35/20/10/15/10/10`, `-15` stuffing, cap `35` at 0 must-haves), `lib/ats/pipeline.ts` (`35/10/20/15/10/10`), and `engine/roaster/roaster.ts` (`40/25/20/15`) remain in the repo.
4. **Hardcoded Doc Drift:** `scripts/docs-scoring.mjs` writes stale `2.4.0` weights into `docs/scoring-spec.md` & `docs/metric-inventory.md` instead of reading `CANONICAL_SCORING_SPEC`.
