// ============================================================
// ATS Resume Roaster V6 — report builder.
// Pure function over the V5 evidence result: no scoring numbers live anywhere else.
// ============================================================

import type { ApplicationGuidance, AtsEngineResult, BulletAnalysis, JdAnalysis, ParsedSection, SkillResult } from '../engine/types';
import { tagJdLines, jdCoverage, jdHasSections } from '../engine/jdTagger';
import { extractEligibility, type EligibilityCheck } from '../engine/eligibilityExtractor';
import { orderLearningByTag } from './learning';
import { V6_PARAMS, type V6Params } from './params';
import { buildRequirementRows } from './requirements';
import { countLevels, fitWithRange, gradeFor } from './score';
import { qualityChecks, qualityScore } from './quality';
import type { FixFirstItemV6, QualityCheck, RequirementRow, RoasterReportV6, ScoredTag } from './types';

export interface BuildReportInput {
  resumeText: string;
  jdText: string;
  jd: JdAnalysis;
  skillResults: SkillResult[];
  sections: ParsedSection[];
  bullets: BulletAnalysis[];
  learning: AtsEngineResult['learningPath'];
  audit: Pick<AtsEngineResult['audit'], 'contactInfo' | 'missingStandardSections' | 'wordCount' | 'metricsRatio'>;
  parseQuality: AtsEngineResult['parseQuality'];
  isFresher: boolean;
  candidateYears: number;
  requiredYears?: number;
  usedAi: boolean;
  /** The evidence layer's read-quality verdict; "Insufficient evidence to evaluate" is kept as is. */
  evidenceGuidance?: ApplicationGuidance;
  /** Experimental or unsupported domains never get "Ready to apply". */
  domainTier?: 'supported' | 'experimental' | 'unsupported' | string;
  params?: V6Params;
}

/** Application guidance from the V6 grade. Readiness needs Required items in the post and a supported domain. */
export function guidanceFromGrade(
  grade: RoasterReportV6['fit']['grade'],
  notEligible: boolean,
  hasRequired: boolean,
  evidenceGuidance?: ApplicationGuidance,
  domainTier?: string
): ApplicationGuidance {
  if (evidenceGuidance === 'Insufficient evidence to evaluate') return evidenceGuidance;
  if (notEligible) return 'Significant gaps to address';
  const capped = !hasRequired || domainTier === 'experimental';
  if (grade === 'A') return capped ? 'Apply after high-priority fixes' : 'Ready to apply';
  if (grade === 'B') return 'Apply after high-priority fixes';
  return 'Significant gaps to address';
}

const MAX_FIX_FIRST = 3;

export function orderFixFirst(rows: RequirementRow[], eligibility: EligibilityCheck[], checks: QualityCheck[]): FixFirstItemV6[] {
  const out: FixFirstItemV6[] = [];
  const add = (i: FixFirstItemV6) => {
    if (out.length < MAX_FIX_FIRST) out.push(i);
  };
  // 1. Eligibility the resume can state.
  for (const c of eligibility.filter((e) => e.status === 'check' && e.kind !== 'years' && e.kind !== 'backlogs')) {
    add({ rule: 'eligibility_check', text: c.note || `State your ${c.kind.replace('_', ' ')} clearly; the post asks for it.` });
  }
  const required = rows.filter((r) => r.tag === 'required');
  // 2. Required items the resume shows but never names (implied / transferable advice).
  for (const r of required.filter((r) => (r.level === 'missing' || r.level === 'listed') && r.advice.length > 0)) {
    add({ rule: 'name_it', text: r.advice[0].text, rowId: r.id });
  }
  // 3. Required items only listed.
  for (const r of required.filter((r) => r.level === 'listed' && r.advice.length === 0)) {
    add({ rule: 'use_it', text: r.fix ?? `Add a bullet that uses ${r.label}.`, rowId: r.id });
  }
  // 4. Missing Required items: their Project Brief.
  for (const r of required.filter((r) => (r.level === 'missing' || r.level === 'contradicted') && r.advice.length === 0)) {
    add({ rule: 'build_it', text: `${r.label} is missing. Open its Project Brief to build proof you can show.`, rowId: r.id });
  }
  // 5. The weakest quality check.
  const weakest = [...checks].filter((c) => c.score < 1).sort((a, b) => a.score - b.score)[0];
  if (weakest) add({ rule: 'quality', text: `${weakest.label}: ${weakest.detail}` });
  return out;
}

function summaryLine(rows: RequirementRow[]): string {
  const req = rows.filter((r) => r.tag === 'required');
  if (req.length === 0) return 'The post states no skill requirements HireFlow could read.';
  const shown = req.filter((r) => r.level === 'work' || r.level === 'project' || r.level === 'listed').length;
  const inWork = req.filter((r) => r.level === 'work' || r.level === 'project').length;
  const listed = req.filter((r) => r.level === 'listed').length;
  const missing = req.length - shown;
  return `Shows ${shown} of ${req.length} Required items, ${inWork} in work or projects; ${listed} only listed, ${missing} missing.`;
}

export function buildRoasterReportV6(input: BuildReportInput): RoasterReportV6 {
  const p = input.params ?? V6_PARAMS;
  const lines = tagJdLines(input.jd.specification);
  const rows = buildRequirementRows(input.skillResults, input.jd, lines, input.sections);
  const eligibility = extractEligibility({
    jdText: input.jdText,
    resumeText: input.resumeText,
    requiredYears: input.requiredYears,
    candidateYears: input.candidateYears,
  });
  const notEligible = eligibility.some((e) => e.status === 'fail');
  const fitRange = fitWithRange(rows, p) ?? { value: 0, low: 0, high: 0 };
  const checks = qualityChecks({
    contactInfo: input.audit.contactInfo,
    missingStandardSections: input.audit.missingStandardSections,
    bullets: input.bullets,
    wordCount: input.audit.wordCount,
    parseQuality: input.parseQuality,
    isFresher: input.isFresher,
    measuredRatio: input.audit.metricsRatio,
    rows,
  });
  const coverage = jdCoverage(lines);
  const unsectioned = !jdHasSections(input.jd.specification);

  const limits: string[] = [];
  if (!p.calibrated) limits.push('Provisional score: its values have not yet been checked against human screeners.');
  if (unsectioned) limits.push('The post has no section headings, so every skill in it is treated as Required.');
  if (coverage.linesRead > 0 && coverage.linesTagged / coverage.linesRead < 0.8) {
    limits.push('HireFlow understood less than 80% of the post, so the score range may be wider than shown.');
  }
  if (rows.some((r) => r.unsure)) limits.push('Rows marked "unsure" could be one level higher or lower; the range shows that.');
  if (rows.filter((r) => r.tag === 'required').length === 0) limits.push('No Required skills were found in the post.');
  limits.push('Real screening is done by people; this report shows what your resume makes easy or hard for them to see.');

  const grade = gradeFor(fitRange.value, notEligible, p);
  const hasRequired = rows.some((r) => r.tag === 'required');
  return {
    modelVersion: p.modelVersion,
    calibrated: p.calibrated,
    fit: { ...fitRange, grade, notEligible },
    guidance: guidanceFromGrade(grade, notEligible, hasRequired, input.evidenceGuidance, input.domainTier),
    quality: qualityScore(checks),
    counts: countLevels(rows),
    eligibility,
    requirements: rows,
    qualityChecks: checks,
    fixFirst: orderFixFirst(rows, eligibility, checks),
    summary: summaryLine(rows),
    learning: orderLearningByTag(input.learning, rows),
    readMode: input.usedAi ? 'rules_plus_ai' : 'rules',
    jdCoverage: coverage,
    jdUnsectioned: unsectioned,
    limits,
  };
}

export const SCORED_TAGS: ScoredTag[] = ['required', 'preferred', 'duties'];

/** TalentLens readiness for a V6 scan: status and score come from the V6 grade and Fit score. */
export function readinessFromV6(
  base: import('../engine/types').TalentLensReadiness,
  v6: RoasterReportV6
): import('../engine/types').TalentLensReadiness {
  if (base.overallStatus === 'Insufficient evidence') {
    return { ...base, bestFitRoles: base.bestFitRoles.map((r) => ({ ...r, score: v6.fit.value })) };
  }
  const byGrade = {
    A: 'Strong fit',
    B: 'Developing fit',
    C: 'Potential fit with evidence gaps',
    D: 'Low current fit',
  } as const;
  const status = byGrade[v6.fit.grade];
  const req = v6.requirements.filter((r) => r.tag === 'required');
  const shown = req.filter((r) => r.level !== 'missing' && r.level !== 'contradicted').length;
  return {
    ...base,
    overallStatus: status,
    bestFitRoles: base.bestFitRoles.map((r) => ({
      ...r,
      fitStatus: `${status} · Grade ${v6.fit.grade} · Required shown ${shown}/${req.length}`,
      score: v6.fit.value,
    })),
    missingCompetencies: v6.requirements
      .filter((r) => r.tag === 'required' && (r.level === 'missing' || r.level === 'contradicted'))
      .map((r) => r.label)
      .slice(0, 4),
    threeNextActions: v6.fixFirst.map((f) => f.text).slice(0, 3),
  };
}
