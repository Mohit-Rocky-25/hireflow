// ============================================================
// My Space — Home. One screen that answers three questions:
//   1. What should I do next?        (next step)
//   2. Where do I stand?             (latest score, change, trend)
//   3. What is holding me back?      (top open gaps, each linked to the tool that closes it)
// Everything shown is computed from the user's own scans, plan and saved items; nothing is invented.
// ============================================================

import React, { useMemo } from 'react';
import { TOOLS_HELD, heldToolAt } from '../../config/heldTools';
import { useNavigate } from 'react-router-dom';
import { OpenLink as Link } from '../held/OpenLink';
import { UserAvatar } from '@/components/common/UserAvatar';
import { useSkillResourceCounts } from './useSkillResourceCounts';
import { useAuditStore } from '@/features/journal/useAuditStore';
import { useMySpaceStore } from './useMySpaceStore';
import { useAuthStore } from '@/features/auth/useAuthStore';
import { useResumeStore } from '@/features/resumes/useResumeStore';
import { useSavedJdStore } from '@/store/savedJdStore';
import { useBriefProgressStore } from '@/store/briefProgressStore';
import {
  buildSummarySentence,
  getNextBestAction,
  buildContinueWorkItems,
  buildUnifiedActivityFeed,
} from './mySpaceSelectors';
import { actionsForGap, gapSkillName, rescanUrlForAudit } from './mySpaceLinks';
import { humanizeEnum } from '@/lib/ui/copy';
import { WorkspaceStatusPill } from './components/WorkspaceStatusPill';
import type { AuditEntry, GapOverlay, PlanItem, WatchlistTarget } from '@/domain/types';

interface OverviewSectionProps {
  onNavigateSection?: (section: string) => void;
  onSelectAudit?: (auditId: string) => void;
  audits?: Record<string, AuditEntry>;
  targets?: Record<string, WatchlistTarget>;
  planItems?: Record<string, PlanItem>;
  gapOverlay?: GapOverlay;
  authOverride?: { displayName?: string | null; isDemo?: boolean; status?: string };
  briefProgressOverride?: ReturnType<typeof useBriefProgressStore.getState>['progress'];
}

const card = 'rounded-[20px] border border-[var(--ms-border)] bg-[var(--ms-surface)]';
const label = 'text-[12.5px] font-semibold text-[var(--ms-muted)]';
const linkBtn =
  'inline-flex items-center text-[13px] font-semibold text-[var(--ms-accent-text)] hover:underline underline-offset-4 cursor-pointer';
const chipBtn =
  'inline-flex items-center h-8 px-3 rounded-full border border-[var(--ms-border)] text-[12.5px] font-semibold text-[var(--ms-ink)] hover:border-[var(--ms-accent)] hover:text-[var(--ms-accent-text)] transition-colors motion-reduce:transition-none';

const SEVERITY_LABEL: Record<number, string> = { 3: 'High impact', 2: 'Medium impact', 1: 'Low impact' };
const SEVERITY_TONE: Record<number, string> = {
  3: 'text-[var(--ms-danger)] bg-[var(--ms-danger)]/10',
  2: 'text-[var(--ms-warning)] bg-[var(--ms-warning)]/10',
  1: 'text-[var(--ms-muted)] bg-[var(--ms-surface-2)]',
};

function greeting(now = new Date()): string {
  const h = now.getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

function fmtPts(pts: number): string {
  return `${pts > 0 ? '+' : pts < 0 ? '−' : ''}${Math.abs(pts)} pts`;
}

const TOOL_LABEL: Record<string, string> = { ats_roast: 'ATS Roaster', talentlens: 'TalentLens', tailor: 'Tailor' };
const toolLabel = (kind: string) => TOOL_LABEL[kind] || humanizeEnum(kind);
/** Activity details sometimes carry an internal event code ("watchlist_added"): show it as words. */
const readable = (text: string) => (/^[a-z]+(?:_[a-z]+)+$/.test(text) ? humanizeEnum(text) : text);

function fmtDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

function SectionHeading({ title, action }: { title: string; action?: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3 mb-3.5">
      <h2 className="text-[17px] font-semibold tracking-[-0.01em] text-[var(--ms-ink)]">{title}</h2>
      {action}
    </div>
  );
}

function Sparkline({ scores }: { scores: number[] }) {
  if (scores.length < 2) return null;
  const w = 220;
  const h = 56;
  // Scale to the scores' own range (padded), so a 64 → 71 move is visible rather than a flat line.
  const lo = Math.max(0, Math.min(...scores) - 10);
  const hi = Math.min(100, Math.max(...scores) + 10);
  const span = Math.max(1, hi - lo);
  const pts = scores.map((s, i) => [4 + (i / (scores.length - 1)) * (w - 8), h - 6 - ((s - lo) / span) * (h - 12)]);
  const last = pts[pts.length - 1];
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-14" role="img" aria-label={`Score trend: ${scores.join(', ')}`}>
      <line x1="0" y1={h - 4} x2={w} y2={h - 4} stroke="var(--ms-hairline)" />
      <polygon
        points={`${pts[0][0]},${h - 4} ${pts.map((p) => p.join(',')).join(' ')} ${last[0]},${h - 4}`}
        fill="var(--ms-sky)"
        opacity="0.08"
      />
      <polyline
        points={pts.map((p) => p.join(',')).join(' ')}
        fill="none"
        stroke="var(--ms-sky)"
        strokeWidth="2"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <circle cx={last[0]} cy={last[1]} r="4" fill="var(--ms-accent)" />
    </svg>
  );
}

export const OverviewSection: React.FC<OverviewSectionProps> = ({
  onNavigateSection = () => {},
  onSelectAudit = () => {},
  audits: propAudits,
  targets: propTargets,
  planItems: propPlanItems,
  gapOverlay: propGapOverlay,
  authOverride,
  briefProgressOverride,
}) => {
  const navigate = useNavigate();
  const storeDisplayName = useAuthStore((s) => s.displayName);
  const displayName = authOverride?.displayName ?? storeDisplayName;
  const storeEntries = useAuditStore((s) => s.entries);
  const storeEvents = useAuditStore((s) => s.events);
  const storeGapOverlay = useAuditStore((s) => s.gapStatus);
  const storeWatchlist = useMySpaceStore((s) => s.watchlist);
  const storePlanItems = useMySpaceStore((s) => s.planItems);
  const workspaces = useResumeStore((s) => s.workspaces);
  const savedJds = useSavedJdStore((s) => s.jds);
  const storeBriefProgress = useBriefProgressStore((s) => s.progress);

  const briefProgress = briefProgressOverride ?? storeBriefProgress;
  const entries = propAudits ?? storeEntries;
  const gapOverlay = propGapOverlay ?? storeGapOverlay;
  const watchlist = propTargets ?? storeWatchlist;
  const planItems = propPlanItems ?? storePlanItems;

  const auditsList = useMemo(
    () => Object.values(entries).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [entries]
  );
  const targetsList = useMemo(() => Object.values(watchlist), [watchlist]);
  const planList = useMemo(() => Object.values(planItems), [planItems]);

  const firstName = (displayName || 'Candidate').split(' ')[0];
  const summarySentence = buildSummarySentence(auditsList, gapOverlay);

  const continueItems = useMemo(
    () => buildContinueWorkItems({ planItems: planList, briefProgress, targets: targetsList, audits: auditsList }).slice(0, 4),
    [planList, briefProgress, targetsList, auditsList]
  );

  const activityFeed = useMemo(
    () =>
      buildUnifiedActivityFeed({
        audits: auditsList,
        events: Object.values(storeEvents),
        workspaces: Object.values(workspaces),
        planItems: planList,
        savedJds,
      }).slice(0, 5),
    [auditsList, storeEvents, workspaces, planList, savedJds]
  );

  // The scan to focus on is the same one the summary sentence names: the job you fit best, at its
  // latest scan. The next step, the score card and the gap list all talk about that one job.
  const bestAudit = [...auditsList].sort((a, b) => b.overallScore - a.overallScore)[0];
  const focusAudit: AuditEntry | undefined = bestAudit
    ? auditsList.find((a) => a.targetKey === bestAudit.targetKey) || bestAudit
    : undefined;
  const nextAction = getNextBestAction(
    focusAudit ? [focusAudit, ...auditsList.filter((a) => a.id !== focusAudit.id)] : auditsList,
    targetsList,
    planList,
    gapOverlay
  );
  const focusHistory = focusAudit
    ? auditsList
        .filter((a) => a.targetKey === focusAudit.targetKey)
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
        .slice(-8)
        .map((a) => a.overallScore)
    : [];

  const plannedGapIds = new Set(planList.flatMap((p) => p.linkedGapIds));
  const openGaps = focusAudit
    ? focusAudit.gaps
        .filter((g) => gapOverlay[g.id]?.status !== 'resolved')
        .sort((a, b) => b.severity - a.severity)
    : [];
  const isSkillGap = (g: { category: string }) => g.category === 'skill' || g.category === 'keyword';
  const topSkillGap = openGaps.find((g) => isSkillGap(g) && !plannedGapIds.has(g.id)) || openGaps.find(isSkillGap);

  const recentScans = auditsList.slice(0, 3);
  const recentPlanItems = [...planList].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 3);
  const buildingBriefs = Object.values(briefProgress).filter((p) => p.status === 'building').length;

  const goToAction = (url: string) => {
    const m = url.match(/^\/my-space\/?([a-z-]*)/);
    if (m) onNavigateSection(m[1] || 'overview');
    else navigate(url);
  };

  const deltaPts = focusAudit?.delta?.overallDeltaPts ?? null;
  const focusTitle = focusAudit ? [focusAudit.jd.company, focusAudit.jd.roleTitle].filter(Boolean).join(' · ') || 'General scan' : '';

  const gapCounts = useSkillResourceCounts(
    openGaps.filter((g) => g.category === 'skill' || g.category === 'keyword').slice(0, 5).map((g) => gapSkillName(g)),
  );

  const planDone = planList.filter((p) => p.status === 'done').length;
  const stats: { label: string; value: string; hint?: string }[] = [
    { label: 'Scans', value: String(auditsList.length) },
    { label: 'Best fit', value: bestAudit ? String(bestAudit.overallScore) : '–', hint: bestAudit ? 'of 100' : undefined },
    { label: 'Open gaps', value: focusAudit ? String(openGaps.length) : '–', hint: focusAudit ? 'best job' : undefined },
    { label: 'Plan', value: planList.length ? `${planDone}/${planList.length}` : '0', hint: planList.length ? 'done' : undefined },
  ];

  // Tools, each with a line about where the user stands in it.
  const tools = [
    {
      label: 'ATS Roaster',
      to: focusAudit ? rescanUrlForAudit(focusAudit) : '/tools/resume-checker',
      line: focusAudit ? `Last scan ${fmtDate(focusAudit.createdAt)} · ${focusAudit.overallScore}/100` : 'Score your resume against a job',
    },
    {
      label: 'Build Briefs',
      to: topSkillGap ? `/tools/build-briefs?q=${encodeURIComponent(gapSkillName(topSkillGap))}` : '/tools/build-briefs',
      line: buildingBriefs > 0
        ? `${buildingBriefs} in progress`
        : topSkillGap ? `Projects that prove ${gapSkillName(topSkillGap)}` : 'Projects that prove a skill',
    },
    {
      label: 'Opportunities',
      to: topSkillGap ? `/tools/credential-engine?q=${encodeURIComponent(gapSkillName(topSkillGap))}` : '/tools/credential-engine',
      line: topSkillGap ? `Courses and programs for ${gapSkillName(topSkillGap)}` : 'Courses, programs and fellowships',
    },
    {
      label: 'TalentLens',
      to: '/demo',
      line: 'See how you match roles at real companies',
    },
    {
      label: 'Career Path',
      to: '/tools/career-path',
      line: 'Levels, ladders and a roadmap to your target role',
    },
  ].filter((t) => heldToolAt(t.to) === null);


  return (
    <div className="space-y-12">
      {/* ── Greeting ─────────────────────────────────────────── */}
      <header className="flex flex-col sm:flex-row sm:items-center gap-5">
        <UserAvatar name={displayName} size={64} className="max-sm:hidden" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2.5 mb-1.5">
            <span className={label}>My Space</span>
            <WorkspaceStatusPill isDemoOverride={authOverride?.isDemo} statusOverride={authOverride?.status} />
          </div>
          <h1 className="text-[30px] sm:text-[40px] leading-[1.08] tracking-[-0.025em] font-bold text-[var(--ms-ink)] break-words">
            {greeting()}, {firstName}
          </h1>
          <p className="text-[15px] sm:text-[16px] leading-[1.6] text-[var(--ms-body)] max-w-[62ch] mt-2">{summarySentence}</p>
        </div>
      </header>

      {/* ── At a glance ──────────────────────────────────────── */}
      <section aria-label="At a glance" className={`${card} grid grid-cols-2 lg:grid-cols-4 overflow-hidden`}>
        {stats.map((st, i) => (
          <div
            key={st.label}
            className={`px-5 py-4 sm:px-6 sm:py-5 min-w-0 border-[var(--ms-hairline)] ${i % 2 === 1 ? 'border-l' : ''} ${i >= 2 ? 'max-lg:border-t' : ''} ${i === 2 ? 'lg:border-l' : ''}`}
          >
            <div className={label}>{st.label}</div>
            <div className="mt-1 flex items-baseline gap-1.5">
              <span className="text-[28px] sm:text-[32px] leading-none font-bold tabular-nums tracking-[-0.02em] text-[var(--ms-ink)]">{st.value}</span>
              {st.hint && <span className="text-[12px] text-[var(--ms-muted)] truncate">{st.hint}</span>}
            </div>
          </div>
        ))}
      </section>

      {/* ── Next step + where you stand ──────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] gap-4">
        <section
          aria-label="Your next step"
          className="relative overflow-hidden rounded-[20px] border border-[var(--ms-accent)]/30 bg-[radial-gradient(120%_140%_at_0%_0%,rgba(250,255,105,0.10),transparent_55%),var(--ms-surface)] p-6 sm:p-8 flex flex-col justify-between gap-7"
        >
          <div>
            <div className="text-[12.5px] font-semibold text-[var(--ms-accent-text)]">Your next step</div>
            <h2 className="mt-2 text-[24px] sm:text-[28px] leading-[1.15] tracking-[-0.02em] font-bold text-[var(--ms-ink)]">{nextAction.title}</h2>
            <p className="mt-3 text-[14.5px] leading-relaxed text-[var(--ms-body)] max-w-[54ch]">{nextAction.description}</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => goToAction(nextAction.actionUrl)}
              className="inline-flex items-center h-11 px-6 rounded-full font-semibold text-sm bg-black !text-white hover:border-white/50 transition-colors motion-reduce:transition-none cursor-pointer border border-white/25"
            >
              {nextAction.buttonText}
            </button>
            {auditsList.length > 0 && (
              <button type="button" onClick={() => onNavigateSection('plan')} className={chipBtn + ' h-11 px-5'}>
                Open my plan
              </button>
            )}
          </div>
        </section>

        <section aria-label="Where you stand" className={`${card} p-6 sm:p-7 flex flex-col`}>
          <div className={label}>Where you stand</div>
          {focusAudit ? (
            <>
              <div className="mt-1 text-[13.5px] font-medium text-[var(--ms-body)] truncate" title={focusTitle}>{focusTitle}</div>
              <div className="mt-4 flex items-end gap-2.5">
                <div className="text-[64px] leading-[0.85] font-bold tabular-nums tracking-[-0.04em] text-[var(--ms-ink)]">{focusAudit.overallScore}</div>
                <div className="pb-1 text-sm text-[var(--ms-muted)]">of 100</div>
                {deltaPts !== null && deltaPts !== 0 && (
                  <span
                    className={`mb-1 ml-auto rounded-full px-2.5 py-1 text-xs font-semibold tabular-nums ${
                      deltaPts > 0
                        ? 'text-[var(--ms-success)] bg-[var(--ms-success)]/10'
                        : 'text-[var(--ms-danger)] bg-[var(--ms-danger)]/10'
                    }`}
                    title="Change since your previous scan for this job"
                  >
                    {fmtPts(deltaPts)}
                  </span>
                )}
              </div>
              <div className="mt-4 flex-1">
                <Sparkline scores={focusHistory} />
                {!TOOLS_HELD && focusHistory.length < 2 && (
                  <p className="text-xs text-[var(--ms-muted)]">Scan this job again after you update your resume to see your trend.</p>
                )}
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <button type="button" onClick={() => onSelectAudit(focusAudit.id)} className={chipBtn}>
                  Open report
                </button>
                <Link to={rescanUrlForAudit(focusAudit)} className={chipBtn}>
                  Re-scan
                </Link>
              </div>
            </>
          ) : TOOLS_HELD ? (
            <p className="mt-3 text-[14px] leading-relaxed text-[var(--ms-body)]">No scans here. The ATS Roaster and TalentLens are coming soon.</p>
          ) : (
            <div className="mt-3 space-y-3">
              <p className="text-[14px] leading-relaxed text-[var(--ms-body)]">
                No scans yet. Your first scan gives you a score out of 100, the skills a job asks for that your resume does not show, and rewrites for weak lines.
              </p>
              <ol className="space-y-1.5 text-[13px] text-[var(--ms-muted)] list-decimal list-inside">
                <li>Scan your resume against a job</li>
                <li>Close the gaps with projects and courses</li>
                <li>Re-scan and watch the score move</li>
              </ol>
            </div>
          )}
        </section>
      </div>

      {/* ── Gaps to close ────────────────────────────────────── */}
      {focusAudit && (
        <section aria-label="Gaps to close">
          <SectionHeading
            title={openGaps.length > 0 ? `Gaps to close (${openGaps.length})` : 'Gaps to close'}
            action={
              <button type="button" onClick={() => onSelectAudit(focusAudit.id)} className="text-[13px] font-medium text-[var(--ms-muted)] hover:text-[var(--ms-accent-text)] cursor-pointer">
                Full report
              </button>
            }
          />
          {openGaps.length === 0 ? (
            <div className={`${card} p-5 text-sm text-[var(--ms-body)]`}>
              No open gaps on your latest scan for this job. Re-scan another job, or check a different role in TalentLens.
            </div>
          ) : (
            <ul className={`${card} divide-y divide-[var(--ms-hairline)]`}>
              {openGaps.slice(0, 5).map((gap) => {
                const inPlan = plannedGapIds.has(gap.id);
                const pending = gapOverlay[gap.id]?.status === 'addressed_pending_rescan';
                return (
                  <li key={gap.id} className="px-5 sm:px-6 py-4 flex flex-col md:flex-row md:items-center gap-3 md:gap-6">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-[15px] text-[var(--ms-ink)] break-words">{gapSkillName(gap)}</span>
                        <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${SEVERITY_TONE[gap.severity] || SEVERITY_TONE[1]}`}>
                          {SEVERITY_LABEL[gap.severity]}
                        </span>
                        <span className="text-[12px] text-[var(--ms-muted)]">{humanizeEnum(gap.category)}</span>
                        {(inPlan || pending) && (
                          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[var(--ms-sky)]/10 text-[var(--ms-sky)]">
                            {pending ? 'Done, re-scan to confirm' : 'In your plan'}
                          </span>
                        )}
                      </div>
                      {gap.detail && <p className="mt-1 text-[13px] text-[var(--ms-muted)] line-clamp-2">{gap.detail}</p>}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {actionsForGap(gap, focusAudit, gapCounts[gapSkillName(gap)]).map((a) => (
                        <Link key={a.label} to={a.to} title={a.hint} className={chipBtn}>
                          {a.label}
                        </Link>
                      ))}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      {/* ── Continue + plan ──────────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-x-6 gap-y-12">
        <section aria-label="Continue where you left off" className="min-w-0">
          <SectionHeading title="Continue where you left off" />
          {continueItems.length === 0 ? (
            <div className={`${card} p-5 text-sm text-[var(--ms-muted)]`}>
              No active build briefs, open plan items, or unscanned targets.{' '}
              <Link to="/tools/build-briefs" className={linkBtn}>Browse Build Briefs</Link>
            </div>
          ) : (
            <ul className={`${card} divide-y divide-[var(--ms-hairline)]`}>
              {continueItems.map((item) => (
                <li key={item.id} className="px-5 py-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-[14px] font-medium text-[var(--ms-ink)] truncate">{item.title}</div>
                    <div className="text-[12.5px] text-[var(--ms-muted)] truncate">
                      {item.subtitle} · <span className="capitalize">{item.statusLabel}</span>
                    </div>
                  </div>
                  <Link to={item.to} className={`${chipBtn} shrink-0`}>
                    {item.actionLabel}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-label="In your plan" className="min-w-0">
          <SectionHeading
            title="In your plan"
            action={
              <button type="button" onClick={() => onNavigateSection('plan')} className="text-[13px] font-medium text-[var(--ms-muted)] hover:text-[var(--ms-accent-text)] cursor-pointer">
                Open plan
              </button>
            }
          />
          {recentPlanItems.length === 0 ? (
            <div className={`${card} p-5 text-sm text-[var(--ms-muted)]`}>
              No items in your plan yet. Add a Build Brief or a course for a gap above.
            </div>
          ) : (
            <ul className={`${card} divide-y divide-[var(--ms-hairline)]`}>
              {recentPlanItems.map((p) => (
                <li key={p.id} className="px-5 py-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-[14px] font-medium text-[var(--ms-ink)] truncate">{p.title}</div>
                    <div className="text-[12.5px] text-[var(--ms-muted)]">
                      {humanizeEnum(p.kind)}
                      {p.linkedGapIds.length > 0 ? ` · closes ${p.linkedGapIds.length} ${p.linkedGapIds.length === 1 ? 'gap' : 'gaps'}` : ''}
                    </div>
                  </div>
                  <span className={`text-[11.5px] font-semibold px-2.5 py-1 rounded-full shrink-0 ${
                    p.status === 'done'
                      ? 'bg-[var(--ms-success)]/10 text-[var(--ms-success)]'
                      : p.status === 'in_progress'
                        ? 'bg-[var(--ms-sky)]/10 text-[var(--ms-sky)]'
                        : 'bg-[var(--ms-surface-2)] text-[var(--ms-body)]'
                  }`}>
                    {humanizeEnum(p.status)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* ── Recent scans + activity ──────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-x-6 gap-y-12">
        <section aria-label="Recent scans" className="min-w-0">
          <SectionHeading
            title="Recent scans"
            action={
              <button type="button" onClick={() => onNavigateSection('scans')} className="text-[13px] font-medium text-[var(--ms-muted)] hover:text-[var(--ms-accent-text)] cursor-pointer">
                All scans
              </button>
            }
          />
          {recentScans.length === 0 ? (
            <div className={`${card} p-5 text-sm text-[var(--ms-muted)]`}>No scans recorded yet.</div>
          ) : (
            <ul className={`${card} divide-y divide-[var(--ms-hairline)] overflow-hidden`}>
              {recentScans.map((audit) => {
                const d = audit.delta?.overallDeltaPts ?? null;
                return (
                  <li key={audit.id}>
                    <button
                      type="button"
                      onClick={() => onSelectAudit(audit.id)}
                      className="w-full text-left px-5 py-4 flex items-center gap-4 hover:bg-[var(--ms-surface-2)] transition-colors motion-reduce:transition-none cursor-pointer"
                    >
                      <span
                        className={`w-12 h-12 shrink-0 rounded-2xl flex items-center justify-center text-[17px] font-bold tabular-nums ${
                          audit.overallScore >= 75
                            ? 'bg-black !text-white ring-2 ring-white/70'
                            : audit.overallScore >= 55
                              ? 'bg-[var(--ms-sky)]/15 text-[var(--ms-sky)]'
                              : 'bg-[var(--ms-surface-2)] text-[var(--ms-ink)]'
                        } border border-white/25`}
                        aria-label={`Score ${audit.overallScore} of 100`}
                      >
                        {audit.overallScore}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="text-[14px] font-medium text-[var(--ms-ink)] truncate">
                          {[audit.jd.company, audit.jd.roleTitle].filter(Boolean).join(', ') || 'General scan'}
                        </div>
                        <div className="text-[12.5px] text-[var(--ms-muted)] truncate">
                          {toolLabel(audit.kind)} · {fmtDate(audit.createdAt)}
                        </div>
                      </div>
                      {d !== null && d !== 0 && (
                        <span className={`text-[12px] font-semibold tabular-nums shrink-0 ${d > 0 ? 'text-[var(--ms-success)]' : 'text-[var(--ms-danger)]'}`}>
                          {fmtPts(d)}
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section aria-label="Recent activity" className="min-w-0">
          <SectionHeading title="Recent activity" />
          {activityFeed.length === 0 ? (
            <div className={`${card} p-5 text-sm text-[var(--ms-muted)]`}>
              No activity recorded yet. Resumes, scans, saved JDs and exports appear here.
            </div>
          ) : (
            <ol className={`${card} divide-y divide-[var(--ms-hairline)]`}>
              {activityFeed.map((a) => (
                <li key={a.id} className="px-5 py-3.5 grid grid-cols-[52px_minmax(0,1fr)] gap-3">
                  <span className="text-[12px] font-semibold tabular-nums text-[var(--ms-muted)] pt-0.5">{fmtDate(a.timestamp)}</span>
                  <div className="min-w-0">
                    <div className="text-[13.5px] text-[var(--ms-ink)] break-words">
                      <span className="text-[var(--ms-muted)]">{a.actionType}</span> {a.title}
                    </div>
                    <div className="text-[12px] text-[var(--ms-muted)] truncate">{readable(a.detail)}</div>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>

      {/* ── Tools, with context ──────────────────────────────── */}
      <section aria-label="Connected HireFlow Tools">
        <SectionHeading
          title="Your HireFlow tools"
          action={<Link to="/tools" className="text-[13px] font-medium text-[var(--ms-muted)] hover:text-[var(--ms-accent-text)]">All tools</Link>}
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {tools.map((t, i) => (
            <Link
              key={t.label}
              to={t.to}
              className={`${card} relative overflow-hidden p-5 flex flex-col gap-1.5 min-h-[124px] hover:border-[var(--ms-border-strong)] hover:bg-[var(--ms-surface-2)] transition-colors motion-reduce:transition-none`}
            >
              <span aria-hidden="true" className={`absolute inset-x-0 top-0 h-[3px] ${i % 2 === 0 ? 'bg-[var(--ms-accent)]' : 'bg-[var(--ms-sky)]'}`} />
              <div className="text-[15px] font-semibold text-[var(--ms-ink)]">{t.label}</div>
              <div className="text-[12.5px] leading-snug text-[var(--ms-muted)]">{t.line}</div>
              <div className={`mt-auto pt-2 text-[12.5px] font-semibold ${i % 2 === 0 ? 'text-[var(--ms-accent-text)]' : 'text-[var(--ms-sky)]'}`}>Open</div>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
};
