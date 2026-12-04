// ============================================================
// Career Path — honesty labels & display rules (audit 2026-12-04)
// Central place for copy/constants used by careerEngine and the
// Career Path UI so heuristics are always labelled consistently.
// ============================================================

/** How a promotion "probability" was produced. There is no sourced dataset behind it. */
export const CAREER_PATH_PROBABILITY_BASIS = 'template-stall-estimate-unsourced' as const;
export type CareerPathProbabilityBasis = typeof CAREER_PATH_PROBABILITY_BASIS | 'not-applicable';

export const CAREER_PATH_LABELS = {
  /** Suffix for any per-level stall rate we display. */
  stallRateEstimate: 'template estimate, unsourced',
  /** Shown for cross-company (lateral) steps: we do not model another company's hiring bar. */
  externalHiringBarNotModelled: 'External hiring bar — not modelled',
  /** Suffix for promotion-pace figures derived from ladder time-in-level data. */
  ladderEstimate: 'ladder estimate',
  /** Badge for ladder data whose sources are only site roots / index pages. */
  crowdsourcedEstimate: 'Crowdsourced estimate',
  /** Badge for ladder data with no usable source at all. */
  needsRecheck: 'Needs recheck',
  /** Badge for ladder data with at least one page-specific source URL. */
  pageSourced: 'Page-specific source',
} as const;

/** Ordering used to pick the "best" entry likelihood across routes. */
export const ENTRY_LIKELIHOOD_RANK = { High: 3, Medium: 2, Low: 1 } as const;

/**
 * Source-quality rules for ladder data badges. A level may only be shown as
 * "page-sourced" if at least one source URL points at a specific page — not a
 * site root, an index page, a generic all-company aggregate, or an internal placeholder.
 */
export const LADDER_SOURCE_RULES = {
  /** Hosts that are internal placeholders, never external evidence. */
  placeholderHosts: ['hireflow.internal'],
  /** Last path segments that denote an index/landing page rather than a specific page. */
  indexPathSegments: ['', 'index', 'index.htm', 'index.html', 'salaries', 'careers', 'placements', 'jobs'],
  /** Specific URLs known to be generic, all-company aggregate pages (not company/level-specific). */
  genericAggregateUrls: [
    'https://www.levels.fyi/t/software-engineer/locations/india',
    'https://www.geeksforgeeks.org/campus-placement-preparation/',
  ],
} as const;
