// Default browse order for TalentLens company lists (empty search, no sort chosen).
// Well-known employers with many roles come first so a first-time user scrolls
// through the companies they are most likely to care about. The order is a
// presentation default only: it is not a score, is never shown to the user and
// does not feed any readiness or matching calculation.

export interface ProminenceInput {
  id?: string;
  name: string;
  tier?: string;
  roles?: unknown[];
  openRoles?: number;
}

/** How widely recognised each tier label is, 0..1. Unknown tiers get DEFAULT_TIER_WEIGHT. */
export const TIER_RECOGNITION: Readonly<Record<string, number>> = {
  FAANG: 1,
  'Tier S': 0.95,
  'Tech Giant': 0.9,
  'Product MNC': 0.75,
  Unicorn: 0.72,
  MNC: 0.68,
  'IT Services': 0.62,
  Enterprise: 0.55,
  GCC: 0.5,
  Startup: 0.35,
};

export const PROMINENCE_WEIGHTS = {
  tier: 0.5,
  roles: 0.4,
  logo: 0.1,
  /** Pushes a second listing of the same brand (e.g. "Amazon" and "Amazon India") down the page. */
  siblingPenalty: 0.2,
} as const;

const DEFAULT_TIER_WEIGHT = 0.4;

/** From this many roles on, an employer is simply role-rich: the daily job sync must not reshuffle the first screens. */
export const ROLE_RICH = 25;

function roleCount(c: ProminenceInput): number {
  return Array.isArray(c.roles) ? c.roles.length : 0;
}

interface Ranked<T> { c: T; s: number; empty: boolean }

function brandStem(name: string): string {
  return (name.toLowerCase().match(/[a-z0-9]+/) ?? [''])[0];
}

/**
 * Returns a new array in default browse order. Companies with no roles to
 * explore always sit after those with roles. Ties go to more roles, then to name, so the
 * order is deterministic.
 */
export function orderByProminence<T extends ProminenceInput>(
  companies: readonly T[],
  hasRealLogo: (c: T) => boolean = () => false,
): T[] {
  const scale = Math.log1p(ROLE_RICH);
  const score = (c: T): number =>
    PROMINENCE_WEIGHTS.tier * (TIER_RECOGNITION[c.tier ?? ''] ?? DEFAULT_TIER_WEIGHT) +
    PROMINENCE_WEIGHTS.roles * (Math.log1p(Math.min(roleCount(c), ROLE_RICH)) / scale) +
    PROMINENCE_WEIGHTS.logo * (hasRealLogo(c) ? 1 : 0);

  const cmp = (a: Ranked<T>, b: Ranked<T>) =>
    Number(a.empty) - Number(b.empty) || b.s - a.s || roleCount(b.c) - roleCount(a.c) || a.c.name.localeCompare(b.c.name);
  const ranked = companies.map((c) => ({ c, s: score(c), empty: roleCount(c) === 0 })).sort(cmp);

  const seen = new Set<string>();
  for (const r of ranked) {
    const brand = brandStem(r.c.name);
    if (seen.has(brand)) r.s -= PROMINENCE_WEIGHTS.siblingPenalty;
    else seen.add(brand);
  }
  return ranked.sort(cmp).map((x) => x.c);
}
