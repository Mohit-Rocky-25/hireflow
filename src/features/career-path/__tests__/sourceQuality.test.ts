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
