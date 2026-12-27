// The public site while the ATS Roaster and TalentLens are held back (src/config/heldTools.ts).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const at = async (node: React.ReactElement, url = '/') => {
  const { MemoryRouter } = await import('react-router-dom');
  return renderToStaticMarkup(<MemoryRouter initialEntries={[url]}>{node}</MemoryRouter>);
};

describe('held tools', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv('VITE_HOLD_TOOLS', '1');
  });
  afterEach(() => vi.unstubAllEnvs());

  it('knows which links lead to them', async () => {
    const { heldToolAt } = await import('../../src/config/heldTools');
    expect(heldToolAt('/tools/resume-checker?company=x&role=y')).toBe('roaster');
    expect(heldToolAt('/demo/company/google')).toBe('talentlens');
    expect(heldToolAt('/tools/build-briefs')).toBeNull();
    expect(heldToolAt('/my-space/scans')).toBeNull();
  });

  it('is off while developing, so both tools and their tests keep running', async () => {
    vi.stubEnv('VITE_HOLD_TOOLS', '');
    const { TOOLS_HELD, heldToolAt } = await import('../../src/config/heldTools');
    expect(TOOLS_HELD).toBe(false);
    expect(heldToolAt('/demo')).toBeNull();
  });

  it('draws no link to a held tool, and keeps the others', async () => {
    const { OpenLink } = await import('../../src/features/held/OpenLink');
    expect(await at(<OpenLink to="/tools/resume-checker">Scan</OpenLink>)).toBe('');
    expect(await at(<OpenLink to="/tools/build-briefs">Projects</OpenLink>)).toContain('Projects');
  });

  it('says coming soon and leads to what is open', async () => {
    const { ComingSoonPage } = await import('../../src/features/held/ComingSoonPage');
    const html = await at(<ComingSoonPage tool="roaster" />, '/tools/resume-checker');
    expect(html).toContain('Coming soon');
    for (const to of ['/tools/build-briefs', '/tools/credential-engine', '/tools/career-path']) expect(html).toContain(`href="${to}"`);
  });

  it('gives the phone app tabs that are all open', async () => {
    const { APP_TABS, tabFor, upFrom } = await import('../../src/features/mobile/appNav');
    const { heldToolAt } = await import('../../src/config/heldTools');
    expect(APP_TABS.filter((t) => heldToolAt(t.href))).toEqual([]);
    for (const t of APP_TABS) expect(tabFor(t.href)).toBe(t.id);
    expect(upFrom('/demo/company/google', '')).toBe('/');
  });

  it('never leaves My Space without a next step', async () => {
    const { getNextBestAction } = await import('../../src/features/my-space/mySpaceSelectors');
    expect(getNextBestAction([], [], []).actionUrl).toBe('/tools/build-briefs');
    const audit = { id: 'a', targetKey: 't', overallScore: 40, createdAt: '2026-12-01', jd: { company: 'X', roleTitle: 'Y' }, gaps: [{ id: 'g', label: 'Weak bullet', category: 'impact' }] };
    expect(getNextBestAction([audit as never], [], []).actionUrl).toBe('/tools/build-briefs');
  });
});
