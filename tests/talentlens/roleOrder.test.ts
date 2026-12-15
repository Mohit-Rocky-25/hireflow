import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { sortRolesForStudent, fresherCompanyRoles } from '../../src/pages/demo/engine/roleOrder';

describe('sortRolesForStudent', () => {
  const roles = [
    { title: 'Staff', level: 'Lead / Staff' },
    { title: 'Senior', level: 'Senior' },
    { title: 'Entry rep', level: 'Entry / Fresher' },
    { title: 'Entry live', level: 'Entry / Fresher', isLiveVerified: true },
    { title: 'Campus', level: 'Entry / Fresher', isCampusProgram: true },
    { title: 'Intern', level: 'Intern' },
    { title: 'Unknown', level: 'Unspecified' },
    { title: 'Mid', level: 'Mid-Level' },
  ];

  it('puts campus, intern and entry first, live before representative within a level', () => {
    expect(sortRolesForStudent(roles).map((r) => r.title)).toEqual([
      'Campus', 'Intern', 'Entry live', 'Entry rep', 'Mid', 'Senior', 'Staff', 'Unknown',
    ]);
  });

  it('lists intern and entry company roles for the Fresher tab', () => {
    expect(fresherCompanyRoles(roles).map((r) => r.title)).toEqual(['Intern', 'Entry live', 'Entry rep']);
  });

  it('runs the analysis without a fake multi-second progress delay', () => {
    const page = fs.readFileSync('src/pages/demo/CompanyRolesPage.tsx', 'utf8');
    expect(page).not.toMatch(/Layer 1: Scanning keyword signals/);
    expect(page).not.toMatch(/}, 3400\)/);
  });
});
