// ============================================================
// ATS Resume Roaster V6 — the only scoring parameters (what each kind of experience is worth: src/config/experienceRules.ts).
// The starting values are provisional; calibration against human screeners
// (scripts/v6/fit-params.ts) replaces them and bumps modelVersion to a calibrated one.
// ============================================================

export interface V6Params {
  modelVersion: string;
  calibrated: boolean;
  /** Credit for a requirement shown in a project bullet (work = 1, listed-only = thetaListed, missing = 0). */
  thetaProject: number;
  /**
   * Project depth (owner request, 23 Dec 2026): a project that shows a real problem, own work, a check and
   * a result earns up to thetaProjectDeep; one that only follows a lab sheet earns down to thetaProjectThin.
   * thetaProject is the credit when the depth is unknown and sits between the two.
   */
  thetaProjectThin: number;
  thetaProjectDeep: number;
  /**
   * The same three values for a role written for freshers (owner decision, 24 Dec 2026). A fresher has projects, not
   * jobs, so every skill shown in good projects must be able to reach an A.
   */
  fresher: {
    thetaProjectThin: number;
    thetaProject: number;
    thetaProjectDeep: number;
    /** Project depth (0 to 4) up to which only the least credit is earned, and from which the full one is. */
    thinTo: number;
    deepFrom: number;
    thetaListed: number;
    listedAllowanceBase: number;
  };
  /** Set by paramsForRole; the usual value lives in score.ts. */
  projectDeepFrom?: number;
  projectThinTo?: number;
  /** Credit for a requirement that appears only in Skills / Summary / Certifications. */
  thetaListed: number;
  /**
   * Credit for a skill the resume says it is learning, and for a listed skill past the listed-only cap (owner decision,
   * 26 Dec 2026: naming a skill always earns something, never nothing).
   */
  thetaLearning: number;
  /** Set to 0 for a stuffed list (stuffedListMin): there the skills past the cap still earn nothing. Else thetaLearning. */
  thetaPastCap?: number;
  /**
   * Listed-only cap (owner decision, 16 Dec 2026): at most
   * listedAllowanceBase + listedAllowancePerEvidenced x (skills the resume shows in work or project
   * lines) listed-only requirement rows earn listed credit; the rest earn thetaLearning until a bullet shows them.
   */
  listedAllowanceBase: number;
  listedAllowancePerEvidenced: number;
  /**
   * Keyword stuffing (owner decision, 23 Dec 2026): a resume that lists at least stuffedListMin skills and
   * shows none of them in a work or project line gets stuffedListAllowance instead of listedAllowanceBase.
   */
  stuffedListMin: number;
  stuffedListAllowance: number;
  /** Weight of Preferred rows. Required gets 1 - wPreferred - wDuties. */
  wPreferred: number;
  /** Weight of Duties rows. */
  wDuties: number;
  /** Grade cut-offs on the Fit score. */
  cutA: number;
  cutB: number;
  cutC: number;
}

export const V6_PARAMS: Readonly<V6Params> = Object.freeze({
  modelVersion: '6.3.0-start',
  calibrated: false,
  thetaProject: 0.75,
  thetaProjectThin: 0.6,
  thetaProjectDeep: 0.9,
  fresher: Object.freeze({ thetaProjectThin: 0.55, thetaProject: 0.8, thetaProjectDeep: 0.95, thinTo: 0.25, deepFrom: 1.75, thetaListed: 0.4, listedAllowanceBase: 4 }),
  thetaListed: 0.35,
  thetaLearning: 0.15,
  listedAllowanceBase: 2,
  listedAllowancePerEvidenced: 2,
  stuffedListMin: 30,
  stuffedListAllowance: 1,
  wPreferred: 0.2,
  wDuties: 0.1,
  cutA: 75,
  cutB: 55,
  cutC: 35,
});

/**
 * Resume-quality length bounds (words). One page for freshers, two for experienced candidates.
 * Descriptive, not calibrated against hiring outcomes.
 */
/**
 * Weights of the resume quality checks (owner decision, 24 Dec 2026): what the lines say counts more than the
 * format, and a number is never required.
 */
export const V6_QUALITY_WEIGHTS = Object.freeze({
  clear_bullets: 3,
  measured_results: 1.5,
  project_substance: 1.5,
  skills_used: 1.5,
  action_verbs: 1,
  contact: 1,
  sections: 0.75,
  extractable: 0.75,
  layout: 0.75,
  length: 0.5,
  boilerplate: 0.25,
  /** Told, not scored: one slip says nothing about the work. */
  spelling: 0,
});
/** Lines with a result that are enough for a whole resume, however long it is. */
export const ENOUGH_RESULTS = 3;

export const V6_LENGTH_WORDS = Object.freeze({
  min: 200,
  fresherMax: 750,
  experiencedMax: 1400,
});
