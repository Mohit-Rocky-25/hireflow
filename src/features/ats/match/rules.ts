// The values behind the four questions. Set before the first test on real AI readings (29 Dec 2026). The years share, doesTheWork
// and sureOfMain (decide.ts) were settled the same day on two labelled sets read by rules alone. On a third set drawn by chance
// the rules-only reading found 16 of 19 fits (V6: 12) and let in 12 of 32 misfits (V6: 8), so it is not shown on the site.
export const MATCH_RULES = {
  credit: { work: 1, project: 0.75, listed: 0.4, related: 0.4, missing: 0 },
  /** Share of the main skills, and of everything required, that each answer needs. */
  main: { strong: 0.8, good: 0.6, partial: 0.35 },
  must: { strong: 0.6, good: 0.4 },
  /** How much a month of each kind counts towards the years a post asks for. */
  yearShare: { job: 1, freelance: 1, internship: 0.5, training: 0 },
  yearsSlack: 0.5,
  /** Under two thirds of the least the post accepts is another level of job, not a small gap. */
  farShortShare: 2 / 3,
  farShortYears: 2,
  /** Enough of the main skills to say the person does this work, whatever the job was called. */
  doesTheWork: 0.6,
  needOrder: { main: 0, must: 1, nice: 2 },
} as const;
