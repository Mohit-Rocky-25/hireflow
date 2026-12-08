// ============================================================
// My Space ↔ HireFlow tool links. Every link carries the context it came from (a skill, a saved
// JD, a company and role), so the next tool opens already pointed at the same thing.
// ============================================================

import type { AuditEntry, Gap, WatchlistTarget } from '@/domain/types';

const enc = encodeURIComponent;

/** Re-run the ATS Roaster against the same job: catalogue company/role when known, else a fresh scan. */
export function rescanUrlForAudit(audit: Pick<AuditEntry, 'jd'> | null | undefined): string {
  const jd = audit?.jd;
  if (jd?.companyId && (jd.roleTitle || jd.roleId)) {
    return `/tools/resume-checker?company=${enc(jd.companyId)}&role=${enc(jd.roleTitle || jd.roleId || '')}`;
  }
  return '/tools/resume-checker';
}

/** Scan against a watchlist target. */
export function scanUrlForTarget(t: Pick<WatchlistTarget, 'companyId' | 'roleTitle' | 'roleId'>): string {
  if (t.companyId && (t.roleTitle || t.roleId)) {
    return `/tools/resume-checker?company=${enc(t.companyId)}&role=${enc(t.roleTitle || t.roleId || '')}`;
  }
  return '/tools/resume-checker';
}

/** Scan against a JD saved in the library. */
export function scanUrlForSavedJd(id: string): string {
  return `/tools/resume-checker?jd=${enc(id)}`;
}

export interface GapAction {
  label: string;
  to: string;
  hint: string;
}

/** Strip the decoration gap labels sometimes carry ("Missing: Kafka", "Kafka (must-have)"). */
export function gapSkillName(gap: Pick<Gap, 'label'>): string {
  return gap.label
    .replace(/^(?:missing|weak|gap|add)\s*[:\-–]\s*/i, '')
    .replace(/\s*\((?:must[- ]have|nice[- ]to[- ]have|required|preferred)\)\s*$/i, '')
    .replace(/\s+(?:evidence|proof)$/i, '')
    .trim();
}

/** What to do about one gap, by kind: build proof, find a credential, or fix the resume itself. */
export function actionsForGap(gap: Pick<Gap, 'label' | 'category'>, audit?: Pick<AuditEntry, 'jd'> | null): GapAction[] {
  const skill = gapSkillName(gap);
  const rescan = rescanUrlForAudit(audit);
  if (gap.category === 'skill' || gap.category === 'keyword') {
    return [
      { label: 'Find a project', to: `/tools/build-briefs?q=${enc(skill)}`, hint: `Build Briefs that prove ${skill}` },
      { label: 'Find a course or credential', to: `/tools/credential-engine?q=${enc(skill)}`, hint: `Opportunities that teach ${skill}` },
    ];
  }
  if (gap.category === 'impact' || gap.category === 'format') {
    return [{ label: 'Fix it in the Roaster', to: rescan, hint: 'See the rewrite suggestions for this line' }];
  }
  if (gap.category === 'experience' || gap.category === 'education') {
    return [
      { label: 'See the level ladder', to: '/tools/career-path', hint: 'What this level expects' },
      { label: 'Find a project', to: `/tools/build-briefs?q=${enc(skill)}`, hint: 'Show the work instead' },
    ];
  }
  return [{ label: 'Open the Roaster', to: rescan, hint: 'Re-check this gap' }];
}
