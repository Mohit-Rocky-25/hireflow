import React from 'react';
import { OPPORTUNITY_DOMAINS, type OpportunityRecord } from '../types';

interface DomainChipsProps {
  /** Records the chips count against (the tab's own list, before the domain filter). */
  items: OpportunityRecord[];
  selected: string;
  onSelect: (domain: string) => void;
}

/** Domain filter chips with live counts. Domains with no entries in this tab are hidden. */
export function DomainChips({ items, selected, onSelect }: DomainChipsProps) {
  const counts = new Map<string, number>();
  for (const it of items) for (const c of it.category) counts.set(c, (counts.get(c) ?? 0) + 1);
  const domains = ['All', ...OPPORTUNITY_DOMAINS.filter((d) => (counts.get(d) ?? 0) > 0)];

  return (
    <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none" role="group" aria-label="Filter by domain">
      {domains.map((d) => {
        const n = d === 'All' ? items.length : counts.get(d) ?? 0;
        const active = selected === d;
        return (
          <button
            key={d}
            type="button"
            onClick={() => onSelect(d)}
            aria-pressed={active}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
 active
 ? 'bg-black !text-white border border-white/25 shadow-[0_10px_30px_-14px_rgba(0,0,0,0.95)] hover:border-white/50 font-black shadow-xs'
 : 'bg-surface border-border text-text-secondary hover:text-foreground hover:bg-surface-2'
 }`}
          >
            {d} <span className={active ? 'opacity-70' : 'text-text-tertiary'}>({n})</span>
          </button>
        );
      })}
    </div>
  );
}
