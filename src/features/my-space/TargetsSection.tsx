import React, { useMemo, useState } from 'react';
import { TOOLS_HELD } from '../../config/heldTools';
import { useNavigate } from 'react-router-dom';
import { useMySpaceStore } from './useMySpaceStore';
import { useAuditStore } from '@/features/journal/useAuditStore';
import { useResumeStore } from '@/features/resumes/useResumeStore';
import { buildWatchlistRows, type WatchlistRow } from './mySpaceSelectors';
import { formatDelta } from '@/features/journal/deltaEngine';
import { toast } from '@/components/ui/Toast';
import { slug } from '@/domain/ids';
import { Plus, Trash2, Search } from 'lucide-react';
import type { AuditEntry, WatchlistTarget } from '@/domain/types';

interface TargetsSectionProps {
  onSelectAudit?: (auditId: string) => void;
  watchlist?: Record<string, WatchlistTarget>;
  entries?: Record<string, AuditEntry>;
}

export const TargetsSection: React.FC<TargetsSectionProps> = ({
  onSelectAudit = () => {},
  watchlist: propWatchlist,
  entries: propEntries,
}) => {
  const navigate = useNavigate();
  const storeWatchlist = useMySpaceStore((s) => s.watchlist);
  const addWatchlistTarget = useMySpaceStore((s) => s.addWatchlistTarget);
  const removeWatchlistTarget = useMySpaceStore((s) => s.removeWatchlistTarget);
  const restoreWatchlistTarget = useMySpaceStore((s) => s.restoreWatchlistTarget);
  const storeEntries = useAuditStore((s) => s.entries);

  const watchlist = propWatchlist ?? storeWatchlist;
  const entries = propEntries ?? storeEntries;

  const [isAdding, setIsAdding] = useState(false);
  const [companyName, setCompanyName] = useState('');
  const [roleTitle, setRoleTitle] = useState('');
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'scanned' | 'unscanned'>('all');

  const rows: WatchlistRow[] = buildWatchlistRows(
    Object.values(watchlist),
    Object.values(entries)
  );

  const filteredRows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows
      .filter((r) =>
        statusFilter === 'all'
          ? true
          : statusFilter === 'scanned'
          ? r.latestScore !== null
          : r.latestScore === null
      )
      .filter((r) =>
        !q
          ? true
          : r.target.companyName.toLowerCase().includes(q) ||
            (r.target.roleTitle || '').toLowerCase().includes(q)
      );
  }, [rows, query, statusFilter]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const c = companyName.trim();
    const r = roleTitle.trim();
    if (!c) return;

    const targetKey = r ? `${slug(c)}:${slug(r)}` : slug(c);
    addWatchlistTarget({
      targetKey,
      companyName: c,
      roleTitle: r || undefined,
    });

    setCompanyName('');
    setRoleTitle('');
    setIsAdding(false);
  };

  const handleRemove = (target: WatchlistTarget) => {
    removeWatchlistTarget(target.id);
    toast('info', 'Removed target.', 8000, {
      label: 'Undo',
      onClick: () => {
        restoreWatchlistTarget(target);
      },
    });
  };

  const handleScan = (row: WatchlistRow) => {
    const params = new URLSearchParams();
    // The catalogue id resolves the exact role's JD; the display name is the fallback.
    params.set('company', row.target.companyId || row.target.companyName);
    if (row.target.roleTitle) {
      params.set('role', row.target.roleTitle);
    }
    navigate(`/tools/resume-checker?${params.toString()}`);
  };

  return (
    <div>
      <div className="flex justify-between items-baseline mb-2">
        <div className="font-mono text-[11px] font-semibold tracking-[0.14em] text-[var(--ms-muted)] uppercase">
          Target Watchlist
        </div>
        <button
          type="button"
          onClick={() => setIsAdding(!isAdding)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[var(--ms-border)] bg-[var(--ms-surface-2)] text-xs font-semibold text-[var(--ms-ink)] hover:border-[var(--ms-accent)]/40 hover:text-[var(--ms-accent-text)] transition-colors cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add target</span>
        </button>
      </div>

      <h2 className="text-2xl font-semibold tracking-tight text-[var(--ms-ink)] mb-5">Targets</h2>

      {rows.length > 0 && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[var(--ms-surface)] border border-[var(--ms-border)]">
            {(['all', 'scanned', 'unscanned'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusFilter(tab)}
                className={`px-3 py-1 rounded-md text-xs font-medium capitalize cursor-pointer ${
                  statusFilter === tab ? 'bg-[var(--ms-hairline)] text-[var(--ms-accent-text)]' : 'text-[var(--ms-muted)] hover:text-[var(--ms-ink)]'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-[var(--ms-muted)]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter company or role..."
              aria-label="Filter targets"
              className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-[var(--ms-surface)] border border-[var(--ms-border)] text-xs text-[var(--ms-ink)] placeholder-[var(--ms-muted)]/70 focus:outline-none focus:border-[var(--ms-accent)]"
            />
          </div>
        </div>
      )}

      {isAdding && (
        <form
          onSubmit={handleAdd}
          className="mb-6 p-4 rounded-xl border border-[var(--ms-border)] bg-[var(--ms-surface)] flex flex-wrap gap-3 items-center"
        >
          <input
            type="text"
            placeholder="Company name (e.g. Razorpay)"
            value={companyName}
            onChange={(e) => setCompanyName(e.target.value)}
            className="flex-1 min-w-[160px] px-3 py-2 rounded-lg bg-[var(--ms-surface-2)] border border-[var(--ms-border)] text-[var(--ms-ink)] text-sm outline-none focus:border-[var(--ms-accent)]"
            autoFocus
          />
          <input
            type="text"
            placeholder="Role title (e.g. Software Engineer)"
            value={roleTitle}
            onChange={(e) => setRoleTitle(e.target.value)}
            className="flex-1 min-w-[160px] px-3 py-2 rounded-lg bg-[var(--ms-surface-2)] border border-[var(--ms-border)] text-[var(--ms-ink)] text-sm outline-none focus:border-[var(--ms-accent)]"
          />
          <button
            type="submit"
            className="h-[38px] px-4 rounded-full bg-black !text-white font-bold text-xs uppercase tracking-wider hover:border-white/50 transition-colors cursor-pointer shrink-0 border border-white/25"
          >
            Save Target
          </button>
          <button
            type="button"
            onClick={() => setIsAdding(false)}
            className="h-[38px] px-3 rounded-full border border-[var(--ms-border)] text-[var(--ms-muted)] text-xs font-semibold hover:text-[var(--ms-ink)] transition-colors cursor-pointer"
          >
            Cancel
          </button>
        </form>
      )}

      {rows.length === 0 ? (
        <div className="py-12 text-center border border-[var(--ms-border)] rounded-xl bg-[var(--ms-surface)] p-8">
          <p className="text-[var(--ms-muted)] text-sm mb-4">No targets tracked yet.</p>
          <button
            type="button"
            onClick={() => setIsAdding(true)}
            className="inline-block px-5 py-2.5 rounded-full bg-black !text-white font-bold text-xs uppercase tracking-wider hover:border-white/50 transition-colors cursor-pointer border border-white/25"
          >
            Add Your First Target
          </button>
        </div>
      ) : filteredRows.length === 0 ? (
        <div className="p-8 rounded-xl border border-[var(--ms-border)] bg-[var(--ms-surface)] text-center text-sm text-[var(--ms-muted)]">
          No targets match your filter.
        </div>
      ) : (
        <div className="divide-y divide-[var(--ms-hairline)] border border-[var(--ms-border)] rounded-xl bg-[var(--ms-surface)] px-5">
          {filteredRows.map((row) => {
            const hasScans = row.latestScore !== null;
            return (
              <div
                key={row.target.id}
                className="py-4 flex max-sm:flex-col sm:items-center justify-between gap-4"
              >
                <div className="min-w-0">
                  <div className="font-semibold text-base text-[var(--ms-ink)] truncate">
                    {row.target.companyName}
                  </div>
                  {row.target.roleTitle && (
                    <div className="text-xs text-[var(--ms-muted)] mt-0.5 truncate">{row.target.roleTitle}</div>
                  )}
                  {hasScans ? (
                    <div className="text-xs text-[var(--ms-muted)] mt-1 flex items-center gap-3">
                      <span>
                        {row.openGapCount} open {row.openGapCount === 1 ? 'gap' : 'gaps'}
                      </span>
                    </div>
                  ) : (
                    <div className="text-xs text-[var(--ms-muted)] mt-1">Not scanned yet</div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  {hasScans ? (
                    <>
                      <div className="text-right font-mono tabular-nums mr-1">
                        <span className="text-base font-bold text-[var(--ms-ink)]">
                          {row.latestScore} <small className="text-[var(--ms-muted)] font-normal text-xs">of 100</small>
                        </span>
                        {row.latestDeltaPts !== null && (
                          <span
                            className={`ml-2 text-xs font-semibold px-2 py-0.5 rounded-full ${
                              row.latestDeltaPts >= 0
                                ? 'text-[var(--ms-accent-text)] bg-[var(--ms-accent)]/10'
                                : 'text-[var(--ms-danger)] bg-[var(--ms-danger)]/10'
                            }`}
                          >
                            {formatDelta(row.latestDeltaPts)}
                          </span>
                        )}
                      </div>

                      {!TOOLS_HELD && <button
                        type="button"
                        onClick={() => handleScan(row)}
                        className="px-3 py-1.5 rounded-full border border-[var(--ms-border)] text-xs font-semibold text-[var(--ms-ink)] hover:border-[var(--ms-accent)]/40 hover:text-[var(--ms-accent-text)] transition-colors cursor-pointer"
                      >
                        Scan again
                      </button>}

                      {row.lastAuditId && (
                        <button
                          type="button"
                          onClick={() => onSelectAudit(row.lastAuditId!)}
                          className="px-3 py-1.5 rounded-full bg-[var(--ms-surface-2)] border border-[var(--ms-border)] text-xs font-semibold text-[var(--ms-accent-text)] hover:bg-[var(--ms-border)] transition-colors cursor-pointer"
                        >
                          Open latest scan
                        </button>
                      )}
                    </>
                  ) : !TOOLS_HELD && (
                    <button
                      type="button"
                      onClick={() => handleScan(row)}
                      className="px-4 py-2 rounded-full bg-black !text-white font-bold text-xs uppercase tracking-wider hover:border-white/50 transition-colors cursor-pointer border border-white/25"
                    >
                      Scan against this role
                    </button>
                  )}

                  <button
                    type="button"
                    aria-label={`Remove ${row.target.companyName}`}
                    onClick={() => handleRemove(row.target)}
                    className="p-2 rounded-full text-[var(--ms-muted)] hover:text-[var(--ms-danger)] hover:bg-[var(--ms-surface-2)] transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
