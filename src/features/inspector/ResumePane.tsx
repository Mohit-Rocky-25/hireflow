import React from 'react';
import type { EvidenceSpan } from '@/domain/types';
import { buildHighlightSegments, type Segment } from './buildHighlightSegments';
import type { DiffOp } from '@/lib/text/diff';
import { FileText } from 'lucide-react';

interface ResumePaneProps {
  label: string;
  resumeText: string | null;
  evidence: readonly EvidenceSpan[];
  wordDiffs: DiffOp[] | null;
  selectedFindingId: string | null;
  onSelectFinding: (findingId: string | null) => void;
}

export const ResumePane: React.FC<ResumePaneProps> = ({
  label,
  resumeText,
  evidence,
  wordDiffs,
  selectedFindingId,
  onSelectFinding,
}) => {
  if (!resumeText) {
    return (
      <div className="flex-1 bg-[var(--ms-surface)] border border-[var(--ms-border)] rounded p-6 font-mono text-xs text-[var(--ms-muted)] flex items-center justify-center">
        Resume snapshot content is unavailable
      </div>
    );
  }

  // If in comparison mode, render diff
  if (wordDiffs && wordDiffs.length > 0) {
    return (
      <div className="flex-1 bg-[var(--ms-surface)] border border-[var(--ms-border)] rounded flex flex-col min-h-[500px]">
        <div className="p-3.5 border-b border-[var(--ms-border)] flex items-center justify-between font-mono text-xs">
          <div className="flex items-center gap-2">
            <FileText className="w-3.5 h-3.5 text-[var(--ms-accent-text)]" />
            <span className="font-semibold text-[var(--ms-ink)]">Resume Word Diff</span>
          </div>
          <div className="flex items-center gap-3 text-[10px]">
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-[var(--ms-success)]" />
              <span className="text-[var(--ms-muted)]">Added in comparison</span>
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-[var(--ms-danger)]" />
              <span className="text-[var(--ms-muted)]">Removed</span>
            </span>
          </div>
        </div>

        <div className="p-4 flex-1 overflow-y-auto max-h-[700px] font-mono text-xs whitespace-pre-wrap leading-relaxed text-[var(--ms-body)]">
          {wordDiffs.map((op, i) => {
            if (op.type === 'add') {
              return (
                <span
                  key={i}
                  className="bg-[var(--ms-success)]/10 text-[var(--ms-success)] border border-[var(--ms-success)]/40 rounded px-0.5"
                >
                  {op.text}
                </span>
              );
            }
            if (op.type === 'remove') {
              return (
                <span
                  key={i}
                  className="bg-[var(--ms-danger)]/10 text-[var(--ms-danger)] line-through rounded px-0.5 opacity-70"
                >
                  {op.text}
                </span>
              );
            }
            return <span key={i}>{op.text}</span>;
          })}
        </div>
      </div>
    );
  }

  // Standard Segmented View
  const segments: Segment[] = buildHighlightSegments(resumeText, evidence);

  return (
    <div className="flex-1 bg-[var(--ms-surface)] border border-[var(--ms-border)] rounded flex flex-col min-h-[500px]">
      <div className="p-3.5 border-b border-[var(--ms-border)] flex flex-wrap items-center justify-between gap-3 font-mono text-xs">
        <div className="flex items-center gap-2">
          <FileText className="w-3.5 h-3.5 text-[var(--ms-accent-text)]" />
          <span className="font-semibold text-[var(--ms-ink)]">{label}</span>
          <span className="text-[10px] text-[var(--ms-muted)]">
            ({resumeText.length} chars)
          </span>
        </div>

        <div className="flex items-center gap-3 text-[10px]">
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-[var(--ms-success)]" />
            <span className="text-[var(--ms-muted)]">Matched Skill</span>
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-[var(--ms-warning)]" />
            <span className="text-[var(--ms-muted)]">Weak Evidence</span>
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-[var(--ms-danger)]" />
            <span className="text-[var(--ms-muted)]">Format Flag</span>
          </span>
        </div>
      </div>

      <div className="p-4 flex-1 overflow-y-auto max-h-[700px] font-mono text-xs whitespace-pre-wrap leading-relaxed text-[var(--ms-body)]">
        {segments.map((seg, i) => {
          if (!seg.primaryKind) {
            return <span key={i}>{seg.text}</span>;
          }

          const isSelected =
            selectedFindingId !== null &&
            seg.findingIds.includes(selectedFindingId);

          let style = '';
          if (seg.primaryKind === 'match') {
            style = 'bg-[var(--ms-success)]/10 text-[var(--ms-ink)] border-b-2 border-[var(--ms-success)]/80';
          } else if (seg.primaryKind === 'weak') {
            style = 'bg-[var(--ms-warning)]/10 text-[var(--ms-ink)] border-b-2 border-[var(--ms-warning)]/80';
          } else if (seg.primaryKind === 'format_issue') {
            style = 'bg-[var(--ms-danger)]/10 text-[var(--ms-danger)] border-b-2 border-[var(--ms-danger)]/80';
          } else if (seg.primaryKind === 'missing_context') {
            style = 'bg-info-bg/70 text-info-text border-b-2 border-info-text/80';
          }

          return (
            <span
              key={i}
              onClick={() => onSelectFinding(seg.findingIds[0] ?? null)}
              className={`cursor-pointer px-0.5 rounded transition-all ${style} ${
                isSelected ? 'ring-2 ring-[var(--ms-accent)] font-semibold' : 'hover:brightness-125'
              }`}
              title={`Evidence: ${seg.kinds.join(', ')} (click to inspect finding)`}
            >
              {seg.text}
            </span>
          );
        })}
      </div>
    </div>
  );
};

