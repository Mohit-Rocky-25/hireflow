import { describe, it, expect } from 'vitest';
import { COMPANIES } from '../../src/pages/demo/talentLensData';
import { deduplicateCompanies, searchCompanies } from '../../src/lib/companySearchEngine';
import { employerKey } from '../../src/data/employerMerges';

describe('one employer, one record', () => {
  it.each([
    ['TCS', 'Tata Consultancy Services', 'Tata Consultancy Services (TCS)'],
    ['Infosys', 'Infosys Limited', 'Infosys (INFY)'],
    ['Wipro', 'Wipro Limited', 'Wipro'],
    ['HCLTech', 'HCL Technologies', 'HCLTech'],
    ['Tech Mahindra', 'Tech Mahindra Limited', 'Tech Mahindra'],
  ])('%s names share one key', (...names) => {
    const keys = new Set(names.map(employerKey));
    expect(keys.size).toBe(1);
  });

  it.each(['TCS', 'Tata Consultancy Services', 'Infosys', 'Wipro', 'Cognizant', 'Accenture', 'Capgemini', 'HCLTech', 'Tech Mahindra'])(
    'search for %s finds one company record',
    (q) => {
      const hits = searchCompanies(COMPANIES as any, q).results.filter((c: any) => employerKey(c.name) === employerKey(q));
      expect(hits.length).toBeLessThanOrEqual(1);
      expect(COMPANIES.filter((c) => employerKey(c.name) === employerKey(q)).length).toBe(1);
    }
  );

  it('keeps same-title roles at different levels when merging', () => {
    const a: any = { id: 'x', name: 'X', roles: [{ title: 'Software Engineer', level: 'Entry / Fresher' }] };
    const b: any = { id: 'x2', name: 'X', roles: [{ title: 'Software Engineer', level: 'Senior' }, { title: 'Software Engineer', level: 'Entry / Fresher' }] };
    const [merged] = deduplicateCompanies([a, b]);
    expect(merged.roles.map((r: any) => r.level).sort()).toEqual(['Entry / Fresher', 'Senior']);
  });
});
