import React from 'react';
import type { AuditEntry, Uuid } from '@/domain/types';
import { GitCompare, X } from 'lucide-react';

interface CompareControlsProps {
  availableAudits: readonly AuditEntry[];
  currentCompareId: Uuid | null;
  onSelectCompare: (id: Uuid | null) => void;
}

export const CompareControls: React.FC<CompareControlsProps> = ({
  availableAudits,
  currentCompareId,
  onSelectCompare,
}) => {
  if (availableAudits.length === 0) {
    return (
      <div className="p-3 bg-[var(--ms-canvas)] border border-[var(--ms-border)] rounded font-mono text-xs text-[var(--ms-muted)] flex items-center justify-between">
        <span>This is your only scan for this job</span>
        <span className="text-[10px] text-[var(--ms-muted)]">Check again to compare</span>
      </div>
    );
  }

  return (
    <div className="p-3 bg-[var(--ms-surface)] border border-[var(--ms-border)] rounded font-mono text-xs flex flex-wrap items-center justify-between gap-3">
      <div className="flex max-sm:flex-wrap items-center gap-2 min-w-0 max-sm:w-full">
        <GitCompare className="shrink-0 w-3.5 h-3.5 text-[var(--ms-accent-text)]" />
        <span className="text-[var(--ms-body)] font-medium">Compare with an earlier scan:</span>
        <select
          value={currentCompareId ?? ''}
          onChange={(e) => onSelectCompare(e.target.value ? e.target.value : null)}
          className="bg-[var(--ms-surface)] border border-[var(--ms-border-strong)] text-[var(--ms-ink)] rounded px-2.5 py-1 text-xs min-w-0 max-w-full max-sm:w-full outline-none focus:border-[var(--ms-accent)]"
        >
          <option value="">No comparison</option>
          {availableAudits.map((a) => (
            <option key={a.id} value={a.id}>
              {new Date(a.createdAt).toLocaleDateString()} — Fit: {a.overallScore}/100 ({a.resume.label})
            </option>
          ))}
        </select>
      </div>

      {currentCompareId && (
        <button
          type="button"
          onClick={() => onSelectCompare(null)}
          className="flex items-center gap-1 px-2 py-0.5 rounded border border-[var(--ms-border-strong)] bg-[var(--ms-surface)] text-[var(--ms-muted)] hover:text-[var(--ms-ink)] text-[11px] cursor-pointer"
        >
          <X className="w-3 h-3" />
          <span>Stop comparing</span>
        </button>
      )}
    </div>
  );
};

