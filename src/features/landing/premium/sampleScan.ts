// The landing page's one worked example: eval pair 07 from the Roaster's own test set
// (src/features/ats/__tests__/fixtures/eval-pairs/07_*), a fresher applying for an Associate Data
// Analyst role. Every level, quote and the Fit score below are what the V6 engine returns for that
// pair with AI reading off; tests/ats/v6/screensAndExports.test.tsx checks them against the engine
// and src/components/common/mobileShell.test.tsx against the V6 Fit formula. Labelled on screen.

export type SampleLevel = 'work' | 'project' | 'listed' | 'missing';

export interface SampleRequirement {
  skill: string;
  level: SampleLevel;
  /** The resume line V6 quotes, or null when nothing shows the skill. */
  quote: string | null;
}

export const SAMPLE_ROLE = 'Associate Data Analyst · Freshers 2026';
export const SAMPLE_CANDIDATE = 'Kavya M. · B.Tech CS, 2026';

/** All six requirements in the post are Required. Order: how the post lists them. */
export const SAMPLE_REQUIREMENTS: SampleRequirement[] = [
  { skill: 'SQL', level: 'listed', quote: 'Skills: Python, pandas, SQL, Excel, Google Sheets, Tableau' },
  { skill: 'Python', level: 'work', quote: 'Built a model in Python that flagged customers likely to stop ordering' },
  { skill: 'Pandas', level: 'project', quote: 'Hostel Mess Demand Forecast | Python, pandas' },
  { skill: 'A/B Testing', level: 'missing', quote: null },
  { skill: 'Machine Learning', level: 'missing', quote: null },
  { skill: 'BI & Visualization', level: 'listed', quote: 'Skills: … Excel, Google Sheets, Tableau' },
];

/** V6 credit per evidence level (V6_PARAMS: work 1, thetaProject 0.75, thetaListed 0.35). */
export const SAMPLE_CREDIT: Record<SampleLevel, number> = { work: 1, project: 0.75, listed: 0.35, missing: 0 };

/** Fit for the rows shown so far: the mean credit of Required rows (the only group here). */
export function sampleFit(rows: SampleRequirement[]): number {
  if (rows.length === 0) return 0;
  return Math.round((100 * rows.reduce((s, r) => s + SAMPLE_CREDIT[r.level], 0)) / rows.length);
}

export function sampleGrade(fit: number): 'A' | 'B' | 'C' | 'D' {
  return fit >= 75 ? 'A' : fit >= 55 ? 'B' : fit >= 35 ? 'C' : 'D';
}

export const SAMPLE_FIT = 41;
export const SAMPLE_GRADE = 'C';
export const SAMPLE_SUMMARY = 'Shows 4 of 6 Required items, 2 in work or projects; 2 only listed, 2 missing.';

/** The resume lines the hero "reads", in order. `hit` marks the requirement a line proves. */
export const SAMPLE_RESUME_LINES: { text: string; section?: string; hit?: string }[] = [
  { text: 'EXPERIENCE', section: 'head' },
  { text: 'Growth Analytics Intern · Cartly', section: 'role' },
  { text: 'Ran a two-week split test of two checkout pages on 18,000 visitors' },
  { text: 'Built a model in Python that flagged customers likely to stop ordering', hit: 'Python' },
  { text: 'PROJECTS', section: 'head' },
  { text: 'Hostel Mess Demand Forecast | Python, pandas', hit: 'Pandas' },
  { text: 'Predicted next-day meal counts, cutting food waste by about 20%' },
  { text: 'SKILLS', section: 'head' },
  { text: 'Python, pandas, SQL, Excel, Google Sheets, Tableau', hit: 'SQL' },
];

/** The page's takeaway for the sample: A/B Testing is missing because the resume calls it a split test. */
export const SAMPLE_FIX =
  'Your split test on 18,000 visitors is A/B testing. Say "A/B test" in that line, and the gap closes with work you already did.';

export const LEVEL_LABEL: Record<SampleLevel, string> = {
  work: 'Used at work',
  project: 'Used in a project',
  listed: 'Only listed',
  missing: 'Missing',
};
