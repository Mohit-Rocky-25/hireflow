# HireFlow ATS Resume Roaster — Scoring Signal Ownership Map (Rule A3)

Generated in Stage 1 of the Pillar v5 Migration (`feat/ats-pillar-scoring-v5`).
Every Roaster signal has **exactly one** target owner per Design Decision D7.

| Roaster Signal | Current Owner(s) | Target Owner (D7) | Notes / Rule |
|---|---|---|---|
| JD must-have skill evidence (`verified`/`inferred`/`weak`/`missing`) | `mustHaveCoverage`, `evidenceDepth`, `tierFit` | `requirement_coverage` (`sub_must_have_skills`, 75%) | Best-context credit (`1.0`/`0.8`/`0.6`/`0.35`), `inferred` x `0.75`, `weak` <= `0.5`, negated/missing/contradicted = `0`. OR-alternatives deduped to 1 requirement. |
| JD preferred/nice-to-have skill evidence | `niceToHaveCoverage` (computed, excluded from rawSubtotal) | `requirement_coverage` (`sub_preferred_skills`, 25%) | Same context/status credit rules; role-typical inferred recommendations excluded. |
| Bullet action verb quality (decisive vs weak/cliché) | `evidenceDepth`, `weakBulletsCount` | `evidence_quality` (`sub_action_verbs`, 10%) | Wording-only (`isWeakBulletWording`: `hasWeakPhrase \|\| hasClichéVerb \|\| !hasStrongVerb`), decoupled from metrics. |
| Credited metrics in EXPERIENCE bullets | `impactMetrics`, `tierFit` | `evidence_quality` (`sub_measured_results`, 35%) | Reuses `impactEval.metricScoreFactor` over experience bullets only. |
| Skills demonstrated in active bullet context | `evidenceDepth`, `keywordStuffing` | `evidence_quality` (`sub_tech_in_context`, 30%) | Context-demonstrated JD/technical skills ratio in bullets (never uses unevidenced-listed-skills ratio). |
| Business & system impact statements | `impactMetrics` (outcome/impact keywords) | `evidence_quality` (`sub_outcome_impact`, 25%) | Outcome/consequence phrasing in experience & project bullets. |
| Architecture & systems depth (queuing, caching, pipelines) | `projectsAndOss`, `evidenceDepth` | `project_readiness` (`sub_architecture_depth`, 35%) | Systems/architecture concepts across experience & project bullets. |
| Production rigor & testing (CI/CD, Docker, unit/integration tests) | `projectsAndOss` | `project_readiness` (`sub_production_rigor`, 30%) | Testing, containerization, and CI/CD signals. |
| Credited metrics in PROJECT bullets | `impactMetrics` (blended with experience) | `project_readiness` (`sub_quantified_engineering_metrics`, 20%) | Credited metrics from PROJECT bullets only (never double-counted with Experience `sub_measured_results`). |
| Linked practical artifacts (GitHub, live demo URLs) | `projectsAndOss` | `project_readiness` (`sub_practical_artifacts`, 15%) | Renamed "Linked Practical Artifacts"; link presence only. |
| Standard section hierarchy | `formatAndParse`, `penalties.missingStandardSection (-3)` | `parser_friendliness` (`sub_standard_section_structure`, 60%) | Missing-section penalty (-3) REMOVED; owned solely here. |
| Layout cleanliness & parse flags | `formatAndParse`, `parseHealth` | `parser_friendliness` (`sub_layout_cleanliness`, 40%) | Fed via `resolvedEvidence.parseFlags` (`UNSEGMENTED_DOCUMENT`, `SINGLE_SECTION_LAYOUT`, `NO_EXTRACTABLE_BULLETS`, `EMPTY/INLINE` education). |
| Regional campus advisories (photos, declarations) | `formatAndParse` / advisories | `parser_friendliness` (`sub_regional_advisories`, 0% advisory-only) | Advisory only; zero score deduction. |
| Career tenure & seniority alignment | `seniorityFit` (or +5/+5 redistribution) | `experience_fit` (`sub_tenure_alignment`, 100%) | Uses `resolvedEvidence.tenure.scoreFactor` from overlap-aware `seniorityMatchResult`. N/A when `shouldRedistributeWeight` / 0 YOE. |
| Overqualification (`demonstrated >= required + 3`) | `seniorityMatchResult` | Report / Trace Flag only (`D8`) | Never a point deduction. |
| Missing contact information | `penalties.noContactInfo (-5)` | Penalties Ledger (`-5`) | Kept in penalties ledger. |
| Extreme keyword stuffing | `penalties.keywordStuffingMax (up to -10)` | Penalties Ledger (`up to -10`) | Extreme stuffing pattern only; never penalizes normal skills lists. |
| Word count outside 250–1200 | `penalties.wordCountOutlier (-4)` | Advisory only (`0` deduction) | Word count outlier penalty REMOVED per D7. |
| Target Company Tier Alignment | `tierFit` (5 pts) | **REMOVED** (`tierFit` deleted) | `config/tiers.json` remains only as input for target metric ratio. |
| Role-typical skills (not stated in JD) | `inferredRecommendations` (0 pts) | Display-only group (`0` pts) | Excluded from `requirement_coverage` and `confirmedRequirements`. |

---

## Remaining `spec-exempt` Markers in Roaster (`src/features/ats/**`, excluding `legacy/`)
| File:Line | Constant / Expression | Justification |
|---|---|---|
| `src/features/ats/engine/bm25.ts:35` | `b = 0.75` | Classic BM25 length-normalization hyperparameter (lexical retrieval, not pillar scoring). |
| `src/features/ats/engine/reportState.ts:461` | `0.001` | Floating-point comparison tolerance when validating ledger arithmetic. |
| `src/features/ats/engine/reportState.ts:710` | `verified * 1.0 + weak * 0.25 + tiers * 0.1` | Legacy v4 display formula fallback string (unused when canonical `trace.pillars` is present). |
| `src/features/ats/fileParser.ts:77` | `0.15` | Binary text corruption detection ratio threshold (document ingestion guard). |
| `src/features/ats/fileParser.ts:195` | `0.95`, `0.05` | PDF header/footer margin geometry coordinates. |
| `src/features/ats/fileParser.ts:219-220` | `0.46`, `0.54` | PDF two-column layout split geometry coordinates. |
