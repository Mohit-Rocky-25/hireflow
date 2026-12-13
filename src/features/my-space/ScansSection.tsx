import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuditStore } from '@/features/journal/useAuditStore';
import { humanizeEnum } from '@/lib/ui/copy';
import { formatDelta } from '@/features/journal/deltaEngine';
import { InspectorView } from '@/features/inspector/HistoricalResumeInspector';
import { ExportDossierButton } from '@/features/dossier/ExportDossierButton';
import type { AuditEntry } from '@/domain/types';
import { Zap, Eye, ShieldCheck, ArrowUpRight, FileSearch } from 'lucide-react';

interface ScansSectionProps {
  selectedAuditId: string | null;
  onSelectAudit: (auditId: string | null) => void;
  entries?: Record<string, AuditEntry>;
}

type ScanTab = 'all' | 'ats' | 'talentlens';

interface TargetGroup {
  company: string;
  roleTitle: string;
  audits: AuditEntry[];
}

function groupByTarget(audits: AuditEntry[]): TargetGroup[] {
  const map = new Map<string, TargetGroup>();
  for (const audit of audits) {
    const key = audit.targetKey || `${audit.jd.company || 'general'}:${audit.jd.roleTitle || 'role'}`;
    const existing = map.get(key);
    if (existing) {
      existing.audits.push(audit);
    } else {
      map.set(key, {
        company: audit.jd.company || 'Target Organization',
        roleTitle: audit.jd.roleTitle || '',
        audits: [audit],
      });
    }
  }
  return Array.from(map.values());
}

export const ScansSection: React.FC<ScansSectionProps> = ({
  selectedAuditId,
  onSelectAudit,
  entries: propEntries,
}) => {
  const [activeTab, setActiveTab] = useState<ScanTab>('all');
  const storeEntries = useAuditStore((s) => s.entries);
  const entries = propEntries || storeEntries;
  const auditsList = Object.values(entries).sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt)
  );

  // If viewing an inspector
  if (selectedAuditId) {
    return (
      <div className="h-full flex flex-col">
        <InspectorView
          auditId={selectedAuditId}
          onClose={() => onSelectAudit(null)}
        />
      </div>
    );
  }

  const atsAudits = auditsList.filter((a) => a.kind !== 'talentlens');
  const talentLensAudits = auditsList.filter((a) => a.kind === 'talentlens');

  const atsGroups = groupByTarget(atsAudits);
  const talentLensGroups = groupByTarget(talentLensAudits);

  const renderAuditGroupList = (groups: TargetGroup[]) => (
    <div className="space-y-4">
      {groups.map((group, idx) => (
        <div key={idx} className="border border-[var(--ms-border)] rounded-xl bg-[var(--ms-surface)] p-5 shadow-xs">
          <div className="flex justify-between items-baseline mb-4 pb-3 border-b border-[var(--ms-border)]">
            <div>
              <h4 className="text-base font-bold text-[var(--ms-ink)]">{group.company}</h4>
              {group.roleTitle && (
                <p className="text-xs text-[var(--ms-muted)] font-medium">{group.roleTitle}</p>
              )}
            </div>
            <span className="text-xs font-mono text-[var(--ms-muted)]">
              {group.audits.length} {group.audits.length === 1 ? 'scan' : 'scans'}
            </span>
          </div>

          <div className="divide-y divide-[var(--ms-hairline)]">
            {group.audits.map((audit) => {
              const deltaPts = audit.delta?.overallDeltaPts ?? null;
              const dateLabel = new Date(audit.createdAt).toLocaleDateString(undefined, {
                day: 'numeric',
                month: 'short',
                year: 'numeric',
              });

              return (
                <div
                  key={audit.id}
                  onClick={() => onSelectAudit(audit.id)}
                  className="py-3.5 px-3 -mx-3 rounded-lg flex items-center justify-between gap-4 hover:bg-[var(--ms-surface-2)] cursor-pointer transition-colors group"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-sm text-[var(--ms-ink)] group-hover:text-[var(--ms-accent-text)] transition-colors truncate">
                      {audit.resume.label}
                    </div>
                    <div className="text-xs text-[var(--ms-muted)] mt-1 flex items-center gap-2">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold uppercase tracking-wider ${
                          audit.kind === 'talentlens'
                            ? 'bg-[var(--ms-success)]/10 text-[var(--ms-success)] border border-[var(--ms-success)]/30'
                            : 'bg-[var(--ms-accent)]/10 text-[var(--ms-accent-text)] border border-[var(--ms-accent)]/30'
                        }`}
                      >
                        {audit.kind === 'talentlens' ? 'TalentLens' : 'ATS Roast'}
                      </span>
                      <span>{dateLabel}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    {(audit.findingsJson as { v6?: { fit?: { withheld?: boolean } } } | null)?.v6?.fit?.withheld ? (
                    <span className="text-base font-bold text-[var(--ms-ink)]">Not scored</span>
                    ) : (
                    <span className="text-base font-bold font-mono tabular-nums text-[var(--ms-ink)]">
                      {audit.overallScore}{' '}
                      <small className="text-[var(--ms-muted)] font-normal text-xs">
                        of 100
                        {(audit.findingsJson as { v6?: { fit?: { grade?: string } } } | null)?.v6?.fit?.grade
                          ? ` · Grade ${(audit.findingsJson as { v6: { fit: { grade: string } } }).v6.fit.grade}`
                          : ''}
                      </small>
                    </span>
                    )}

                    {deltaPts !== null ? (
                      <span
                        className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                          deltaPts >= 0
                            ? 'text-[var(--ms-accent-text)] bg-[var(--ms-accent)]/10'
                            : 'text-[var(--ms-danger)] bg-[var(--ms-danger)]/10'
                        }`}
                      >
                        {formatDelta(deltaPts)}
                      </span>
                    ) : (
                      <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-[var(--ms-surface)] text-[var(--ms-muted)]">
                        Baseline
                      </span>
                    )}

                    <div onClick={(e) => e.stopPropagation()} className="ml-1 shrink-0">
                      <ExportDossierButton
                        audit={audit}
                        label={audit.kind === 'talentlens' ? 'TalentLens Report' : 'ATS Report'}
                      />
                    </div>

                    <span className="text-xs text-[var(--ms-muted)] group-hover:text-[var(--ms-ink)] transition-colors ml-1 font-mono">
                      Inspect &rarr;
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Top Header */}
      <div>
        <div className="font-mono text-[11px] font-semibold tracking-[0.14em] text-[var(--ms-muted)] uppercase mb-2">
          Your scans
        </div>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight text-[var(--ms-ink)]">
              Scans &amp; Audits
            </h2>
            <p className="text-xs text-[var(--ms-muted)] mt-1">
              Every scan you have run, grouped by job. Open one to see the findings, compare it with an earlier scan, or download the report.
            </p>
          </div>

          {/* Subsection Filter Navigation Pills */}
          <div className="inline-flex rounded-lg bg-[var(--ms-surface)] p-1 border border-[var(--ms-border)] text-xs font-mono self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setActiveTab('all')}
              className={`px-3 py-1.5 rounded transition-all cursor-pointer ${
                activeTab === 'all'
                  ? 'bg-[var(--ms-border)] text-[var(--ms-ink)] font-bold shadow-xs'
                  : 'text-[var(--ms-muted)] hover:text-[var(--ms-ink)]'
              }`}
            >
              All Scans ({auditsList.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('ats')}
              className={`px-3 py-1.5 rounded transition-all cursor-pointer flex items-center gap-1.5 ${
                activeTab === 'ats'
                  ? 'bg-[var(--ms-border)] text-[var(--ms-accent-text)] font-bold shadow-xs'
                  : 'text-[var(--ms-muted)] hover:text-[var(--ms-accent-text)]'
              }`}
            >
              <Zap className="w-3 h-3 text-[var(--ms-accent-text)]" />
              ATS Scans ({atsAudits.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('talentlens')}
              className={`px-3 py-1.5 rounded transition-all cursor-pointer flex items-center gap-1.5 ${
                activeTab === 'talentlens'
                  ? 'bg-[var(--ms-border)] text-[var(--ms-success)] font-bold shadow-xs'
                  : 'text-[var(--ms-muted)] hover:text-[var(--ms-success)]]'
              }`}
            >
              <Eye className="w-3 h-3 text-[var(--ms-success)]" />
              TalentLens ({talentLensAudits.length})
            </button>
          </div>
        </div>
      </div>

      {auditsList.length === 0 ? (
        <div className="py-12 text-center border border-[var(--ms-border)] rounded-xl bg-[var(--ms-surface)] p-8 space-y-4">
          <FileSearch className="w-10 h-10 text-[var(--ms-muted)] mx-auto" />
          <div>
            <h3 className="text-base font-bold text-[var(--ms-ink)]">No Scans Recorded Yet</h3>
            <p className="text-[var(--ms-muted)] text-xs mt-1 max-w-md mx-auto leading-relaxed">
              Run your first resume scan with ATS Resume Roaster or calibrate against target companies with TalentLens.
            </p>
          </div>
          <div className="flex justify-center gap-3 pt-2">
            <Link
              to="/tools/resume-checker"
              className="px-4 py-2 rounded bg-[var(--ms-accent)] text-[var(--ms-on-accent)] font-bold text-xs uppercase tracking-wider hover:bg-[var(--ms-accent-hover)] transition-colors"
            >
              Run an ATS Scan
            </Link>
            <Link
              to="/demo"
              className="px-4 py-2 rounded bg-[var(--ms-surface)] text-[var(--ms-ink)] border border-[var(--ms-border)] hover:border-[var(--ms-success)] font-bold text-xs uppercase tracking-wider transition-colors"
            >
              Explore TalentLens
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-10">
          {/* ════════════════════════════════════════════════════════════ */}
          {/* SUBSECTION 1: ATS RESUME ROASTER SCANS                    */}
          {/* ════════════════════════════════════════════════════════════ */}
          {(activeTab === 'all' || activeTab === 'ats') && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[var(--ms-border)]">
                <div className="flex items-center gap-2.5">
                  <div className="w-6 h-6 rounded-md bg-[var(--ms-accent)]/10 border border-[var(--ms-accent)]/30 flex items-center justify-center shrink-0">
                    <Zap className="w-3.5 h-3.5 text-[var(--ms-accent-text)]" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-lg font-bold text-[var(--ms-ink)]">
                        ATS Roaster scans
                      </h3>
                      <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-[var(--ms-surface)] text-[var(--ms-accent-text)] border border-[var(--ms-accent)]/20 font-bold">
                        {atsAudits.length}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--ms-muted)] mt-0.5">
                      Your resume scored against a job description: skills it shows, lines to rewrite, format issues.
                    </p>
                  </div>
                </div>

                <Link
                  to="/tools/resume-checker"
                  className="text-xs font-mono font-bold text-[var(--ms-accent-text)] hover:underline flex items-center gap-1 self-start sm:self-auto shrink-0"
                >
                  <span>New scan</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              {atsAudits.length === 0 ? (
                <div className="p-6 border border-dashed border-[var(--ms-border)] rounded-xl bg-[var(--ms-surface)]/60 text-center space-y-3">
                  <p className="text-xs text-[var(--ms-muted)]">No ATS Roaster scans yet.</p>
                  <Link
                    to="/tools/resume-checker"
                    className="inline-block px-4 py-1.5 rounded bg-[var(--ms-accent)] text-[var(--ms-on-accent)] font-bold text-xs uppercase tracking-wider hover:bg-[var(--ms-accent-hover)] transition-colors"
                  >
                    Run ATS Scan &rarr;
                  </Link>
                </div>
              ) : (
                renderAuditGroupList(atsGroups)
              )}
            </div>
          )}

          {/* ════════════════════════════════════════════════════════════ */}
          {/* SUBSECTION 2: TALENTLENS BENCHMARK SCANS                  */}
          {/* ════════════════════════════════════════════════════════════ */}
          {(activeTab === 'all' || activeTab === 'talentlens') && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[var(--ms-border)]">
                <div className="flex items-center gap-2.5">
                  <div className="w-6 h-6 rounded-md bg-[var(--ms-success)]/10 border border-[var(--ms-success)]/30 flex items-center justify-center shrink-0">
                    <Eye className="w-3.5 h-3.5 text-[var(--ms-success)]" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-lg font-bold text-[var(--ms-ink)]">
                        TalentLens scans
                      </h3>
                      <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-[var(--ms-surface)] text-[var(--ms-success)] border border-[var(--ms-success)]/20 font-bold">
                        {talentLensAudits.length}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--ms-muted)] mt-0.5">
                      Your resume matched against roles at specific companies.
                    </p>
                  </div>
                </div>

                <Link
                  to="/demo"
                  className="text-xs font-mono font-bold text-[var(--ms-success)] hover:underline flex items-center gap-1 self-start sm:self-auto shrink-0"
                >
                  <span>New TalentLens scan</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              {talentLensAudits.length === 0 ? (
                <div className="p-6 border border-dashed border-[var(--ms-border)] rounded-xl bg-[var(--ms-surface)]/60 text-center space-y-3">
                  <p className="text-xs text-[var(--ms-muted)]">No TalentLens scans yet.</p>
                  <Link
                    to="/demo"
                    className="inline-block px-4 py-1.5 rounded bg-[var(--ms-surface)] text-[var(--ms-success)] border border-[var(--ms-success)]/40 hover:bg-[var(--ms-success)]/10 font-bold text-xs uppercase tracking-wider transition-colors"
                  >
                    Calibrate with TalentLens &rarr;
                  </Link>
                </div>
              ) : (
                renderAuditGroupList(talentLensGroups)
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
