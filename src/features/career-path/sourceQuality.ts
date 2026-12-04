// ============================================================
// Career Path — ladder source quality classification
// Decides what provenance badge a ladder level may honestly show.
// ============================================================

import type { SourceReference } from '../../data/careerLadders/types';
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
