// ============================================================
// ATS Resume Roaster V6 — Fit score, grade and range.
// Fit = round(100 * (wR*R + wP*P + wD*D) / (wR + wP + wD)), where R, P, D are the average
// level credit over Required, Preferred and Duties rows; a group with no rows drops out, and one duty row never
// weighs more than one required row.
// Grade = Fit cut at cutA / cutB / cutC; any failed eligibility check forces D.
// Range = Fit with every "unsure" row moved one level down (low) and up (high).
// ============================================================

import { V6_PARAMS, type V6Params } from './params';
import { stepLevel } from './levels';
import type { EvidenceLevel, Grade, RequirementRow, ScoredTag, ScoreWithRange } from './types';

/** A project read at this level or above earns the full project credit; at or below the lower one, the least. */
const DEEP_FROM = 2.75;
const THIN_TO = 0.75;

function projectCredit(depth: number | undefined, p: V6Params): number {
  if (depth === undefined) return p.thetaProject;
  const thinTo = p.projectThinTo ?? THIN_TO;
  const share = Math.max(0, Math.min(1, (depth - thinTo) / ((p.projectDeepFrom ?? DEEP_FROM) - thinTo)));
  return p.thetaProjectThin + share * (p.thetaProjectDeep - p.thetaProjectThin);
}

export function levelCredit(level: EvidenceLevel, p: V6Params = V6_PARAMS, projectDepth?: number): number {
  switch (level) {
    case 'work':
      return 1;
    case 'project':
      return projectCredit(projectDepth, p);
    case 'listed':
      return p.thetaListed;
    case 'learning':
      return p.thetaLearning;
    default:
      return 0;
  }
}

/** A row's credit: its level, held to what the kind of experience behind it can show. */
export function rowCredit(r: Pick<RequirementRow, 'projectDepth' | 'creditCap'> & { level: EvidenceLevel }, p: V6Params = V6_PARAMS): number {
  return Math.min(levelCredit(r.level, p, r.projectDepth), r.creditCap ?? 1);
}

export interface ListedCap {
  /** Skills the resume shows in a work or project line (whole resume). */
  evidenced: number;
  /** Skills the resume only names in lists (whole resume). */
  listedOnly: number;
  /** Listed-only requirement rows that can earn listed credit. */
  allowance: number;
  /** Listed requirement rows past the allowance, which earn only thetaLearning. */
  uncounted: number;
}

/** How many listed-only requirement rows may earn credit (see V6Params.listedAllowanceBase). */
export function listedAllowanceFor(evidenced: number, p: V6Params = V6_PARAMS, listedOnly = 0): number {
  if (evidenced === 0 && listedOnly >= p.stuffedListMin) return p.stuffedListAllowance;
  return p.listedAllowanceBase + p.listedAllowancePerEvidenced * evidenced;
}

/** The values used for a role written for freshers. */
export function paramsForRole(p: V6Params, fresherRole: boolean): V6Params {
  if (!fresherRole) return p;
  const { deepFrom, thinTo, ...f } = p.fresher;
  return { ...p, ...f, projectDeepFrom: deepFrom, projectThinTo: thinTo };
}

type LevelRow = Pick<RequirementRow, 'tag' | 'projectDepth' | 'creditCap'> & { level: EvidenceLevel };

/**
 * Indexes of the listed rows that earn credit: the `allowance` rows worth most to the Fit score
 * (per-row weight, then Required > Preferred > Duties, then post order). Choosing the most valuable
 * rows first keeps the cap monotonic: removing a listed skill never raises the score.
 */
export function countedListedRows(rows: LevelRow[], allowance: number, p: V6Params = V6_PARAMS): Set<number> {
  const n = countOf(rows);
  const w = groupWeights(n, p);
  const order: Record<ScoredTag, number> = { required: 0, preferred: 1, duties: 2 };
  const listed = rows
    .map((r, i) => ({ r, i }))
    .filter(({ r }) => r.level === 'listed')
    .sort((a, b) => w[b.r.tag] / n[b.r.tag] - w[a.r.tag] / n[a.r.tag] || order[a.r.tag] - order[b.r.tag] || a.i - b.i);
  return new Set(listed.slice(0, Math.max(0, allowance)).map((x) => x.i));
}

const countOf = (rows: ReadonlyArray<{ tag: ScoredTag }>): Record<ScoredTag, number> => {
  const n: Record<ScoredTag, number> = { required: 0, preferred: 0, duties: 0 };
  for (const r of rows) n[r.tag]++;
  return n;
};

/**
 * The weight of each group. A skill named only in the duties, or only as nice to have, never counts for more than a
 * required skill (owner decisions, 27 Dec 2026): with ten requirements and one duty, the duty would otherwise weigh as
 * much as one and a half of them, and a single nice-to-have as much as three.
 */
export function groupWeights(n: Record<ScoredTag, number>, p: V6Params = V6_PARAMS): Record<ScoredTag, number> {
  const required = 1 - p.wPreferred - p.wDuties;
  const most = (group: number, rows: number) => (n.required > 0 ? Math.min(group, (required / n.required) * rows) : group);
  return { required, preferred: most(p.wPreferred, n.preferred), duties: most(p.wDuties, n.duties) };
}

/** Fit score (0-100) for a set of levels per row. Returns null when the post has no scored rows. */
export function fitFromLevels(
  rows: LevelRow[],
  p: V6Params = V6_PARAMS,
  listedAllowance: number = Infinity
): number | null {
  const w = groupWeights(countOf(rows), p);
  const counted = Number.isFinite(listedAllowance) ? countedListedRows(rows, listedAllowance, p) : null;
  const credit = (r: LevelRow, i: number) => (r.level === 'listed' && counted && !counted.has(i) ? (p.thetaPastCap ?? p.thetaLearning) : rowCredit(r, p));
  let num = 0;
  let den = 0;
  for (const tag of ['required', 'preferred', 'duties'] as ScoredTag[]) {
    const group = rows.map((r, i) => ({ r, i })).filter(({ r }) => r.tag === tag);
    if (group.length === 0 || w[tag] <= 0) continue;
    const avg = group.reduce((s, { r, i }) => s + credit(r, i), 0) / group.length;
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

export function fitWithRange(rows: RequirementRow[], p: V6Params = V6_PARAMS, listedAllowance: number = Infinity): ScoreWithRange | null {
  const value = fitFromLevels(rows, p, listedAllowance);
  if (value === null) return null;
  const low = fitFromLevels(rows.map((r) => ({ tag: r.tag, projectDepth: r.projectDepth, creditCap: r.creditCap, level: r.unsure ? stepLevel(r.level, -1) : r.level })), p, listedAllowance) ?? value;
  const high = fitFromLevels(rows.map((r) => ({ tag: r.tag, projectDepth: r.projectDepth, creditCap: r.creditCap, level: r.unsure ? stepLevel(r.level, 1) : r.level })), p, listedAllowance) ?? value;
  return { value, low: Math.min(low, value), high: Math.max(high, value) };
}

export function countLevels(rows: RequirementRow[]): Record<ScoredTag, Record<EvidenceLevel, number>> {
  const empty = (): Record<EvidenceLevel, number> => ({ work: 0, project: 0, listed: 0, learning: 0, missing: 0, contradicted: 0 });
  const out: Record<ScoredTag, Record<EvidenceLevel, number>> = { required: empty(), preferred: empty(), duties: empty() };
  for (const r of rows) out[r.tag][r.level]++;
  return out;
}

/** Per-group share of credit (0-100) and the group's share of the Fit score, for breakdown displays. */
export function groupScores(
  rows: LevelRow[],
  p: V6Params = V6_PARAMS
): Array<{ tag: ScoredTag; score: number; weight: number; rows: number }> {
  const w = groupWeights(countOf(rows), p);
  const present = (['required', 'preferred', 'duties'] as ScoredTag[]).filter((t) => rows.some((r) => r.tag === t) && w[t] > 0);
  const den = present.reduce((s, t) => s + w[t], 0);
  return present.map((tag) => {
    const group = rows.filter((r) => r.tag === tag);
    const avg = group.reduce((s, r) => s + rowCredit(r, p), 0) / group.length;
    return { tag, score: Math.round(avg * 100), weight: den > 0 ? w[tag] / den : 0, rows: group.length };
  });
}
