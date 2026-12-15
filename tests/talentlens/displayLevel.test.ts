import { describe, it, expect } from 'vitest';
import { normalizeDisplayLevel, DISPLAY_LEVELS } from '../../src/pages/demo/engine/levelNormalizer';
import { COMPANIES } from '../../src/pages/demo/talentLensData';

describe('normalizeDisplayLevel', () => {
  it.each([
    ['', 'Unspecified', undefined],
    [undefined, 'Unspecified', undefined],
    ['Intern', 'Intern', undefined],
    ['Fresher / Campus (L1)', 'Entry / Fresher', undefined],
    ['SDE-1', 'Entry / Fresher', undefined],
    ['Mid-level', 'Mid-Level', undefined],
    ['Mid-Level', 'Mid-Level', undefined],
    ['L4', 'Mid-Level', undefined],
    ['Senior', 'Senior', undefined],
    ['L5 (Senior)', 'Senior', undefined],
    ['Staff', 'Lead / Staff', undefined],
    ['Principal', 'Lead / Staff', undefined],
    ['Engineering Manager', 'Manager', undefined],
    ['Director / Leadership', 'Manager', undefined],
    ['DevOps Engineer', 'Unspecified', 'DevOps Engineer'],
    ['Data Scientist', 'Unspecified', 'Data Scientist'],
  ] as const)('%s -> %s', (raw, level, family) => {
    const out = normalizeDisplayLevel(raw as string | undefined);
    expect(out.level).toBe(level);
    expect(out.jobFamily).toBe(family);
  });

  it('puts every TalentLens role level in the closed set', () => {
    const bad = COMPANIES.flatMap((c) => (c.roles || []).map((r: any) => r.level)).filter((l) => !DISPLAY_LEVELS.includes(l));
    expect([...new Set(bad)].slice(0, 10)).toEqual([]);
  });
});
