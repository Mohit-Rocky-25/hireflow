// ============================================================
// My Space — Library: everything you keep in one place.
// Resumes (versions), job descriptions (saved JDs and TalentLens roles) and target companies.
// ============================================================

import React from 'react';
import { ResumesSection } from './ResumesSection';
import { SavedJdsSection } from './components/SavedJdsSection';
import { TargetsSection } from './TargetsSection';

export type LibraryTab = 'resumes' | 'jds' | 'targets';

const TABS: { id: LibraryTab; label: string }[] = [
  { id: 'resumes', label: 'Resumes' },
  { id: 'jds', label: 'Job descriptions' },
  { id: 'targets', label: 'Target companies' },
];

interface LibrarySectionProps {
  tab: LibraryTab;
  counts: Record<LibraryTab, number>;
  onTabChange: (tab: LibraryTab) => void;
  onSelectAudit: (id: string | null) => void;
}

export const LibrarySection: React.FC<LibrarySectionProps> = ({ tab, counts, onTabChange, onSelectAudit }) => (
  <div className="space-y-6">
    <div
      role="tablist"
      aria-label="Library"
      className="hm-subtabs max-w-full inline-flex flex-wrap gap-1 p-1 rounded-full border border-[var(--ms-border)] bg-[var(--ms-surface)]"
    >
      {TABS.map((t) => {
        const active = t.id === tab;
        return (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onTabChange(t.id)}
            className={`px-4 py-1.5 rounded-full text-[13px] font-semibold transition-colors motion-reduce:transition-none cursor-pointer ${
              active
                ? 'bg-[var(--ms-ink)] text-[var(--ms-canvas)]'
                : 'text-[var(--ms-body)] hover:text-[var(--ms-ink)]'
            }`}
          >
            {t.label}
            <span className={`ml-1.5 tabular-nums ${active ? 'opacity-70' : 'text-[var(--ms-muted)]'}`}>{counts[t.id]}</span>
          </button>
        );
      })}
    </div>

    <div role="tabpanel">
      {tab === 'resumes' && <ResumesSection />}
      {tab === 'jds' && <SavedJdsSection />}
      {tab === 'targets' && <TargetsSection onSelectAudit={(id) => onSelectAudit(id)} />}
    </div>
  </div>
);
