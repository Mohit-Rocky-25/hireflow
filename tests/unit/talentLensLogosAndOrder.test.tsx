import { describe, it, expect } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { COMPANIES } from '../../src/pages/demo/talentLensData';
import FLAGSHIP_REGISTRY from '../../src/data/market/registry/flagshipRegistry.json';
import { deduplicateCompanies } from '../../src/lib/companySearchEngine';
import { orderByProminence } from '../../src/lib/companyProminence';
import {
  LOGO_COMPONENTS,
  WORDMARK_KEYS,
  hasCompanyLogo,
  logoTileTone,
  normalizeCompanyKey,
} from '../../src/components/common/CompanyLogo';
import { BRAND_MARKS, BRAND_WORDMARKS } from '../../src/components/common/companyLogosBrand';

function luminance(hex: string): number {
  let h = hex.replace('#', '');
  if (h.length === 3) h = [...h].map((c) => c + c).join('');
  const [r, g, b] = [0, 2, 4]
    .map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}
function markColours(key: string): string[] {
  const svg = renderToStaticMarkup(React.createElement(LOGO_COMPONENTS[key], { className: 'x' }));
  return [...svg.matchAll(/(?:fill|stroke|stop-color)="(#[0-9a-fA-F]{3,6}|white|black)"/g)].map((m) =>
    m[1] === 'white' ? '#ffffff' : m[1] === 'black' ? '#000000' : m[1],
  );
}

describe('TalentLens company logos', () => {
  it('every TalentLens company with roles has a real mark except the few with no vendorable logo', () => {
    // Employers added from a job board join every week. Those with a free mark have one; the rest show
    // an initials tile, never a drawn imitation.
    const fromBoards = new Set((FLAGSHIP_REGISTRY as Array<{ id: string; standalone?: boolean }>).filter((r) => r.standalone).map((r) => r.id));
    const missing = COMPANIES.filter((c) => c.roles.length > 0 && !hasCompanyLogo(c));
    for (const c of missing) if (fromBoards.has(c.id)) expect(c.logo, c.id).toMatch(/^[A-Z0-9]{1,2}$/);
    const withoutMark = missing.filter((c) => !fromBoards.has(c.id)).map((c) => c.id);
    // Glance, Druva and Affirm have no CC0 mark; they keep the initials tile.
    expect(withoutMark.sort()).toEqual(['druva', 'glance']);
  });

  it('employers added from job boards use their own mark where a free one exists', () => {
    for (const id of ['akamai', 'broadcom', 'couchbase', 'expedia', 'hackerrank', 'hp', 'newrelic', 'nokia', 'redhat', 'singlestore', 'snowflake', 'sumologic', 'ubisoft', 'verizon', 'wellsfargo', 'wise', 'fampay']) {
      const r = (FLAGSHIP_REGISTRY as Array<{ id: string; name: string }>).find((x) => x.id === id)!;
      expect(hasCompanyLogo(r), id).toBe(true);
    }
  });

  it('never shows another company\'s mark because of three letters inside a name', () => {
    expect(hasCompanyLogo({ id: 'highradius', name: 'HighRadius' })).toBe(false);
    expect(hasCompanyLogo({ id: 'imc', name: 'IMC Trading' })).toBe(false);
    expect(normalizeCompanyKey('analog_devices_india', 'Analog Devices India Product Development Private Limited')).toBe('analogdevices');
  });

  it('companies reported missing now resolve to a mark', () => {
    for (const id of ['okta', 'databricks', 'twilio', 'pagerduty', 'instacart', 'anthropic', 'roblox', 'gusto']) {
      const c = COMPANIES.find((x) => x.id === id);
      expect(c, id).toBeDefined();
      expect(hasCompanyLogo(c!), id).toBe(true);
    }
  });

  it('every mark is visible against the tile it is drawn on (3:1 marks, 4.5:1 wordmarks)', () => {
    const failures: string[] = [];
    for (const key of Object.keys(LOGO_COMPONENTS)) {
      const colours = markColours(key);
      if (!colours.length) continue;
      const tile = logoTileTone(key) === 'light' ? '#ffffff' : '#141416';
      const best = Math.max(...colours.map((c) => contrast(c, tile)));
      const isWordmark = WORDMARK_KEYS.has(key) || (BRAND_MARKS[key] && BRAND_WORDMARKS.has(key));
      const need = isWordmark ? 4.5 : 3;
      if (best < need) failures.push(`${key} ${best.toFixed(2)} < ${need} on ${tile}`);
    }
    expect(failures).toEqual([]);
  });

  it('dark brand colours move to a light tile instead of disappearing', () => {
    for (const key of ['razorpay', 'wipro', 'paypal', 'paytm', 'visa', 'samsung', 'cognizant', 'ibm']) {
      expect(logoTileTone(key), key).toBe('light');
    }
    expect(normalizeCompanyKey('paypal_india', 'PayPal (India)')).toBeTruthy();
  });
});

describe('TalentLens default browse order', () => {
  const ordered = orderByProminence(deduplicateCompanies(COMPANIES), hasCompanyLogo);

  it('keeps every company and is deterministic', () => {
    expect(ordered).toHaveLength(deduplicateCompanies(COMPANIES).length);
    const again = orderByProminence(deduplicateCompanies(COMPANIES), hasCompanyLogo);
    expect(again.map((c) => c.id)).toEqual(ordered.map((c) => c.id));
  });

  it('puts well-known, role-rich employers on the first screens', () => {
    const top30 = ordered.slice(0, 30).map((c) => c.name);
    for (const name of ['Google', 'Microsoft', 'Amazon', 'Databricks India', 'Okta India']) {
      expect(top30, name).toContain(name);
    }
    expect(ordered.slice(0, 30).every((c) => c.roles.length > 0)).toBe(true);
  });

  // Fixed numbers: how many jobs one employer has open changes with the daily sync.
  it('ranks by how well known an employer is and how many roles it has', () => {
    const roles = (n: number) => Array.from({ length: n }, (_, i) => i);
    const list = [
      { name: 'Quiet Unicorn', tier: 'Unicorn', roles: roles(6) },
      { name: 'Startup', tier: 'Startup', roles: roles(13) },
      { name: 'Busy Unicorn', tier: 'Unicorn', roles: roles(13) },
      { name: 'Giant', tier: 'FAANG', roles: roles(13) },
      { name: 'Empty Giant', tier: 'FAANG', roles: [] },
    ];
    expect(orderByProminence(list, () => true).map((c) => c.name)).toEqual(['Giant', 'Busy Unicorn', 'Quiet Unicorn', 'Startup', 'Empty Giant']);
  });

  it('places companies with no roles after every company with roles', () => {
    const firstEmpty = ordered.findIndex((c) => c.roles.length === 0);
    expect(firstEmpty).toBeGreaterThan(0);
    expect(ordered.slice(firstEmpty).every((c) => c.roles.length === 0)).toBe(true);
  });

  it('does not put two listings of the same brand next to each other at the top', () => {
    const stem = (n: string) => (n.toLowerCase().match(/[a-z0-9]+/) ?? [''])[0];
    const top = ordered.slice(0, 40).map((c) => stem(c.name));
    expect(top.some((s, i) => i > 0 && s === top[i - 1])).toBe(false);
  });
});
