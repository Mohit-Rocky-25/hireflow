// ============================================================
// Phone app: where each page sits. Pure, so the back arrow, the bottom bar and the tests share one map.
// ============================================================

import { TOOLS_HELD, heldToolAt } from '../../config/heldTools';

export interface AppTab {
  id: 'home' | 'check' | 'companies' | 'career' | 'you';
  label: string;
  href: string;
}

export const APP_TABS: readonly AppTab[] = [
  { id: 'home', label: 'Home', href: '/' },
  TOOLS_HELD ? { id: 'check', label: 'Projects', href: '/tools/build-briefs' } : { id: 'check', label: 'Check', href: '/tools/resume-checker' },
  TOOLS_HELD ? { id: 'companies', label: 'Courses', href: '/tools/credential-engine' } : { id: 'companies', label: 'Companies', href: '/demo' },
  { id: 'career', label: 'Career', href: '/tools/career-path' },
  { id: 'you', label: 'You', href: '/you' },
];

const under = (path: string, base: string) => path === base || path.startsWith(`${base}/`);
const clean = (path: string) => path.replace(/\/+$/, '') || '/';

/** The bottom tab a page belongs to. */
export function tabFor(pathname: string): AppTab['id'] | null {
  const p = clean(pathname);
  if (p === '/') return 'home';
  if (heldToolAt(p)) return null;
  if (TOOLS_HELD && under(p, '/tools/build-briefs')) return 'check';
  if (TOOLS_HELD && under(p, '/tools/credential-engine')) return 'companies';
  if (under(p, '/tools/resume-checker')) return 'check';
  if (under(p, '/demo')) return 'companies';
  if (['/tools/career-path', '/tools/offer-calculator', '/tools/cgpa-calculator', '/tools/build-briefs', '/tools/credential-engine'].some((b) => under(p, b))) return 'career';
  if (['/you', '/my-space', '/tools', '/data', '/history', '/jd-library', '/methodology', '/privacy', '/terms', '/login', '/register'].some((b) => under(p, b))) return 'you';
  return null;
}

/** The first page of a tab: it has no back arrow, because there is nothing above it. */
export function isTabRoot(pathname: string): boolean {
  return APP_TABS.some((t) => t.href === clean(pathname));
}

/** Pages where the bottom bar would cover a full-screen task. */
export function hidesTabBar(pathname: string): boolean {
  return pathname.startsWith('/auth/');
}

/** One level up, for a page opened directly (a shared link, or the app was just started on it). */
export function upFrom(pathname: string, search: string): string {
  const p = clean(pathname);
  if (search && search !== '?') return p;
  if (heldToolAt(p)) return '/';
  if (p.startsWith('/demo/')) return '/demo';
  if (/^\/tools\/(offer-calculator|cgpa-calculator|build-briefs|credential-engine)$/.test(p)) return '/tools/career-path';
  if (['/my-space', '/tools', '/data', '/history', '/jd-library', '/methodology', '/privacy', '/terms', '/login', '/register'].includes(p)) return '/you';
  const up = p.split('/').slice(0, -1).join('/');
  return up === '' || up === '/tools' ? '/' : up;
}

const TITLES: ReadonlyArray<[RegExp, string]> = [
  [/^\/$/, 'HireFlow'],
  [/^\/you$/, 'You'],
  [/^\/tools\/resume-checker/, 'Resume check'],
  [/^\/demo\/company\//, 'Company'],
  [/^\/demo/, 'Companies'],
  [/^\/tools\/career-path\/dream-job-roadmap/, 'Dream job roadmap'],
  [/^\/tools\/career-path\/company-levels/, 'Levels and pay'],
  [/^\/tools\/career-path\/role-ladders/, 'Role ladders'],
  [/^\/tools\/career-path\/company-ladders/, 'Company ladders'],
  [/^\/tools\/career-path\/my-trajectory/, 'My trajectory'],
  [/^\/tools\/career-path\/switch-paths/, 'Switch paths'],
  [/^\/tools\/career-path/, 'Career'],
  [/^\/tools\/build-briefs\/method/, 'How we check projects'],
  [/^\/tools\/build-briefs/, 'Projects to build'],
  [/^\/tools\/credential-engine/, 'Courses and programs'],
  [/^\/tools\/offer-calculator\/rules/, 'Rules used'],
  [/^\/tools\/offer-calculator/, 'Offer calculator'],
  [/^\/tools\/cgpa-calculator/, 'CGPA calculator'],
  [/^\/tools$/, 'All tools'],
  [/^\/my-space/, 'My Space'],
  [/^\/data/, 'Your data'],
  [/^\/history/, 'Scan history'],
  [/^\/jd-library/, 'Saved jobs'],
  [/^\/methodology/, 'How scoring works'],
  [/^\/privacy/, 'Privacy'],
  [/^\/terms/, 'Terms'],
  [/^\/login/, 'Sign in'],
  [/^\/register/, 'Create account'],
];

export function titleFor(pathname: string): string {
  const p = clean(pathname);
  const held = heldToolAt(p);
  if (held) return held === 'roaster' ? 'ATS Roaster' : 'TalentLens';
  return TITLES.find(([re]) => re.test(p))?.[1] ?? 'HireFlow';
}
