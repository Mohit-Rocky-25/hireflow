// ============================================================
// Classic trust badge — renders the *effective* trust level
// (claimed trust capped by verificationStatus). See engine/trustBadge.ts.
// ============================================================

import React from 'react';
import { Check, ShieldCheck, AlertTriangle, RotateCcw, Info } from 'lucide-react';
import type { OpportunityRecord } from '../types';
import { getEffectiveTrustBadge } from '../engine/trustBadge';

const TONE_CLASSES: Record<string, string> = {
  verified: 'bg-success-text/15 text-success-text dark:text-success-text border-success-text/30',
  reported: 'bg-warning-text/15 text-warning-text dark:text-warning-text border-warning-text/30',
  recheck: 'bg-warning-text/15 text-warning-text dark:text-warning-text border-warning-text/30',
  unverified: 'bg-mid-gray/15 text-silver dark:text-silver border-mid-gray/30',
  expired: 'bg-danger-text/15 text-danger-text dark:text-danger-text border-danger-text/30',
};

export function TrustBadge({ opportunity }: { opportunity: OpportunityRecord }) {
  const badge = getEffectiveTrustBadge(opportunity);
  const Icon =
    badge.level === 'verified_official'
      ? Check
      : badge.level === 'verified_multi_source'
      ? ShieldCheck
      : badge.tone === 'recheck'
      ? RotateCcw
      : badge.tone === 'reported'
      ? Info
      : AlertTriangle;

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-black rounded-lg border ${TONE_CLASSES[badge.tone]}`}
      title={
        badge.tone === 'recheck'
          ? 'Listed source has not been re-checked recently; confirm dates and fees on the official site.'
          : undefined
      }
    >
      <Icon className="w-3.5 h-3.5" />
      <span>{badge.label}</span>
    </span>
  );
}
