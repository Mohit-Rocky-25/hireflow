// ============================================================
// ATS Resume Roaster V6 — words shown to the candidate
// One place for every label, so the screens and the downloads say the same thing.
// ============================================================

import type { EligibilityKind, EvidenceLevel, Grade, RoasterReportV6, ScoredTag, RequirementRow } from './types';
import { NEAR_WORK_CREDIT } from '../../../config/experienceRules';
import { V6_PARAMS } from './params';

export const LEVEL_LABEL: Record<EvidenceLevel, string> = {
  work: 'Used at work',
  project: 'Used in a project',
  listed: 'Only listed',
  learning: 'Learning',
  missing: 'Not found',
  contradicted: 'Says not used',
};

/** A row's level in words. Work described without the skill's name earns part credit, and says so. */
const EXPERIENCE_LABEL: Partial<Record<NonNullable<RequirementRow['experience']>, string>> = {
  internship: 'Used in an internship',
  trainee: 'Used as a trainee',
  apprenticeship: 'Used as an apprentice',
  articleship: 'Used in articleship',
  clinical_training: 'Used in clinical training',
  teaching_practice: 'Used in teaching practice',
  industrial_training: 'Used in training',
  course: 'Practised in a course',
  visit: 'Seen on a visit',
};

export function levelText(row: Pick<RequirementRow, 'level' | 'otherWords' | 'experience' | 'nearWork' | 'held'>): string {
  if (row.held) return 'Certificate held';
  if (row.otherWords) return 'Shown in other words';
  const shown = row.level === 'work' || row.level === 'project';
  if (shown && row.nearWork) return 'Named, not what you did';
  return (shown && row.experience && EXPERIENCE_LABEL[row.experience]) || LEVEL_LABEL[row.level];
}

export const LEVEL_HINT: Record<EvidenceLevel, string> = {
  work: 'A job or internship bullet shows you using it.',
  project: 'A project bullet shows you using it.',
  listed: 'Named in your skills or summary, but no bullet shows you using it.',
  learning: 'Your resume says you are learning it. That earns a small part of the points.',
  missing: 'HireFlow found no line in your resume that shows it.',
  contradicted: 'Your resume says you have not used it.',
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

export const LEVEL_ORDER: EvidenceLevel[] = ['work', 'project', 'listed', 'learning', 'missing', 'contradicted'];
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

export function provisionalText(report: Pick<RoasterReportV6, 'calibrated'>): string | null {
  return report.calibrated ? null : 'Provisional score';
}

/** "names PyTorch": said beside the quote when the line counts through another skill. */
export const throughText = (r: { label: string; through?: string }) => (r.through ? `It names ${r.through}, which counts for ${r.label}.` : null);

/** Plain explanation of how the Fit score is worked out, with the live parameter values. */
export function fitMethodLines(): string[] {
  const p = V6_PARAMS;
  const pct = (n: number) => `${Math.round(n * 100)}%`;
  return [
    'Each skill the job post asks for gets one evidence level, read from your resume and backed by a quoted line.',
    `Credit per level: used at work 1, used in a project ${p.thetaProjectThin} to ${p.thetaProjectDeep} depending on how much real work the project shows, only listed ${p.thetaListed}, learning ${p.thetaLearning}, not found or "not used" 0.`,
    `For posts open to freshers, projects earn ${p.fresher.thetaProjectThin} to ${p.fresher.thetaProjectDeep} and listed skills ${p.fresher.thetaListed}, because a fresher has projects, not jobs.`,
    'A certificate the post asks for counts in full when your resume says you passed it. A course about it does not.',
    `A line that names a skill and not what you did with it ("Involved in …", "Worked on …") earns at most ${NEAR_WORK_CREDIT}. Problems solved on a practice site count as listed.`,
    `A long skills list does not raise the score by itself: ${p.listedAllowanceBase} listed skills earn full listed credit (${p.fresher.listedAllowanceBase} on fresher posts), and ${p.listedAllowancePerEvidenced} more for each skill your work or projects show. The rest earn ${p.thetaLearning}, or nothing when ${p.stuffedListMin} or more skills are listed and none is shown.`,
    'Trainee jobs, apprenticeships and articleships count like any job. Internships count fully for fresher posts and slightly less for others. Industrial training counts a little less than that, and courses, virtual internships and industrial visits count far less.',
    `Fit score = weighted average credit: Required ${pct(1 - p.wPreferred - p.wDuties)}, Preferred up to ${pct(p.wPreferred)}, Duties up to ${pct(p.wDuties)}. A group the post does not have is left out, and a nice-to-have or a duty never counts for more than a required skill.`,
    `Grade: A from ${p.cutA}, B from ${p.cutB}, C from ${p.cutC}, otherwise D. Failing a stated eligibility condition makes it D. A gap in years makes it D only when it is large and certain; otherwise it is shown beside the score.`,
    'On a computer science post a skill counts only when your resume names it, in any common spelling. The one exception: REST API work counts JSON and HTTP as listed. On other posts HireFlow asks you to confirm a line that shows a skill without naming it. The range shows the score if the less certain readings were one level lower or higher.',
    'Resume quality score is separate: a weighted average in which what your lines say counts most, then projects and skills, then headings, layout and length. Numbers help but are never required. It never changes the Fit score.',
  ];
}

/** What to do about a quality check that is not passing, and how to label its example lines. */
export const QUALITY_FIX: Record<import('./types').QualityCheck['id'], { action: string; examplesLabel: string }> = {
  contact: { action: 'Put your email and phone number in the header, as plain text.', examplesLabel: 'Missing' },
  sections: { action: 'Use standard headings an ATS recognises: Education, Experience, Projects, Skills.', examplesLabel: 'Missing' },
  extractable: { action: 'Write experience as one bullet per line so it can be read line by line.', examplesLabel: 'Example' },
  layout: { action: 'Use one column, no tables or text boxes, and export a text-based PDF.', examplesLabel: 'Example' },
  length: { action: 'Too short: add what you did, how, and what came of it. Too long: cut the lines that do not support this job.', examplesLabel: 'Example' },
  action_verbs: { action: 'Start each of these with what you did yourself: Built, Designed, Fixed, Tested, Wrote, Led.', examplesLabel: 'Hides what you did' },
  clear_bullets: { action: 'Add one thing only you know: the tool or method, the size or place, the standard or check, or what came of it. No percentage is needed.', examplesLabel: 'Says too little' },
  measured_results: { action: 'For two or three lines, add what came of it: how you checked it, who used it, what was handed over, or a number you measured. A percentage on its own earns nothing.', examplesLabel: 'No result or check yet' },
  project_substance: { action: 'For each project say what you did yourself, how, and how you checked it or what came of it. The problem behind it makes it stronger.', examplesLabel: 'Says the least' },
  skills_used: { action: 'Move these skills into a work or project bullet that shows where you used them.', examplesLabel: 'Only in your skills list' },
  boilerplate: { action: 'Delete these blocks; recruiters skip them and they push your projects down the page.', examplesLabel: 'Blocks to cut' },
  spelling: { action: 'Correct these words', examplesLabel: 'Found' },
};

/** Required items the resume shows or lists, out of all Required items. One being learned is counted beside them, not among them. */
export function requiredShown(report: RoasterReportV6): { shown: number; total: number } {
  const c = report.counts.required;
  const total = LEVEL_ORDER.reduce((n, l) => n + c[l], 0);
  return { shown: c.work + c.project + c.listed, total };
}

/** How the advice for a line that may show an unnamed skill begins (csAi.ts). */
export const MAY_SHOW = 'This line may show';

/** "Burp Suite, Nmap, Metasploit" is one row; a search takes one name. */
export const firstName = (label: string): string => label.split(', ')[0];

/** The small print under "Required shown". */
export function requiredShownNote(report: RoasterReportV6): string {
  const c = report.counts.required;
  const held = report.requirements.filter((r) => r.tag === 'required' && r.held).length;
  return `${c.work + c.project - held} in work or projects${held ? `, ${held} ${held === 1 ? 'certificate' : 'certificates'} held` : ''}${c.learning ? `, ${c.learning} more being learned` : ''}`;
}

/** The chip on each "Fix first" item. */
export const FIX_RULE_LABEL: Record<RoasterReportV6['fixFirst'][number]['rule'], string> = {
  eligibility_check: 'State it',
  name_it: 'Name it',
  use_it: 'Show it in a bullet',
  build_it: 'Build proof',
  quality: 'Resume quality',
};

/** A line of the post without its bullet mark, for quoting. */
export const quoteLine = (line: string): string => line.replace(/^[\s\-*\u2022\u25AA\u25CF\u25E6\u2013\u2014]+/, '').trim();
