import { describe, it, expect } from 'vitest';
import { COMPANIES } from '../../src/pages/demo/talentLensData';
import { CATALOG_COMPANIES } from '../../src/data/companyCatalog';
import { PLATFORM_DATA_META } from '../../src/data/meta';
import { careers } from '../../src/careers-core';
import { employerKey } from '../../src/data/employerMerges';
import { deduplicateCompanies } from '../../src/lib/companySearchEngine';
import { findCompanyBySlug } from '../../src/pages/demo/talentLensEngine';

// Every employer/role count in the UI comes from PLATFORM_DATA_META. These tests
// recompute the numbers from the data so the UI cannot drift out of sync again.
const counts = PLATFORM_DATA_META.companyCounts;
const isBasic = (c: any) => c.depth === 'basic' || c.isBasicListing;
const roleTotal = (list: any[]) => list.reduce((s, c) => s + (c.roles?.length ?? 0), 0);

describe('catalogue counts shown in the UI', () => {
  it('match the TalentLens catalogue', () => {
    expect(counts.totalPlatformListings).toBe(COMPANIES.length);
    expect(counts.basicListings).toBe(COMPANIES.filter(isBasic).length);
    expect(counts.fullProfiles).toBe(COMPANIES.length - counts.basicListings);
    expect(counts.totalRoles).toBe(roleTotal(COMPANIES));
    expect(counts.employersWithRoles).toBe(COMPANIES.filter((c) => c.roles.length > 0).length);
    expect(counts.legacyProfiles).toBe(COMPANIES.filter((c) => c.dataStatus === 'legacy_unaudited').length);
    expect(counts.sourcedProfiles + counts.legacyProfiles).toBe(COMPANIES.length);
  });

  it('match what the TalentLens list shows after its own de-duplication', () => {
    expect(deduplicateCompanies(COMPANIES)).toHaveLength(counts.totalPlatformListings);
  });

  it('list every employer once', () => {
    const keys = COMPANIES.map((c) => employerKey(c.name));
    expect(keys.length - new Set(keys).size).toBe(0);
  });

  it('match the career-path registry', () => {
    const stats = careers.stats.counts();
    expect(stats.companies).toBe(counts.totalPlatformListings);
    expect(stats.roles).toBe(counts.totalRoles);
  });

  it('keep the light catalogue in sync with the TalentLens data (npx tsx scripts/audit/build-company-catalog.ts)', () => {
    expect(CATALOG_COMPANIES.map((c) => c.id)).toEqual(COMPANIES.map((c) => c.id));
    expect(roleTotal(CATALOG_COMPANIES)).toBe(counts.totalRoles);
  });

  it('copy facts into the light catalogue without inventing missing ones', () => {
    const byId = new Map(COMPANIES.map((c) => [c.id, c]));
    for (const lite of CATALOG_COMPANIES) {
      const src: any = byId.get(lite.id);
      expect(lite.avgPackage).toBe(src.avgPackage || undefined);
      expect(lite.indiaOffices).toEqual(src.indiaOffices || []);
      lite.roles.forEach((r, i) => expect(r.location).toBe(src.roles[i].location || undefined));
    }
  });

  it('still open an employer by the id of a record merged into it', () => {
    expect(findCompanyBySlug('microsoft_in', COMPANIES)?.name).toBe('Microsoft');
    expect(findCompanyBySlug('amazon_in', COMPANIES)?.name).toBe('Amazon');
    expect(careers.companies.get('goldman')?.id).toBe('goldman-sachs');
  });
});

describe('other catalogue counts shown on the landing page', () => {
  it('match the briefs, opportunities and skill catalogues', async () => {
    const { ALL_PROJECT_BRIEFS } = await import('../../src/features/suite/briefs/bundleBriefs');
    const { ALL_OPPORTUNITIES } = await import('../../src/features/suite/credentials/data/opportunitiesData');
    const { ALL_TAXONOMY_SKILLS } = await import('../../src/features/ats/knowledge/taxonomy');
    const { PATHWAYS_MANIFEST } = await import('../../src/pathways/facts/manifest.generated');
    expect(PLATFORM_DATA_META.catalogCounts.buildBriefs).toBe(ALL_PROJECT_BRIEFS.length);
    expect(PLATFORM_DATA_META.catalogCounts.opportunities).toBe(ALL_OPPORTUNITIES.length);
    expect(PLATFORM_DATA_META.catalogCounts.skillsRecognised).toBe(ALL_TAXONOMY_SKILLS.length);
    expect(PATHWAYS_MANIFEST.totalPrograms).toBeGreaterThan(0);
  });
});
