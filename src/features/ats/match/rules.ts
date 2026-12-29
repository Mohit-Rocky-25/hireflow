// The values behind the four questions. Set before the first test on real AI readings (29 Dec 2026) and not yet measured.
export const MATCH_RULES = {
  credit: { work: 1, project: 0.75, listed: 0.4, related: 0.4, missing: 0 },
  /** Share of the main skills, and of everything required, that each answer needs. */
  main: { strong: 0.8, good: 0.6, partial: 0.35 },
  must: { strong: 0.6, good: 0.4 },
  /** How much a month of each kind counts towards the years a post asks for. */
  yearShare: { job: 1, freelance: 1, internship: 0.5, training: 0 },
  yearsSlack: 0.5,
  farShortShare: 0.5,
  farShortYears: 2,
  needOrder: { main: 0, must: 1, nice: 2 },
} as const;
