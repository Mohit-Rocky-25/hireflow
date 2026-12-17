// Links the daily check (scripts/daily) found broken. Only links that failed two
// daily checks in a row with "page gone" (404/410) or "domain not found" count, so a
// site that is briefly down or blocks automated checks is never flagged.

import HEALTH from '../../data/linkHealth.generated.json';

interface Problem {
  state: 'broken' | 'blocked' | 'error';
  httpStatus: number | null;
  firstFailedOn: string;
  failCount: number;
}

const PROBLEMS = (HEALTH as { problems: Record<string, Problem> }).problems;

export interface BrokenLink {
  since: string;
  reason: string;
}

export function brokenLink(url: string | null | undefined, problems: Record<string, Problem> = PROBLEMS): BrokenLink | null {
  if (!url) return null;
  const p = problems[url.trim()];
  if (!p || p.state !== 'broken' || p.failCount < 2) return null;
  return { since: p.firstFailedOn, reason: p.httpStatus ? `page not found (${p.httpStatus})` : 'the website could not be reached' };
}
