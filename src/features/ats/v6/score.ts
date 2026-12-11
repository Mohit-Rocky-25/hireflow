// ============================================================
// ATS Resume Roaster V6 — Fit score, grade and range.
// Fit = round(100 * (wR*R + wP*P + wD*D) / (wR + wP + wD)), where R, P, D are the average
// level credit over Required, Preferred and Duties rows; a group with no rows drops out.
// Grade = Fit cut at cutA / cutB / cutC; any failed eligibility check forces D.
// Range = Fit with every "unsure" row moved one level down (low) and up (high).
// ============================================================

import { V6_PARAMS, type V6Params } from './params';
import { stepLevel } from './levels';
import type { EvidenceLevel, Grade, RequirementRow, ScoredTag, ScoreWithRange } from './types';

export function levelCredit(level: EvidenceLevel, p: V6Params = V6_PARAMS): number {
  switch (level) {
    case 'work':
      return 1;
    case 'project':
      return p.thetaProject;
    case 'listed':
      return p.thetaListed;
    default:
      return 0;
  }
}

function tagWeights(p: V6Params): Record<ScoredTag, number> {
  return { required: 1 - p.wPreferred - p.wDuties, preferred: p.wPreferred, duties: p.wDuties };
}

/** Fit score (0-100) for a set of levels per row. Returns null when the post has no scored rows. */
export function fitFromLevels(
  rows: Array<Pick<RequirementRow, 'tag'> & { level: EvidenceLevel }>,
  p: V6Params = V6_PARAMS
): number | null {
  const w = tagWeights(p);
  let num = 0;
  let den = 0;
  for (const tag of ['required', 'preferred', 'duties'] as ScoredTag[]) {
    const group = rows.filter((r) => r.tag === tag);
    if (group.length === 0 || w[tag] <= 0) continue;
    const avg = group.reduce((s, r) => s + levelCredit(r.level, p), 0) / group.length;
    num += w[tag] * avg;
    den += w[tag];
  }
  if (den === 0) return null;
  return Math.round((100 * num) / den);
}

export function gradeFor(fit: number, notEligible: boolean, p: V6Params = V6_PARAMS): Grade {
  if (notEligible) return 'D';
  if (fit >= p.cutA) return 'A';
  if (fit >= p.cutB) return 'B';
  if (fit >= p.cutC) return 'C';
  return 'D';
}

export function fitWithRange(rows: RequirementRow[], p: V6Params = V6_PARAMS): ScoreWithRange | null {
  const value = fitFromLevels(rows, p);
  if (value === null) return null;
  const low = fitFromLevels(rows.map((r) => ({ tag: r.tag, level: r.unsure ? stepLevel(r.level, -1) : r.level })), p) ?? value;
  const high = fitFromLevels(rows.map((r) => ({ tag: r.tag, level: r.unsure ? stepLevel(r.level, 1) : r.level })), p) ?? value;
  return { value, low: Math.min(low, value), high: Math.max(high, value) };
}

export function countLevels(rows: RequirementRow[]): Record<ScoredTag, Record<EvidenceLevel, number>> {
  const empty = (): Record<EvidenceLevel, number> => ({ work: 0, project: 0, listed: 0, missing: 0, contradicted: 0 });
  const out: Record<ScoredTag, Record<EvidenceLevel, number>> = { required: empty(), preferred: empty(), duties: empty() };
  for (const r of rows) out[r.tag][r.level]++;
  return out;
}

/** Per-group share of credit (0-100) and the group's share of the Fit score, for breakdown displays. */
export function groupScores(
  rows: Array<Pick<RequirementRow, 'tag'> & { level: EvidenceLevel }>,
  p: V6Params = V6_PARAMS
): Array<{ tag: ScoredTag; score: number; weight: number; rows: number }> {
  const w = tagWeights(p);
  const present = (['required', 'preferred', 'duties'] as ScoredTag[]).filter((t) => rows.some((r) => r.tag === t) && w[t] > 0);
  const den = present.reduce((s, t) => s + w[t], 0);
  return present.map((tag) => {
    const group = rows.filter((r) => r.tag === tag);
    const avg = group.reduce((s, r) => s + levelCredit(r.level, p), 0) / group.length;
    return { tag, score: Math.round(avg * 100), weight: den > 0 ? w[tag] / den : 0, rows: group.length };
  });
}
