# METRICS SPECIFICATION — HIREFLOW AI RESUME TAILORING SAAS

## 1. Quality & Tailoring Metrics

### 1.1 Mandatory Requirement Coverage (MRC)
$$\text{MRC} = \frac{\text{Count}(\text{Mandatory Requirements with DIRECT or TRANSFERABLE evidence})}{\text{Total Mandatory Requirements}} \times 100\%$$
- **Interpretation**: Measures qualification baseline. If MRC < 100%, highlights specific gaps for candidate review rather than arbitrarily rejecting.

### 1.2 Preferred Requirement Coverage (PRC)
$$\text{PRC} = \frac{\text{Count}(\text{Preferred Requirements with DIRECT or TRANSFERABLE evidence})}{\text{Total Preferred Requirements}} \times 100\%$$
- **Interpretation**: Measures competitive differentiation.

### 1.3 Evidence Confidence Index (ECI)
$$\text{ECI} = \frac{\sum_{i=1}^{N} \text{Weight}_i \times \text{Confidence}_i}{\sum_{i=1}^{N} \text{Weight}_i}$$
Where:
- $\text{Weight} = 2.0$ for Mandatory, $1.0$ for Preferred.
- $\text{Confidence} = 1.0$ (Direct), $0.75$ (Transferable), $0.40$ (Partial), $0.0$ (Missing).

### 1.4 Factual Integrity Index (FII)
$$\text{FII} = 100\% - (\text{Invented Metrics Count} \times 50\% + \text{Unconfirmed Claims Count} \times 25\%)$$
- **Enforcement Rule**: If $\text{FII} < 100\%$, export is flagged and gated with a Truth Check modal until the candidate confirms or resolves the claims.

### 1.5 Document Layout Sentinel Index (LSI)
- **Target Page Count**: 1 page (standard) or 2 pages (senior).
- **Overflow Penalty**: Flagged if estimated rendered height exceeds single page boundaries (1050px @ 96 DPI for Letter/A4) by more than 15px.
- **Visual Alert**: Highlights overflow with actionable trimming recommendations.

---

## 2. ATS Resume Roaster Format Audit Metrics
- **Total Achievement Bullets (`bulletsCount`)**: Total parsed bullet items across `experience` and `projects` sections (`experienceEntries.flatMap(e => e.bullets).length + projectEntries.flatMap(p => p.bullets).length`).
- **Weak Bullets (`weakBulletsCount`)**: Count of parsed bullets (>15 chars) failing bullet wording checks (`isWeakBulletWording`: passive/duty weak phrase from `action-verbs.json`, cliché verb, or missing a strong leading action verb). Wording weakness is strictly decoupled from metric quantification (`hasMetric`). Bounded by `0 <= weakBulletsCount <= bulletsCount`.
- **Bullets with Credited Impact Metrics (`metricsRatio`)**:
  $$\text{metricsRatio} = \frac{\text{Count}(\text{parsed bullets containing } \ge 1 \text{ metric with } \text{creditedInImpact} = \text{true})}{\max(1, \text{bulletsCount})}$$
  All UI tabs (`AuditTab`), `authoritativeSnapshot`, `dossierModel`, PDF (`exportPdf.ts`), DOCX (`exportDocx.ts`), and Markdown (`exportDossier.ts`) render these same computed values with aligned `"with credited impact metrics"` wording.

---

## 3. Canonical 5-Pillar Scoring Methodology (Spec 3.0.0 / Engine 5.0.0)
Both **TalentLens** and **ATS Resume Roaster** (`runAtsEngine`) score resumes using the single canonical 5-pillar specification (`CANONICAL_SCORING_SPEC` v`3.0.0`, `ENGINE_VERSION` `5.0.0`) in `src/scoring/spec/canonicalSpec.ts`:

1. **Requirement Coverage (`requirement_coverage`)** — Nominal weight **35%** experienced / **40%** fresher (`75%` mandatory / `25%` preferred).
2. **Evidence Quality (`evidence_quality`)** — Nominal weight **25%** (`10%` Decisive Action Verbs, `35%` Measured Outcomes & Metrics, `30%` Technology in Context, `25%` Business & System Impact).
3. **Project & Practical Readiness (`project_readiness`)** — Nominal weight **15%** experienced / **20%** fresher (`35%` Architecture & Systems Depth, `30%` Production Rigor & Testing, `20%` Quantified Engineering Metrics, `15%` Linked Practical Artifacts).
4. **Parser-Friendliness (`parser_friendliness`)** — Nominal weight **10%** experienced / **15%** fresher (`60%` Standard Section Hierarchy, `40%` Layout Cleanliness & Linear Flow).
5. **Experience & Seniority Fit (`experience_fit`)** — Nominal weight **15%** experienced / **0%** fresher (`100%` Tenure & Seniority Alignment). Redistributes proportionally when JD states no tenure requirement (`requiredMonths === 0`).

### Roaster Evidence Adapter & Penalties
- **Evidence Credit Tiers**: Direct / Verified (`1.0`), Composite Inferred (`roasterParameters.inferenceCredit = 0.75`), Partial / Skills-Only (`roasterParameters.partialCreditCap = 0.5`).
- **Project Readiness Sub-Feature Applicability (D12)**: For `2+ yrs` candidates without a `projects` section, `sub_quantified_engineering_metrics` and `sub_practical_artifacts` are `applicable: false` (`rule_has_projects_or_fresher`); `sub_architecture_depth` (`53.85%`) and `sub_production_rigor` (`46.15%`) renormalize within the pillar.
- **Experience Fit Shortfall Curve (`seniorityMatcher.ts`)**: `requiredMonths` uses the **lower bound** of a JD range (upper bound is used only for the `overqualified` flag). If no explicit years are stated and `detectedLevel` is `mid`/`senior`/`lead`, `impliedYearsByLevel` (`{ mid: 1, senior: 4, lead: 7 }`) supplies `requiredMonths` (`implied_by_title`, never used for `overqualified`). When `demonstratedMonths >= requiredMonths`, `scoreFactor = 1.0`. For `shortfallMonths <= 2`, `scoreFactor = 1.0 - (shortfallMonths / requiredMonths) * 0.50`. For `shortfallMonths > 2`, `scoreFactor = max(0.10, 1.0 - (shortfallMonths / requiredMonths))` (so `0` vs `12` months yields `10/100`). Internships/co-ops/trainee roles are excluded from `PROFESSIONAL`/`PRODUCTION` tenure unless the JD states `total` or `including internships`, except under **D21**: when `requiredMonths <= 24` and no explicit JD internship rule is present, internship/co-op/trainee months count at `50%` (`internshipTenureCredit = 0.5`) toward `demonstratedMonths` for shortfall (never for `overqualified`).
- **Domain Relevance Scaling (D20)**: When a JD is present with `>= 1` must-have requirement, `f = 0.4 + 0.6 * min(1, mandatoryCoverage / 0.5)` (`relevanceFloor = 0.4`, `relevanceFullAt = 0.5`) scales `evidence_quality`, `project_readiness`, and `experience_fit` contributions (`1.0` when no JD or `0` must-have requirements). This is a documented relevance-gate exception to Rule A3.
- **Assisted Activity (D22) & Skill-Specific Tenure (D23)**: Single-statement `ASSISTED_ACTIVITY` tool-family matches yield `status: 'weak'` (`partialCreditCap = 0.50`) citing the experience bullet. For `SPECIFIC_COMPETENCY` (`"N years in X"`), `demonstratedMonths` is the union of months across `PROFESSIONAL` entries (plus D21 50% internship credit for `requiredMonths <= 24`) with positive non-familiarity clauses or entry-scoped `Technology:` lines, capped at total demonstrated tenure.
- **Overqualification Flag**: Flagged (`overqualified = true`, non-punitive) when candidate tenure exceeds JD requirement by `>= 3` years (`roasterParameters.overqualificationSurplusYears`).
- **D7 Deductions**: `-5` (`noContactInfo`) for missing email/phone/LinkedIn contact info and `-10` (`keywordStuffingMax`) for extreme keyword stuffing (`> 85%` un-evidenced listed skills on `>= 25` skills for fresher, or `> 70%` on `>= 20` skills for experienced).
- **Score Range & Borderline**: Uncertainty spread `baseByParseQuality` (`high: 2`, `medium: 4`, `poor: 8`) + `1` per `10%` inferred/ambiguous requirements (capped at `+4`); scores whose `[bandLow, bandHigh]` interval crosses a band boundary are marked `borderline = true`.
