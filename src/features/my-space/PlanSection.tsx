import React, { useMemo, useState } from 'react';
import { TOOLS_HELD } from '../../config/heldTools';
import { Link, useNavigate } from 'react-router-dom';
import { useMySpaceStore } from './useMySpaceStore';
import { useAuditStore } from '@/features/journal/useAuditStore';
import { useBriefProgressStore } from '@/store/briefProgressStore';
import { humanizeEnum } from '@/lib/ui/copy';
import { toast } from '@/components/ui/Toast';
import { Plus, Trash2, Search } from 'lucide-react';
import type { PlanItem, PlanStatus, PlanKind } from '@/domain/types';
import { rescanUrlForAudit } from './mySpaceLinks';

interface PlanSectionProps {
  planItems?: Record<string, PlanItem>;
}

/** Where each kind of plan item came from, in plain words. */
export function planItemKindLabel(item: PlanItem): string {
  if (item.kind === 'build_brief') return 'Project (Build Brief)';
  if (item.refId.startsWith('learn:')) return 'Skill to learn';
  if (item.refId.startsWith('oss-')) return 'Open source';
  if (item.refId.startsWith('manual-')) return 'Added by you';
  return 'Course or program (Opportunities)';
}

function planItemLink(item: PlanItem): string {
  if (item.kind === 'build_brief') return `/tools/build-briefs?brief=${encodeURIComponent(item.refId)}`;
  if (item.refId.startsWith('learn:')) return `/tools/credential-engine?q=${encodeURIComponent(item.title.replace(/^Learn /, ''))}`;
  const repo = openSourceRepo(item);
  if (repo) return `https://github.com/${repo}`;
  return `/tools/credential-engine?q=${encodeURIComponent(item.title)}`;
}

/** "Contribute to apache/kafka" -> apache/kafka. */
function openSourceRepo(item: PlanItem): string | null {
  return item.refId.startsWith('oss-') ? (/^Contribute to ([\w.-]+\/[\w.-]+)$/.exec(item.title)?.[1] ?? null) : null;
}

function planItemLinkLabel(item: PlanItem): string {
  if (item.kind === 'build_brief') return 'Open brief';
  if (item.refId.startsWith('learn:')) return 'Find a course';
  if (openSourceRepo(item)) return 'Open on GitHub';
  return 'Open in Opportunities';
}

export const PlanSection: React.FC<PlanSectionProps> = ({ planItems: propPlanItems }) => {
  const navigate = useNavigate();
  const storePlanItems = useMySpaceStore((s) => s.planItems);
  const planItems = propPlanItems ?? storePlanItems;
  const addPlanItem = useMySpaceStore((s) => s.addPlanItem);
  const updatePlanItemStatus = useMySpaceStore((s) => s.updatePlanItemStatus);
  const removePlanItem = useMySpaceStore((s) => s.removePlanItem);
  const restorePlanItem = useMySpaceStore((s) => s.restorePlanItem);
  const markGapAddressed = useAuditStore((s) => s.markGapAddressed);
  const briefProgress = useBriefProgressStore((s) => s.progress);

  const [isAdding, setIsAdding] = useState(false);
  const [title, setTitle] = useState('');
  const [kind, setKind] = useState<PlanKind>('build_brief');
  const [query, setQuery] = useState('');

  const itemsList = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = Object.values(planItems);
    return !q ? list : list.filter((i) => i.title.toLowerCase().includes(q));
  }, [planItems, query]);

  const trackedBriefs = useMemo(
    () =>
      Object.entries(briefProgress)
        .filter(([, p]) => p.status === 'building' || p.status === 'done')
        .map(([briefId, p]) => ({ briefId, ...p })),
    [briefProgress]
  );

  const handleStatusChange = (item: PlanItem, newStatus: PlanStatus) => {
    updatePlanItemStatus(item.id, newStatus);
    if (newStatus === 'done' && item.targetKey && item.linkedGapIds?.length) {
      item.linkedGapIds.forEach((gapId) => {
        markGapAddressed(item.targetKey!, gapId, item.id);
      });
    }
  };

  const handleRemove = (item: PlanItem) => {
    removePlanItem(item.id);
    toast('info', 'Removed plan item.', 8000, {
      label: 'Undo',
      onClick: () => {
        restorePlanItem(item);
      },
    });
  };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const t = title.trim();
    if (!t) return;

    addPlanItem({
      kind,
      refId: `manual-${Date.now()}`,
      title: t,
      status: 'planned',
      linkedGapIds: [],
      targetKey: undefined,
      addedFromAuditId: null,
    });

    setTitle('');
    setIsAdding(false);
  };

  const groups: Array<{ status: PlanStatus; title: string; items: PlanItem[] }> = [
    {
      status: 'planned',
      title: 'Planned',
      items: itemsList.filter((i) => i.status === 'planned'),
    },
    {
      status: 'in_progress',
      title: 'In Progress',
      items: itemsList.filter((i) => i.status === 'in_progress'),
    },
    {
      status: 'done',
      title: 'Done',
      items: itemsList.filter((i) => i.status === 'done'),
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <div className="flex justify-between items-baseline mb-2">
          <div className="font-mono text-[11px] font-semibold tracking-[0.14em] text-[var(--ms-muted)] uppercase">
            Skill &amp; Project Plan
          </div>
          <button
            type="button"
            onClick={() => setIsAdding(!isAdding)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[var(--ms-border)] bg-[var(--ms-surface-2)] text-xs font-semibold text-[var(--ms-ink)] hover:border-[var(--ms-accent)]/40 hover:text-[var(--ms-accent-text)] transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add item</span>
          </button>
        </div>

        <h2 className="text-2xl font-semibold tracking-tight text-[var(--ms-ink)]">Plan</h2>
      </div>

      {Object.keys(planItems).length > 0 && (
        <div className="relative max-w-xs">
          <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-[var(--ms-muted)]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter plan items..."
            aria-label="Filter plan items"
            className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-[var(--ms-surface)] border border-[var(--ms-border)] text-xs text-[var(--ms-ink)] placeholder-[var(--ms-muted)]/70 focus:outline-none focus:border-[var(--ms-accent)]"
          />
        </div>
      )}

      {isAdding && (
        <form
          onSubmit={handleAdd}
          className="p-4 rounded-xl border border-[var(--ms-border)] bg-[var(--ms-surface)] flex flex-wrap gap-3 items-center"
        >
          <input
            type="text"
            placeholder="Item title (e.g. AWS Solutions Architect Associate)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="flex-1 min-w-[200px] px-3 py-2 rounded-lg bg-[var(--ms-surface-2)] border border-[var(--ms-border)] text-[var(--ms-ink)] text-sm outline-none focus:border-[var(--ms-accent)]"
            autoFocus
          />
          <select
            value={kind}
            onChange={(e) => setKind(e.target.value as PlanKind)}
            className="px-3 py-2 rounded-lg bg-[var(--ms-surface-2)] border border-[var(--ms-border)] text-[var(--ms-ink)] text-sm outline-none focus:border-[var(--ms-accent)]"
          >
            <option value="build_brief">Build brief</option>
            <option value="credential">Credential</option>
          </select>
          <button
            type="submit"
            className="h-[38px] px-4 rounded-full bg-black !text-white font-bold text-xs uppercase tracking-wider hover:border-white/50 transition-colors cursor-pointer shrink-0 border border-white/25"
          >
            Save Item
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

      {Object.keys(planItems).length === 0 ? (
        <div className="py-12 text-center border border-[var(--ms-border)] rounded-xl bg-[var(--ms-surface)] p-8">
          <p className="text-[var(--ms-muted)] text-sm mb-4">Your plan is currently empty.</p>
          <button
            type="button"
            onClick={() => setIsAdding(true)}
            className="inline-block px-5 py-2.5 rounded-full bg-black !text-white font-bold text-xs uppercase tracking-wider hover:border-white/50 transition-colors cursor-pointer border border-white/25"
          >
            Add Your First Item
          </button>
        </div>
      ) : itemsList.length === 0 ? (
        <div className="p-6 rounded-xl border border-[var(--ms-border)] bg-[var(--ms-surface)] text-center text-sm text-[var(--ms-muted)]">
          No plan items match &ldquo;{query}&rdquo;.
        </div>
      ) : (
        <div className="space-y-6">
          {groups.map((group) => {
            if (group.items.length === 0) return null;
            return (
              <div key={group.status} className="border border-[var(--ms-border)] rounded-xl bg-[var(--ms-surface)] p-5">
                <div className="flex justify-between items-baseline mb-4 pb-3 border-b border-[var(--ms-border)]">
                  <h3 className="text-base font-bold text-[var(--ms-ink)]">{group.title}</h3>
                  <span className="text-xs font-mono text-[var(--ms-muted)]">
                    {group.items.length} {group.items.length === 1 ? 'item' : 'items'}
                  </span>
                </div>

                <div className="divide-y divide-[var(--ms-hairline)]">
                  {group.items.map((item) => {
                    const isDone = item.status === 'done';
                    return (
                      <div
                        key={item.id}
                        className="py-4 flex max-sm:flex-col sm:items-center justify-between gap-4"
                      >
                        <div className="flex-1 min-w-0">
                          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                            <span className="font-semibold text-sm text-[var(--ms-ink)]">{item.title}</span>
                            <Link
                              to={planItemLink(item)}
                              {...(planItemLink(item).startsWith("https:") ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                              className="text-xs font-semibold text-[var(--ms-accent-text)] hover:underline"
                            >
                              {planItemLinkLabel(item)}
                            </Link>
                          </div>
                          <div className="text-xs text-[var(--ms-muted)] mt-0.5">
                            {planItemKindLabel(item)}
                            {item.linkedGapIds?.length
                              ? ` · Addresses ${item.linkedGapIds.length} ${item.linkedGapIds.length === 1 ? 'gap' : 'gaps'}`
                              : ''}
                          </div>

                          {isDone && item.linkedGapIds?.length > 0 && (
                            <div className="mt-2 flex flex-wrap items-center gap-2">
                              <span className="text-[11.5px] px-2 py-0.5 rounded-full bg-[var(--ms-accent)]/10 text-[var(--ms-accent-text)] border border-[var(--ms-accent)]/30 font-medium">
                                Addressed, waiting for a re-scan
                              </span>
                              {!TOOLS_HELD && <button
                                type="button"
                                onClick={() => {
                                  const last = Object.values(useAuditStore.getState().entries)
                                    .filter((a) => a.targetKey === item.targetKey)
                                    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
                                  navigate(rescanUrlForAudit(last));
                                }}
                                className="text-xs font-semibold text-[var(--ms-accent-text)] hover:underline cursor-pointer"
                              >
                                Re-scan now
                              </button>}
                            </div>
                          )}
                        </div>

                        <div className="flex items-center gap-3 shrink-0">
                          <label className="sr-only" htmlFor={`status-${item.id}`}>
                            Status for {item.title}
                          </label>
                          <select
                            id={`status-${item.id}`}
                            value={item.status}
                            onChange={(e) => handleStatusChange(item, e.target.value as PlanStatus)}
                            className="px-2.5 py-1.5 rounded-lg bg-[var(--ms-surface-2)] border border-[var(--ms-border)] text-[var(--ms-ink)] text-xs outline-none focus:border-[var(--ms-accent)]"
                          >
                            <option value="planned">Planned</option>
                            <option value="in_progress">In progress</option>
                            <option value="done">Done</option>
                          </select>

                          <button
                            type="button"
                            aria-label={`Remove ${item.title}`}
                            onClick={() => handleRemove(item)}
                            className="p-2 rounded-full text-[var(--ms-muted)] hover:text-[var(--ms-danger)] hover:bg-[var(--ms-surface-2)] transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Tracked Projects & Verified Deliverables */}
      {trackedBriefs.length > 0 && (
        <section className="border border-[var(--ms-border)] rounded-xl bg-[var(--ms-surface)] p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-[var(--ms-border)] pb-3">
            <h3 className="text-base font-bold text-[var(--ms-ink)] inline-flex items-center gap-2">
              <span>Projects &amp; Verification Briefs</span>
            </h3>
            <Link
              to="/tools/build-briefs"
              className="text-xs font-semibold text-[var(--ms-accent-text)] hover:underline inline-flex items-center gap-1"
            >
              <span>Manage in Build Briefs</span>
            </Link>
          </div>
          <div className="divide-y divide-[var(--ms-hairline)]">
            {trackedBriefs.map((b) => (
              <div key={b.briefId} className="py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[var(--ms-ink)] truncate">{b.briefId}</div>
                  <div className="text-xs text-[var(--ms-muted)]">
                    Build Brief status: {b.status}
                  </div>
                </div>
                <Link
                  to={`/tools/build-briefs?brief=${encodeURIComponent(b.briefId)}`}
                  className="text-xs font-semibold text-[var(--ms-accent-text)] hover:underline shrink-0"
                >
                  Open Brief
                </Link>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
