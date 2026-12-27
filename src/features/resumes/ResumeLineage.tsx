import React, { useState } from 'react';
import { TOOLS_HELD } from '../../config/heldTools';
import type { ResumeVersion, Uuid } from '@/domain/types';
import { GitBranch, Check, Eye, Play } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useHandoffStore } from '@/features/handoff/useHandoffStore';

interface ResumeLineageProps {
  workspaceId: Uuid;
  versions: ResumeVersion[];
  headVersionId: Uuid | null;
  onSetHead: (versionId: Uuid) => void;
  onSelectVersion: (version: ResumeVersion) => void;
  onBranch: (version: ResumeVersion) => void;
  onCompare: (v1: ResumeVersion, v2: ResumeVersion) => void;
}

export const ResumeLineage: React.FC<ResumeLineageProps> = ({
  workspaceId,
  versions,
  headVersionId,
  onSetHead,
  onSelectVersion,
  onBranch,
  onCompare,
}) => {
  const navigate = useNavigate();
  const setHandoff = useHandoffStore((s) => s.set);
  const [selectedForCompare, setSelectedForCompare] = useState<ResumeVersion | null>(null);

  const sortedVersions = [...versions].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const handleScanVersion = (version: ResumeVersion) => {
    setHandoff({
      from: '/portal/resumes',
      to: '/tools/resume-checker',
      resumeVersionId: version.id,
    });
    navigate('/tools/resume-checker');
  };

  if (sortedVersions.length === 0) {
    return (
      <div className="p-8 text-center text-[var(--ms-muted)] font-mono text-xs">
        No versions recorded for this workspace.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="text-xs font-mono font-semibold text-[var(--ms-muted)] uppercase tracking-wider mb-2">
        Version Lineage & Branches
      </div>

      <div className="relative pl-6 space-y-6 before:absolute before:left-2.5 before:top-3 before:bottom-3 before:w-px before:bg-[var(--ms-surface-2)]">
        {sortedVersions.map((version) => {
          const isHead = version.id === headVersionId;
          const hash8 = version.snapshotHash.slice(0, 8);

          return (
            <div key={version.id} className="relative group">
              {/* Connector dot */}
              <div
                className={`absolute -left-6 top-1 w-3 h-3 rounded-full border-2 transition-colors ${
                  isHead
                    ? 'bg-[var(--ms-accent)] border-[var(--ms-accent)]'
                    : 'bg-[var(--ms-surface)] border-[var(--ms-border-strong)] group-hover:border-[var(--ms-muted)]'
                }`}
              />

              <div className="bg-[var(--ms-surface)] border border-[var(--ms-border)] rounded p-4 text-xs font-mono">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-[var(--ms-ink)]">{version.label}</span>
                    {isHead && (
                      <span className="px-1.5 py-0.5 text-[10px] rounded bg-[var(--ms-accent)]/10 text-[var(--ms-accent-text)] border border-[var(--ms-accent)]/30">
                        HEAD
                      </span>
                    )}
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--ms-surface-2)] text-[var(--ms-muted)] uppercase">
                      {version.source}
                    </span>
                  </div>
                  <div className="text-[10px] text-[var(--ms-muted)]">
                    {new Date(version.createdAt).toLocaleDateString()} · <span className="font-mono text-[var(--ms-muted)]">{hash8}</span>
                  </div>
                </div>

                {version.note && (
                  <p className="text-[11px] text-[var(--ms-muted)] mb-3 italic">
                    {version.note}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[var(--ms-border)]/80 text-[11px]">
                  <button
                    onClick={() => onSelectVersion(version)}
                    className="inline-flex items-center gap-1 text-[var(--ms-muted)] hover:text-[var(--ms-ink)] transition-colors"
                  >
                    <Eye className="w-3 h-3" /> View text
                  </button>

                  {!isHead && (
                    <button
                      onClick={() => onSetHead(version.id)}
                      className="inline-flex items-center gap-1 text-[var(--ms-muted)] hover:text-[var(--ms-accent-text)] transition-colors"
                    >
                      <Check className="w-3 h-3" /> Set as head
                    </button>
                  )}

                  <button
                    onClick={() => onBranch(version)}
                    className="inline-flex items-center gap-1 text-[var(--ms-muted)] hover:text-[var(--ms-ink)] transition-colors"
                  >
                    <GitBranch className="w-3 h-3" /> Branch from here
                  </button>

                  <button
                    onClick={() => {
                      if (!selectedForCompare) {
                        setSelectedForCompare(version);
                      } else {
                        onCompare(selectedForCompare, version);
                        setSelectedForCompare(null);
                      }
                    }}
                    className={`inline-flex items-center gap-1 transition-colors ${
                      selectedForCompare?.id === version.id
                        ? 'text-[var(--ms-accent-text)]'
                        : 'text-[var(--ms-muted)] hover:text-[var(--ms-ink)]'
                    }`}
                  >
                    {selectedForCompare?.id === version.id ? 'Select 2nd to compare' : 'Compare with...'}
                  </button>

                  {!TOOLS_HELD && <button
                    onClick={() => handleScanVersion(version)}
                    className="inline-flex items-center gap-1 text-[var(--ms-accent-text)] hover:underline ml-auto"
                  >
                    <Play className="w-3 h-3" /> Scan this version
                  </button>}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
