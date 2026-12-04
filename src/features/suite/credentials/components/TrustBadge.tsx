// ============================================================
// Classic trust badge — renders the *effective* trust level
// (claimed trust capped by verificationStatus). See engine/trustBadge.ts.
// ============================================================

import React from 'react';
import { Check, ShieldCheck, AlertTriangle, RotateCcw, Info } from 'lucide-react';
import type { OpportunityRecord } from '../types';
import { getEffectiveTrustBadge } from '../engine/trustBadge';

const TONE_CLASSES: Record<string, string> = {
  verified: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30',
  reported: 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30',
  recheck: 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30',
  unverified: 'bg-slate-500/15 text-slate-500 dark:text-slate-400 border-slate-500/30',
  expired: 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30',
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
