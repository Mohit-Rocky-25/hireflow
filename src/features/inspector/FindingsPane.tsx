import React, { useState } from 'react';
import type { AuditEntry } from '@/domain/types';
import { useMySpaceStore } from '@/features/my-space/useMySpaceStore';
import { BarChart3, AlertCircle, CheckCircle2, FileText, Code2, Plus, Check } from 'lucide-react';

interface FindingsPaneProps {
  audit: AuditEntry;
  jdText: string | null;
  activeTab: 'breakdown' | 'gaps' | 'strengths' | 'jd' | 'raw';
  onTabChange: (tab: 'breakdown' | 'gaps' | 'strengths' | 'jd' | 'raw') => void;
  selectedFindingId: string | null;
  onSelectFinding: (id: string | null) => void;
}

export const FindingsPane: React.FC<FindingsPaneProps> = ({
  audit,
  jdText,
  activeTab,
  onTabChange,
  selectedFindingId,
  onSelectFinding,
}) => {
  const addPlanItem = useMySpaceStore((s) => s.addPlanItem);
  const planItems = useMySpaceStore((s) => s.planItems);

  const [addedGapIds, setAddedGapIds] = useState<Set<string>>(() => {
    const existing = new Set<string>();
    for (const item of Object.values(planItems)) {
      if (item.linkedGapIds) {
        item.linkedGapIds.forEach((id) => existing.add(id));
      }
    }
    return existing;
  });

  const handleAddGapToPlan = (gapId: string, label: string) => {
    addPlanItem({
      kind: 'build_brief',
      refId: gapId,
      title: `Resolve: ${label}`,
      status: 'planned',
      linkedGapIds: [gapId],
      targetKey: audit.targetKey,
      addedFromAuditId: audit.id,
    });
    setAddedGapIds((prev) => new Set([...prev, gapId]));
  };

  // Scans saved before 27 Dec 2026 say the level twice: "Required: Not found. Not found in your resume."
  const once = (detail: string) => detail.replace(/: (Not found|Only listed)\. (?=\1)/, ': ');

  const tabs: Array<{ id: 'breakdown' | 'gaps' | 'strengths' | 'jd' | 'raw'; label: string; count?: number }> = [
    { id: 'breakdown', label: 'Score' },
    { id: 'gaps', label: 'Gaps', count: audit.gaps.length },
    { id: 'strengths', label: 'Strengths', count: audit.strengths.length },
    { id: 'jd', label: 'Job post' },
    { id: 'raw', label: 'Raw data' },
  ];

  return (
    <div className="w-full lg:w-[480px] bg-[var(--ms-surface)] border border-[var(--ms-border)] rounded flex flex-col min-h-[500px]">
      {/* Tabs */}
      <div className="p-2 border-b border-[var(--ms-border)] flex flex-wrap items-center gap-1 font-mono text-xs">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => onTabChange(tab.id)}
            className={`px-2.5 sm:px-3 py-1.5 max-md:min-h-10 rounded transition-colors cursor-pointer shrink-0 flex items-center gap-1.5 ${
              activeTab === tab.id
                ? 'bg-[var(--ms-surface)] text-[var(--ms-accent-text)] border border-[var(--ms-accent)]/30 font-semibold'
                : 'text-[var(--ms-muted)] hover:text-[var(--ms-ink)]'
            }`}
          >
            <span>{tab.label}</span>
            {tab.count !== undefined && (
              <span className="text-[10px] text-[var(--ms-muted)]">({tab.count})</span>
            )}
          </button>
        ))}
      </div>

      {/* Content Area */}
      <div className="p-4 flex-1 overflow-y-auto max-h-[700px] font-mono text-xs">
        {/* 1. Breakdown */}
        {activeTab === 'breakdown' && (
          <div className="space-y-4">
            <div className="text-[11px] text-[var(--ms-muted)] uppercase tracking-wider mb-2">
              Score by group
            </div>
            {audit.breakdown.length === 0 ? (
              <div className="text-[var(--ms-muted)] py-6 text-center">No score breakdown available</div>
            ) : (
              audit.breakdown.map((item) => {
                const pct = Math.min(100, Math.max(0, item.score));
                return (
                  <div key={item.key} className="space-y-1.5">
                    <div className="flex items-center justify-between text-[var(--ms-body)]">
                      <span>{item.label}</span>
                      <span className="font-bold text-[var(--ms-ink)]">{item.score}/100</span>
                    </div>
                    <div className="w-full h-2 bg-[var(--ms-canvas)] border border-[var(--ms-border)] rounded overflow-hidden">
                      <div
                        className="h-full bg-[var(--ms-accent)] transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* 2. Gaps */}
        {activeTab === 'gaps' && (
          <div className="space-y-3">
            {audit.gaps.length === 0 ? (
              <div className="text-[var(--ms-muted)] py-6 text-center">No critical gaps detected</div>
            ) : (
              audit.gaps.map((gap) => {
                const isSelected = selectedFindingId === gap.id;
                const isAdded = addedGapIds.has(gap.id);

                return (
                  <div
                    key={gap.id}
                    onClick={() => onSelectFinding(gap.id)}
                    className={`p-3 rounded border transition-colors cursor-pointer space-y-2 ${
                      isSelected
                        ? 'border-[var(--ms-accent)] bg-[var(--ms-surface)]'
                        : 'border-[var(--ms-border)] bg-[var(--ms-canvas)] hover:border-[var(--ms-border-strong)]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2 min-w-0">
                        <span
                          className={`shrink-0 px-1.5 py-0.5 rounded text-[10px] uppercase font-semibold ${
                            gap.severity === 3
                              ? 'bg-[var(--ms-danger)]/10 text-[var(--ms-danger)] border border-[var(--ms-danger)]/40'
                              : gap.severity === 2
                              ? 'bg-[var(--ms-warning)]/10 text-[var(--ms-warning)] border border-[var(--ms-warning)]/40'
                              : 'bg-[var(--ms-surface-2)] text-[var(--ms-muted)] border border-[var(--ms-border)]'
                          }`}
                        >
                          {gap.severity === 3 ? 'High' : gap.severity === 2 ? 'Medium' : 'Low'}
                        </span>
                        <span className="font-semibold text-[var(--ms-ink)] min-w-0 break-words">
                          {gap.label}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (!isAdded) handleAddGapToPlan(gap.id, gap.label);
                        }}
                        disabled={isAdded}
                        className={`px-2 py-0.5 rounded text-[10px] font-semibold flex items-center gap-1 transition-colors cursor-pointer shrink-0 ${
                          isAdded
                            ? 'bg-[var(--ms-surface-2)] text-[var(--ms-muted)] border border-[var(--ms-border-strong)]'
                            : 'bg-[var(--ms-surface)] text-[var(--ms-accent-text)] hover:bg-[var(--ms-surface-2)] border border-[var(--ms-accent)]/30'
                        }`}
                      >
                        {isAdded ? (
                          <>
                            <Check className="w-3 h-3 text-[var(--ms-success)]" />
                            <span>In Plan</span>
                          </>
                        ) : (
                          <>
                            <Plus className="w-3 h-3" />
                            <span>Add to Plan</span>
                          </>
                        )}
                      </button>
                    </div>

                    {gap.detail && (
                      <p className="text-[11px] text-[var(--ms-muted)] leading-relaxed">
                        {once(gap.detail)}
                      </p>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* 3. Strengths */}
        {activeTab === 'strengths' && (
          <div className="space-y-2">
            {audit.strengths.length === 0 ? (
              <div className="text-[var(--ms-muted)] py-6 text-center">No explicit strengths listed</div>
            ) : (
              audit.strengths.map((str, i) => (
                <div
                  key={i}
                  className="p-2.5 rounded border border-[var(--ms-border)] bg-[var(--ms-canvas)] flex items-start gap-2.5"
                >
                  <CheckCircle2 className="w-4 h-4 text-[var(--ms-success)] shrink-0 mt-0.5" />
                  <span className="text-[var(--ms-body)] text-[11px] leading-relaxed">
                    {str}
                  </span>
                </div>
              ))
            )}
          </div>
        )}

        {/* 4. Job Description */}
        {activeTab === 'jd' && (
          <div className="space-y-3">
            <div className="text-[11px] text-[var(--ms-muted)] uppercase tracking-wider mb-1">
              The job post you checked
            </div>
            {jdText ? (
              <div className="p-3 bg-[var(--ms-canvas)] border border-[var(--ms-border)] rounded text-[var(--ms-body)] text-[11px] whitespace-pre-wrap leading-relaxed max-h-[600px] overflow-y-auto custom-scrollbar">
                {jdText}
              </div>
            ) : (
              <div className="text-[var(--ms-muted)] py-6 text-center">The job post was not saved with this scan</div>
            )}
          </div>
        )}

        {/* 5. Raw Audit JSON */}
        {activeTab === 'raw' && (
          <div className="space-y-2">
            <div className="text-[11px] text-[var(--ms-muted)] uppercase tracking-wider mb-1">
              Everything saved with this scan
            </div>
            <pre className="p-3 bg-[var(--ms-canvas)] border border-[var(--ms-border)] rounded text-[var(--ms-muted)] text-[10px] overflow-x-auto max-h-[600px] custom-scrollbar font-mono">
              {JSON.stringify(audit.findingsJson, null, 2)}
            </pre>
          </div>
        )}
      </div>
    </div>
  );
};

