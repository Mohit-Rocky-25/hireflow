// ============================================================
// ATS Resume Roaster V6 — the only scoring parameters.
// 7 named values. The starting values are provisional; calibration against human screeners
// (scripts/v6/fit-params.ts) replaces them and bumps modelVersion to 6.1.0-calibrated.
// ============================================================

export interface V6Params {
  modelVersion: string;
  calibrated: boolean;
  /** Credit for a requirement shown in a project bullet (work = 1, listed-only = thetaListed, missing = 0). */
  thetaProject: number;
  /** Credit for a requirement that appears only in Skills / Summary / Certifications. */
  thetaListed: number;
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
  thetaListed: 0.35,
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
