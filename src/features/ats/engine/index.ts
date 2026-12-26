// ============================================================
// ATS Resume Roaster — Main Engine Entry Point (Stage 3)
// Deterministic single source of truth pipeline
// ============================================================

import { isGarbageOrBinary, countWords } from '../fileParser';
import { validateResumeAuthenticity } from '../../../lib/resumeValidator';
import { splitResumeSections } from './sectionSplitter';
import { repairBrokenLines } from './lineRepair';
import { repairJobText, repairResumeText } from './pastedText';
import { extractContactInfo } from './contactExtractor';
import { parseExperienceSection } from './experienceParser';
import { parseProjectSection } from './projectParser';
import { estimateCandidateExperience } from './experienceEstimator';
import { evaluateSenioritySignals, normalizeSeniorityLevel } from './senioritySignals';
import { analyzeJobDescription } from './jdAnalyzer';
import { matchRequiredSkills } from './skillMatcher';
import { computeAtsScore } from './scorer';
import { generateLearningPath } from './learningPath';
import { buildRoasterReportV6, readinessFromV6 } from '../v6/buildReport';
import { augmentJdWithAi, mergeAiEvidence, rulesOnlyReport, scoreSoftSkills, type AiEvidenceInput, type EvidencePipelineReport } from './aiEvidenceMerge';
import { rankFixes } from '../../suite/engine/simulateFix';
import { buildReportState, assertReportConsistency, ReportState } from './reportState';
import {
  AtsEngineResult,
  ApplicationGuidance,
  FixFirstItem,
  QuickRoastProjection,
  SkillResult,
  TargetTierId,
  ExperienceLevelId,
  TalentLensReadiness,
} from './types';
import type { MetricEvidence } from './metricModel';
import type { SeniorityMatchResult } from './seniorityMatcher';
import { extractEmployerFromJd } from './companyExtractor';
import { createScanIdentity } from './scanIdentity';
import { analyzeClaimIntegrity } from './claimIntegrity';
import { bandLabel } from './bandLabel';
import { CANONICAL_SCORING_SPEC } from '../../../scoring/spec/canonicalSpec';
import { getMinWords, WordLimitSource } from '../../../lib/config/limits';
import { extractStructuredCandidateProfile } from './evidenceExtractor';
import { validateCitationLedger } from './citationValidator';
import { evaluateSeniorityFit } from './seniorityMatcher';
import { DEFAULT_ANCHOR_DATE } from './tenureCalculator';
import { classifyJdStateAndDomain } from './domainClassifier';
import {
  runV51Evaluation,
  compareV5VsV51Shadow,
  JdSnapshotStore,
  type V51EvaluationResult,
  type ShadowModeComparison,
} from '../v51';

let sharedV51JdSnapshotStore: JdSnapshotStore | null = null;
function getSharedV51JdSnapshotStore(): JdSnapshotStore {
  if (!sharedV51JdSnapshotStore) {
    sharedV51JdSnapshotStore = new JdSnapshotStore();
  }
  return sharedV51JdSnapshotStore;
}

export * from './types';
export * from './evidenceModel';
export * from './sourceLocator';
export * from './statementExtractor';
export * from './evidenceExtractor';
export * from './citationModel';
export * from './citationValidator';
export * from './metricModel';
export * from './metricExtractor';
export * from './reportState';
export * from './senioritySignals';
export * from './tenureCalculator';
export * from './seniorityMatcher';
export { splitResumeSections } from './sectionSplitter';
export { extractContactInfo } from './contactExtractor';
export { analyzeBullet } from './bulletAnalyzer';
export { parseExperienceSection } from './experienceParser';
export { parseProjectSection } from './projectParser';
export { estimateCandidateExperience } from './experienceEstimator';
export { evaluateSenioritySignals, normalizeSeniorityLevel } from './senioritySignals';
export { analyzeJobDescription } from './jdAnalyzer';
export { extractEmployerFromJd } from './companyExtractor';
export { createScanIdentity } from './scanIdentity';
export { matchRequiredSkills } from './skillMatcher';
export { evaluateSingleCompetency, matchRequirementsWithContext } from './competencyMatcher';
export { parseLogicalRequirement, evaluateLogicalExpression } from './logicalExpression';
export {
  computeAtsScore,
  ATS_PILLAR_ENGINE_ID,
  ATS_SPEC_VERSION,
  ATS_ENGINE_VERSION,
  ATS_SPEC_FINGERPRINT,
} from './scorer';
export { generateLearningPath } from './learningPath';

export type AtsScoringEngineMode = 'pillar_v5';
export const DEFAULT_ATS_SCORING_ENGINE: AtsScoringEngineMode = 'pillar_v5';

export interface AtsEngineOptions {
  tier?: TargetTierId;
  level?: ExperienceLevelId;
  roleFamily?: string;
  preset?: string;
  region?: string;
  language?: string;
  scanId?: string;
  parentScanId?: string | null;
  resumeSource?: WordLimitSource;
  jdSource?: WordLimitSource;
  today?: Date;
  /** The list as the person left it in the confirm box. `id` is the report row it stands for; an entry without one was added by hand. */
  confirmedRequirements?: Array<{ text: string; type: 'must' | 'nice'; id?: string }>;
  /** The confirmed list came from the confirm box, also when every row was removed and only additions are left. */
  confirmedInBox?: boolean;
  scoringEngine?: AtsScoringEngineMode;
  /** One verified AI reading of this resume + JD. When present it feeds the real score (see aiEvidenceMerge). */
  aiEvidence?: AiEvidenceInput | null;
  /** Why no AI reading was supplied (shown in the report as the evidence source). */
  aiUnavailableReason?: string;
  /** Yes / No answers to the V6 report's questions (v6/questions.ts), by question key. */
  useAnswers?: Record<string, boolean>;
}

export interface AtsShadowOptions extends AtsEngineOptions {
  /** Optional P2.0 normalized resume text routed strictly to V5.1 shadow path while V5 consumes `resumeText`. */
  v51ResumeText?: string;
}

export type AtsEngineResponse =
  | { success: true; result: AtsEngineResult }
  | { success: false; error: 'UNREADABLE_RESUME'; message: string };

/**
 * Pure presentation-only projection deriving Quick Roast, Application Guidance,
 * and TalentLens readiness strictly from the already-computed authoritative 5-pillar result.
 * Zero re-parsing, zero secondary matching, zero secondary composite scoring.
 */
function buildPresentationProjections(input: {
  finalScore: number;
  band: AtsEngineResult['band'];
  roleTitle: string;
  mustHavesMet: string;
  mustHavesMetRatio: number;
  parseQuality: AtsEngineResult['parseQuality'];
  bulletsCount: number;
  weakBulletsCount: number;
  skillResults: SkillResult[];
  metricEvidences: MetricEvidence[];
  seniorityMatchResult?: SeniorityMatchResult;
  fixFirst: FixFirstItem[];
  learningPath: AtsEngineResult['learningPath'];
  jdState?: import('./types').JdInputState;
  domainCapability?: import('./types').DomainCapability;
}): {
  quickRoast: QuickRoastProjection;
  applicationGuidance: ApplicationGuidance;
  talentLensReadiness: TalentLensReadiness;
} {
  const {
    finalScore,
    band,
    roleTitle,
    mustHavesMet,
    mustHavesMetRatio,
    parseQuality,
    bulletsCount,
    weakBulletsCount,
    skillResults,
    metricEvidences,
    seniorityMatchResult,
    fixFirst,
    learningPath,
    jdState,
    domainCapability,
  } = input;

  const isMandatorySeniorityGateActive = Boolean(seniorityMatchResult?.isMandatoryGateActive);
  const isSeniorityEligible = seniorityMatchResult ? seniorityMatchResult.isEligible : true;

  const isContradictedSkill = (sr: SkillResult) =>
    sr.matchResult?.status === 'CONTRADICTED' || sr.claimSupport === 'CONTRADICTED';

  // "Met" stays strict (named in your work). Must-haves shown through related work or wording ("inferred")
  // are named alongside it, and count half toward the apply guidance, so the verdict never reads
  // "1/6 met, significant gaps" when the other five are shown in the candidate's own lines.
  const inferredMustCount = skillResults.filter((sr) => sr.required === 'must' && sr.status === 'inferred').length;
  const mustTotal = skillResults.filter((sr) => sr.required === 'must').length;
  const mustHavesMetText =
    inferredMustCount > 0 ? `${mustHavesMet} must-haves met, ${inferredMustCount} more through related work` : `${mustHavesMet} must-haves met`;
  const guidanceMustRatio = mustTotal > 0 ? Math.min(1, mustHavesMetRatio + (0.5 * inferredMustCount) / mustTotal) : mustHavesMetRatio;

  const contradictedMusts = skillResults.filter(
    sr => sr.required === 'must' && isContradictedSkill(sr)
  );
  const missingMusts = skillResults.filter(
    sr => sr.required === 'must' && sr.status === 'missing' && !isContradictedSkill(sr)
  );
  const weakMusts = skillResults.filter(
    sr =>
      sr.required === 'must' &&
      !isContradictedSkill(sr) &&
      (sr.status === 'weak' ||
        sr.matchResult?.status === 'PARTIALLY_SATISFIED' ||
        sr.matchResult?.status === 'RELATED_BUT_NOT_EQUIVALENT')
  );

  const verifiedSkills = skillResults.filter(
    sr =>
      sr.status === 'verified' &&
      !isContradictedSkill(sr) &&
      sr.matchResult?.status !== 'PARTIALLY_SATISFIED' &&
      sr.matchResult?.status !== 'RELATED_BUT_NOT_EQUIVALENT' &&
      sr.matchResult?.status !== 'AMBIGUOUS' &&
      sr.claimSupport !== 'RELATED_ONLY' &&
      sr.claimSupport !== 'NOT_SUPPORTED'
  );

  // 1. Grounded Application Guidance (never claim Ready to Apply when 0 mandatory JD requirements or unsupported domain)
  const hasExtractedRequirements = skillResults.length > 0;
  const hasMandatoryRequirements = skillResults.some((sr) => sr.required === 'must');
  const isUnsupportedJdOrDomain =
    jdState === 'no_jd' ||
    jdState === 'insufficient_context' ||
    jdState === 'no_requirements_recognized' ||
    jdState === 'edu_cert_only' ||
    jdState === 'unsupported_domain' ||
    domainCapability?.tier === 'unsupported';

  let applicationGuidance: ApplicationGuidance;
  if (
    parseQuality === 'Poor' ||
    (bulletsCount === 0 && verifiedSkills.length === 0) ||
    !hasExtractedRequirements ||
    isUnsupportedJdOrDomain
  ) {
    applicationGuidance = 'Insufficient evidence to evaluate';
  } else if (!hasMandatoryRequirements || domainCapability?.tier === 'experimental') {
    // Preferred-only or experimental domain JD: never treat as Ready to apply
    applicationGuidance = finalScore >= 60 ? 'Apply after high-priority fixes' : 'Significant gaps to address';
  } else if (
    finalScore >= 80 &&
    mustHavesMetRatio >= 0.8 &&
    isSeniorityEligible &&
    contradictedMusts.length === 0
  ) {
    applicationGuidance = 'Ready to apply';
  } else if (finalScore >= 60 && guidanceMustRatio >= 0.4) {
    applicationGuidance = 'Apply after high-priority fixes';
  } else {
    applicationGuidance = 'Significant gaps to address';
  }

  // 2. Deterministic One-Line Verdict
  let oneLineVerdict: string;
  if (jdState === 'no_jd') {
    oneLineVerdict = 'No job description provided; paste a complete JD to evaluate role compatibility.';
  } else if (jdState === 'unsupported_domain' || domainCapability?.tier === 'unsupported') {
    oneLineVerdict = `${domainCapability?.label || 'Unsupported domain'} is outside HireFlow’s validated technical taxonomy; standard ATS readiness cannot be scored reliably.`;
  } else if (jdState === 'edu_cert_only') {
    oneLineVerdict = `Education/certification qualifications detected for ${roleTitle}, but 0 technical competencies were extracted for scoring.`;
  } else if (!hasExtractedRequirements) {
    oneLineVerdict = `No verifiable technical/role requirements were extracted for ${roleTitle}; paste a complete job description or confirm requirements manually.`;
  } else if (!hasMandatoryRequirements) {
    oneLineVerdict = `Preferred-only JD (${skillResults.length} preferred requirement(s), 0 mandatory) for ${roleTitle}; ${verifiedSkills.length} matching skill(s) verified (${finalScore}%).`;
  } else if (applicationGuidance === 'Insufficient evidence to evaluate') {
    oneLineVerdict = `Insufficient parseable resume evidence for ${roleTitle}; add structured experience or project bullets.`;
  } else if (isMandatorySeniorityGateActive && !isSeniorityEligible && seniorityMatchResult) {
    oneLineVerdict = `${bandLabel(band)} (${finalScore}%, ${mustHavesMetText}) for ${roleTitle}, but below required ${seniorityMatchResult.requiredYears} YOE (${seniorityMatchResult.shortfallMonths}m shortfall).`;
  } else if (band === 'Strong') {
    oneLineVerdict = `Strong match (${finalScore}%) for ${roleTitle} with ${mustHavesMet} must-have requirements verified.`;
  } else if (band === 'Competitive') {
    oneLineVerdict = `Competitive match (${finalScore}%) for ${roleTitle} (${mustHavesMetText}); targeted fixes will strengthen candidacy.`;
  } else if (band === 'Needs work') {
    oneLineVerdict = `Needs work (${finalScore}%) for ${roleTitle} (${mustHavesMetText}); address priority skill and evidence gaps.`;
  } else {
    oneLineVerdict = `Weak match (${finalScore}%) for ${roleTitle} (${mustHavesMetText}); significant skill and experience gaps remain.`;
  }

  // 3. Verified Strengths (up to 3) — strictly verbatim quotes from verified skillResults or credited metricEvidences
  const strengths: QuickRoastProjection['strengths'] = [];
  const usedQuotes = new Set<string>();

  for (const sr of verifiedSkills) {
    if (strengths.length >= 3) break;
    const directCit = (sr.validatedCitations || []).find(
      c =>
        (c.validationStatus === 'VERIFIED_EXACT' || c.validationStatus === 'VERIFIED_CONTEXTUAL') &&
        (c.claimSupport === 'DIRECTLY_SUPPORTED' || c.claimSupport === 'CONTEXTUALLY_SUPPORTED') &&
        Boolean(c.originalQuotation?.trim())
    );
    const verifiedCit = (sr.validatedCitations || []).find(
      c =>
        (c.validationStatus === 'VERIFIED_EXACT' || c.validationStatus === 'VERIFIED_CONTEXTUAL') &&
        c.claimSupport !== 'CONTRADICTED' &&
        c.claimSupport !== 'RELATED_ONLY' &&
        c.claimSupport !== 'NOT_SUPPORTED' &&
        Boolean(c.originalQuotation?.trim())
    );
    const evidenceQuote = (
      directCit?.originalQuotation ||
      sr.evidence?.[0]?.quote ||
      verifiedCit?.originalQuotation ||
      ''
    ).trim();

    if (!evidenceQuote) continue;
    strengths.push({
      title: `Demonstrated ${sr.canonical}`,
      evidenceQuote,
    });
    usedQuotes.add(evidenceQuote);
  }

  if (strengths.length < 3) {
    for (const me of metricEvidences) {
      if (strengths.length >= 3) break;
      if (!me.creditedInImpact) continue;
      const quote = (me.bulletQuote || me.sourceQuote || '').trim();
      if (!quote || usedQuotes.has(quote)) continue;
      strengths.push({
        title: `Quantified ${me.metricCategory.toLowerCase()} impact (${me.sourceQuote})`,
        evidenceQuote: quote,
      });
      usedQuotes.add(quote);
    }
  }

  // 4. Priority Gaps (up to 3) — seniority shortfall (if !isEligible), contradicted, missing, weak must-haves
  const gaps: QuickRoastProjection['gaps'] = [];
  if (isMandatorySeniorityGateActive && !isSeniorityEligible && seniorityMatchResult) {
    gaps.push({
      title: `Seniority shortfall (${seniorityMatchResult.demonstratedMonths}m vs ${seniorityMatchResult.requiredMonths}m required)`,
      gapType: 'seniority_shortfall',
    });
  }
  for (const sr of contradictedMusts) {
    if (gaps.length >= 3) break;
    gaps.push({
      title: `Contradicted requirement: ${sr.canonical}`,
      gapType: 'contradicted',
    });
  }
  for (const sr of missingMusts) {
    if (gaps.length >= 3) break;
    gaps.push({
      title: `Missing ${sr.canonical}`,
      gapType: 'missing_required',
    });
  }
  for (const sr of weakMusts) {
    if (gaps.length >= 3) break;
    gaps.push({
      title: `Weak evidence for ${sr.canonical}`,
      gapType: 'weak_evidence',
    });
  }

  // 5. Prioritized Actions (up to 3) — from fixFirst and learningPath.rewrites
  const prioritizedActions: QuickRoastProjection['prioritizedActions'] = fixFirst
    .slice(0, 3)
    .map(f => ({
      title: f.title,
      action: f.reason,
    }));

  if (prioritizedActions.length < 3) {
    for (const rw of learningPath.rewrites) {
      if (prioritizedActions.length >= 3) break;
      prioritizedActions.push({
        title: `Strengthen weak bullet (${rw.score}/100)`,
        action: `${rw.weakness} Suggested rewrite: ${rw.templateRewrite}`,
      });
    }
  }

  // 6. TalentLens Readiness projection
  let overallStatus: TalentLensReadiness['overallStatus'];
  if (applicationGuidance === 'Insufficient evidence to evaluate') {
    overallStatus = 'Insufficient evidence';
  } else if (finalScore >= 80 && missingMusts.length === 0 && contradictedMusts.length === 0 && isSeniorityEligible) {
    overallStatus = 'Strong fit';
  } else if (finalScore >= 65) {
    overallStatus = 'Developing fit';
  } else if (missingMusts.length > 0 || weakMusts.length > 0 || contradictedMusts.length > 0) {
    overallStatus = 'Potential fit with evidence gaps';
  } else {
    overallStatus = 'Low current fit';
  }

  const mainRisk =
    isMandatorySeniorityGateActive && !isSeniorityEligible && seniorityMatchResult
      ? `Seniority shortfall: ${seniorityMatchResult.demonstratedMonths}m qualifying experience vs ${seniorityMatchResult.requiredMonths}m required`
      : contradictedMusts.length > 0
      ? `Contradicted evidence for mandatory skill: ${contradictedMusts[0].canonical}`
      : missingMusts.length > 0
      ? `Missing evidence for core mandatory skill: ${missingMusts[0].canonical}`
      : weakBulletsCount > 0
      ? `${weakBulletsCount} bullet point(s) hide your action or show no measured result`
      : `Minor alignment refinements for ${roleTitle}`;

  const talentLensReadiness: TalentLensReadiness = {
    overallStatus,
    bestFitRoles: [
      {
        title: roleTitle,
        fitStatus: overallStatus,
        score: finalScore,
      },
    ],
    strongestEvidence: verifiedSkills.map(s => s.canonical).slice(0, 4),
    partialCompetencies: skillResults
      .filter(s => s.status === 'weak' || s.matchResult?.status === 'PARTIALLY_SATISFIED' || s.matchResult?.status === 'RELATED_BUT_NOT_EQUIVALENT')
      .map(s => s.canonical)
      .slice(0, 4),
    missingCompetencies: [...contradictedMusts, ...missingMusts].map(m => m.canonical).slice(0, 4),
    bestFitCompanyGroups:
      finalScore >= 75
        ? ['Tier S (Elite Product)', 'Tier A (Unicorns)']
        : finalScore >= 55
        ? ['Tier B (Tech Enterprises)', 'Tier C (Consultancies)']
        : ['Early Career & Incubator Programs'],
    mainRisk,
    threeNextActions: prioritizedActions.slice(0, 3).map(a => a.action),
  };

  return {
    quickRoast: {
      finalScore,
      oneLineVerdict,
      strengths,
      gaps,
      prioritizedActions,
    },
    applicationGuidance,
    talentLensReadiness,
  };
}

/**
 * Primary deterministic execution entry point.
 */
export type AtsShadowStatus = 'SUCCEEDED' | 'FAILED' | 'NOT_EXECUTED';

export type AtsShadowDiagnostics =
  | {
      status: 'SUCCEEDED';
      evaluation: V51EvaluationResult;
      shadowComparison: ShadowModeComparison;
    }
  | {
      status: 'FAILED';
      error: string;
    }
  | {
      status: 'NOT_EXECUTED';
      reason: string;
    };

export interface AtsShadowEvaluationBundle {
  v5Response: AtsEngineResponse;
  shadow: AtsShadowDiagnostics;
}

function executeV51ShadowSafe(params: {
  jdText: string;
  resumeText: string;
  evaluationId: string;
  jdAnalysis: AtsEngineResult['jobAnalysis'];
}): AtsShadowDiagnostics {
  if (!params.jdAnalysis) {
    return {
      status: 'NOT_EXECUTED',
      reason: 'V5 jobAnalysis is unavailable for shadow comparison.',
    };
  }
  try {
    const v51EvaluationRaw = runV51Evaluation({
      jdText: params.jdText,
      resumeText: params.resumeText,
      evaluationId: params.evaluationId,
      jdSnapshotStore: getSharedV51JdSnapshotStore(),
    });
    // Keep serialized shadow output deterministic across consecutive runs (exclude mutable cache-hit flag)
    const evaluation = { ...v51EvaluationRaw, jdCacheHit: false };
    const shadowComparison = compareV5VsV51Shadow(
      params.jdAnalysis,
      evaluation.jdLedger,
      evaluation.jdValidation
    );
    return {
      status: 'SUCCEEDED',
      evaluation,
      shadowComparison,
    };
  } catch (err) {
    return {
      status: 'FAILED',
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

/**
 * Sole public entry point for opt-in V5.1 shadow execution:
 * Executes ordinary V5 once without mutating `AtsEngineResult`, and returns V5.1
 * shadow diagnostics in a separate `shadow` channel with explicit status and error isolation.
 */
export function runAtsWithShadowDiagnostics(
  resumeText: string,
  jdText: string,
  options?: AtsShadowOptions
): AtsShadowEvaluationBundle {
  const { v51ResumeText, ...v5Options } = options || {};
  const v5Response = runAtsEngine(resumeText, jdText, v5Options);
  if (!v5Response.success) {
    return {
      v5Response,
      shadow: {
        status: 'NOT_EXECUTED',
        reason: v5Response.message || 'V5 evaluation did not produce a result for shadow comparison.',
      },
    };
  }
  const shadow = executeV51ShadowSafe({
    jdText,
    resumeText: v51ResumeText ?? resumeText,
    evaluationId: v5Response.result.scanIdentity?.scanId || 'shadow_eval',
    jdAnalysis: v5Response.result.jobAnalysis,
  });
  return { v5Response, shadow };
}

export function runAtsEngine(
  resumeText: string,
  jdText: string,
  options?: AtsEngineOptions
): AtsEngineResponse {
  // Give pasted text its lines back first, so every later step reads real headings and lines.
  resumeText = repairResumeText(resumeText);
  jdText = repairJobText(jdText);

  // 1. Guard against unreadable input or raw binary
  if (isGarbageOrBinary(resumeText)) {
    return {
      success: false,
      error: 'UNREADABLE_RESUME',
      message: 'Resume contains raw binary tokens or excessive non-printable characters. Upload a clean document.',
    };
  }

  resumeText = repairBrokenLines(resumeText);
  const wordCount = countWords(resumeText);
  const minRequired = getMinWords('resume', options?.resumeSource);
  if (wordCount < minRequired) {
    return {
      success: false,
      error: 'UNREADABLE_RESUME',
      message: `Resume text has only ${wordCount} words (minimum ${minRequired} words required to evaluate).`,
    };
  }

  // Level 1 Gatekeeper: Reject non-resume text or prose lacking resume structure
  const resumeValidity = validateResumeAuthenticity(resumeText);
  if (!resumeValidity.isValid) {
    return {
      success: false,
      error: 'UNREADABLE_RESUME',
      message: resumeValidity.reason || 'Document does not contain recognized resume structure, sections, or technical credentials.',
    };
  }

  const targetTier = options?.tier || 'top_product';
  const selectedLevel = options?.level || 'auto';

  // 2. Parse Resume Sections
  const sections = splitResumeSections(resumeText);
  const expSections = sections.filter(s => s.type === 'experience');
  const projSections = sections.filter(s => s.type === 'projects');

  // 3. Extract Details & Evidence Profile
  const contactInfo = extractContactInfo(resumeText);
  const experienceEntries = parseExperienceSection(expSections, { documentId: options?.scanId, resumeText, asOfDate: options?.today || DEFAULT_ANCHOR_DATE });
  const projectEntries = parseProjectSection(projSections, { documentId: options?.scanId, resumeText });
  const structuredProfile = extractStructuredCandidateProfile(
    resumeText,
    sections,
    experienceEntries,
    projectEntries,
    contactInfo,
    { documentId: options?.scanId }
  );

  const allBullets = [
    ...experienceEntries.flatMap(e => e.bullets),
    ...projectEntries.flatMap(p => p.bullets),
  ];

  // 4. Estimate Experience Tenure & Level-Aware Seniority Mode (Stage D)
  const seniority = estimateCandidateExperience(experienceEntries, selectedLevel, options?.today);
  const seniorityMode = evaluateSenioritySignals({
    resumeText,
    sections,
    bullets: allBullets,
    candidateYears: seniority.candidateYears,
    levelOverride: selectedLevel,
  });

  // 5. Analyze Job Description & Extract Target Employer Contextually
  // Evidence source: one AI reading (checked against the text) plus the rule engine, or rules alone.
  const ai = options?.aiEvidence || null;
  const evidencePipeline: EvidencePipelineReport = ai
    ? { ...rulesOnlyReport(), mode: 'ai+rules', provider: ai.provider, model: ai.model }
    : rulesOnlyReport(options?.aiUnavailableReason);
  const confirmed = options?.confirmedRequirements;
  // Entries that stand for a row are applied to the V6 rows; the analyser only has to learn what was added.
  const fromBox = confirmed?.some((c) => c.id) || options?.confirmedInBox === true;
  const ruleJdAnalysis = analyzeJobDescription(jdText, fromBox ? confirmed!.filter((c) => !c.id) : confirmed);
  const jdAnalysis = ai ? augmentJdWithAi(ruleJdAnalysis, jdText, ai, evidencePipeline) : ruleJdAnalysis;
  const employerExtraction = extractEmployerFromJd(jdText);
  const detectedEmployer = employerExtraction.companyName;

  // Create isolated ScanIdentity
  const scanIdentity = createScanIdentity({
    candidateName: contactInfo.name,
    employerName: detectedEmployer,
    jobTitle: jdAnalysis.roleTitle,
    resumeText,
    jdText,
    engineVersion: CANONICAL_SCORING_SPEC.engineVersion,
    explicitScanId: options?.scanId,
    timestamp: (options?.today || DEFAULT_ANCHOR_DATE).toISOString(),
  });

  // 6. Validate citation ledger against source document and required skills
  const citationLedger = validateCitationLedger(
    structuredProfile,
    resumeText,
    jdAnalysis.requiredSkills,
    { scanId: options?.scanId, documentId: options?.scanId }
  );

  // 7. Context-Aware Competency Matching on resumeText & structuredProfile
  const skillResults = matchRequiredSkills(
    resumeText,
    sections,
    jdAnalysis.requiredSkills,
    {
      structuredProfile,
      citationLedger,
      seniorityLevel: selectedLevel,
      requiredYears: jdAnalysis.detectedYears,
    }
  );
  if (ai) mergeAiEvidence(skillResults, resumeText, sections, ai, evidencePipeline);

  // Attach validated citations to skillResults without leaking non-equivalent citations
  const citationById = new Map(citationLedger.citations.map(c => [c.id, c]));
  for (const sr of skillResults) {
    if (sr.validatedCitations && sr.validatedCitations.length > 0) continue;

    const matchStatus = sr.matchResult?.status;
    if (matchStatus === 'SATISFIED' || matchStatus === 'PARTIALLY_SATISFIED') {
      const fromCitationIds = (sr.matchResult?.citationIds || [])
        .map(id => citationById.get(id))
        .filter((c): c is NonNullable<typeof c> => Boolean(c));
      if (fromCitationIds.length > 0) {
        sr.validatedCitations = fromCitationIds;
        continue;
      }

      const candidateLookupIds = [
        sr.satisfiedBySkillId,
        ...(sr.matchResult?.competencyIds || []),
        sr.skillId,
      ].filter((id): id is string => Boolean(id && !id.startsWith('or_')));

      const collected: typeof citationLedger.citations = [];
      const seenCitIds = new Set<string>();
      for (const lookupId of candidateLookupIds) {
        for (const cit of (citationLedger.citationsByCompetency[lookupId] || [])) {
          if (!seenCitIds.has(cit.id)) {
            seenCitIds.add(cit.id);
            collected.push(cit);
          }
        }
      }
      sr.validatedCitations = collected;
    } else if (!sr.skillId.startsWith('or_')) {
      sr.validatedCitations = citationLedger.citationsByCompetency[sr.skillId] || [];
    } else {
      sr.validatedCitations = [];
    }
  }

  const requirementMatches = skillResults.map(sr => sr.matchResult).filter(Boolean) as import('./types').RequirementMatchResult[];

  // 7. Calibrated Seniority & Tenure Matching (Phase 07 / Phase 10.4)
  const seniorityMatchResult = evaluateSeniorityFit(
    structuredProfile,
    jdText,
    { asOfDate: options?.today || DEFAULT_ANCHOR_DATE }
  );

  // Authoritative scoped candidate & required years (eliminates split-brain seniority drift)
  const authoritativeRequiredYears = seniorityMatchResult.requiredYears;
  const authoritativeCandidateYears = seniorityMatchResult.isMandatoryGateActive
    ? seniorityMatchResult.demonstratedYears
    : seniority.professionalYears;

  // 8. Deterministic Scoring (V5 canonical 5-pillar, the only live authority)
  const engineMode: AtsScoringEngineMode = options?.scoringEngine || DEFAULT_ATS_SCORING_ENGINE;
  const scorerPayload = {
    resumeText,
    wordCount,
    skillResults,
    experience: experienceEntries,
    projects: projectEntries,
    contactInfo,
    sections,
    candidateYears: authoritativeCandidateYears,
    requiredYears: authoritativeRequiredYears,
    targetTier,
    jdText,
    jobAnalysis: jdAnalysis,
    seniorityMatchResult,
    roleFamily: options?.roleFamily as any,
  };
  // Soft skills the JD asks for (AI-read): a small capped bonus line on top of the unchanged V5 pillars.
  const softPoints = ai ? scoreSoftSkills(evidencePipeline) : 0;
  if (softPoints > 0) {
    (scorerPayload as { bonuses?: unknown[] }).bonuses = [
      {
        id: 'soft_skills_jd',
        label: 'Soft skills the JD asks for',
        points: softPoints,
        reason: `${evidencePipeline.softSkills.filter((x) => x.status === 'demonstrated').length} of ${evidencePipeline.softSkills.length} soft skills this JD names are shown in your own lines (AI-read, capped at +2).`,
        cause: 'soft_skills_jd',
      },
    ];
  }
  const scoring = computeAtsScore(scorerPayload);

  const learningPath = generateLearningPath({
    skillResults,
    roleTitle: jdAnalysis.roleTitle,
    targetTier,
    projects: projectEntries.map(p => ({ title: p.title, techStack: p.techStack })),
    bullets: allBullets,
  });

  const rankedFixes = rankFixes({
    wordCount,
    skillResults,
    experience: experienceEntries,
    projects: projectEntries,
    contactInfo,
    sections,
    candidateYears: authoritativeCandidateYears,
    requiredYears: authoritativeRequiredYears,
    targetTier,
    baseScore: scoring.score,
    seniorityMatchResult,
  });

  const fixFirstItems: FixFirstItem[] = rankedFixes.slice(0, 3).map((rf) => {
    const matchedSkill = skillResults.find((s) => s.skillId === rf.skillId);
    const isPreferred = matchedSkill?.required === 'nice';
    return {
      title: rf.gapClass === 'wording' ? `Align Evidence for ${rf.skillName}` : `Add Verifiable Evidence for ${rf.skillName}`,
      reason: rf.gapClass === 'wording'
        ? `Skill "${rf.skillName}" is mentioned but lacks depth or metric evidence.`
        : isPreferred
          ? `Preferred requirement: ${rf.skillName}. Add a concrete project or work experience bullet if applicable.`
          : `Missing requirement: ${rf.skillName}. Add a concrete project or work experience bullet.`,
      expectedScoreGain: rf.gain,
      // A skill that is present but thinly evidenced is not "missing".
      type: rf.gapClass === 'wording' ? 'weak_evidence' : isPreferred ? 'missing_preferred' : 'missing_must_have',
      skillId: rf.skillId,
    };
  });

  const unifiedTrace = scoring.trace;
  if (options?.roleFamily) {
    unifiedTrace.context.roleFamily = options.roleFamily as any;
  }

  const scoringForReportState = {
    score: scoring.score,
    band: scoring.band,
    headline: scoring.headline,
    subscores: scoring.subscores,
    activeWeights: scoring.activeWeights,
    penalties: scoring.penalties,
    rawSubtotal: scoring.rawSubtotal,
    totalBonuses: scoring.totalBonuses,
    totalDeductions: scoring.totalDeductions,
    preClampScore: scoring.preClampScore,
    wasClamped: scoring.wasClamped,
    trace: unifiedTrace,
  };

  const reportState = buildReportState({
    rawText: resumeText,
    wordCount,
    sections,
    contactInfo,
    requiredSkills: jdAnalysis.requiredSkills,
    skillResults,
    scoring: scoringForReportState,
    fixes: fixFirstItems.map((f, i) => ({
      id: `fix-${f.skillId || i}`,
      title: f.title,
      reason: f.reason,
      gain: f.expectedScoreGain,
      type: f.type,
      skillId: f.skillId,
    })),
    bullets: allBullets,
    learningPathItems: learningPath.items,
    rewrites: learningPath.rewrites,
    seniority,
    seniorityMode,
    detectedYears: jdAnalysis.detectedYears,
    targetTier,
    roleTitle: jdAnalysis.roleTitle,
    parseQuality: scoring.parseQuality,
    roleFamily: options?.roleFamily,
    preset: options?.preset || targetTier,
    region: options?.region,
    language: options?.language,
    scanId: options?.scanId,
    parentScanId: options?.parentScanId,
  });

  // The weak-bullet item quotes the number of bullets that actually got a rewrite, so the
  // headline count and the rewrite list always agree.
  const rewriteCount = learningPath.rewrites.length;
  const effectiveFixFirst = (fixFirstItems.length > 0 ? fixFirstItems : scoring.fixFirst)
    .filter((f) => f.type !== 'weak_bullet' || rewriteCount > 0)
    .map((f) =>
      f.type === 'weak_bullet'
        ? { ...f, reason: `${rewriteCount} bullet(s) hide your own action or show no measured result.` }
        : f,
    );
  const finalScore = unifiedTrace.composite ?? scoring.score;

  const { jdState, domainCapability, contradictionDetected } = classifyJdStateAndDomain(
    jdText,
    jdAnalysis,
    authoritativeRequiredYears
  );

  const { quickRoast, applicationGuidance, talentLensReadiness } = buildPresentationProjections({
    finalScore,
    band: scoring.band,
    roleTitle: jdAnalysis.roleTitle,
    mustHavesMet: scoring.mustHavesMet,
    mustHavesMetRatio: scoring.mustHavesMetRatio,
    parseQuality: scoring.parseQuality,
    bulletsCount: allBullets.length,
    weakBulletsCount: learningPath.rewrites.length,
    skillResults,
    metricEvidences: scoring.metricEvidences,
    seniorityMatchResult,
    fixFirst: effectiveFixFirst,
    learningPath,
    jdState,
    domainCapability,
  });

  const claimIntegrity = analyzeClaimIntegrity({
    sections,
    employment: structuredProfile.employment || [],
    professionalMonths: seniorityMatchResult.tenureBreakdown?.totalProfessionalMonths ?? 0,
    totalWorkMonths: seniorityMatchResult.tenureBreakdown?.totalWorkMonths ?? 0,
    evidenceRecords: structuredProfile.allEvidenceRecords || [],
  });

  // V6 report: the only scoring authority for new scans (counts, Fit score, grade, quality).
  const v6 = buildRoasterReportV6({
    resumeText,
    jdText,
    jd: jdAnalysis,
    skillResults,
    sections,
    bullets: allBullets,
    learning: learningPath,
    audit: { contactInfo, missingStandardSections: scoring.missingStandardSections, wordCount, metricsRatio: scoring.metricsRatio },
    parseQuality: scoring.parseQuality,
    isFresher: authoritativeCandidateYears <= 1,
    candidateYears: authoritativeCandidateYears,
    requiredYears: authoritativeRequiredYears,
    usedAi: Boolean(ai),
    today: options?.today,
    answers: options?.useAnswers,
    aiExtraction: ai?.extraction ?? null,
    confirmed: fromBox ? confirmed : undefined,
    evidenceGuidance: applicationGuidance,
    domainTier: domainCapability?.tier,
  });

  const result: AtsEngineResult = {
    score: finalScore,
    band: scoring.band,
    confidence: scoring.confidence,
    confidenceReason: scoring.confidenceReason,
    confidenceFactors: scoring.confidenceFactors,
    headline: scoring.headline,
    candidateName: scanIdentity.candidateName,
    employerName: scanIdentity.employerName,
    targetRoleTitle: jdAnalysis.roleTitle,
    jobAnalysis: jdAnalysis,
    jdState,
    domainCapability,
    contradictionDetected,
    scanIdentity,
    evidenceRecords: structuredProfile.allEvidenceRecords,
    claimIntegrity,
    structuredProfile,
    citationLedger,
    requirementMatches,
    oneParagraphSummary: `Evaluation against target ${jdAnalysis.roleTitle} role: Candidate achieves a ${finalScore}% fit score in the ${scoring.band} band with ${scoring.mustHavesMet} must-have competencies verified. ${seniorityMode.explanation}`,
    subscores: scoring.subscores,
    activeWeights: scoring.activeWeights,
    penalties: scoring.penalties,
    skillResults,
    mustHavesMet: scoring.mustHavesMet,
    mustHavesMetRatio: scoring.mustHavesMetRatio,
    missingKeywordsCount: scoring.missingKeywordsCount,
    bestFitTier: targetTier === 'auto' ? 'Top Product' : targetTier.replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase()),
    seniorityFit: {
      candidateYears: authoritativeCandidateYears,
      requiredYears: authoritativeRequiredYears,
      level: selectedLevel !== 'auto' ? selectedLevel : (jdAnalysis.detectedLevel || seniorityMode.detectedLevel),
      fitExplanation: seniorityMatchResult.explanation || seniorityMode.explanation,
      shortfallMonths: seniorityMatchResult.shortfallMonths,
      surplusMonths: seniorityMatchResult.surplusMonths,
      status: seniorityMatchResult.status,
    },
    seniorityMatchResult,
    seniorityMode,
    parseQuality: scoring.parseQuality,
    fixFirst: effectiveFixFirst,
    reportState,
    quickRoast,
    applicationGuidance,
    talentLensReadiness: readinessFromV6(talentLensReadiness, v6),
    audit: {
      wordCount,
      experienceEntriesCount: experienceEntries.length,
      projectsCount: projectEntries.length,
      bulletsCount: allBullets.length,
      skillsParsedCount: skillResults.filter(s => s.found).length,
      contactInfo,
      sectionsFound: sections.map(s => s.type),
      missingStandardSections: scoring.missingStandardSections,
      weakBulletsCount: v6.learning.rewrites.length,
      metricsRatio: scoring.metricsRatio,
      stuffedSkills: scoring.stuffedSkills.map((s: any) => typeof s === 'string' ? s : s.canonical || s.skillId),
    },
    // V6 orders the plan by the post's own groups (Required first); content is unchanged.
    learningPath: v6.learning,
    v6,
    // Single authoritative 5-pillar ScoreTrace: zero dual-engine execution or composite overwrites.
    trace: unifiedTrace,
    bandDetails: unifiedTrace.band,
    specVersion: unifiedTrace.specVersion,
    engineVersion: unifiedTrace.engineVersion,
    specFingerprint: unifiedTrace.specFingerprint,
    metricEvidences: scoring.metricEvidences,
    impactTrace: scoring.impactTrace,
    // Present whenever the caller took part in the AI pipeline (used it, or says why it could not).
    ...(ai || options?.aiUnavailableReason ? { evidencePipeline } : {}),
  };

  return {
    success: true,
    result,
  };
}
