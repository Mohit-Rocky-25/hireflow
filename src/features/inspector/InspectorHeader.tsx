import { versionLabel } from '@/config/release';
import React from 'react';
import type { AuditEntry } from '@/domain/types';
import { ExportDossierButton } from '@/features/dossier/ExportDossierButton';
import { X, ShieldCheck, Hash, ArrowLeft } from 'lucide-react';

interface InspectorHeaderProps {
  audit: AuditEntry;
  onClose: () => void;
  resumeText?: string;
  jdText?: string;
}

export const InspectorHeader: React.FC<InspectorHeaderProps> = ({
  audit,
  onClose,
  resumeText,
  jdText,
}) => {
  const company = audit.jd.company && !/^unknown company$/i.test(audit.jd.company) ? audit.jd.company : null;
  const role = audit.jd.roleTitle || 'Target Role';
  const KIND: Partial<Record<AuditEntry['kind'], string>> = { ats_roast: 'Resume check' };
  const score = audit.overallScore;
  const delta = audit.delta?.overallDeltaPts ?? null;

  return (
    <header className="border-b border-[var(--ms-border)] bg-[var(--ms-surface)] px-4 sm:px-6 py-4 font-mono text-xs">
      <div className="flex flex-wrap items-center justify-between gap-4">
        {/* Left: Back button & Target info */}
        <div className="flex items-start sm:items-center gap-3 min-w-0 max-w-full">
          <button
            type="button"
            onClick={onClose}
            className="shrink-0 flex items-center gap-1 px-2.5 py-1 rounded border border-[var(--ms-border-strong)] bg-[var(--ms-surface)] text-[var(--ms-body)] hover:text-[var(--ms-accent-text)] hover:bg-[var(--ms-surface-2)] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Scans</span>
          </button>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="font-bold text-[var(--ms-ink)] text-sm">{role}</span>
              {company && <span className="text-[var(--ms-body)] text-sm">{company}</span>}
              <span className="whitespace-nowrap px-2 py-0.5 rounded text-[10px] font-semibold uppercase bg-[var(--ms-surface-2)] text-[var(--ms-muted)] border border-[var(--ms-border-strong)]">
                {KIND[audit.kind] ?? audit.kind.replace(/_/g, ' ')}
              </span>
            </div>
            <div className="text-[11px] text-[var(--ms-muted)] mt-0.5">
              Checked on {new Date(audit.createdAt).toLocaleString()}
              <span className="max-sm:hidden"> • {versionLabel(Boolean((audit.findingsJson as { v6?: unknown } | null)?.v6))}</span>
            </div>
          </div>
        </div>

        {/* Center: Snapshot Integrity Indicators */}
        <div className="hidden lg:flex items-center gap-3 text-[11px] text-[var(--ms-muted)] bg-[var(--ms-canvas)] px-3 py-1.5 rounded border border-[var(--ms-border)]">
          <div className="flex items-center gap-1.5" title={`Resume SHA-256: ${audit.resume.snapshotHash}`}>
            <ShieldCheck className="w-3.5 h-3.5 text-[var(--ms-success)]" />
            <span>Resume:</span>
            <span className="text-[var(--ms-ink)]">{audit.resume.snapshotHash.slice(0, 8)}...</span>
          </div>
          <span className="text-[var(--ms-muted)]">|</span>
          <div className="flex items-center gap-1.5" title={`JD SHA-256: ${audit.jd.snapshotHash}`}>
            <Hash className="w-3.5 h-3.5 text-info-text" />
            <span>JD:</span>
            <span className="text-[var(--ms-ink)]">{audit.jd.snapshotHash.slice(0, 8)}...</span>
          </div>
        </div>

        {/* Right: Score Chip & Close */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 max-sm:w-full max-sm:justify-between">
          <div className="flex items-baseline gap-1.5">
            <span className="text-xs text-[var(--ms-muted)] uppercase font-semibold">Fit:</span>
            <span className="text-xl font-bold text-[var(--ms-ink)]">{score}</span>
            <span className="text-xs text-[var(--ms-muted)]">/100</span>
            {delta !== null && delta !== 0 && (
              <span
                className={`text-[11px] font-semibold px-1.5 py-0.5 rounded ml-1 ${
                  delta > 0
                    ? 'bg-[var(--ms-success)]/10 text-[var(--ms-success)] border border-[var(--ms-success)]/40'
                    : 'bg-[var(--ms-danger)]/10 text-[var(--ms-danger)] border border-[var(--ms-danger)]/40'
                }`}
              >
                {delta > 0 ? `+${delta}` : delta} pts
              </span>
            )}
          </div>

          <ExportDossierButton
            audit={audit}
            resumeText={resumeText}
            jdText={jdText}
            highlighted={true}
            label="Download report"
          />

          <button
            type="button"
            onClick={onClose}
            aria-label="Close inspector"
            className="p-1.5 rounded text-[var(--ms-muted)] hover:text-[var(--ms-ink)] hover:bg-[var(--ms-surface-2)] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  );
};
