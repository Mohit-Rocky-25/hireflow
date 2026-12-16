import { describe, it, expect } from 'vitest';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { activeTabHref, MobileTabBar, PRIMARY_TABS } from './MobileTabBar';
import { LEDGER_ROWS, LEDGER_CREDIT, ledgerFit, ledgerGrade } from '../../features/landing/EvidenceLedger';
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
  it('shows the Fit score and grade the V6 engine gives for the same rows', () => {
    const rows = LEDGER_ROWS.map((r) => ({ tag: r.tag, level: r.level }));
    expect(ledgerFit(LEDGER_ROWS)).toBe(fitFromLevels(rows, V6_PARAMS));
    expect(ledgerGrade(ledgerFit(LEDGER_ROWS)).letter).toBe(gradeFor(ledgerFit(LEDGER_ROWS), false, V6_PARAMS));
  });

  it('uses V6 credits for each level', () => {
    expect(LEDGER_CREDIT.project).toBe(V6_PARAMS.thetaProject);
    expect(LEDGER_CREDIT.listed).toBe(V6_PARAMS.thetaListed);
  });
});
