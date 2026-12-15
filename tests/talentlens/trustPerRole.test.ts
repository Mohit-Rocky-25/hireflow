import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { COMPANIES } from '../../src/pages/demo/talentLensData';
import { isPageSpecificSourceUrl } from '../../src/features/career-path/sourceQuality';

describe('TalentLens trust is per role, not per company', () => {
  it('never labels a role with a placeholder hireflow.internal source', () => {
    const bad = COMPANIES.flatMap((c) => c.roles || []).filter((r: any) => /hireflow\.internal/.test(r.sourceUrl || ''));
    expect(bad.length).toBe(0);
    const badCo = COMPANIES.filter((c: any) => /hireflow\.internal/.test(c.sourceUrl || ''));
    expect(badCo.map((c) => c.id)).toEqual([]);
  });

  it('does not mark a whole curated company verified because a live feed or campus program was attached', () => {
    const mixed = COMPANIES.filter((c: any) => (c.liveRoleCount || c.campusProgramsCount) && (c.roles || []).some((r: any) => !r.sourceUrl));
    for (const c of mixed as any[]) {
      expect(c.liveRoleCount ?? c.campusProgramsCount).toBeGreaterThan(0);
      expect(['live_verified', 'campus_verified']).not.toContain(c.dataStatus);
    }
  });

  it('counts live roles and campus programs on the company', () => {
    const live = COMPANIES.filter((c: any) => c.isLiveFeedActive);
    expect(live.length).toBeGreaterThan(0);
    for (const c of live as any[]) expect(typeof c.liveRoleCount).toBe('number');
  });

  it('gives live employers no package that has no source', () => {
    const src = fs.readFileSync('src/data/market/liveDataLoader.ts', 'utf8');
    expect(src).not.toMatch(/avgPackage:\s*'₹/);
  });

  it('shows "Sourced" only for a page-specific source and never invents a date', () => {
    const card = fs.readFileSync('src/pages/demo/components/ExperiencedRoleCard.tsx', 'utf8');
    expect(card).not.toMatch(/'Oct 2026'/);
    expect(card).toMatch(/isPageSpecificSourceUrl/);
    expect(isPageSpecificSourceUrl('https://hireflow.internal/campus/x')).toBe(false);
  });
});
