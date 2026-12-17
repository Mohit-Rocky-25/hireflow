import React from 'react';
import { Check } from 'lucide-react';
import { useEligibility } from '../../../careers-core';

export interface ProgramEligibilityBadgeProps {
  programId: string;
  facts: any;
}

export function ProgramEligibilityBadge({ programId, facts }: ProgramEligibilityBadgeProps) {
  const result = useEligibility(facts, programId);
  if (result.status === 'eligible') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-success-text/15 border border-success-text/30 text-success-text">
        <Check className="w-3 h-3 text-success-text" aria-hidden="true" />
        Eligible
      </span>
    );
  }
  if (result.status === 'ineligible') {
    return (
      <span
        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-danger-text/15 border border-danger-text/30 text-danger-text"
        title={result.reasons.join('; ')}
      >
        <span className="font-mono text-[10px] font-bold leading-none">[!]</span>
        Ineligible ({result.reasons[0] || 'Cutoff not met'})
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-hover-gray text-silver">
      Unknown
    </span>
  );
}
