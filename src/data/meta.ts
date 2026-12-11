/**
 * HireFlow Platform Metadata & Data Provenance Constants
 * Single source of truth for platform company counts, audit tiers, and catalog snapshot dates.
 * Follows Rule 1 & Rule 2: No over-marketing, no fabricated counts.
 */

export const ATS_CATALOG_SNAPSHOT_DATE = 'October 2026';

export const PLATFORM_DATA_META = {
  atsCatalogSnapshotDate: ATS_CATALOG_SNAPSHOT_DATE,
  // Counts of the TalentLens employer catalogue (src/pages/demo/talentLensData.ts),
  // the one list users browse. Every count shown in the UI comes from here.
  // tests/unit/catalogCounts.test.ts recomputes them from the data and fails if
  // they drift, so update these numbers whenever companies or roles change.
  companyCounts: {
    totalPlatformListings: 231, // every employer in the catalogue
    fullProfiles: 226, // employers with a full profile page (not a directory-only listing)
    basicListings: 5, // directory records only (name, sector, careers link)
    sourcedProfiles: 150, // checked against public sources (sourced, live-verified, campus-verified)
    legacyProfiles: 81, // legacy profiles still waiting for a manual source check
    employersWithRoles: 218, // employers that list at least one role
    totalRoles: 2072, // role listings across all employers (refresh when the live-company sync changes job counts)
  },
  // Sizes of the other catalogues the landing page names. tests/unit/catalogCounts.test.ts recomputes
  // them from the data, so a stale number fails the build instead of reaching users.
  catalogCounts: {
    buildBriefs: 164, // src/features/suite/briefs (ALL_PROJECT_BRIEFS)
    opportunities: 202, // src/features/suite/credentials/data/opportunitiesData (ALL_OPPORTUNITIES)
    skillsRecognised: 344, // ATS skill taxonomy (ALL_TAXONOMY_SKILLS)
  },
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

