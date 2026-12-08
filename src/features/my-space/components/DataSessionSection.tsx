import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Shield } from 'lucide-react';
import { useAuthStore } from '@/features/auth/useAuthStore';
import { WorkspaceStatusPill } from './WorkspaceStatusPill';

interface DataSessionSectionProps {
  workspacesCount: number;
  versionsCount: number;
  auditsCount: number;
  savedJdsCount: number;
  planItemsCount: number;
}

export const DataSessionSection: React.FC<DataSessionSectionProps> = ({
  workspacesCount,
  versionsCount,
  auditsCount,
  savedJdsCount,
  planItemsCount,
}) => {
  const { isDemo, status } = useAuthStore();

  const metrics = [
    { label: 'Resume Workspaces', value: workspacesCount, to: '/my-space/library?tab=resumes' },
    { label: 'Resume Versions', value: versionsCount, to: '/my-space/library?tab=resumes' },
    { label: 'ATS & TL Audits', value: auditsCount, to: '/my-space/scans' },
    { label: 'Saved JDs', value: savedJdsCount, to: '/my-space/library?tab=jds' },
    { label: 'Plan Items', value: planItemsCount, to: '/my-space/plan' },
  ];

  return (
    <div className="max-w-[960px] space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="font-mono text-[11px] font-semibold tracking-[0.14em] text-[var(--ms-muted)] uppercase mb-1">
            Storage &amp; Privacy
          </div>
          <h2 className="text-2xl font-semibold tracking-tight text-[var(--ms-ink)]">
            Data &amp; Session
          </h2>
          <div className="mt-2">
            <WorkspaceStatusPill />
          </div>
        </div>
        <Link
          to="/data"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[var(--ms-accent)] text-[var(--ms-on-accent)] font-bold text-xs hover:bg-[var(--ms-accent-hover)]"
        >
          <span>Open Full Data &amp; Storage Center</span>
          <ArrowUpRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      <div className="p-4 rounded-xl border border-[var(--ms-border)] bg-[var(--ms-surface)] flex items-start gap-3 text-xs text-[var(--ms-muted)]">
        <Shield className="w-4 h-4 text-[var(--ms-accent-text)] shrink-0 mt-0.5" />
        <p>
          {isDemo || status !== 'authenticated'
            ? 'Resume text and audits remain strictly in transient in-memory session stores during Demo/Guest usage and are not synced permanently to external storage.'
            : 'Authenticated workspace assets sync via explicit CloudRepository boundaries without writing resume PII into browser localStorage or IndexedDB.'}
        </p>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono">
        {metrics.map((m) => (
          <Link
            key={m.label}
            to={m.to}
            className="p-4 rounded-xl border border-[var(--ms-border)] bg-[var(--ms-surface)] hover:border-[var(--ms-accent)]/40 transition-colors"
          >
            <div className="text-[var(--ms-muted)]">{m.label}</div>
            <div className="text-2xl font-bold text-[var(--ms-ink)] mt-1 tabular-nums">{m.value}</div>
          </Link>
        ))}
      </div>
    </div>
  );
};
