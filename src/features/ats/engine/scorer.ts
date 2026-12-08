// ============================================================
// ATS Resume Roaster — Canonical 5-Pillar Scorer (v5)
// Uses pillarAdapter -> runScoringEngine(CANONICAL_SCORING_SPEC, { tool: 'roaster' })
// ============================================================

import { joinWrappedLines } from './textReflow';
import scoringConfigData from '../knowledge/scoring-config.json';
import { CANONICAL_SCORING_SPEC } from '../../../scoring/spec/canonicalSpec';
import { runScoringEngine } from '../../../scoring/core/traceBuilder';
import { computeSpecFingerprint } from '../../../scoring/core/fingerprint';
import type { ScoreTrace, ScoreAdjustment } from '../../../scoring/core/types';
import type { RoleFamily } from '../../../scoring/spec/types';
import {
  SkillResult,
  ExperienceEntry,
  ProjectEntry,
  ContactInfo,
  ParsedSection,
  Subscores,
  PenaltyItem,
  FixFirstItem,
  TargetTierId,
  JdAnalysis,
} from './types';
import { getVerdictBand } from './reportState';
import { buildPillarInputsFromRoaster } from './pillarAdapter';
import { bulletHidesAction } from './bulletRewriter';
import { isTrainingRole } from './trainingRoleUtils';
import type { SeniorityMatchResult } from './seniorityMatcher';
import { getAtsConfigs } from '../../../lib/config/atsConfig';

export const ATS_PILLAR_ENGINE_ID = 'ats-pillar-v5';
export const ATS_SPEC_VERSION = CANONICAL_SCORING_SPEC.specVersion;
export const ATS_ENGINE_VERSION = CANONICAL_SCORING_SPEC.engineVersion;
export const ATS_SPEC_FINGERPRINT = computeSpecFingerprint(CANONICAL_SCORING_SPEC);

export interface ScorerInput {
  resumeText?: string;
  wordCount: number;
  skillResults: SkillResult[];
  experience: ExperienceEntry[];
  projects: ProjectEntry[];
  contactInfo: ContactInfo;
  sections: ParsedSection[];
  candidateYears: number;
  requiredYears?: number;
  targetTier: TargetTierId;
  jdText?: string;
  jobAnalysis?: JdAnalysis;
  seniorityMatchResult?: SeniorityMatchResult;
  roleFamily?: RoleFamily;
  bonuses?: Array<{
    id: string;
    label: string;
    points: number;
    reason: string;
    cause?: string;
  }>;
}

function crossesBandBoundary(low: number, high: number): boolean {
  const thresholds = getAtsConfigs().formatRules.scoringThresholds;
  const boundaries = [thresholds.needsWork, thresholds.competitive, thresholds.strong];
  return boundaries.some((b) => low < b && high >= b);
}

const SKILL_LIST_STOPWORDS = new Set(['and', 'the', 'for', 'with', 'basic', 'common', 'using', 'via', 'from']);

/** Crude word stem so "escalation"/"escalated", "logs"/"log", "reviewed"/"review" compare equal. */
function skillWordStem(w: string): string {
  const base = w.replace(/(?:ations?|ions?|ings?|ed|es|s)$/, '');
  return (base.length >= 4 ? base : w).slice(0, 5);
}

export function computeAtsScore(input: ScorerInput) {
  const {
    wordCount,
    skillResults,
    experience,
    projects,
    sections,
    seniorityMatchResult,
  } = input;

  const spec = CANONICAL_SCORING_SPEC;
  const penaltiesConfig = scoringConfigData.penalties;
  const wordCountLimits = scoringConfigData.wordCountLimits;

  const adapted = buildPillarInputsFromRoaster(input);
  const coreTrace = runScoringEngine(adapted.context, adapted.resumeData, {
    tool: 'roaster',
    spec,
    specFingerprint: ATS_SPEC_FINGERPRINT,
  });

  // Extract 5-pillar subscores and activeWeights (effective weights summing to 100 for applicable pillars)
  const subscores: Subscores = {
    requirement_coverage: 0,
    evidence_quality: 0,
    project_readiness: 0,
    parser_friendliness: 0,
    experience_fit: 0,
  };
  const activeWeights: Record<string, number> = {};

  for (const p of coreTrace.pillars) {
    const val = Math.round(p.contribution * 10) / 10;
    (subscores as Record<string, number>)[p.id] = val;
    activeWeights[p.id] = p.applicable ? Math.round(p.effectiveWeight * 1000) / 10 : 0;
  }

  const rawSubtotal = Math.round(
    Object.values(subscores).reduce((acc, v) => acc + (v || 0), 0) * 10
  ) / 10;

  // Penalties Ledger (D7: ONLY missing contact and extreme keyword stuffing; NO missing-section or word-count penalties)
  const appliedPenalties: PenaltyItem[] = [];

  if (!adapted.hasContactInfo) {
    appliedPenalties.push({
      id: 'no_contact',
      label: 'Missing Contact Info',
      points: penaltiesConfig.noContactInfo,
      reason: 'Missing email, phone, or LinkedIn URL in resume header.',
      owner: 'penalties',
      cause: 'missing_contact_info',
    });
  }

  // Extreme keyword stuffing check (D7: extreme pattern only; never penalize normal skills lists)
  const skillsSection = sections.find((s) => s.type === 'skills');
  // Count the skills the candidate actually listed: re-join wrapped lines ("incident escalation, case" +
  // "documentation") and drop qualifiers ("Microsoft Sentinel (hands-on)" is the skill "Microsoft Sentinel").
  const resumeSkillsList = skillsSection
    ? joinWrappedLines(skillsSection.content)
        .split('\n')
        .map((line) => line.trim().replace(/^[-*•\s]+/, '').replace(/^[a-z][a-z\s&/+.-]{1,30}:\s*/i, ''))
        .join('\n')
        .replace(/\s*\([^)]*\)/g, '')
        .split(/[,;\n|/]+/)
        .map((s) =>
          s
            .trim()
            .replace(/^[-*•\s]+/, '')
            .replace(/^(?:and|or)\s+/i, '')
            .trim()
        )
        .filter(
          (s) =>
            s.length > 0 &&
            !/^(skills|technical skills|proficiencies|tools|languages|frameworks|databases|cloud|core concepts|systems & cloud|databases & storage):?$/i.test(
              s
            )
        )
    : [];
  const expBullets = experience
    .filter((e) => !isTrainingRole({ title: e.title, company: e.company }))
    .flatMap((e) => e.bullets);
  const allBullets = [...expBullets, ...projects.flatMap((p) => p.bullets)];
  const bulletTextLower = allBullets.map((b) => b.rawText.toLowerCase()).join(' ');
  // A listed skill is evidenced when the bullets use it, even in other word forms: "incident escalation"
  // is shown by "escalated ... incident", "Windows event logs" by "Windows ... event ... logs".
  const bulletStems = new Set(
    bulletTextLower.split(/[^a-z0-9+#]+/).filter((w) => w.length >= 2).map(skillWordStem)
  );
  const evidencedSkillTokens = resumeSkillsList.filter((sk) => {
    const low = sk.toLowerCase();
    if (low.length <= 2) {
      const escaped = low.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      return new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`, 'i').test(bulletTextLower);
    }
    if (bulletTextLower.includes(low)) return true;
    const words = low.split(/[^a-z0-9+#]+/).filter((w) => w.length >= 3 && !SKILL_LIST_STOPWORDS.has(w));
    return words.length >= 2 && words.every((w) => bulletStems.has(skillWordStem(w)));
  }).length;
  const listedSkillsCount = resumeSkillsList.length;
  const listedOnlyCount = listedSkillsCount - evidencedSkillTokens;
  const isExtremeStuffing = adapted.isCandidateFresher
    ? listedOnlyCount / Math.max(1, listedSkillsCount) > 0.85 && listedSkillsCount >= 25
    : listedOnlyCount / Math.max(1, listedSkillsCount) > 0.70 && listedSkillsCount >= 20;

  const stuffedSkills = adapted.dedupedSkills.filter((s) => s.status === 'weak');
  if (isExtremeStuffing) {
    appliedPenalties.push({
      id: 'keyword_stuffing',
      label: 'Extreme Keyword Stuffing',
      points: penaltiesConfig.keywordStuffingMax,
      reason: `${listedOnlyCount} of ${listedSkillsCount} listed skills lack supporting bullet evidence (${evidencedSkillTokens} evidenced).`,
      owner: 'penalties',
      cause: 'extreme_keyword_stuffing',
    });
  }

  const appliedBonuses = input.bonuses || [];
  const totalBonuses = Math.round(
    appliedBonuses.reduce((acc, b) => acc + Math.abs(b.points), 0) * 10
  ) / 10;
  const totalDeductions = Math.round(
    appliedPenalties.reduce((acc, p) => acc + Math.abs(p.points), 0) * 10
  ) / 10;

  const preClampScore = Math.round((rawSubtotal + totalBonuses - totalDeductions) * 10) / 10;
  let finalScore = Math.max(0, Math.min(100, Math.round(preClampScore)));

  if (adapted.zeroMatchOverride) {
    finalScore = 0;
  }
  const wasClamped = adapted.zeroMatchOverride || Math.round(preClampScore) !== finalScore;
  const band = getVerdictBand(finalScore);

  // Parse quality & D9 score range
  const parseQuality: 'High' | 'Medium' | 'Low' =
    adapted.parseFlags.length >= 2 || adapted.missingStandardSections.length >= 2
      ? 'Low'
      : adapted.parseFlags.length === 1 || adapted.missingStandardSections.length === 1
        ? 'Medium'
        : 'High';

  const rangeCfg = spec.roasterParameters.scoreRange;
  const baseSpread =
    parseQuality === 'Low'
      ? rangeCfg.baseByParseQuality.poor
      : parseQuality === 'Medium'
        ? rangeCfg.baseByParseQuality.medium
        : rangeCfg.baseByParseQuality.high;
  const inferredTenPctSteps = Math.floor((adapted.inferredOrAmbiguousRatio * 100) / 10);
  const extraSpread = Math.min(
    rangeCfg.maxAdd,
    inferredTenPctSteps * rangeCfg.addPerTenPercentInferredOrAmbiguous
  );
  const spread = baseSpread + extraSpread;
  const bandLow = Math.max(0, finalScore - spread);
  const bandHigh = Math.min(100, finalScore + spread);
  const borderline = crossesBandBoundary(bandLow, bandHigh);

  const confidence: 'High' | 'Medium' | 'Low' =
    parseQuality === 'High' && spread <= 3
      ? 'High'
      : parseQuality === 'Low' || spread >= 7
        ? 'Low'
        : 'Medium';

  const confidenceFactors: string[] = [];
  if (parseQuality !== 'High') {
    confidenceFactors.push(`Parse quality: ${parseQuality}`);
  }
  if (extraSpread > 0) {
    confidenceFactors.push(
      `${Math.round(adapted.inferredOrAmbiguousRatio * 100)}% of requirements resolved via inference/ambiguity`
    );
  }
  if (adapted.resumeData.resolvedEvidence?.tenure.overqualified) {
    confidenceFactors.push('Overqualification advisory: tenure exceeds requirement by 3+ years (no deduction)');
  }
  if (wordCount < wordCountLimits.minRecommended || wordCount > wordCountLimits.maxRecommended) {
    confidenceFactors.push(
      `Word count (${wordCount}) outside recommended ${wordCountLimits.minRecommended}-${wordCountLimits.maxRecommended} advisory range (no deduction)`
    );
  }
  const confidenceReason =
    confidenceFactors.length > 0
      ? confidenceFactors.join('; ')
      : 'Clean linear parse and direct skill evidence.';

  // Must-haves summary: one predicate everywhere (report state, quick summary, headline). Only verified
  // evidence counts as met; inferred and skills-list-only must-haves are shown, but not counted as met.
  const mustSkills = skillResults.filter((s) => s.required === 'must');
  const mustMetCount = mustSkills.filter((s) => s.status === 'verified').length;
  const mustTotalCount = mustSkills.length;
  const mustMetRatio = mustTotalCount > 0 ? mustMetCount / mustTotalCount : 1;
  const mustHavesMetStr = `${mustMetCount}/${mustTotalCount}`;

  // Headline
  let headline = `${finalScore}% ATS Fit (${band})`;
  if (adapted.zeroMatchOverride) {
    headline = `0% ATS Fit — No evidenced skills or bullets detected`;
  } else if (mustTotalCount > 0) {
    if (mustMetRatio >= 0.75) {
      // Scoped to must-haves only, so it never reads as an overall verdict that contradicts the band.
      headline = `Must-haves covered (${mustHavesMetStr} evidenced) · overall ${band}`;
    } else if (mustMetRatio >= 0.45) {
      headline = `Must-haves partly covered (${mustHavesMetStr} evidenced) · overall ${band}`;
    } else {
      headline = `Low must-have coverage (${mustHavesMetStr} evidenced) · overall ${band}`;
    }
  }

  // Weak bullets & metrics ratio (wording-only weak bullets, quantified bullet ratio)
  const weakBullets = allBullets.filter((b) => bulletHidesAction(b.rawText));
  const metricsRatio = adapted.allImpactEval.quantifiedBulletRatio ?? 0;

  // FixFirst items
  const fixFirst: FixFirstItem[] = [];
  const mustSkillsAll = adapted.dedupedSkills.filter((s) => s.required === 'must');
  const verifiedMustCount = mustSkillsAll.filter((s) => s.status === 'verified').length;
  const inferredMustCount = mustSkillsAll.filter((s) => s.status === 'inferred').length;
  const weightedMustEvidenced =
    verifiedMustCount + inferredMustCount * spec.roasterParameters.inferenceCredit;
  const lowMustThreshold = spec.roasterParameters.lowMandatoryCoverageThreshold ?? 0.5;
  const isLowMandatoryCoverage =
    mustSkillsAll.length > 0 && weightedMustEvidenced / mustSkillsAll.length < lowMustThreshold;

  const missingMust = adapted.dedupedSkills.filter(
    (s) => s.required === 'must' && s.status === 'missing'
  );
  for (const m of missingMust.slice(0, 2)) {
    fixFirst.push({
      title: `Add Verifiable Evidence for ${m.canonical}`,
      reason: `Missing mandatory requirement: ${m.canonical}.`,
      expectedScoreGain: 8,
      type: 'missing_must_have',
      skillId: m.skillId,
    });
  }
  const tenureInfo = adapted.resumeData.resolvedEvidence?.tenure;
  const shortfallMonths = tenureInfo?.shortfallMonths ?? 0;
  if (shortfallMonths > 0 && fixFirst.length < 3) {
    const demoM = tenureInfo?.demonstratedMonths ?? 0;
    const reqM = tenureInfo?.requiredMonths ?? 0;
    fixFirst.push({
      title: `Experience Shortfall (${demoM}/${reqM} months)`,
      reason: 'Only non-internship professional experience counts toward stated years unless the JD explicitly says total or including internships.',
      expectedScoreGain: 4,
      type: 'experience_gap',
    });
  }
  if (isLowMandatoryCoverage && fixFirst.length < 3) {
    fixFirst.push({
      title: `Low mandatory coverage: ${Math.round(weightedMustEvidenced * 10) / 10} of ${mustSkillsAll.length} required skills evidenced`,
      reason: 'Mandatory requirement coverage is below the 50% threshold.',
      expectedScoreGain: 0,
      type: 'low_mandatory_coverage',
    });
  }
  if (weakBullets.length > 0 && fixFirst.length < 3) {
    fixFirst.push({
      title: 'Strengthen Weak Bullet Wording',
      reason: `${weakBullets.length} bullet(s) use passive phrasing or lack a strong action verb.`,
      expectedScoreGain: 5,
      type: 'weak_bullet',
    });
  }

  // Eligibility gate
  const requiredYrs = adapted.resumeData.resolvedEvidence?.tenure.requiredYears ?? 0;
  const demonstratedYrs = adapted.resumeData.resolvedEvidence?.tenure.demonstratedYears ?? 0;
  const isMandatoryGateActive =
    seniorityMatchResult !== undefined
      ? seniorityMatchResult.isMandatoryGateActive
      : requiredYrs >= 1;
  const isShortfall = isMandatoryGateActive && demonstratedYrs < requiredYrs;
  const eligibility = {
    status: isShortfall ? ('AT_RISK' as const) : ('ELIGIBLE' as const),
    reason: isShortfall
      ? `Requires ${requiredYrs}+ years; resume shows ${demonstratedYrs.toFixed(1)} years.`
      : 'Meets stated experience threshold.',
    candidateYears: demonstratedYrs,
    requiredYears: requiredYrs,
  };

  // Assemble Trace (preserving D8 overqualified, D9 scoreRange + borderline)
  const adjustments: ScoreAdjustment[] = [
    ...appliedBonuses.map((b) => ({
      id: b.id,
      label: b.label,
      delta: Math.abs(b.points),
      rationale: b.reason,
      owner: 'bonuses',
      cause: b.cause || b.id,
    })),
    ...appliedPenalties.map((p) => ({
      id: p.id,
      label: p.label,
      delta: p.points,
      rationale: p.reason,
      owner: p.owner || 'penalties',
      cause: p.cause || p.id,
    })),
  ];

  const overqualified = Boolean(adapted.resumeData.resolvedEvidence?.tenure.overqualified);
  const warnings = [...coreTrace.warnings];
  if (adapted.zeroMatchOverride) {
    warnings.push('Zero-match override triggered: 0 evidenced skills and 0 bullets.');
  }
  if (isLowMandatoryCoverage) {
    warnings.push(
      `Low mandatory coverage: ${Math.round(weightedMustEvidenced * 10) / 10} of ${mustSkillsAll.length} required skills evidenced`
    );
  }
  const advisories = [...coreTrace.advisories];
  if (tenureInfo?.requirementSource === 'implied_by_title') {
    advisories.push('implied by title; no years stated');
  }
  if (overqualified) {
    advisories.push(
      `Overqualification advisory: candidate tenure (${demonstratedYrs.toFixed(1)}y) exceeds requirement (${requiredYrs}y) by ${spec.roasterParameters.overqualificationSurplusYears}+ years (no deduction).`
    );
  }
  if (wordCount < wordCountLimits.minRecommended || wordCount > wordCountLimits.maxRecommended) {
    advisories.push(
      `Word count (${wordCount}) is outside the recommended ${wordCountLimits.minRecommended}-${wordCountLimits.maxRecommended} range (advisory only; no deduction).`
    );
  }
  if (borderline) {
    advisories.push(
      `Borderline score range [${bandLow}, ${bandHigh}] crosses a verdict band boundary.`
    );
  }

  const trace: ScoreTrace = {
    ...coreTrace,
    pillars: coreTrace.pillars.map((p) => ({
      ...p,
      contribution: Math.round(p.contribution * 10) / 10,
    })),
    specVersion: spec.specVersion,
    engineVersion: spec.engineVersion,
    specFingerprint: ATS_SPEC_FINGERPRINT,
    adjustments,
    rawSubtotal,
    totalBonuses,
    totalDeductions,
    preClampScore,
    wasClamped,
    composite: finalScore,
    compositeDisplay: finalScore,
    band: {
      low: bandLow,
      high: bandHigh,
      width: bandHigh - bandLow,
      label: confidence === 'High' ? 'Stable' : confidence === 'Medium' ? 'Moderate' : 'Sensitive',
    },
    borderline,
    overqualified,
    confidence: confidence === 'High' ? 0.9 : confidence === 'Medium' ? 0.72 : 0.45,
    warnings,
    advisories,
  };

  return {
    score: finalScore,
    rawSubtotal,
    totalBonuses,
    totalDeductions,
    preClampScore,
    wasClamped,
    band,
    borderline,
    overqualified,
    scoreRange: { low: bandLow, high: bandHigh },
    confidence,
    confidenceReason,
    confidenceFactors,
    headline,
    subscores,
    activeWeights,
    eligibility,
    penalties: appliedPenalties,
    trace,
    mustHavesMet: mustHavesMetStr,
    mustHavesMetRatio: mustMetRatio,
    missingKeywordsCount: skillResults.filter((s) => s.status === 'missing').length,
    parseQuality: parseQuality === 'Low' ? ('Poor' as const) : parseQuality,
    fixFirst,
    metricsRatio,
    weakBulletsCount: weakBullets.length,
    stuffedSkills,
    missingStandardSections: adapted.missingStandardSections,
    metricEvidences: adapted.allImpactEval.evaluatedMetrics,
    impactTrace: adapted.allImpactEval.impactTrace,
  };
}
