// Shown on Pathways pages while their data has not been confirmed on official pages.
import React from 'react';
import { AlertTriangle } from 'lucide-react';

export function UnverifiedBanner({ note }: { note: string }) {
  return (
    <div role="note" className="flex items-start gap-2.5 rounded-xl border border-warning-text/35 bg-warning-text/10 px-4 py-3 text-xs sm:text-sm text-warning-text max-md:border-transparent max-md:bg-near-black max-md:text-foreground">
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning-text" aria-hidden="true" />
      <p>
        <strong className="font-semibold text-warning-text">Not yet verified. </strong>
        {note}
      </p>
    </div>
  );
}
