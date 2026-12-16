import React from 'react';
import { useAuthStore } from '@/features/auth/useAuthStore';
import { useCloudSyncStore } from '@/lib/cloud/useCloudSyncStore';

interface WorkspaceStatusPillProps {
  isDemoOverride?: boolean;
  statusOverride?: string;
}

export const WorkspaceStatusPill: React.FC<WorkspaceStatusPillProps> = ({
  isDemoOverride,
  statusOverride,
}) => {
  const { status: storeStatus, isDemo: storeIsDemo } = useAuthStore();
  const status = statusOverride ?? storeStatus;
  const isDemo = isDemoOverride ?? storeIsDemo;
  const syncPhase = useCloudSyncStore((s) => s.phase);
  const syncError = useCloudSyncStore((s) => s.error);
  const retryLastFailed = useCloudSyncStore((s) => s.retryLastFailed);

  if (isDemo) {
    return (
      <span
        title="Demo workspace runs in session memory (RAM) only and does not sync to Supabase."
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-[var(--ms-accent)]/35 bg-[var(--ms-accent)]/10 text-[var(--ms-accent-text)] text-[11.5px] font-semibold"
      >
        <span aria-hidden="true" className="w-1.5 h-1.5 rounded-full bg-current shrink-0" />
        <span>Demo Session · RAM Only</span>
      </span>
    );
  }

  if (status === 'authenticated') {
    if (syncPhase === 'error') {
      return (
        <span className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full border border-[var(--ms-danger)]/40 bg-[var(--ms-danger)]/10 text-[var(--ms-danger)] text-[11.5px] font-semibold">
          <span aria-hidden="true" className="w-1.5 h-1.5 rounded-full bg-current shrink-0" />
          <span className="truncate max-w-[180px]">{syncError || 'Cloud sync error'}</span>
          <button
            type="button"
            onClick={() => void retryLastFailed()}
            className="underline hover:text-white cursor-pointer"
          >
            Retry
          </button>
        </span>
      );
    }
    if (syncPhase === 'hydrating' || syncPhase === 'saving') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-[var(--ms-border)] bg-[var(--ms-surface-2)] text-[var(--ms-ink)] text-[11.5px] font-semibold">
          <span aria-hidden="true" className="w-1.5 h-1.5 rounded-full bg-current shrink-0 animate-pulse motion-reduce:animate-none" />
          <span>{syncPhase === 'hydrating' ? 'Restoring cloud...' : 'Saving...'}</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-[var(--ms-success)]/35 bg-[var(--ms-success)]/10 text-[var(--ms-success)] text-[11.5px] font-semibold">
        <span aria-hidden="true" className="w-1.5 h-1.5 rounded-full bg-current shrink-0" />
        <span>Cloud Synced</span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-[var(--ms-border)] bg-[var(--ms-surface-2)] text-[var(--ms-muted)] text-[11.5px] font-semibold">
      <span aria-hidden="true" className="w-1.5 h-1.5 rounded-full bg-current shrink-0" />
      <span>Guest Session · RAM Only</span>
    </span>
  );
};
