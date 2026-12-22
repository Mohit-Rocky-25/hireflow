// ============================================================
// How live roles are stored. The page downloads every stored role, so a role file keeps only what
// was read from the posting. Everything HireFlow can work out again (its own summary, the source
// line, the tool list, the trust fields) is rebuilt here when the data loads.
// ============================================================
import type { LiveCompanyData, LiveVerifiedRole } from '../../../scripts/market/sync-live-jobs';
import { writeSummary } from './roleFactsText';

type Derived = 'desc' | 'source' | 'toolsAndTech' | 'confidence' | 'status';
export type StoredRole = Omit<LiveVerifiedRole, Derived | 'lastVerified'> & { lastVerified?: string };
export type StoredCompanyData = Omit<LiveCompanyData, 'roles'> & { roles: Array<StoredRole | LiveVerifiedRole> };

const BOARD_LABEL: Record<string, string> = {
  greenhouse: 'Greenhouse job board', lever: 'Lever job board', ashby: 'Ashby job board', smartrecruiters: 'SmartRecruiters job board',
  workable: 'Workable job board', recruitee: 'Recruitee job board', workday: 'Workday careers site', oracle: 'Oracle Recruiting careers site',
  eightfold: 'Eightfold careers site', amazon: 'careers site (amazon.jobs)', atlassian: 'careers site',
};

export function sourceLabel(companyName: string, ats: string): string {
  return `Official ${companyName} ${BOARD_LABEL[ats] ?? 'job board'}`;
}

export function compactRole(r: LiveVerifiedRole, company: Pick<LiveCompanyData, 'lastSyncedAt'>): StoredRole {
  const { desc: _d, source: _s, toolsAndTech: _t, confidence: _c, status: _st, lastVerified, ...kept } = r;
  const out: StoredRole = lastVerified === company.lastSyncedAt ? kept : { ...kept, lastVerified };
  for (const k of Object.keys(out) as Array<keyof StoredRole>) {
    const v = out[k];
    if (v === undefined || (Array.isArray(v) && v.length === 0 && k === 'preferredSkills')) delete out[k];
  }
  return out;
}

export function hydrateRole(r: StoredRole | LiveVerifiedRole, company: Omit<StoredCompanyData, 'roles'>): LiveVerifiedRole {
  const facts = r.facts ?? {};
  return {
    ...r,
    desc: writeSummary({ companyName: company.companyName, title: r.title, level: r.level, location: r.location, workplaceType: r.workplaceType, team: r.team, department: r.department, requiredSkills: r.requiredSkills, facts }),
    source: sourceLabel(company.companyName, company.ats),
    toolsAndTech: [...r.requiredSkills, ...(r.preferredSkills ?? [])].slice(0, 15),
    lastVerified: r.lastVerified ?? company.lastSyncedAt,
    confidence: 'high',
    status: 'verified',
  };
}

export function hydrateCompany(c: StoredCompanyData): LiveCompanyData {
  return { ...c, roles: c.roles.map((r) => hydrateRole(r, c)) };
}
