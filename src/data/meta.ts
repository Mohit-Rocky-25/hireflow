/**
 * HireFlow Platform Metadata & Data Provenance Constants
 * Single source of truth for platform company counts, audit tiers, and catalog snapshot dates.
 * Follows Rule 1 & Rule 2: No over-marketing, no fabricated counts.
 */

import { GENERATED_CATALOG_COUNTS, GENERATED_COMPANY_COUNTS } from './meta.generated';

export const ATS_CATALOG_SNAPSHOT_DATE = 'October 2026';

export const PLATFORM_DATA_META = {
  atsCatalogSnapshotDate: ATS_CATALOG_SNAPSHOT_DATE,
  // Counts of the TalentLens employer catalogue and the other catalogues the landing page names.
  // They are generated from the data by scripts/data/build-platform-meta.ts (npm run data:meta),
  // and tests/unit/catalogCounts.test.ts recomputes them, so a stale number fails the build.
  companyCounts: GENERATED_COMPANY_COUNTS,
  catalogCounts: GENERATED_CATALOG_COUNTS,
  definitions: {
    fullProfile:
      'Detailed company profile containing role taxonomy, level ladders, competency rubrics, and salary estimate ranges.',
    basicListing:
      'Basic directory listing providing employer name, sector, official career link, and ATS family.',
    atsCatalog:
      `ATS provider used by employer based on static platform audit snapshot (${ATS_CATALOG_SNAPSHOT_DATE}).`,
    salaryEstimate:
      'Salary ranges are estimates based on public compensation reports and community disclosures. Actual compensation varies by candidate, campus, and negotiation.',
  },
} as const;

export const ATS_LABEL_TEXT = `ATS used by employer (from static catalogue, as of ${ATS_CATALOG_SNAPSHOT_DATE})`;

/** "2,077" style formatting for counts shown in the UI. */
export function formatCount(n: number): string {
  return n.toLocaleString('en-IN');
}

export function getCompanyCountsSummary(): string {
  const { fullProfiles, basicListings } = PLATFORM_DATA_META.companyCounts;
  return `${fullProfiles} company profiles & ${basicListings} directory listings`;
}

