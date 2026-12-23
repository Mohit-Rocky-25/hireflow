import { describe, it, expect, beforeEach } from 'vitest';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { MobileShell } from '../MobileShell';
import { APP_TABS, isTabRoot, tabFor, titleFor, upFrom } from '../appNav';
import { useAuthStore } from '../../auth/useAuthStore';

const at = (path: string) =>
  renderToString(
    <MemoryRouter initialEntries={[path]}>
      <MobileShell />
    </MemoryRouter>
  );

describe('phone app: which tab a page belongs to', () => {
  it('maps every kind of page', () => {
    expect(tabFor('/')).toBe('home');
    expect(tabFor('/tools/resume-checker')).toBe('check');
    expect(tabFor('/demo/company/tcs')).toBe('companies');
    expect(tabFor('/tools/career-path/role-ladders')).toBe('career');
    expect(tabFor('/tools/build-briefs')).toBe('career');
    expect(tabFor('/tools/offer-calculator')).toBe('career');
    expect(tabFor('/tools/cgpa-calculator')).toBe('career');
    expect(tabFor('/my-space/scans')).toBe('you');
    expect(tabFor('/privacy')).toBe('you');
    expect(tabFor('/no-such-page')).toBeNull();
  });

  it('names pages in plain words', () => {
    expect(titleFor('/tools/resume-checker')).toBe('Resume check');
    expect(titleFor('/tools/build-briefs/method')).toBe('How we check projects');
    expect(titleFor('/my-space/plan')).toBe('My Space');
  });
});

describe('phone app: the back arrow', () => {
  beforeEach(() => useAuthStore.setState({ status: 'guest' }));

  it('is missing on the opening page and on every tab, and present under them', () => {
    for (const t of APP_TABS) {
      expect(isTabRoot(t.href)).toBe(true);
      expect(at(t.href)).not.toContain('aria-label="Go back"');
    }
    for (const p of ['/demo/company/tcs', '/tools/career-path/role-ladders', '/my-space', '/privacy']) {
      expect(isTabRoot(p)).toBe(false);
      expect(at(p)).toContain('aria-label="Go back"');
    }
  });

  it('goes one level up when a page was opened directly', () => {
    expect(upFrom('/demo/company/tcs', '')).toBe('/demo');
    expect(upFrom('/demo/company/tcs', '?view=analysis')).toBe('/demo/company/tcs');
    expect(upFrom('/tools/career-path/role-ladders', '')).toBe('/tools/career-path');
    expect(upFrom('/tools/offer-calculator', '')).toBe('/tools/career-path');
    expect(upFrom('/tools/offer-calculator/rules', '')).toBe('/tools/offer-calculator');
    expect(upFrom('/my-space/scans', '')).toBe('/my-space');
    expect(upFrom('/my-space', '')).toBe('/you');
    expect(upFrom('/terms', '')).toBe('/you');
  });

  it('every step up ends at a tab', () => {
    for (const start of ['/demo/company/tcs', '/tools/offer-calculator/rules', '/tools/build-briefs/method', '/my-space/scans', '/tools', '/methodology']) {
      let p = start;
      for (let i = 0; i < 6 && !isTabRoot(p); i++) p = upFrom(p, '');
      expect(isTabRoot(p)).toBe(true);
    }
  });
});

describe('phone app: the bottom bar', () => {
  it('shows the five places and marks the current one', () => {
    const html = at('/demo');
    for (const t of APP_TABS) expect(html).toContain(`>${t.label}<`);
    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
  });

  it('stays out of the way while signing in', () => {
    expect(at('/auth/callback')).toBe('');
  });
});
