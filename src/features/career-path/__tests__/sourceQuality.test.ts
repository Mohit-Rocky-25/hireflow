// CP-03 (audit 2026-12-04): ladder badges may only claim page-level sourcing
// when a source URL points at a specific page, not a site root/index.
import { describe, it, expect } from 'vitest';
import { isPageSpecificSourceUrl, classifyLadderSources } from '../sourceQuality';
import { ALL_COMPANY_LADDERS } from '../../../data/careerLadders';

const src = (url: string) => ({ name: 'x', url, retrievedAt: '2026-01-01', extractedFields: ['comp'] as const });

describe('ladder source quality', () => {
  it('rejects site roots, index pages, generic aggregates and internal placeholders', () => {
    expect(isPageSpecificSourceUrl('https://www.ambitionbox.com')).toBe(false);
    expect(isPageSpecificSourceUrl('https://www.ambitionbox.com/salaries')).toBe(false);
    expect(isPageSpecificSourceUrl('https://www.glassdoor.co.in/Salaries/index.htm')).toBe(false);
    expect(isPageSpecificSourceUrl('https://www.levels.fyi/t/software-engineer/locations/india')).toBe(false);
    expect(isPageSpecificSourceUrl('https://hireflow.internal/companies/stripe/ladder')).toBe(false);
    expect(isPageSpecificSourceUrl('not a url')).toBe(false);
  });

  it('accepts a page-specific URL', () => {
    expect(isPageSpecificSourceUrl('https://www.levels.fyi/companies/google/salaries/software-engineer/levels/l4/locations/india')).toBe(true);
  });

  it('classifies sources into badges', () => {
    expect(classifyLadderSources([])).toBe('needs-recheck');
    expect(classifyLadderSources([src('https://hireflow.internal/companies/x/ladder')])).toBe('needs-recheck');
    expect(classifyLadderSources([src('https://www.ambitionbox.com/salaries')])).toBe('crowdsourced-estimate');
    expect(classifyLadderSources([src('https://www.ambitionbox.com/salaries'), src('https://www.levels.fyi/companies/google/salaries/software-engineer')]))
      .toBe('page-sourced');
  });

  it('no longer marks every shipped level as verified', () => {
    const levels = ALL_COMPANY_LADDERS.flatMap((c) => c.levels);
    const pageSourced = levels.filter((l) => classifyLadderSources(l.sources) === 'page-sourced').length;
    expect(pageSourced).toBeLessThan(levels.length);
  });
});

import { payDisplay } from '../sourceQuality';

describe('payDisplay (D4)', () => {
  const comp = { currency: 'INR', region: 'IN', base: 1_800_000, variable: 0, stock: 400_000, total: { p25: 1_830_000, p50: 2_200_000, p75: 2_610_000 } } as any;
  const recheck = { confidence: 'estimate', sources: [], comp } as any;
  const page = { confidence: 'high', sources: [src('https://www.levels.fyi/companies/google/salaries/software-engineer/levels/l4/locations/india')], comp } as any;

  it('shows only a broad rounded band for a needs-recheck level, never a median or split', () => {
    const d = payDisplay(recheck);
    expect(d.status).toBe('needs-recheck');
    expect(d.text).toBe('₹15 LPA – ₹30 LPA (rough estimate, needs recheck)');
    expect(d.showMedian).toBe(false);
    expect(d.showSplit).toBe(false);
  });

  it('shows the sourced range and split for a page-sourced level', () => {
    const d = payDisplay(page);
    expect(d.text).toMatch(/18\.3 LPA – ₹26\.1 LPA \(sourced\)/);
    expect(d.showSplit).toBe(true);
  });

  it('withholds pay when there is no number', () => {
    expect(payDisplay({ ...recheck, comp: { ...comp, total: { p25: 0, p50: 0, p75: 0 } } }).kind).toBe('withheld');
  });
});

import { synthesizeCompanyLadder } from '../../../data/careerLadders/synthesizer';

describe('synthesised ladders do not invent facts', () => {
  it('leaves stall rate, review cadence and joining bonus unknown', () => {
    const ladder: any = synthesizeCompanyLadder({ id: 'acme', name: 'Acme', industry: 'Technology', tier: 'Startup', avgPackage: '₹10-20 LPA', roles: [] } as any);
    for (const l of ladder.levels) {
      expect(l.timeInLevel.stallRatePct).toBeNull();
      expect(l.promotionProcess.cadence).toBeNull();
      expect(l.comp.joiningBonus).toBeUndefined();
      expect(l.confidence).toBe('estimate');
    }
  });
});
