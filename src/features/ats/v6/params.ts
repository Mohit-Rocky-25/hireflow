// ============================================================
// ATS Resume Roaster V6 — the only scoring parameters.
// 15 named values. The starting values are provisional; calibration against human screeners
// (scripts/v6/fit-params.ts) replaces them and bumps modelVersion to 6.1.0-calibrated.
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
  /** Credit for a requirement that appears only in Skills / Summary / Certifications. */
  thetaListed: number;
  /**
   * Listed-only cap (owner decision, 16 Dec 2026): at most
   * listedAllowanceBase + listedAllowancePerEvidenced x (skills the resume shows in work or project
   * lines) listed-only requirement rows earn listed credit; the rest earn none until a bullet shows them.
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
  modelVersion: '6.0.0-start',
  calibrated: false,
  thetaProject: 0.75,
  thetaProjectThin: 0.6,
  thetaProjectDeep: 0.9,
  thetaListed: 0.35,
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
export const V6_LENGTH_WORDS = Object.freeze({
  min: 200,
  fresherMax: 750,
  experiencedMax: 1400,
});
