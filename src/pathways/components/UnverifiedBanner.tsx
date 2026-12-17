// Shown on Pathways pages while their data has not been confirmed on official pages.
import React from 'react';
import { AlertTriangle } from 'lucide-react';

export function UnverifiedBanner({ note }: { note: string }) {
  return (
    <div role="note" className="flex items-start gap-2.5 rounded-xl border border-amber-500/35 bg-amber-500/10 px-4 py-3 text-xs sm:text-sm text-amber-100">
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
      <p>
        <strong className="font-semibold text-amber-200">Not yet verified. </strong>
        {note}
      </p>
    </div>
  );
}
