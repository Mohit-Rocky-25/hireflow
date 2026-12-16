import React from 'react';

/** "Show 12 more" under a paged list; hidden when nothing is left. */
export function ShowMoreButton({ remaining, nextCount, onClick, noun }: { remaining: number; nextCount: number; onClick: () => void; noun: string }) {
  if (remaining <= 0) return null;
  return (
    <div className="mt-5 flex flex-col items-center gap-1.5">
      <button
        type="button"
        onClick={onClick}
        className="w-full sm:w-auto h-12 px-6 rounded-xl border border-[var(--app-line-strong)] bg-[var(--app-surface)] text-[var(--app-ink)] text-sm font-semibold hover:border-[var(--app-accent)] focus-visible:outline-2 focus-visible:outline-[var(--app-accent-text)]"
      >
        Show {nextCount} more {noun}
      </button>
      <span className="text-xs text-[var(--app-muted)]">{remaining} more to see</span>
    </div>
  );
}
