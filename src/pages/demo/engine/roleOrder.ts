// Order a company's roles for a student: campus programs, then intern, entry, mid, senior, lead,
// manager, unspecified; within a level, live job-board roles before representative profiles.
import type { DisplayLevel } from './levelNormalizer';

const LEVEL_RANK: Record<DisplayLevel, number> = {
  Intern: 1,
  'Entry / Fresher': 2,
  'Mid-Level': 3,
  Senior: 4,
  'Lead / Staff': 5,
  Manager: 6,
  Unspecified: 7,
};

interface OrderableRole {
  level?: string;
  isCampusProgram?: boolean;
  isLiveVerified?: boolean;
}

function rank(r: OrderableRole): number {
  if (r.isCampusProgram) return 0;
  return LEVEL_RANK[(r.level as DisplayLevel) ?? 'Unspecified'] ?? 7;
}

export function sortRolesForStudent<R extends OrderableRole>(roles: readonly R[]): R[] {
  return roles
    .map((r, i) => ({ r, i }))
    .sort((a, b) => rank(a.r) - rank(b.r) || Number(Boolean(b.r.isLiveVerified)) - Number(Boolean(a.r.isLiveVerified)) || a.i - b.i)
    .map((x) => x.r);
}

/** Company roles a fresher can apply to: intern and entry, excluding campus programs (shown as programs). */
export function fresherCompanyRoles<R extends OrderableRole>(roles: readonly R[]): R[] {
  return sortRolesForStudent(roles.filter((r) => !r.isCampusProgram && (r.level === 'Intern' || r.level === 'Entry / Fresher')));
}

/**
 * Two openings at one company can share a title ("Software Engineer II" in Pune and in Bengaluru), so a
 * role is told apart by its posting link, or by its level and place when it has none.
 */
export function roleKey(r: { title: string; level?: string; location?: string; sourceUrl?: string | null; isLiveVerified?: boolean }): string {
  return [r.title, r.level ?? '', r.isLiveVerified ? r.sourceUrl ?? '' : r.location ?? ''].join('|');
}
