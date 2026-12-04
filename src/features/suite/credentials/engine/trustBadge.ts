// ============================================================
// Credential & Opportunity Engine — Effective Trust Badge
// Single source of truth for "is this record verified?" and which trust
// badge a record may show. A record's claimed `trust` level can never
// exceed what its `verificationStatus` supports:
//   verified / checked-manually -> claimed trust shown as-is
//   needs-recheck               -> capped at "Reported · needs recheck"
//   unverified                  -> "Unverified"
//   expired                     -> "Expired"
// ============================================================

import type { OpportunityRecord, TrustLevel, VerificationStatus } from '../types';

export type EffectiveTrustLevel =
  | 'verified_official'
  | 'verified_multi_source'
  | 'reported_single_source'
  | 'needs_recheck'
  | 'unverified_recurring'
  | 'expired';

export type TrustTone = 'verified' | 'reported' | 'recheck' | 'unverified' | 'expired';

export interface EffectiveTrustBadge {
  level: EffectiveTrustLevel;
  label: string;
  tone: TrustTone;
  /** The trust level the data record claims, before the status cap. */
  claimed: TrustLevel;
  verificationStatus: VerificationStatus;
}

type TrustInput = Pick<OpportunityRecord, 'verificationStatus'> &
  Partial<Pick<OpportunityRecord, 'trust' | 'confidence'>>;

const TRUST_RANK: Record<TrustLevel, number> = {
  unverified_recurring: 0,
  reported_single_source: 1,
  verified_multi_source: 2,
  verified_official: 3,
};

/** Filter options for the classic "Trust Level" select, in display order. */
export const EFFECTIVE_TRUST_OPTIONS: Array<{ value: EffectiveTrustLevel; label: string }> = [
  { value: 'verified_official', label: 'Verified official' },
  { value: 'verified_multi_source', label: 'Verified (multiple sources)' },
  { value: 'reported_single_source', label: 'Single-source reported' },
  { value: 'needs_recheck', label: 'Reported · needs recheck' },
  { value: 'unverified_recurring', label: 'Unverified' },
  { value: 'expired', label: 'Expired' },
];

/** The trust level the record claims (legacy fallback derived from `confidence`). */
export function getClaimedTrust(opp: TrustInput): TrustLevel {
  if (opp.trust) return opp.trust;
  return opp.confidence === 'high' ? 'verified_official' : 'reported_single_source';
}

/**
 * True only when a human or verified source check backs the record.
 * `checked-manually` (named checker + date + source URL) counts as verified;
 * `needs-recheck`, `unverified` and `expired` do not.
 */
export function isVerified(opp: Pick<OpportunityRecord, 'verificationStatus'>): boolean {
  return opp.verificationStatus === 'verified' || opp.verificationStatus === 'checked-manually';
}

function badgeFor(level: TrustLevel): Pick<EffectiveTrustBadge, 'level' | 'label' | 'tone'> {
  switch (level) {
    case 'verified_official':
      return { level, label: 'Verified official', tone: 'verified' };
    case 'verified_multi_source':
      return { level, label: 'Verified (multiple sources)', tone: 'verified' };
    case 'reported_single_source':
      return { level, label: 'Single-source reported', tone: 'reported' };
    case 'unverified_recurring':
    default:
      return { level: 'unverified_recurring', label: 'Unverified', tone: 'unverified' };
  }
}

/** badge = min(claimed trust, cap implied by verificationStatus). */
export function getEffectiveTrustBadge(opp: TrustInput): EffectiveTrustBadge {
  const claimed = getClaimedTrust(opp);
  const status = opp.verificationStatus;
  const base = { claimed, verificationStatus: status };

  if (status === 'expired') {
    return { ...base, level: 'expired', label: 'Expired', tone: 'expired' };
  }
  if (status === 'unverified') {
    return { ...base, ...badgeFor('unverified_recurring') };
  }
  if (isVerified(opp)) {
    return { ...base, ...badgeFor(claimed) };
  }
  // needs-recheck (and any unknown status): never above "reported".
  if (TRUST_RANK[claimed] > TRUST_RANK.reported_single_source) {
    return { ...base, level: 'needs_recheck', label: 'Reported · needs recheck', tone: 'recheck' };
  }
  return { ...base, ...badgeFor(claimed) };
}
