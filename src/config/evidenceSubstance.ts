import type { SubstanceFeature } from '../features/ats/v6/substance';

// Written by scripts/engine-pack/fitSubstance.ts from 1136 labelled student projects of 26 branches
// (tests/fixtures/engine-pack/projects.tune.jsonl.gz). Do not edit by hand: change the signs or the
// labels and run the script again. Level: 0 names and claims only, 4 a real problem solved and checked.
type Line = { bias: number; weights: Partial<Record<SubstanceFeature, number>> };

export const SUBSTANCE_WEIGHTS: { level: Line; claimOnly: Line; claimOnlyCut: number } = {
  level: {
    bias: 0.768,
    weights: {
      words: 0.886,
      trouble: 0.464,
      cause: 0.469,
      fix: 0.683,
      beforeAfter: 0.041,
      check: 0.614,
      limit: 0.362,
      span: 0.688,
      realPlace: 0.315,
      firstPerson: 0.729,
      units: 0.252,
      hype: -0.573,
      extreme: -0.484,
      uplift: -0.329,
      barePercent: -0.032,
      taught: -1.291,
      reported: -1.047,
      toolDensity: -0.881,
      noVerb: -0.278,
      troubleFixed: -0.019,
      checkedResult: 0.120,
    },
  },
  claimOnly: {
    bias: -0.050,
    weights: {
      words: 0.140,
      trouble: -0.009,
      cause: -0.079,
      fix: -0.071,
      beforeAfter: 0.059,
      check: 0.028,
      limit: -0.041,
      span: 0.008,
      realPlace: -0.006,
      firstPerson: -0.103,
      units: -0.002,
      hype: 0.560,
      extreme: 0.516,
      uplift: 0.285,
      barePercent: 0.256,
      taught: -0.162,
      reported: -0.179,
      toolDensity: 0.352,
      noVerb: 0.631,
      troubleFixed: -0.013,
      checkedResult: -0.007,
    },
  },
  claimOnlyCut: 0.34,
};
