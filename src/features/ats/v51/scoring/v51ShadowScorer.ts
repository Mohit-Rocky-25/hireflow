// ============================================================
// HireFlow V5.1 — P1.2 Shadow Scorer (Shadow Mode Only)
// Consumes validated V5.1 ledgers strictly; emits V5.1 Model A, Model B,
// Document Integrity, Evaluation Confidence, and full ScoreTrace.
// NEVER modifies V5 primary scoring authority.
// ============================================================

import { isGarbageOrBinary } from '../../fileParser';
import {
  AtomicEvidenceFacet,
  CanonicalJdLedger,
  CanonicalJdRequirement,
  CentralMatchingLedger,
  ClaimIntegrityReport,
  DocumentIntegrityReport,
  EvaluationConfidenceState,
  JdDomainProfile,
  JdScoringProfile,
  JdSeniorityProfile,
  MetricLedgerRecord,
  ResumeEvidenceEntry,
  ResumeFactLedger,
  ScoringGateDecision,
  SourceDocumentRecord,
  V51ScoreTraceItem,
  V51ShadowScoreResult,
  V51ShadowScoreResultSchema,
  WorkUnitRecord,
} from '../types';
import { IntegrityControllerResult } from '../integrity/integrityController';
import type { PreScoringAllocationPlan } from '../allocation/evidenceAllocationEngine';
import { evaluateRequirementLogic, LeafEvaluationMap } from '../jd/requirementLogicEngine';
import { areMetricsSemanticallyDuplicate } from '../metrics/metricOutcomeLedger';
import { computeDeterministicHash } from '../source/sourceDocumentLedger';

export const V51_SCORING_POLICY = {
  policy_version: 'v5.1.0-policy',
  formula_version: 'v5.1.2-shadow',
  calibration_status: 'PRELIMINARY_EDITORIAL' as const,
  evidence_caps: {
    listed_only_coverage: 0.30,
    assisted_coverage: 0.55,
    demonstrated_generic_coverage: 1.00,
    demonstrated_prod_req_in_prod: 1.00,
    demonstrated_prod_req_in_staging: 0.80,
    demonstrated_prod_req_in_non_prod: 0.60,
  },
  ownership_weights: {
    DIRECT_OWNER: 1.00,
    TEAM_CONTRIBUTOR: 0.55,
    UNKNOWN: 0.40,
    OBSERVER: 0.20,
  },
  experience_coefficients: {
    internship_credit_when_accepted: 0.50,
    adjacent_credit: 0.35,
    adjacent_cap_ratio: 0.50,
  },
  base_weights_model_a: {
    graduate_entry: { requirement_coverage: 40, evidence_quality: 25, project_readiness: 20, experience_fit: 0, parser_friendliness: 15 },
    junior: { requirement_coverage: 38, evidence_quality: 25, project_readiness: 17, experience_fit: 10, parser_friendliness: 10 },
    mid_level: { requirement_coverage: 35, evidence_quality: 25, project_readiness: 15, experience_fit: 15, parser_friendliness: 10 },
    senior: { requirement_coverage: 32, evidence_quality: 26, project_readiness: 14, experience_fit: 18, parser_friendliness: 10 },
    lead_principal: { requirement_coverage: 30, evidence_quality: 25, project_readiness: 12, experience_fit: 23, parser_friendliness: 10 },
  } as Record<JdSeniorityProfile, Record<string, number>>,
};

const round1 = (n: number) => Math.round(n * 10) / 10;

// ------------------------------------------------------------
// 1. Orthogonal JD Seniority & Domain Profile Classifier
// ------------------------------------------------------------

export function classifyJdScoringProfile(
  jdSource: SourceDocumentRecord,
  jdLedger: CanonicalJdLedger
): JdScoringProfile {
  const text = jdSource.extractedText;
  const lower = text.toLowerCase();
  const provenance: string[] = [];

  // Domain classification (orthogonal to seniority)
  let domain: JdDomainProfile = 'software_engineering';
  if (/\b(?:cybersecurity|soc\b|siem|penetration\s+test|threat\s+hunting|incident\s+response|vulnerability|iam\b|appsec|infosec)\b/i.test(text)) {
    domain = 'cybersecurity';
    provenance.push('domain:cybersecurity_keywords');
  } else if (/\b(?:research\s+scientist|machine\s+learning|deep\s+learning|pytorch|tensorflow|neurips|icml|llm|nlp|computer\s+vision|ai\s+research)\b/i.test(text)) {
    domain = 'ai_research';
    provenance.push('domain:ai_research_keywords');
  } else if (/\b(?:data\s+engineer|data\s+analyst|etl|elt|snowflake|dbt|airflow|tableau|power\s+bi|analytics|warehouse)\b/i.test(text)) {
    domain = 'data_analytics';
    provenance.push('domain:data_analytics_keywords');
  } else if (/\b(?:financial\s+analyst|valuation|reconciliation|hedging|portfolio\s+risk|accounting|cfa|dcf|audit\s+controls)\b/i.test(text)) {
    domain = 'finance';
    provenance.push('domain:finance_keywords');
  } else if (/\b(?:operations\s+manager|supply\s+chain|logistics|sop\b|process\s+improvement|lean|six\s+sigma|sla\s+management)\b/i.test(text)) {
    domain = 'operations';
    provenance.push('domain:operations_keywords');
  } else if (/\b(?:product\s+manager|business\s+analyst|stakeholder|go-to-market|kpi|roadmap|strategy)\b/i.test(text)) {
    domain = 'business';
    provenance.push('domain:business_keywords');
  } else if (!/\b(?:software|backend|frontend|full[\s-]?stack|api|developer|engineer|devops|cloud)\b/i.test(text)) {
    domain = 'other_validated';
    provenance.push('domain:other_validated_fallback');
  } else {
    provenance.push('domain:software_engineering');
  }

  // Extract mandatory duration (ignore Preferred/Nice-to-have and Contextual/About sections!)
  const lines = text.split('\n');
  let inNonMandatorySection = false;
  let explicitMonths: number | null = null;
  let preferredMaxMonths: number | null = null;

  for (const line of lines) {
    const trimmed = line.trim();
    if (/^(?:preferred|nice[\s-]*to[\s-]*have|bonus|optional|about\s+(?:us|the\s+company)|company\s+overview|who\s+we\s+are)\b/i.test(trimmed)) {
      inNonMandatorySection = true;
      continue;
    }
    if (/^(?:required|mandatory|minimum|must[\s-]*have|qualifications|requirements|experience)\b/i.test(trimmed)) {
      inNonMandatorySection = false;
    }
    if (inNonMandatorySection) continue;
    if (/\b(?:preferred|nice\s+to\s+have|degree\s+completed|combined\s+education|followed\s+by|including\s+unrelated)\b/i.test(trimmed)) {
      continue;
    }

    const rangeMatch = trimmed.match(/\b(\d+)\s*[-–—to]+\s*(\d+)\s*\+?\s*(?:years?|yrs?)\b/i);
    if (rangeMatch && /\b(?:experience|exp|working\s+in)\b/i.test(trimmed)) {
      explicitMonths = parseInt(rangeMatch[1], 10) * 12;
      preferredMaxMonths = parseInt(rangeMatch[2], 10) * 12;
      provenance.push(`duration_range:${rangeMatch[0]}`);
      break;
    }
    const minMatch = trimmed.match(/\b(\d+)\s*\+?\s*(?:years?|yrs?)\s*(?:(?:of|in)\s+)?(?:[a-zA-Z0-9+#./,&-]+\s+){0,6}(?:experience|exp|working\s+in)\b/i)
      || trimmed.match(/\bexperience\s+with\s+.{1,60}?\bfor\s+(?:at\s+least\s+)?(\d+)\+?\s*(?:years?|yrs?)\b/i);
    if (minMatch) {
      explicitMonths = parseInt(minMatch[1], 10) * 12;
      provenance.push(`duration_min:${minMatch[0]}`);
      break;
    }
    const mosMatch = trimmed.match(/\b(\d+)\s*(?:months?|mos?)\s*(?:of\s+)?(?:[a-zA-Z0-9+#./,&-]+\s+){0,6}(?:experience|exp)\b/i);
    if (mosMatch) {
      explicitMonths = parseInt(mosMatch[1], 10);
      provenance.push(`duration_months:${mosMatch[0]}`);
      break;
    }
  }

  if (explicitMonths === null && /\b(?:fresher|new\s*grad|campus\s*intake|entry[\s-]*level|graduate\s+engineer|intern(?:ship)?)\b/i.test(lower)) {
    explicitMonths = 0;
    provenance.push('duration_fresher_cue');
  }

  const jdRequiresScope = /\b(?:architect(?:ure)?|cross[\s-]*team|mentor(?:ing)?|lead(?:ing|ership)|technical\s+strategy|system\s+design|own(?:ing|ership)\s+(?:end[\s-]*to[\s-]*end|production))\b/i.test(text);

  let seniority: JdSeniorityProfile = 'mid_level';
  let senioritySource: JdScoringProfile['seniority_source'] = 'fallback_ambiguous';
  let experienceFitApplicable = true;
  let conflictAdvisory: string | null = null;

  if (explicitMonths !== null) {
    senioritySource = 'explicit_years';
    if (explicitMonths < 12) seniority = 'graduate_entry';
    else if (explicitMonths < 24) seniority = 'junior';
    else if (explicitMonths < 48) seniority = 'mid_level';
    else if (explicitMonths < 84) seniority = 'senior';
    else seniority = 'lead_principal';

    if (explicitMonths === 0) {
      experienceFitApplicable = false;
    }

    if (/\b(?:senior|staff|principal|lead)\b/i.test(jdLedger.role_title) && explicitMonths < 24) {
      conflictAdvisory = `JD title "${jdLedger.role_title}" suggests senior level, but explicit duration is ${explicitMonths} months; explicit duration governs.`;
    }
  } else if (/\b(?:org[\s-]*wide|multi[\s-]*team|principal|staff\s+engineer|technical\s+strategy)\b/i.test(text)) {
    seniority = 'lead_principal';
    senioritySource = 'scope_signals';
    explicitMonths = 84;
    provenance.push('scope:lead_principal');
  } else if (/\b(?:cross[\s-]*system|mentoring|production\s+reliability\s+ownership|senior)\b/i.test(text)) {
    seniority = 'senior';
    senioritySource = 'scope_signals';
    explicitMonths = 48;
    provenance.push('scope:senior');
  } else if (/\b(?:independent\s+(?:service|module|feature)\s+ownership)\b/i.test(text)) {
    seniority = 'mid_level';
    senioritySource = 'scope_signals';
    explicitMonths = 24;
    provenance.push('scope:mid_level');
  } else if (/\b(?:junior|associate)\b/i.test(jdLedger.role_title)) {
    seniority = 'junior';
    senioritySource = 'scope_signals';
    explicitMonths = 12;
    provenance.push('scope:junior_title_corroborated');
  } else {
    // Ambiguous / missing seniority fallback: mid_level weights with Experience Fit = N/A
    seniority = 'mid_level';
    senioritySource = 'fallback_ambiguous';
    experienceFitApplicable = false;
    provenance.push('fallback:mid_level_exp_na');
  }

  return {
    profile_id: `${seniority}__${domain}`,
    policy_version: V51_SCORING_POLICY.policy_version,
    jd_seniority_profile: seniority,
    jd_domain_profile: domain,
    explicit_mandatory_months: explicitMonths,
    preferred_max_months: preferredMaxMonths,
    jd_requires_scope: jdRequiresScope,
    experience_fit_applicable: experienceFitApplicable,
    seniority_source: senioritySource,
    seniority_conflict_advisory: conflictAdvisory,
    source_provenance: provenance,
  };
}

// ------------------------------------------------------------
// 2. Document Integrity & Evaluation Confidence (S19, S20)
// ------------------------------------------------------------

export function evaluateDocumentIntegrity(
  resumeSource: SourceDocumentRecord,
  resumeLedger: ResumeFactLedger
): DocumentIntegrityReport {
  const text = resumeSource.extractedText;
  const trimmed = text.trim();
  const corruptionIndicators: string[] = [];
  const missingIndicators: string[] = [];

  if (isGarbageOrBinary(text)) {
    corruptionIndicators.push('BINARY_OR_CORRUPTED_STREAM');
  }
  if (trimmed.length === 0) {
    missingIndicators.push('EMPTY_DOCUMENT');
  } else if (trimmed.length < 50) {
    missingIndicators.push('INSUFFICIENT_EXTRACTED_TEXT');
  }

  const ocrUsed = typeof resumeSource.ocrConfidence === 'number';
  const ocrStatus: DocumentIntegrityReport['ocr_status'] = ocrUsed
    ? resumeSource.ocrConfidence!
    : 'NOT_APPLICABLE';

  const conf = resumeSource.extractionConfidence;
  let readability: DocumentIntegrityReport['readability_state'] = 'READABLE';

  if (
    corruptionIndicators.length > 0 ||
    trimmed.length < 50 ||
    conf < 0.60 ||
    (ocrUsed && resumeSource.ocrConfidence! < 0.60)
  ) {
    readability = 'UNREADABLE';
  } else if (conf < 0.85 || (ocrUsed && resumeSource.ocrConfidence! < 0.85)) {
    readability = 'PARTIAL_EXTRACTION';
  }

  // Model A Parser-Friendliness score (separate from Model B merit!)
  const secTypes = new Set(resumeSource.sectionHierarchy.map(s => s.normalizedType));
  const hasWorkOrProj = secTypes.has('experience') || secTypes.has('projects');
  const hasSkills = secTypes.has('skills');
  const hasEdu = secTypes.has('education');
  const missingStd = [!hasWorkOrProj, !hasSkills, !hasEdu].filter(Boolean).length;
  const sectionScore = Math.max(0, 100 - missingStd * 30);
  const layoutScore =
    readability === 'UNREADABLE' ? 0 : readability === 'PARTIAL_EXTRACTION' ? 60 : Math.round(conf * 100);
  const parserScore = round1(0.60 * sectionScore + 0.40 * layoutScore);

  const guidance: string[] = [];
  if (missingStd > 0) guidance.push('Use standard section headings (Experience, Projects, Skills, Education).');
  if (resumeLedger.duplicate_block_ids.length > 0) guidance.push('Remove duplicated resume sections or repeated blocks.');
  if (resumeSource.securityDiagnostics?.suspicious_content_detected) {
    guidance.push('Document contains flagged untrusted patterns (e.g., instruction-like text or unsafe links); isolated from candidate merit.');
  }

  return {
    readability_state: readability,
    extraction_confidence: conf,
    ocr_status: ocrStatus,
    corruption_indicators: corruptionIndicators,
    missing_content_indicators: missingIndicators,
    source_document_hash: resumeSource.documentHash,
    parser_friendliness_score: parserScore,
    remediation_guidance: guidance,
  };
}

// ------------------------------------------------------------
// 3. Conservative Work-Unit Grouping & Atomic Facets (S34, S10)
// ------------------------------------------------------------

function buildWorkUnits(
  jdLedger: CanonicalJdLedger,
  resumeLedger: ResumeFactLedger
): WorkUnitRecord[] {
  const authorizedSkillIds = new Set(
    jdLedger.requirements
      .filter(r => r.validation_status === 'VALIDATED' && r.scoreable)
      .flatMap(r => [
        r.canonical_skill_id,
        ...(r.logic_ast?.children?.map(c => c.canonicalSkillId || '') || []),
      ])
      .filter(Boolean)
  );

  const nonDupEvidence = resumeLedger.evidence.filter(e => !e.is_duplicate);
  const units: WorkUnitRecord[] = [];
  const seenUnitKeys = new Set<string>();

  for (const fact of resumeLedger.facts) {
    if (
      fact.fact_type !== 'PROFESSIONAL_EMPLOYMENT' &&
      fact.fact_type !== 'INTERNSHIP' &&
      fact.fact_type !== 'CONTRACT' &&
      fact.fact_type !== 'APPRENTICESHIP' &&
      fact.fact_type !== 'PERSONAL_PROJECT' &&
      fact.fact_type !== 'ACADEMIC_PROJECT'
    ) {
      continue;
    }

    const title = fact.role_title || fact.organization || fact.source_quote;
    // Use fact.block_id when date_range is absent so distinct implementations with the same title never collide,
    // while identical copied blocks share the same block_id and are flagged as duplicates.
    const disambig = fact.date_range ? fact.date_range.toLowerCase() : fact.block_id;
    const normKey = `${fact.fact_type}|${(fact.organization || '').toLowerCase()}|${title.toLowerCase()}|${disambig}`;
    const unitId = `wu_${computeDeterministicHash(normKey)}`;
    const normalizedBulletSig = (fact.bullet_texts || []).map(b => b.trim().toLowerCase()).filter(Boolean).join('|');
    const crossSectionProjKey =
      (fact.fact_type === 'PERSONAL_PROJECT' || fact.fact_type === 'ACADEMIC_PROJECT') && normalizedBulletSig
        ? `${title.toLowerCase()}|${normalizedBulletSig}`
        : null;
    const isDup =
      fact.is_duplicate_block ||
      seenUnitKeys.has(unitId) ||
      (crossSectionProjKey !== null && seenUnitKeys.has(`xsec:${crossSectionProjKey}`));
    seenUnitKeys.add(unitId);
    if (crossSectionProjKey) seenUnitKeys.add(`xsec:${crossSectionProjKey}`);

    const directByFact = nonDupEvidence.filter(e => e.fact_id === fact.fact_id && e.provenance !== 'SKILLS_LIST');
    const linkedEv = nonDupEvidence.filter(
      e =>
        e.source_location.lineStart >= fact.source_location.lineStart &&
        (e.provenance === 'EXPERIENCE' || e.provenance === 'INTERNSHIP' || e.provenance === 'PROJECT')
    );
    // Scope evidence conservatively to exact fact_id first, then block/title proximity or provenance
    const matchingEv =
      directByFact.length > 0
        ? directByFact
        : linkedEv.filter(
            e =>
              (fact.fact_type === 'INTERNSHIP' && e.provenance === 'INTERNSHIP') ||
              ((fact.fact_type === 'PERSONAL_PROJECT' || fact.fact_type === 'ACADEMIC_PROJECT') && e.provenance === 'PROJECT') ||
              (fact.fact_type === 'PROFESSIONAL_EMPLOYMENT' && e.provenance === 'EXPERIENCE') ||
              fact.source_quote.toLowerCase().includes(e.source_quote.toLowerCase())
          );

    const effectiveEv = matchingEv.length > 0 ? matchingEv : [];
    const hasRelevantSkill = effectiveEv.some(e =>
      e.canonical_skill_ids.some(id => authorizedSkillIds.has(id))
    );
    const hasTechAction = effectiveEv.some(e => e.claim_support !== 'NEGATED' && e.canonical_skill_ids.length > 0);

    let relevance: WorkUnitRecord['relevance_class'] = 'UNRELATED';
    if (isDup) relevance = 'DUPLICATE';
    else if (hasRelevantSkill) relevance = 'RELEVANT';
    else if (hasTechAction) relevance = 'PARTIALLY_RELEVANT';

    const maturity: WorkUnitRecord['maturity'] =
      effectiveEv[0]?.maturity ||
      (fact.fact_type === 'PERSONAL_PROJECT'
        ? 'PROJECT'
        : fact.fact_type === 'ACADEMIC_PROJECT'
          ? 'COURSEWORK'
          : 'UNKNOWN');

    units.push({
      unit_id: unitId,
      parent_role_id: fact.fact_id,
      title,
      organization: fact.organization,
      provenance: fact.fact_type as WorkUnitRecord['provenance'],
      maturity,
      date_range: fact.date_range,
      relevance_class: relevance,
      evidence_ids: effectiveEv.map(e => e.evidence_id),
      is_duplicate_work_unit: isDup,
      dedup_confidence: 1.0,
    });
  }

  return units;
}

// ------------------------------------------------------------
// 4. Main Shadow Scorer Entry Point
// ------------------------------------------------------------

const DOMAIN_CORE_RESPONSIBILITY_REGEX: Record<JdDomainProfile, RegExp> = {
  software_engineering:
    /\b(?:api|microservices?|backend|frontend|full[\s-]?stack|distributed|architecture|system\s+design|database|postgres|redis|kafka|docker|kubernetes|ci\/cd|unit\s+test|integration\s+test|rest|graphql|grpc|deploy(?:ed|ment)?|production|code\s+review|java|python|typescript|javascript|golang|go\b|rust|c\+\+|node\.?js|react)\b/i,
  data_analytics:
    /\b(?:sql|data\s+model(?:l?ing)?|etl|elt|warehouse|snowflake|dbt|airflow|bigquery|redshift|tableau|power\s+bi|analytics|pipeline|schema|dashboard|metrics?|cohort|a\/b\s+test)\b/i,
  cybersecurity:
    /\b(?:siem|soc\b|incident\s+response|vulnerability|penetration|threat|iam\b|appsec|firewall|zero[\s-]?trust|security\s+audit|encryption|compliance)\b/i,
  ai_research:
    /\b(?:machine\s+learning|deep\s+learning|pytorch|tensorflow|llm|nlp|model\s+training|fine[\s-]?tun|evaluation|benchmark|embedding|rag|transformer|inference)\b/i,
  operations:
    /\b(?:sop\b|sla\b|incident\s+management|monitoring|prometheus|grafana|alerting|on[\s-]?call|process\s+improvement|supply\s+chain|logistics|inventory|vendor|automation|runbook|lean|six\s+sigma)\b/i,
  business:
    /\b(?:stakeholder|roadmap|kpi|requirements?\s+gathering|product\s+strategy|go[\s-]?to[\s-]?market|prioritization|user\s+research|executive\s+reporting|cross[\s-]?functional)\b/i,
  finance:
    /\b(?:valuation|reconciliation|hedging|portfolio|risk\s+model|audit\s+controls|dcf|gaap|financial\s+reporting|ledger|forecasting)\b/i,
  other_validated: /\b(?:implemented|delivered|managed|designed|built|analyzed)\b/i,
};

const TRANSFERABLE_TECH_REGEX =
  /\b(?:sql|python|bash|powershell|script(?:ing|ed|s)?|automat(?:e|ed|ing|ion)|api|linux|monitoring|prometheus|grafana|ci\/cd|docker|etl|database|vba|macro|analytical\s+modell?ing|reporting\s+dashboards?)\b/i;

const EXPOSURE_ONLY_REGEX =
  /\b(?:exposure\s+to|familiar\s+with|used\s+(?:pos|point\s+of\s+sale|excel|spreadsheets?)|basic\s+(?:pos|excel))\b/i;

export interface JdRelativeExperienceAttribution {
  relevant_professional_months: number;
  adjacent_technical_months: number;
  internship_months: number;
  unrelated_months: number;
  uncertainty_preserved: boolean;
  per_role_details: Array<{
    fact_id: string;
    total_months: number;
    relevant_months: number;
    adjacent_months: number;
    unrelated_months: number;
    direct_bullets: number;
    transferable_bullets: number;
    total_bullets: number;
    attribution_mode: string;
    uncertainty_preserved: boolean;
  }>;
}

export function computeJdRelativeExperienceAttribution(
  jdProfile: JdScoringProfile,
  jdLedger: CanonicalJdLedger,
  resumeLedger: ResumeFactLedger
): JdRelativeExperienceAttribution {
  const authorizedSkillIds = new Set(
    jdLedger.requirements
      .filter(r => r.validation_status === 'VALIDATED' && r.scoreable)
      .flatMap(r => [
        r.canonical_skill_id,
        ...(r.logic_ast?.children?.map(c => c.canonicalSkillId || '') || []),
      ])
      .filter(Boolean)
  );
  const nonDupEvidence = resumeLedger.evidence.filter(e => !e.is_duplicate);
  const domainRegex = DOMAIN_CORE_RESPONSIBILITY_REGEX[jdProfile.jd_domain_profile];

  let relevantProfMonths = 0;
  let adjacentTechMonths = 0;
  let internshipMonths = 0;
  let unrelatedMonths = 0;
  let uncertaintyPreserved = false;
  const perRoleDetails: JdRelativeExperienceAttribution['per_role_details'] = [];

  for (const fact of resumeLedger.facts) {
    if (fact.is_duplicate_block) continue;
    const months = fact.duration_months ?? 0;
    if (fact.fact_type === 'INTERNSHIP') {
      internshipMonths += months;
      continue;
    }
    if (fact.fact_type !== 'PROFESSIONAL_EMPLOYMENT' && fact.fact_type !== 'CONTRACT') {
      continue;
    }

    const roleEv = nonDupEvidence.filter(e => e.fact_id === fact.fact_id && e.provenance !== 'SKILLS_LIST');
    const bulletTexts =
      fact.bullet_texts && fact.bullet_texts.length > 0
        ? fact.bullet_texts
        : roleEv.map(e => e.source_quote);
    const totalBullets = Math.max(fact.total_bullets ?? 0, bulletTexts.length);

    let directBullets = 0;
    let transferableBullets = 0;
    let explicitSubPeriodMonths: number | null = null;

    for (const bText of bulletTexts) {
      const matchingEv = roleEv.find(e => e.source_quote.trim() === bText.trim());
      if (matchingEv?.claim_support === 'NEGATED' || matchingEv?.claim_support === 'LISTED_ONLY') {
        continue;
      }
      const isExposureOnly =
        EXPOSURE_ONLY_REGEX.test(bText) && !TRANSFERABLE_TECH_REGEX.test(bText) && !domainRegex.test(bText);
      if (isExposureOnly) continue;

      const hasAuthorizedSkill =
        matchingEv?.canonical_skill_ids.some(id => authorizedSkillIds.has(id)) ?? false;
      const isDomainCore = domainRegex.test(bText);

      // Operations domain also accepts recurring stakeholder/reporting/workflow coordination as transferable
      const isOpsTransferable =
        jdProfile.jd_domain_profile === 'operations' &&
        /\b(?:stakeholder|reporting|dashboard|process|workflow|cross[\s-]?functional|kpi)\b/i.test(bText);

      const isTechTransferable = TRANSFERABLE_TECH_REGEX.test(bText) || isOpsTransferable;

      if (isDomainCore || (hasAuthorizedSkill && jdProfile.jd_domain_profile === 'data_analytics' && /\b(?:sql|data|etl|model|warehouse|analytics|tableau|power\s+bi)\b/i.test(bText))) {
        directBullets++;
      } else if (hasAuthorizedSkill || isTechTransferable) {
        transferableBullets++;
      }

      // Check explicit sub-period duration inside a bullet (e.g. "last 18 months", "for 6 months", "for 2 years")
      if (isDomainCore || hasAuthorizedSkill || isTechTransferable) {
        const subMosMatch = bText.match(/\b(?:last|past|for|over)\s+(\d+)\s*(?:months?|mos?)\b/i);
        const subYrsMatch = bText.match(/\b(?:last|past|for|over)\s+(\d+)\s*(?:years?|yrs?)\b/i);
        const parsedSub = subMosMatch
          ? parseInt(subMosMatch[1], 10)
          : subYrsMatch
            ? parseInt(subYrsMatch[1], 10) * 12
            : null;
        if (parsedSub !== null && parsedSub > 0 && parsedSub < months) {
          explicitSubPeriodMonths = Math.max(explicitSubPeriodMonths ?? 0, parsedSub);
        }
      }
    }

    const directRatio = totalBullets > 0 ? directBullets / totalBullets : 0;
    const combinedRatio = totalBullets > 0 ? (directBullets + transferableBullets) / totalBullets : 0;

    let roleRel = 0;
    let roleAdj = 0;
    let mode = 'UNRELATED';
    let roleUncertain = false;

    if (explicitSubPeriodMonths !== null) {
      if (directBullets > 0) {
        roleRel = explicitSubPeriodMonths;
        mode = 'EXPLICIT_SUBPERIOD_DIRECT';
      } else {
        roleAdj = explicitSubPeriodMonths;
        mode = 'EXPLICIT_SUBPERIOD_ADJACENT';
      }
    } else if ((directBullets >= 2 || totalBullets === 1) && directRatio >= 0.6) {
      roleRel = months;
      mode = 'FULL_DIRECT_RESPONSIBILITY';
    } else if (directBullets >= 2 && directRatio >= 0.35) {
      roleRel = Math.round(months * directRatio);
      mode = 'PARTIAL_DIRECT_PROPORTIONAL';
      roleUncertain = true;
    } else if ((directBullets + transferableBullets >= 2 || totalBullets === 1) && combinedRatio >= 0.4) {
      roleAdj = Math.round(months * combinedRatio);
      mode = 'ADJACENT_RECURRING_PROPORTIONAL';
      roleUncertain = true;
    } else if (directBullets + transferableBullets >= 1 && months > 0) {
      // Single/incidental technical bullet in a multi-bullet non-tech role must NOT convert the role into technical tenure
      roleRel = 0;
      roleAdj = 0;
      mode = 'SINGLE_INCIDENTAL_BULLET_EXCLUDED';
      roleUncertain = true;
    }

    const roleUnrelated = Math.max(0, months - roleRel - roleAdj);
    relevantProfMonths += roleRel;
    adjacentTechMonths += roleAdj;
    unrelatedMonths += roleUnrelated;
    if (roleUncertain) uncertaintyPreserved = true;

    perRoleDetails.push({
      fact_id: fact.fact_id,
      total_months: months,
      relevant_months: roleRel,
      adjacent_months: roleAdj,
      unrelated_months: roleUnrelated,
      direct_bullets: directBullets,
      transferable_bullets: transferableBullets,
      total_bullets: totalBullets,
      attribution_mode: mode,
      uncertainty_preserved: roleUncertain,
    });
  }

  return {
    relevant_professional_months: relevantProfMonths,
    adjacent_technical_months: adjacentTechMonths,
    internship_months: internshipMonths,
    unrelated_months: unrelatedMonths,
    uncertainty_preserved: uncertaintyPreserved,
    per_role_details: perRoleDetails,
  };
}

export function computeV51ShadowScore(params: {
  jdSource: SourceDocumentRecord;
  resumeSource: SourceDocumentRecord;
  jdLedger: CanonicalJdLedger;
  matchingLedger: CentralMatchingLedger;
  resumeLedger: ResumeFactLedger;
  metricLedger: MetricLedgerRecord[];
  integrityResult: IntegrityControllerResult;
  scoringGate: ScoringGateDecision;
  claimIntegrity?: ClaimIntegrityReport;
  preScoringAllocationPlan?: PreScoringAllocationPlan;
}): V51ShadowScoreResult {
  const {
    jdSource,
    resumeSource,
    jdLedger,
    matchingLedger,
    resumeLedger,
    metricLedger,
    integrityResult,
    scoringGate,
    claimIntegrity,
    preScoringAllocationPlan,
  } = params;
  const dispositionByEvId = claimIntegrity
    ? new Map(claimIntegrity.dispositions.map(d => [d.evidence_id, d]))
    : null;

  const jdProfile = classifyJdScoringProfile(jdSource, jdLedger);
  const docIntegrity = evaluateDocumentIntegrity(resumeSource, resumeLedger);
  const workUnits = buildWorkUnits(jdLedger, resumeLedger);
  const atomicFacets: AtomicEvidenceFacet[] = [];
  const scoreTrace: V51ScoreTraceItem[] = [];

  // Requirement Completeness (S18, S29, S31, S32)
  const topLevelReqs = jdLedger.requirements.filter(r => r.parent_requirement_id === null);
  const authTopReqs = topLevelReqs.filter(r => scoringGate.authorized_requirement_ids.includes(r.requirement_id));
  const unresTopReqs = topLevelReqs.filter(
    r =>
      r.validation_status === 'NEEDS_REVIEW' ||
      r.validation_status === 'AMBIGUOUS' ||
      r.validation_status === 'INCOMPLETE' ||
      r.logical_operator === 'UNRESOLVED'
  );
  const unresolvedChildren = jdLedger.requirements.filter(
    r =>
      r.parent_requirement_id !== null &&
      (r.validation_status === 'NEEDS_REVIEW' || r.validation_status === 'AMBIGUOUS' || r.logical_operator === 'UNRESOLVED')
  );

  const totalUnits = authTopReqs.length + unresTopReqs.length;
  const reqCompleteness = totalUnits > 0 ? authTopReqs.length / totalUnits : 0;
  const unresolvedScoreRelevantCount = unresTopReqs.length + unresolvedChildren.length;

  let evalConfidence: EvaluationConfidenceState = 'COMPLETE';
  const blockedReasons: string[] = [...scoringGate.blocked_reasons];

  if (integrityResult.criticalBlocked || !scoringGate.authorized) {
    evalConfidence = 'BLOCKED';
  } else if (
    docIntegrity.readability_state === 'UNREADABLE' ||
    reqCompleteness < 0.60 ||
    authTopReqs.length === 0
  ) {
    evalConfidence = 'INCOMPLETE';
  } else if (
    reqCompleteness < 0.90 ||
    docIntegrity.readability_state === 'PARTIAL_EXTRACTION' ||
    unresolvedScoreRelevantCount > 0
  ) {
    evalConfidence = 'PROVISIONAL';
  }

  const baseWeights = V51_SCORING_POLICY.base_weights_model_a[jdProfile.jd_seniority_profile];
  const modelAWeights = { ...baseWeights };
  const meritBase: Record<string, number> = {
    requirement_coverage: baseWeights.requirement_coverage,
    evidence_quality: baseWeights.evidence_quality,
    project_readiness: baseWeights.project_readiness,
    experience_fit: jdProfile.experience_fit_applicable ? baseWeights.experience_fit : 0,
  };
  const meritSum = Object.values(meritBase).reduce((a, b) => a + b, 0);
  const exactMeritRatios: Record<string, number> = {};
  const displayWeightsPct: Record<string, number> = {};
  for (const [k, v] of Object.entries(meritBase)) {
    exactMeritRatios[k] = meritSum > 0 ? v / meritSum : 0;
    displayWeightsPct[k] = round1(exactMeritRatios[k] * 100);
  }

  if (evalConfidence === 'BLOCKED' || evalConfidence === 'INCOMPLETE') {
    return V51ShadowScoreResultSchema.parse({
      policy_version: V51_SCORING_POLICY.policy_version,
      formula_version: V51_SCORING_POLICY.formula_version,
      jd_scoring_profile: jdProfile,
      evaluation_confidence: evalConfidence,
      requirement_completeness: round1(reqCompleteness),
      unresolved_score_relevant_count: unresolvedScoreRelevantCount,
      document_integrity: docIntegrity,
      blocked: evalConfidence === 'BLOCKED',
      blocked_reasons: blockedReasons,
      model_a: {
        weights: modelAWeights,
        pillar_scores: { requirement_coverage: null, evidence_quality: null, project_readiness: null, experience_fit: null, parser_friendliness: docIntegrity.parser_friendliness_score },
        pre_clamp_score: null,
        final_score: null,
      },
      model_b: {
        exact_merit_ratios: exactMeritRatios,
        display_weights_pct: displayWeightsPct,
        pillar_scores: { requirement_coverage: null, evidence_quality: null, project_readiness: null, experience_fit: null },
        pre_clamp_score: null,
        final_score: null,
      },
      work_units: workUnits,
      atomic_facets: atomicFacets,
      score_trace: scoreTrace,
      reconciliation_passed: true,
      reconciliation_delta: 0,
    });
  }

  // ------------------------------------------------------------
  // Pillar 1: Requirement Coverage (S22, S31, S32)
  // ------------------------------------------------------------
  const matchByReqId = new Map(matchingLedger.records.map(m => [m.requirement_id, m]));
  const reqScore = (req: CanonicalJdRequirement): number => {
    const m = matchByReqId.get(req.requirement_id);
    if (!m) return 0;
    if (m.match_status === 'NOT_DEMONSTRATED') return 0;
    if (m.match_status === 'WEAK_EVIDENCE') return V51_SCORING_POLICY.evidence_caps.listed_only_coverage;
    if (m.match_status === 'PARTIALLY_SATISFIED') {
      // Preserve partial group credit (e.g. 1/2 in PARENT_CHILD or ALL_OF) or ASSISTED 0.55
      return Math.min(0.85, Math.max(0.25, m.evidence_quality));
    }
    if (m.match_status === 'SATISFIED') {
      // S22: generic skills get 1.0 regardless of maturity; production discount only if JD requires production
      if ((req as any).requires_production_context) {
        if (m.maturity === 'PRODUCTION') return V51_SCORING_POLICY.evidence_caps.demonstrated_prod_req_in_prod;
        if (m.maturity === 'STAGING') return V51_SCORING_POLICY.evidence_caps.demonstrated_prod_req_in_staging;
        return V51_SCORING_POLICY.evidence_caps.demonstrated_prod_req_in_non_prod;
      }
      return V51_SCORING_POLICY.evidence_caps.demonstrated_generic_coverage;
    }
    return 0;
  };

  const mandReqs = authTopReqs.filter(r => r.requirement_priority === 'MANDATORY');
  const prefReqs = authTopReqs.filter(r => r.requirement_priority === 'PREFERRED');
  const wM = mandReqs.length > 0 && prefReqs.length > 0 ? 0.75 : mandReqs.length > 0 ? 1.0 : 0.0;
  const wP = mandReqs.length > 0 && prefReqs.length > 0 ? 0.25 : prefReqs.length > 0 ? 1.0 : 0.0;

  let mandSum = 0;
  for (const r of mandReqs) {
    const val = reqScore(r);
    mandSum += val;
    const m = matchByReqId.get(r.requirement_id);
    const facetId = `facet_req_${r.requirement_id}`;
    atomicFacets.push({
      facet_id: facetId,
      evidence_id: m?.evidence_id || `unmatched_${r.requirement_id}`,
      source_span: r.source_location,
      facet_type: 'SKILL_SATISFACTION',
      primary_pillar: 'requirement_coverage',
      linked_skill_ids: [r.canonical_skill_id],
      linked_requirement_ids: [r.requirement_id],
      linked_metric_ids: [],
      dedup_key: `jd_req:${r.requirement_id}`,
      validation_status: r.validation_status,
    });
    scoreTrace.push({
      contribution_id: `tr_req_${r.requirement_id}`,
      pillar_id: 'requirement_coverage',
      requirement_id: r.requirement_id,
      evidence_id: m?.evidence_id || null,
      atomic_facet_id: facetId,
      metric_id: null,
      work_unit_id: null,
      rule_id: `req_cov_${r.logical_operator.toLowerCase()}`,
      formula_inputs: { priority: 'MANDATORY', status: m?.match_status || 'NOT_DEMONSTRATED', credit: val },
      raw_contribution: val,
      dedup_status: 'UNIQUE',
      validation_status: r.validation_status,
      provenance: r.source_origin,
    });
  }

  let prefSum = 0;
  for (const r of prefReqs) {
    const val = reqScore(r);
    prefSum += val;
    const m = matchByReqId.get(r.requirement_id);
    const facetId = `facet_req_${r.requirement_id}`;
    atomicFacets.push({
      facet_id: facetId,
      evidence_id: m?.evidence_id || `unmatched_${r.requirement_id}`,
      source_span: r.source_location,
      facet_type: 'SKILL_SATISFACTION',
      primary_pillar: 'requirement_coverage',
      linked_skill_ids: [r.canonical_skill_id],
      linked_requirement_ids: [r.requirement_id],
      linked_metric_ids: [],
      dedup_key: `jd_req:${r.requirement_id}`,
      validation_status: r.validation_status,
    });
    scoreTrace.push({
      contribution_id: `tr_req_${r.requirement_id}`,
      pillar_id: 'requirement_coverage',
      requirement_id: r.requirement_id,
      evidence_id: m?.evidence_id || null,
      atomic_facet_id: facetId,
      metric_id: null,
      work_unit_id: null,
      rule_id: `req_cov_${r.logical_operator.toLowerCase()}`,
      formula_inputs: { priority: 'PREFERRED', status: m?.match_status || 'NOT_DEMONSTRATED', credit: val },
      raw_contribution: val,
      dedup_status: 'UNIQUE',
      validation_status: r.validation_status,
      provenance: r.source_origin,
    });
  }

  const reqCoverageRaw =
    100 *
    ((mandReqs.length > 0 ? wM * (mandSum / mandReqs.length) : 0) +
      (prefReqs.length > 0 ? wP * (prefSum / prefReqs.length) : 0));

  // ------------------------------------------------------------
  // Pillar 2: Evidence Quality (S30: zero double-counting of ownership/metrics)
  // ------------------------------------------------------------
  const authSkillIds = new Set(
    authTopReqs.flatMap(r => [
      r.canonical_skill_id,
      ...(r.logic_ast?.children?.map(c => c.canonicalSkillId || '') || []),
    ])
  );
  // Evaluation-local metric deduplication registry (never module/process-global)
  const validMetricsByEvId = new Map<string, MetricLedgerRecord>();
  const acceptedLocalMetrics: MetricLedgerRecord[] = [];
  for (const m of metricLedger) {
    if (
      m.validation_status === 'VALIDATED' &&
      m.duplicate_reference === null &&
      m.polarity === 'POSITIVE' &&
      !acceptedLocalMetrics.some(acc => areMetricsSemanticallyDuplicate(m, acc))
    ) {
      if (!validMetricsByEvId.has(m.source_evidence_id)) {
        acceptedLocalMetrics.push(m);
        validMetricsByEvId.set(m.source_evidence_id, m);
      }
    }
  }

  const excludedEvIdsFromPlan = new Set<string>();
  const eligibleEvIdsFromPlan = new Set<string>();
  const allocatedMetricIdByEvId = new Map<string, string | null>();
  if (preScoringAllocationPlan) {
    for (const alloc of preScoringAllocationPlan.allocations) {
      if (
        alloc.allocation_decision === 'ALLOCATED' ||
        alloc.allocation_decision === 'ALLOCATED_WITH_WARNING'
      ) {
        eligibleEvIdsFromPlan.add(alloc.source_evidence_id);
        const firstMetricId = alloc.metric_reference;
        if (!allocatedMetricIdByEvId.has(alloc.source_evidence_id) || firstMetricId !== null) {
          allocatedMetricIdByEvId.set(alloc.source_evidence_id, firstMetricId);
        }
      }
    }
    for (const alloc of preScoringAllocationPlan.allocations) {
      if (
        !eligibleEvIdsFromPlan.has(alloc.source_evidence_id) &&
        (alloc.allocation_decision === 'EXCLUDED_DUPLICATE' ||
          alloc.allocation_decision === 'EXCLUDED_DISPUTED' ||
          alloc.allocation_decision === 'EXCLUDED_NON_DEMONSTRATED')
      ) {
        excludedEvIdsFromPlan.add(alloc.source_evidence_id);
      }
    }
  }

  const summaryDurationFactIds = new Set(
    resumeLedger.facts.filter(f => f.fact_type === 'SUMMARY_DURATION_CLAIM').map(f => f.fact_id)
  );
  const eligibleBullets = resumeLedger.evidence.filter(e => {
    if (e.is_duplicate) return false;
    if (excludedEvIdsFromPlan.has(e.evidence_id)) return false;
    if (e.provenance === 'SKILLS_LIST' || summaryDurationFactIds.has(e.fact_id)) return false;
    const disp = dispositionByEvId?.get(e.evidence_id);
    if (disp && !disp.eligible_for_positive_credit) return false;
    return e.claim_support === 'DEMONSTRATED' || e.claim_support === 'ASSISTED';
  });

  let evWeightedSum = 0;
  let evDenom = 0;

  for (const ev of eligibleBullets) {
    const isRel = ev.canonical_skill_ids.some(id => authSkillIds.has(id));
    const isPartRel = !isRel && ev.canonical_skill_ids.length > 0;
    if (!isRel && !isPartRel) continue; // Unrelated excluded from denominator!

    const wRel = isRel ? 1.0 : 0.5;
    const sOwn = V51_SCORING_POLICY.ownership_weights[ev.attribution] ?? 0.40;
    const sMech = ev.canonical_skill_ids.length > 0 && ev.source_quote.split(/\s+/).length >= 6 ? 1.0 : 0.5;
    const qBase = 0.55 * sOwn + 0.45 * sMech;

    const rawMetric = validMetricsByEvId.get(ev.evidence_id);
    const planMetricId = preScoringAllocationPlan ? allocatedMetricIdByEvId.get(ev.evidence_id) : undefined;
    const metric =
      preScoringAllocationPlan && planMetricId !== undefined
        ? planMetricId === null
          ? undefined
          : rawMetric && rawMetric.metric_id === planMetricId
            ? rawMetric
            : undefined
        : rawMetric;
    const deltaMetric = metric
      ? ['OUTCOME', 'PERFORMANCE', 'RELIABILITY', 'EFFICIENCY'].includes(metric.metric_type)
        ? 0.10
        : 0.05
      : 0.0;
    const q = Math.min(1.0, qBase + deltaMetric);

    evWeightedSum += wRel * q;
    evDenom += wRel;

    const evFacetId = `facet_ev_${ev.evidence_id}`;
    atomicFacets.push({
      facet_id: evFacetId,
      evidence_id: ev.evidence_id,
      source_span: ev.source_location,
      facet_type: 'OWNERSHIP',
      primary_pillar: 'evidence_quality',
      linked_skill_ids: ev.canonical_skill_ids,
      linked_requirement_ids: [],
      linked_metric_ids: metric ? [metric.metric_id] : [],
      dedup_key: `ev:${ev.block_id}:quality`,
      validation_status: 'VALIDATED',
    });

    scoreTrace.push({
      contribution_id: `tr_ev_${ev.evidence_id}`,
      pillar_id: 'evidence_quality',
      requirement_id: null,
      evidence_id: ev.evidence_id,
      atomic_facet_id: evFacetId,
      metric_id: metric?.metric_id || null,
      work_unit_id: null,
      rule_id: isRel ? 'ev_relevant' : 'ev_partial_relevant',
      formula_inputs: { sOwn, sMech, deltaMetric, q, weight: wRel, plan_applied: Boolean(preScoringAllocationPlan) },
      raw_contribution: wRel * q,
      dedup_status: 'UNIQUE',
      validation_status: 'VALIDATED',
      provenance: ev.provenance,
    });
  }

  const evidenceQualityRaw = evDenom > 0 ? (100 * evWeightedSum) / evDenom : 0;

  // ------------------------------------------------------------
  // Pillar 3: Project & Practical Readiness (S25, S26: Top-2 Relevant Units)
  // ------------------------------------------------------------
  const relUnits = workUnits.filter(u => u.relevance_class === 'RELEVANT');
  const partUnits = workUnits.filter(u => u.relevance_class === 'PARTIALLY_RELEVANT');
  const candidateUnits = [
    ...relUnits.map(u => ({ unit: u, scale: 1.0 })),
    ...(relUnits.length < 2 ? partUnits.map(u => ({ unit: u, scale: 0.75 })) : []),
  ];

  const evById = new Map(resumeLedger.evidence.map(e => [e.evidence_id, e]));
  const unitScores = candidateUnits.map(({ unit, scale }) => {
    const text = unit.evidence_ids.map(id => evById.get(id)?.source_quote || '').join(' ') + ' ' + unit.title;
    const pScope = unit.evidence_ids.length >= 2 || text.length >= 120 ? 1.0 : unit.evidence_ids.length === 1 ? 0.60 : 0.25;
    const pArch = /\b(?:architect|cache|caching|index|async|queue|rbac|auth|pipeline|schema|control|model|reconcil|detection|sop|workflow)\b/i.test(text) ? 1.0 : 0.50;
    const pTest = /\b(?:test|pytest|junit|jest|ci\/cd|verify|validation|audit|benchmark|reproduc)\b/i.test(text) ? 1.0 : 0.0;
    const pComp = /\b(?:deploy|ship|release|production|cli|dashboard|document|completed|built|engineered)\b/i.test(text) ? 1.0 : 0.50;
    const raw = (0.35 * pScope + 0.25 * pArch + 0.25 * pTest + 0.15 * pComp) * scale;
    return { unit, raw, pScope, pArch, pTest, pComp };
  });

  unitScores.sort((a, b) => b.raw - a.raw);
  const top2 = unitScores.slice(0, 2);
  const projectReadinessRaw = top2.length > 0 ? (100 * top2.reduce((a, b) => a + b.raw, 0)) / top2.length : 0;

  for (const item of top2) {
    const wuFacetId = `facet_wu_${item.unit.unit_id}`;
    atomicFacets.push({
      facet_id: wuFacetId,
      evidence_id: item.unit.evidence_ids[0] || item.unit.unit_id,
      source_span: resumeSource.paragraphLocations[0] || {
        documentId: resumeSource.documentId,
        page: 1,
        sectionPath: [],
        lineStart: 1,
        lineEnd: 1,
        charStart: 0,
        charEnd: 0,
      },
      facet_type: 'WORK_UNIT_SCOPE',
      primary_pillar: 'project_readiness',
      linked_skill_ids: [],
      linked_requirement_ids: [],
      linked_metric_ids: [],
      dedup_key: `wu:${item.unit.unit_id}`,
      validation_status: 'VALIDATED',
    });
    scoreTrace.push({
      contribution_id: `tr_wu_${item.unit.unit_id}`,
      pillar_id: 'project_readiness',
      requirement_id: null,
      evidence_id: null,
      atomic_facet_id: wuFacetId,
      metric_id: null,
      work_unit_id: item.unit.unit_id,
      rule_id: 'practical_readiness_top2',
      formula_inputs: { pScope: item.pScope, pArch: item.pArch, pTest: item.pTest, pComp: item.pComp },
      raw_contribution: item.raw,
      dedup_status: 'UNIQUE',
      validation_status: 'VALIDATED',
      provenance: item.unit.provenance,
    });
  }

  // ------------------------------------------------------------
  // Pillar 4: Experience Fit (S24, S33, P1.4.3 JD-relative attribution)
  // ------------------------------------------------------------
  const expAttribution = computeJdRelativeExperienceAttribution(jdProfile, jdLedger, resumeLedger);
  let experienceFitRaw: number | null = null;
  if (jdProfile.experience_fit_applicable && jdProfile.explicit_mandatory_months && jdProfile.explicit_mandatory_months > 0) {
    const reqMos = jdProfile.explicit_mandatory_months;
    const internCoeff =
      jdProfile.jd_seniority_profile === 'graduate_entry' || jdProfile.jd_seniority_profile === 'junior'
        ? V51_SCORING_POLICY.experience_coefficients.internship_credit_when_accepted
        : 0;
    const rMonths =
      expAttribution.relevant_professional_months +
      internCoeff * expAttribution.internship_months +
      Math.min(
        V51_SCORING_POLICY.experience_coefficients.adjacent_cap_ratio * reqMos,
        V51_SCORING_POLICY.experience_coefficients.adjacent_credit * expAttribution.adjacent_technical_months
      );

    const d = Math.min(1.0, rMonths / reqMos);
    if (!jdProfile.jd_requires_scope) {
      experienceFitRaw = 100 * d;
    } else {
      let sScope = 0.0;
      if (rMonths > 0) {
        const hasLeadScope = resumeLedger.evidence.some(
          e => !e.is_duplicate && e.provenance === 'EXPERIENCE' && /\b(?:architected|led|mentored|owned|cross-team)\b/i.test(e.source_quote)
        );
        const candLevel = hasLeadScope ? 4 : expAttribution.relevant_professional_months >= 24 ? 3 : 2;
        const targetLevelMap: Record<JdSeniorityProfile, number> = {
          graduate_entry: 1,
          junior: 2,
          mid_level: 3,
          senior: 4,
          lead_principal: 5,
        };
        const targetLvl = targetLevelMap[jdProfile.jd_seniority_profile];
        sScope = Math.max(0.20, Math.min(1.0, 1.0 - 0.25 * Math.max(0, targetLvl - candLevel)));
      }
      experienceFitRaw = 100 * (0.70 * d + 0.30 * sScope);
    }

    const expFacetId = `facet_exp_${resumeLedger.resume_hash}`;
    atomicFacets.push({
      facet_id: expFacetId,
      evidence_id: resumeLedger.facts.find(f => f.fact_type === 'PROFESSIONAL_EMPLOYMENT' || f.fact_type === 'INTERNSHIP')?.fact_id || resumeLedger.resume_document_id,
      source_span: resumeSource.paragraphLocations[0] || {
        documentId: resumeSource.documentId,
        page: 1,
        sectionPath: [],
        lineStart: 1,
        lineEnd: 1,
        charStart: 0,
        charEnd: 0,
      },
      facet_type: 'EXPERIENCE_TENURE',
      primary_pillar: 'experience_fit',
      linked_skill_ids: [],
      linked_requirement_ids: [],
      linked_metric_ids: [],
      dedup_key: `exp:${resumeLedger.resume_hash}`,
      validation_status: 'VALIDATED',
    });
    scoreTrace.push({
      contribution_id: `tr_exp_${resumeLedger.resume_hash}`,
      pillar_id: 'experience_fit',
      requirement_id: null,
      evidence_id: null,
      atomic_facet_id: expFacetId,
      metric_id: null,
      work_unit_id: null,
      rule_id: jdProfile.jd_requires_scope ? 'exp_duration_and_scope' : 'exp_duration_only',
      formula_inputs: {
        reqMos,
        rMonths,
        relevantProfMonths: expAttribution.relevant_professional_months,
        adjacentTechMonths: expAttribution.adjacent_technical_months,
        internshipMonths: expAttribution.internship_months,
        unrelatedMonths: expAttribution.unrelated_months,
        uncertaintyPreserved: expAttribution.uncertainty_preserved,
        d,
        rawScore: experienceFitRaw,
      },
      raw_contribution: experienceFitRaw / 100,
      dedup_status: 'UNIQUE',
      validation_status: 'VALIDATED',
      provenance: 'RESUME_EXPERIENCE_SUMMARY',
    });
  }

  // ------------------------------------------------------------
  // Final Model A & Model B Composition (Exact Rational Ratios)
  // ------------------------------------------------------------
  const reqCovRounded = round1(reqCoverageRaw);
  const evQualRounded = round1(evidenceQualityRaw);
  const projReadyRounded = round1(projectReadinessRaw);
  const expFitRounded = experienceFitRaw !== null ? round1(experienceFitRaw) : null;

  // Model A (with Parser Friendliness)
  const aActive: Record<string, number> = {
    requirement_coverage: modelAWeights.requirement_coverage,
    evidence_quality: modelAWeights.evidence_quality,
    project_readiness: modelAWeights.project_readiness,
    experience_fit: expFitRounded !== null ? modelAWeights.experience_fit : 0,
    parser_friendliness: modelAWeights.parser_friendliness,
  };
  const aSumW = Object.values(aActive).reduce((a, b) => a + b, 0);
  const aPreClamp =
    aSumW > 0
      ? (reqCoverageRaw * aActive.requirement_coverage +
          evidenceQualityRaw * aActive.evidence_quality +
          projectReadinessRaw * aActive.project_readiness +
          (experienceFitRaw ?? 0) * aActive.experience_fit +
          docIntegrity.parser_friendliness_score * aActive.parser_friendliness) /
        aSumW
      : 0;
  const aFinal = Math.max(0, Math.min(100, Math.round(aPreClamp)));

  // Model B (Merit-Only, exact rational ratios)
  const bPreClamp =
    reqCoverageRaw * exactMeritRatios.requirement_coverage +
    evidenceQualityRaw * exactMeritRatios.evidence_quality +
    projectReadinessRaw * exactMeritRatios.project_readiness +
    (experienceFitRaw ?? 0) * exactMeritRatios.experience_fit;
  const bFinal = Math.max(0, Math.min(100, Math.round(bPreClamp)));

  // Independent mathematical & atomic-facet reconciliation from score_trace
  const draftResult: V51ShadowScoreResult = {
    policy_version: V51_SCORING_POLICY.policy_version,
    formula_version: V51_SCORING_POLICY.formula_version,
    jd_scoring_profile: jdProfile,
    evaluation_confidence: evalConfidence,
    requirement_completeness: round1(reqCompleteness),
    unresolved_score_relevant_count: unresolvedScoreRelevantCount,
    document_integrity: docIntegrity,
    blocked: false,
    blocked_reasons: [],
    model_a: {
      weights: modelAWeights,
      pillar_scores: {
        requirement_coverage: reqCovRounded,
        evidence_quality: evQualRounded,
        project_readiness: projReadyRounded,
        experience_fit: expFitRounded,
        parser_friendliness: docIntegrity.parser_friendliness_score,
      },
      pre_clamp_score: round1(aPreClamp),
      final_score: aFinal,
    },
    model_b: {
      exact_merit_ratios: exactMeritRatios,
      display_weights_pct: displayWeightsPct,
      pillar_scores: {
        requirement_coverage: reqCovRounded,
        evidence_quality: evQualRounded,
        project_readiness: projReadyRounded,
        experience_fit: expFitRounded,
      },
      pre_clamp_score: round1(bPreClamp),
      final_score: bFinal,
    },
    work_units: workUnits,
    atomic_facets: atomicFacets,
    score_trace: scoreTrace,
    reconciliation_passed: true,
    reconciliation_delta: 0,
  };

  const recon = reconcileShadowScoreTrace(draftResult);
  draftResult.reconciliation_passed = recon.passed;
  draftResult.reconciliation_delta = recon.delta;

  return V51ShadowScoreResultSchema.parse(draftResult);
}

/**
 * Independently recomputes Model B score strictly from score_trace + atomic_facets
 * and verifies zero duplicate facet/dedup_key or cross-pillar facet violations.
 */
export function reconcileShadowScoreTrace(result: V51ShadowScoreResult): {
  passed: boolean;
  delta: number;
  recomputedPreClamp: number;
  violations: string[];
} {
  const violations: string[] = [];
  const facetById = new Map(result.atomic_facets.map(f => [f.facet_id, f]));
  const seenDedupKeys = new Set<string>();
  const facetPillars = new Map<string, Set<string>>();

  const mandTrace: number[] = [];
  const prefTrace: number[] = [];
  let evSum = 0;
  let evDenom = 0;
  const projTrace: number[] = [];
  let expTrace: number | null = null;

  for (const item of result.score_trace) {
    if (item.atomic_facet_id) {
      const facet = facetById.get(item.atomic_facet_id);
      if (!facet) {
        violations.push(`Missing atomic_facet_id ${item.atomic_facet_id} for ${item.contribution_id}`);
      } else {
        if (seenDedupKeys.has(facet.dedup_key)) {
          violations.push(`Duplicate dedup_key ${facet.dedup_key} in score_trace`);
        }
        seenDedupKeys.add(facet.dedup_key);
      }
      const pSet = facetPillars.get(item.atomic_facet_id) || new Set<string>();
      pSet.add(item.pillar_id);
      facetPillars.set(item.atomic_facet_id, pSet);
      if (pSet.size > 1) {
        violations.push(`Atomic facet ${item.atomic_facet_id} assigned to multiple pillars: ${Array.from(pSet).join(', ')}`);
      }
    }

    if (item.pillar_id === 'requirement_coverage') {
      if (item.formula_inputs.priority === 'PREFERRED') prefTrace.push(item.raw_contribution);
      else mandTrace.push(item.raw_contribution);
    } else if (item.pillar_id === 'evidence_quality') {
      const w = Number(item.formula_inputs.weight ?? 1);
      evSum += item.raw_contribution;
      evDenom += w;
    } else if (item.pillar_id === 'project_readiness') {
      projTrace.push(item.raw_contribution);
    } else if (item.pillar_id === 'experience_fit') {
      expTrace = item.raw_contribution * 100;
    }
  }

  const wM = mandTrace.length > 0 && prefTrace.length > 0 ? 0.75 : mandTrace.length > 0 ? 1.0 : 0.0;
  const wP = mandTrace.length > 0 && prefTrace.length > 0 ? 0.25 : prefTrace.length > 0 ? 1.0 : 0.0;
  const reqCov =
    100 *
    ((mandTrace.length > 0 ? wM * (mandTrace.reduce((a, b) => a + b, 0) / mandTrace.length) : 0) +
      (prefTrace.length > 0 ? wP * (prefTrace.reduce((a, b) => a + b, 0) / prefTrace.length) : 0));
  const evQual = evDenom > 0 ? (100 * evSum) / evDenom : 0;
  const projReady = projTrace.length > 0 ? (100 * projTrace.reduce((a, b) => a + b, 0)) / projTrace.length : 0;

  const ratios = result.model_b.exact_merit_ratios;
  const recomputedPreClamp =
    reqCov * (ratios.requirement_coverage || 0) +
    evQual * (ratios.evidence_quality || 0) +
    projReady * (ratios.project_readiness || 0) +
    (expTrace ?? 0) * (ratios.experience_fit || 0);

  const expectedPreClamp = result.model_b.pre_clamp_score ?? 0;
  const delta = round1(Math.abs(expectedPreClamp - recomputedPreClamp));
  const passed = delta < 0.25 && violations.length === 0;

  return { passed, delta, recomputedPreClamp: round1(recomputedPreClamp), violations };
}
