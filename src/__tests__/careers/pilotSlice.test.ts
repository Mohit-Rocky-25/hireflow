import { describe, it, expect } from 'vitest';
import { careers } from '../../careers-core';
import { CATALOG_COMPANIES } from '../../data/companyCatalog';

describe('Careers Platform — Stage 4 Pilot Slice Across 4 Consumers', () => {
  const pilotProgramIds = ['tcs-ninja', 'flipkart-sde1', 'tatamotors-get'];

  it('proves all 3 pilot programs exist and have complete schema contracts', () => {
    for (const pid of pilotProgramIds) {
      const prog = careers.programs.get(pid);
      expect(prog).toBeDefined();
      expect(prog!.id).toBe(pid);
      expect(prog!.companyId).toBeDefined();
      expect(prog!.programName).toBeDefined();
      expect(prog!.roleTitle).toBeDefined();
      expect(prog!.eligibility).toBeDefined();
      expect(prog!.skillTopics!.length).toBeGreaterThan(0);
      expect(prog!.provenance.sources.length).toBeGreaterThanOrEqual(1);
    }
  });

  // Owner decision, 23 Dec 2026: a figure is shown only when the employer's own page states it.
  it('Consumer 1: a confirmed program shows what its page states and nothing else', () => {
    const tcs = careers.programs.get('tcs-ninja')!;
    expect(careers.programs.isConfirmed('tcs-ninja')).toBe(true);
    expect([tcs.compensation.fixedMinLPA, tcs.compensation.fixedMaxLPA]).toEqual([3.4, 3.6]);
    expect(tcs.eligibility.minCgpa).toBe(6);
    expect(tcs.training.bondAmountINR).toBeNull();
    expect(tcs.selectionProcess).toEqual([]);
    expect(careers.trajectories.forProgram('tcs-ninja')).toEqual([]);
    // Cognizant's page describes the program but states no pay or cut-offs.
    const genc = careers.programs.get('cognizant-genc')!;
    expect([genc.compensation.fixedMinLPA, genc.eligibility.minCgpa, genc.eligibility.backlogPolicy]).toEqual([null, null, null]);
  });

  it('no unconfirmed program shows a pay, cut-off, bond, round or date', () => {
    const rest = careers.programs.query((p) => !careers.programs.isConfirmed(p.id));
    expect(rest).toHaveLength(52);
    for (const p of rest) {
      expect(Object.values(p.compensation).filter((v) => typeof v === 'number'), p.id).toEqual([]);
      expect([p.eligibility.minCgpa, p.eligibility.minPercentage, p.eligibility.backlogPolicy, p.eligibility.gapYearPolicy, p.eligibility.notes], p.id).toEqual([null, null, null, null, null]);
      expect([...p.eligibility.graduationYears, ...p.selectionProcess, ...p.trajectory, ...p.seasons.typicalMonths], p.id).toEqual([]);
      expect(Object.values(p.training).filter((v) => v !== null), p.id).toEqual([]);
      expect(careers.eligibility.check({ cgpa: 9, backlogs: 0, branchCode: 'CSE', gradYear: 2027 }, p.id).status, p.id).toBe('unknown');
    }
  });

  it('a company role made from an unconfirmed program never borrows another pay figure', () => {
    const roles = CATALOG_COMPANIES.flatMap((c) => c.roles).filter((r) => /has not confirmed its pay/.test(r.desc ?? ''));
    expect(roles.length).toBeGreaterThan(40);
    for (const role of roles) {
      expect((role as { compensation?: string }).compensation, role.title).toBe('Not confirmed');
    }
  });

  it('Consumer 2 (TalentLens): evaluates candidate eligibility and exposes competencies', () => {
    const eligibleFacts = { cgpa: 8.0, backlogs: 0, branchCode: 'CSE', gradYear: 2026 };
    const check1 = careers.eligibility.check(eligibleFacts, 'tcs-ninja');
    expect(check1.status).toBe('eligible');

    const lowCgpaFacts = { cgpa: 5.5, backlogs: 0, branchCode: 'CSE', gradYear: 2026 };
    const check2 = careers.eligibility.check(lowCgpaFacts, 'tcs-ninja');
    expect(check2.status).toBe('ineligible');
    expect(check2.reasons.some((r) => r.includes('CGPA'))).toBe(true);

    const comps = careers.competencies.forRole('tcs-ninja');
    expect(comps).toBeDefined();
    expect(comps['java']).toBe('working');
  });

  it('Consumer 3 (ATS Resume Roaster): derives keywords dynamically without hand maintenance', () => {
    const flipkartKeywords = careers.keywords.forRole('flipkart-sde1');
    expect(flipkartKeywords.length).toBeGreaterThan(0);
    // Should include keywords derived from dsa, systemdesign, java
    expect(flipkartKeywords).toContain('dsa');
    expect(flipkartKeywords).toContain('microservices');
  });

  it('Consumer 4 (Program Quick Load): loads program profile and requirements basis', () => {
    const getProg = careers.programs.get('tatamotors-get');
    expect(getProg).toBeDefined();
    expect(getProg!.roleFamily).toBe('core-mechanical');

    const tataKeywords = careers.keywords.forRole('tatamotors-get');
    expect(tataKeywords.length).toBeGreaterThan(0);
  });

  it('Unified Parity: all four consumers see identical metadata and provenance badge info', () => {
    for (const pid of pilotProgramIds) {
      const meta = careers.meta.forEntity('program', pid);
      expect(meta).toBeDefined();
      expect(meta!.confidence).toBe('high');
      expect(meta!.sources.length).toBeGreaterThanOrEqual(1);
      expect(meta!.lastVerified).toBe('2026-10-10');
    }
  });
});
