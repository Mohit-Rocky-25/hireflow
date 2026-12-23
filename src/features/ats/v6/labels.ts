// ============================================================
// ATS Resume Roaster V6 — words shown to the candidate
// One place for every label, so the screens and the downloads say the same thing.
// ============================================================

import type { EligibilityKind, EvidenceLevel, Grade, RoasterReportV6, ScoredTag, RequirementRow } from './types';
import { V6_PARAMS } from './params';

export const LEVEL_LABEL: Record<EvidenceLevel, string> = {
  work: 'Used at work',
  project: 'Used in a project',
  listed: 'Only listed',
  missing: 'Missing',
  contradicted: 'Says not used',
};

/** A row's level in words. Work described without the skill's name earns part credit, and says so. */
export function levelText(row: Pick<RequirementRow, 'level' | 'otherWords'>): string {
  return row.otherWords ? 'Shown in other words' : LEVEL_LABEL[row.level];
}

export const LEVEL_HINT: Record<EvidenceLevel, string> = {
  work: 'A job or internship bullet shows you using it.',
  project: 'A project bullet shows you using it.',
  listed: 'Named in your skills or summary, but no bullet shows you using it.',
  missing: 'Not found anywhere in your resume.',
  contradicted: 'Your resume says you are still learning it or have not used it.',
};

export const TAG_LABEL: Record<ScoredTag, string> = {
  required: 'Required',
  preferred: 'Preferred',
  duties: 'Duties',
};

export const TAG_HINT: Record<ScoredTag, string> = {
  required: 'What the post says you must have.',
  preferred: 'Nice to have, plus, bonus.',
  duties: 'What you will do in the job.',
};

export const GRADE_TEXT: Record<Grade, string> = {
  A: 'Strong fit for this post',
  B: 'Good fit with gaps',
  C: 'Partial fit',
  D: 'Weak fit',
};

export const ELIGIBILITY_LABEL: Record<EligibilityKind, string> = {
  years: 'Experience',
  degree: 'Degree',
  branch: 'Branch',
  cgpa: 'CGPA / marks',
  backlogs: 'Backlogs',
  batch: 'Batch',
  location: 'Location',
  work_auth: 'Work authorisation',
};

export const ELIGIBILITY_STATUS_LABEL = { pass: 'Meets', check: 'Check', fail: 'Does not meet' } as const;

export const LEVEL_ORDER: EvidenceLevel[] = ['work', 'project', 'listed', 'missing', 'contradicted'];
export const TAG_ORDER: ScoredTag[] = ['required', 'preferred', 'duties'];

export const FIT_SCORE_NAME = 'Fit score';
export const QUALITY_SCORE_NAME = 'Resume quality score';

export const NOT_SCORED = 'Not scored';

/** True when the Fit score must not be shown (too little the engine can read, or a job type it does not model). */
export function fitWithheld(report: { fit: { withheld?: boolean } } | null | undefined): boolean {
  return Boolean(report?.fit?.withheld);
}

export function gradeLabel(report: Pick<RoasterReportV6, 'fit'>): string {
  if (fitWithheld(report)) return 'Not scored for this post';
  return report.fit.notEligible ? 'Not eligible as stated' : GRADE_TEXT[report.fit.grade];
}

/** "61 / 100 · Grade B", or "Not scored" when the score is withheld. */
export function fitScoreText(report: Pick<RoasterReportV6, 'fit'>): string {
  return fitWithheld(report) ? NOT_SCORED : `${report.fit.value} / 100 · Grade ${report.fit.grade}`;
}

/** "58–63" or "61" when the range is a single value. */
export function rangeText(r: { value: number; low: number; high: number }): string {
  return r.low === r.high ? `${r.value}` : `${r.low}–${r.high}`;
}

export function provisionalText(report: Pick<RoasterReportV6, 'calibrated' | 'modelVersion'>): string | null {
  return report.calibrated ? null : `Provisional (model ${report.modelVersion})`;
}

/** Plain explanation of how the Fit score is worked out, with the live parameter values. */
export function fitMethodLines(): string[] {
  const p = V6_PARAMS;
  const pct = (n: number) => `${Math.round(n * 100)}%`;
  return [
    'Each skill the job post asks for gets one evidence level, read from your resume and backed by a quoted line.',
    `Credit per level: used at work 1, used in a project ${p.thetaProjectThin} to ${p.thetaProjectDeep} depending on how much real work the project shows, only listed ${p.thetaListed}, missing or "not used" 0.`,
    `Fit score = weighted average credit: Required ${pct(1 - p.wPreferred - p.wDuties)}, Preferred ${pct(p.wPreferred)}, Duties ${pct(p.wDuties)}. A group the post does not have is left out.`,
    `Grade: A from ${p.cutA}, B from ${p.cutB}, C from ${p.cutC}, otherwise D. Failing a stated eligibility condition makes it D.`,
    'The range shows the score if every row marked "unsure" were one level lower or higher.',
    'Resume quality score is separate: the average of checks on contact details, headings, layout, length, bullets and projects. It never changes the Fit score.',
  ];
}

/** What to do about a quality check that is not passing, and how to label its example lines. */
export const QUALITY_FIX: Record<import('./types').QualityCheck['id'], { action: string; examplesLabel: string }> = {
  contact: { action: 'Put your email and phone number in the header, as plain text.', examplesLabel: 'Missing' },
  sections: { action: 'Use standard headings an ATS recognises: Education, Experience, Projects, Skills.', examplesLabel: 'Missing' },
  extractable: { action: 'Write experience as one bullet per line so it can be read line by line.', examplesLabel: 'Example' },
  layout: { action: 'Use one column, no tables or text boxes, and export a text-based PDF.', examplesLabel: 'Example' },
  length: { action: 'Trim or expand to the suggested length; cut lines that do not support this job.', examplesLabel: 'Example' },
  action_verbs: { action: 'Start each of these with what you did: Built, Designed, Reduced, Led.', examplesLabel: 'Starts weakly' },
  measured_results: { action: 'Give a number you measured, and say what it was before and how you checked it. A percentage on its own earns nothing; skip it if you did not measure one.', examplesLabel: 'No shown result yet' },
  project_substance: { action: 'For each project say what the problem was, what you did yourself, how you checked it and what still does not work.', examplesLabel: 'Says the least' },
  skills_used: { action: 'Move these skills into a work or project bullet that shows where you used them.', examplesLabel: 'Only in your skills list' },
  boilerplate: { action: 'Delete these blocks; recruiters skip them and they push your projects down the page.', examplesLabel: 'Blocks to cut' },
};
