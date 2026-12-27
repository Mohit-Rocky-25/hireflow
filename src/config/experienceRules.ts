// What each kind of experience is worth, and how a post's "years of experience" is read (owner decision, 24 Dec 2026).
// The job post always wins: "excluding training", "freshers can apply" and "internships count" override these.

export type ExperienceType =
  | 'job'
  | 'trainee'
  | 'apprenticeship'
  | 'articleship'
  | 'internship'
  | 'clinical_training'
  | 'teaching_practice'
  | 'industrial_training'
  | 'course'
  | 'visit';

export const EXPERIENCE_NAME: Record<ExperienceType, string> = {
  job: 'work',
  trainee: 'trainee job',
  apprenticeship: 'apprenticeship',
  articleship: 'articleship',
  internship: 'internship',
  clinical_training: 'clinical training',
  teaching_practice: 'teaching practice',
  industrial_training: 'industrial training',
  course: 'course or virtual internship',
  visit: 'industrial visit',
};

/** Highest credit a skill shown in this kind of experience can earn in the Fit score. */
export const PROOF_CREDIT: Record<ExperienceType, { fresherRole: number; otherRole: number }> = {
  job: { fresherRole: 1, otherRole: 1 },
  trainee: { fresherRole: 1, otherRole: 1 },
  apprenticeship: { fresherRole: 1, otherRole: 1 },
  articleship: { fresherRole: 1, otherRole: 1 },
  internship: { fresherRole: 1, otherRole: 0.9 },
  clinical_training: { fresherRole: 1, otherRole: 0.9 },
  teaching_practice: { fresherRole: 1, otherRole: 0.9 },
  industrial_training: { fresherRole: 0.9, otherRole: 0.8 },
  course: { fresherRole: 0.5, otherRole: 0.45 },
  visit: { fresherRole: 0.35, otherRole: 0.35 },
};

/**
 * "Involved in deployment on AWS", "Worked on React": the line names the skill and not what the person did with it
 * (owner decision, 27 Dec 2026). More than a skills list, less than a line that says it.
 */
export const NEAR_WORK_CREDIT = 0.6;

/** A course where the person's own work, checks and results are shown is judged as the project it is, from this depth up. */
export const COURSE_AS_PROJECT_DEPTH = 1.75;

/** Share of the time that counts towards the years a post asks for. The rest is named in the note, never hidden. */
export const YEARS_SHARE: Record<ExperienceType, { fresherRole: number; otherRole: number }> = {
  job: { fresherRole: 1, otherRole: 1 },
  trainee: { fresherRole: 1, otherRole: 1 },
  apprenticeship: { fresherRole: 1, otherRole: 1 },
  articleship: { fresherRole: 1, otherRole: 1 },
  internship: { fresherRole: 1, otherRole: 0.5 },
  clinical_training: { fresherRole: 1, otherRole: 0.5 },
  teaching_practice: { fresherRole: 1, otherRole: 0.5 },
  industrial_training: { fresherRole: 0, otherRole: 0 },
  course: { fresherRole: 0, otherRole: 0 },
  visit: { fresherRole: 0, otherRole: 0 },
};

/** Left out of the years when a post says training periods do not count, and in doubt on a government post. */
export const TRAINING_TYPES: ReadonlySet<ExperienceType> = new Set<ExperienceType>(['trainee', 'apprenticeship', 'articleship', 'internship', 'clinical_training', 'teaching_practice']);

/** A post asking for at most this many years is written for people starting out. */
export const FRESHER_ROLE_MAX_YEARS = 1;

/** A years gap makes the grade D only when it is this large, less than half is shown, and every date could be read. */
export const LARGE_GAP_YEARS = 1.5;
export const LARGE_GAP_SHARE = 0.5;
/** A gap this small is not worth raising: 1.9 years for a 2 year post. */
export const SMALL_GAP_YEARS = 0.17;
