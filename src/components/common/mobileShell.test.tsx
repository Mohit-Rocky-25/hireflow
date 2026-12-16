import { describe, it, expect } from 'vitest';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { activeTabHref, MobileTabBar, PRIMARY_TABS } from './MobileTabBar';
import { SAMPLE_REQUIREMENTS, SAMPLE_CREDIT, SAMPLE_FIT, SAMPLE_GRADE, sampleFit, sampleGrade } from '../../features/landing/premium/sampleScan';
import { fitFromLevels, gradeFor } from '../../features/ats/v6/score';
import { V6_PARAMS } from '../../features/ats/v6/params';

describe('Spruce phone shell', () => {
  it('maps routes to the right tab', () => {
    expect(activeTabHref('/')).toBe('/');
    expect(activeTabHref('/tools/resume-checker')).toBe('/tools/resume-checker');
    expect(activeTabHref('/demo/company/tcs')).toBe('/demo');
    expect(activeTabHref('/tools/career-path/student')).toBe('/tools/career-path');
    expect(activeTabHref('/tools/build-briefs')).toBeNull();
  });

  it('renders four tabs and a More button', () => {
    const html = renderToString(
      <MemoryRouter initialEntries={['/demo']}>
        <MobileTabBar />
      </MemoryRouter>
    );
    for (const t of PRIMARY_TABS) expect(html).toContain(`>${t.label}<`);
    expect(html).toContain('More');
    expect(html).toContain('aria-current="page"');
  });
});

describe('Landing example scan', () => {
  it('shows the Fit score and grade the V6 formula gives for the same rows', () => {
    const rows = SAMPLE_REQUIREMENTS.map((r) => ({ tag: 'required' as const, level: r.level }));
    expect(sampleFit(SAMPLE_REQUIREMENTS)).toBe(fitFromLevels(rows, V6_PARAMS));
    expect(sampleFit(SAMPLE_REQUIREMENTS)).toBe(SAMPLE_FIT);
    expect(sampleGrade(SAMPLE_FIT)).toBe(gradeFor(SAMPLE_FIT, false, V6_PARAMS));
    expect(SAMPLE_GRADE).toBe(sampleGrade(SAMPLE_FIT));
  });

  it('uses V6 credits for each level', () => {
    expect(SAMPLE_CREDIT.project).toBe(V6_PARAMS.thetaProject);
    expect(SAMPLE_CREDIT.listed).toBe(V6_PARAMS.thetaListed);
  });
});

