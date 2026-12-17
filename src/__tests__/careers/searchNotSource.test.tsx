import React from 'react';
import { describe, it, expect } from 'vitest';
import { renderToString } from 'react-dom/server';
import { DataBadge, isSearchUrl } from '../../careers-core/react/CareersContext';

const prov = (url: string, confidence = 'high') => ({
  confidence,
  lastVerified: '2026-10-10',
  dataYear: '2026',
  sources: [{ url, title: 't', publisher: 'p', type: 'official', accessed: '2026-10-10' }],
});

describe('a web search is not a source', () => {
  it('recognises search URLs', () => {
    expect(isSearchUrl('https://www.google.com/search?q=tcs+ladder')).toBe(true);
    expect(isSearchUrl('https://www.tcs.com/careers')).toBe(false);
  });

  it('never labels a google.com/search provenance Verified', () => {
    const html = renderToString(<DataBadge provenance={prov('https://www.google.com/search?q=x') as any} />);
    expect(html).not.toMatch(/Verified/);
    expect(html).toMatch(/Estimated/);
  });

  it('labels a real high-confidence source Sourced, never Verified (figures are not checked against it)', () => {
    const html = renderToString(<DataBadge provenance={prov('https://www.tcs.com/careers/india') as any} />);
    expect(html).toMatch(/Sourced/);
    expect(html).not.toMatch(/Verified/);
    expect(html).not.toMatch(/Estimated/);
  });
});
