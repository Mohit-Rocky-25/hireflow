import { describe, expect, it } from 'vitest';
import { indiaFacet, robotsAllows } from '../../scripts/market/enterpriseBoards';
import { chooseRoles, isIndiaLocation, isTechRole, tidyLocation, MAX_ROLES_PER_EMPLOYER, type LiveVerifiedRole } from '../../scripts/market/sync-live-jobs';
import { compactRole, hydrateRole } from '../../src/data/market/liveRoleStore';
import { LIVE_COMPANIES_MAP } from '../../src/data/market/liveDataLoader';
import { LIVE_COMPANY_FILES } from '../../src/data/market/live-companies/manifest.generated';

const role = (id: string, title: string, level: string): LiveVerifiedRole => ({
  id, title, level, desc: '', location: 'Pune, India', workplaceType: 'unspecified', source: '', sourceUrl: 'https://x.test/1', lastVerified: '2026-12-22T00:00:00Z',
  confidence: 'high', status: 'verified', contentHash: 'a'.repeat(64), competencies: ['java'], requiredSkills: ['Java'], toolsAndTech: ['Java'],
});

describe('robots.txt', () => {
  const robots = 'User-agent: BadBot\nDisallow: /\n\nUser-agent: *\nAllow: /jobs/public\nDisallow: /jobs/\nDisallow: /*.json$\n';
  it('follows the rules for general crawlers only', () => {
    expect(robotsAllows(robots, '/careers')).toBe(true);
    expect(robotsAllows(robots, '/jobs/1')).toBe(false);
    expect(robotsAllows(robots, '/jobs/public/1')).toBe(true);
    expect(robotsAllows(robots, '/data/list.json')).toBe(false);
    expect(robotsAllows('', '/anything')).toBe(true);
    expect(robotsAllows('User-agent: *\nDisallow: /', '/anything')).toBe(false);
  });
});

describe('India and tech filters for large employers', () => {
  it('does not take Indiana for India', () => {
    expect(isIndiaLocation('Indiana - Indianapolis')).toBe(false);
    expect(isIndiaLocation('Bangalore, IND, India')).toBe(true);
  });
  it('finds the India option in a Workday country filter, also when nested', () => {
    const country = { facetParameter: 'locationCountry', values: [{ descriptor: 'Indonesia', id: 'x' }, { descriptor: 'India', id: 'c4f' }] };
    expect(indiaFacet([country])).toEqual({ locationCountry: ['c4f'] });
    expect(indiaFacet([{ facetParameter: 'locationMainGroup', values: [country] }])).toEqual({ locationCountry: ['c4f'] });
    expect(indiaFacet([{ facetParameter: 'jobFamily', values: [{ descriptor: 'Engineering', id: '1' }] }])).toBeNull();
  });
  it('leaves out factory and site jobs that have "engineer" in the title', () => {
    for (const t of ['Manufacturing Engineer II', 'Supplier Quality Engineer', 'Engineer - Materials Planning', 'Mechanical Design Engineer']) expect(isTechRole(t), t).toBe(false);
    for (const t of ['Software Engineer, Supply Chain', 'Manufacturing Software Engineer', 'Senior Production Engineer (SRE)', 'Data Engineer', 'Embedded Intern']) expect(isTechRole(t), t).toBe(true);
  });
  it('turns office codes into a city', () => {
    expect(tidyLocation('IN KA BANGALORE Home Office PTPP1, India')).toBe('Bengaluru, India');
    expect(tidyLocation('Bengaluru; Pune; Mumbai, India')).toBe('Bengaluru, Pune, Mumbai, India');
    expect(tidyLocation('IND.Remote, India')).toBe('Remote, India');
  });
});

describe('storing roles', () => {
  it('keeps every early-career role first when a board is larger than the limit', () => {
    const many = [
      ...Array.from({ length: 200 }, (_, i) => role(`s${i}`, 'Software Engineer', 'Senior')),
      role('i1', 'Software Intern', 'Intern'), role('g1', 'Graduate Engineer', 'Entry / Fresher'), role('d1', 'Data Scientist', 'Senior'),
    ];
    const kept = chooseRoles(many);
    expect(kept).toHaveLength(MAX_ROLES_PER_EMPLOYER);
    expect(kept.slice(0, 2).map((r) => r.id)).toEqual(['i1', 'g1']);
    expect(kept.some((r) => r.id === 'd1')).toBe(true);
    const sameTitle = [...Array.from({ length: 90 }, (_, i) => role(`a${i}`, 'Support Engineer I', 'Entry / Fresher')), ...Array.from({ length: 20 }, (_, i) => role(`b${i}`, `Platform Engineer ${'abcdefghijklmnopqrst'[i]}`, 'Senior'))];
    expect(chooseRoles(sameTitle).filter((r) => r.id.startsWith('b'))).toHaveLength(20);
    expect(chooseRoles(many).map((r) => r.id)).toEqual(chooseRoles([...many].reverse()).map((r) => r.id));
  });

  it('rebuilds a stored role without losing a fact', () => {
    const company = { companyId: 'x', companyName: 'X', ats: 'workday', lastSyncedAt: '2026-12-22T00:00:00Z' } as any;
    const full = hydrateRole(role('a', 'Data Engineer', 'Senior'), company);
    const stored = compactRole(full, company);
    expect(stored).not.toHaveProperty('desc');
    expect(stored).not.toHaveProperty('lastVerified');
    expect(hydrateRole(stored, company)).toEqual(full);
  });

  it('never stores more than the limit, and lists each posting once', () => {
    for (const c of Object.values(LIVE_COMPANIES_MAP)) {
      expect(c.roles.length, c.companyId).toBeLessThanOrEqual(MAX_ROLES_PER_EMPLOYER);
      for (const r of c.roles) expect(r.requiredSkills.length + (r.preferredSkills?.length ?? 0), `${c.companyId}: ${r.title}`).toBeGreaterThan(0);
      expect(new Set(c.roles.map((r) => r.id)).size, c.companyId).toBe(c.roles.length);
      if (c.boardRoleCount !== undefined) expect(c.boardRoleCount).toBeGreaterThan(c.roles.length);
    }
    expect(Object.keys(LIVE_COMPANY_FILES).length).toBe(Object.keys(LIVE_COMPANIES_MAP).length);
  });

  it('keeps the vaguer titles student and graduate roles use, and still drops non-technical ones', () => {
    for (const [t, d] of [['Technology Analyst - 2027 Campus'], ['Business Analyst Intern'], ['UX Design Intern'], ['Summer Intern 2027', 'Engineering'], ['Campus Hire', 'Software Engineering']] as Array<[string, string?]>) {
      expect(isTechRole(t, d), t).toBe(true);
    }
    for (const [t, d] of [['HR Intern'], ['Marketing Intern', 'Product'], ['Management Trainee', 'Product'], ['Summer Intern 2027'], ['University Recruiter', 'Technology'], ['Graduate Engineer Trainee - Mechanical']] as Array<[string, string?]>) {
      expect(isTechRole(t, d), t).toBe(false);
    }
  });
});
