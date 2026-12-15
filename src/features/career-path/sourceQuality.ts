// ============================================================
// Career Path — ladder source quality classification
// Decides what provenance badge a ladder level may honestly show.
// ============================================================

import type { CareerLevel, SourceReference } from '../../data/careerLadders/types';
import { LADDER_SOURCE_RULES } from '../../config/careerPath';

export type LadderSourceQuality = 'page-sourced' | 'crowdsourced-estimate' | 'needs-recheck';

function normalise(url: string): string {
  return url.trim().replace(/\/+$/, '').toLowerCase();
}

/**
 * True only when the URL points at a specific page: external host, a path
 * beyond the site root / index page, and not a known generic aggregate page.
 */
export function isPageSpecificSourceUrl(url: string): boolean {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return false;
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
  const host = parsed.hostname.toLowerCase();
  if ((LADDER_SOURCE_RULES.placeholderHosts as readonly string[]).some((h) => host === h || host.endsWith(`.${h}`))) {
    return false;
  }
  const generic = (LADDER_SOURCE_RULES.genericAggregateUrls as readonly string[]).map(normalise);
  if (generic.includes(normalise(url))) return false;

  const segments = parsed.pathname.split('/').filter(Boolean);
  if (segments.length === 0) return false;
  const last = segments[segments.length - 1].toLowerCase();
  if ((LADDER_SOURCE_RULES.indexPathSegments as readonly string[]).includes(last)) return false;
  return true;
}

/** Classifies a level's sources into the badge it is allowed to show. */
export function classifyLadderSources(sources: readonly SourceReference[] | undefined): LadderSourceQuality {
  const list = sources ?? [];
  if (list.length === 0) return 'needs-recheck';
  if (list.some((s) => isPageSpecificSourceUrl(s.url))) return 'page-sourced';
  const hasExternal = list.some((s) => {
    try {
      const host = new URL(s.url).hostname.toLowerCase();
      return !(LADDER_SOURCE_RULES.placeholderHosts as readonly string[]).includes(host);
    } catch {
      return false;
    }
  });
  return hasExternal ? 'crowdsourced-estimate' : 'needs-recheck';
}

// ── Pay display by source quality (D4) ────────────────────────────────────────

export interface PayDisplay {
  kind: 'range' | 'withheld';
  text: string;
  status: LadderSourceQuality;
  /** Only sourced or crowdsourced levels may show a median. */
  showMedian: boolean;
  /** Only page-sourced levels may show the base / bonus / stock split. */
  showSplit: boolean;
}

const LAKH = 100_000;
const lpa = (rupees: number) => `₹${(rupees / LAKH).toFixed(rupees % LAKH === 0 ? 0 : 1)} LPA`;

/** The quality a level's pay may claim: an "estimate" level is never better than needs-recheck. */
export function payQuality(level: Pick<CareerLevel, 'confidence' | 'sources'>): LadderSourceQuality {
  if (level.confidence === 'estimate') return 'needs-recheck';
  return classifyLadderSources(level.sources);
}

/**
 * How a level's pay may be shown. Needs-recheck levels show only a broad band rounded out to whole
 * 5-lakh steps, labelled a rough estimate: never a median or a base/stock split, never a new number.
 */
export function payDisplay(level: Pick<CareerLevel, 'confidence' | 'sources' | 'comp'>): PayDisplay {
  const status = payQuality(level);
  const t = level.comp?.total;
  if (!t || !(t.p25 > 0) || !(t.p75 > 0)) {
    return { kind: 'withheld', text: 'Pay not known', status, showMedian: false, showSplit: false };
  }
  if (status === 'needs-recheck') {
    const step = 5 * LAKH;
    const lo = Math.max(step, Math.floor(t.p25 / step) * step);
    const hi = Math.max(lo + step, Math.ceil(t.p75 / step) * step);
    return { kind: 'range', text: `${lpa(lo)} – ${lpa(hi)} (rough estimate, needs recheck)`, status, showMedian: false, showSplit: false };
  }
  const label = status === 'page-sourced' ? 'sourced' : 'crowdsourced estimate';
  return {
    kind: 'range',
    text: `${lpa(t.p25)} – ${lpa(t.p75)} (${label})`,
    status,
    showMedian: true,
    showSplit: status === 'page-sourced',
  };
}
