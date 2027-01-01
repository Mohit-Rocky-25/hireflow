// ============================================================
// Suite UI — Build Briefs (/tools/build-briefs)
// HireFlow Brief Method v3:
//  - Track picker with counts & Foundation -> Core -> Signature path view
//  - Fact-based sorting (no global 1-N score): resume gaps, live-role demand, hours, difficulty
//  - Filters: hours band, difficulty, evidence level, skill/search
//  - Every card shows real-world anchor, live-role count, and evidence badge
// ============================================================

import { readSkillQuery } from '../skillQuery';
import { TOOLS_HELD } from '../../../config/heldTools';
import { briefsForSkill } from './briefSkillMatch';
import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { OpenLink as Link } from '../../held/OpenLink';
import { LatestJobSuggestions } from '../../suggest/LatestJobSuggestions';
import { PhoneHead } from '../../mobile/PhoneHead';
import { PublicNavbar } from '../../../components/common/PublicNavbar';
import { ArrowRight, Search, X, ShieldCheck } from 'lucide-react';
import {
  bundleBriefsForGaps,
  ProjectBrief,
  BriefTier,
  BRIEF_TRACKS,
  getBriefEvidenceLevel,
} from './briefCore';
import { BRIEF_LIST, BRIEF_DEMAND, getDemandForBrief, loadFullBrief } from './briefIndex';
import { useProfile } from '../profile/ProfileContext';
import { useAuthStore } from '../../auth/useAuthStore';
import { usePlanToggle } from '../../my-space/useMySpaceStore';
import { BriefCard } from './components/BriefCard';
import { usePagedList } from '../../../hooks/usePagedList';
import { ShowMoreButton } from '../../../components/common/ShowMoreButton';

const BriefDetailModal = React.lazy(() =>
  import('./components/BriefDetailModal').then((m) => ({ default: m.BriefDetailModal })),
);

const TIER_ORDER: BriefTier[] = ['foundation', 'core', 'signature'];
const TIER_HEADING: Record<BriefTier, { label: string; hint: string }> = {
  foundation: { label: 'Foundation', hint: 'Start here — shorter scope, core mechanism first.' },
  core: { label: 'Core', hint: 'Production-style patterns with measurable trade-offs.' },
  signature: { label: 'Signature', hint: 'Deeper systems work that combines multiple concepts.' },
};

type SortMode = 'gaps' | 'demand' | 'hours' | 'difficulty';
type HoursBand = 'all' | 'short' | 'medium' | 'long';
type EvidenceFilter = 'all' | 'anchored-demand-backed' | 'anchored';

export function BuildBriefsPage() {
  const { profile } = useProfile();
  const isSignedIn = useAuthStore((s) => s.status) === 'authenticated';
  const canPersonalise = isSignedIn && !!profile && profile.skills.length > 0;
  const [searchParams, setSearchParams] = useSearchParams();

  const incomingBriefTitle = (() => {
    const id = searchParams.get('brief');
    return id ? BRIEF_LIST.find((b) => b.id === id)?.title || '' : '';
  })();
  const rawQuery = searchParams.get('query') || searchParams.get('skill') || searchParams.get('q') || '';
  const skillFilter = useMemo(
    () => (incomingBriefTitle ? null : readSkillQuery(rawQuery)),
    [rawQuery, incomingBriefTitle],
  );
  const skillBriefs = useMemo(() => (skillFilter ? briefsForSkill(skillFilter) : null), [skillFilter]);
  const incomingQuery = skillFilter ? '' : rawQuery || incomingBriefTitle;

  const [selectedTrack, setSelectedTrack] = useState<string>('all');
  const [selectedDiff, setSelectedDiff] = useState<string>('all');
  const [hoursBand, setHoursBand] = useState<HoursBand>('all');
  const [evidenceFilter, setEvidenceFilter] = useState<EvidenceFilter>('all');
  const [sortBy, setSortBy] = useState<SortMode>(canPersonalise ? 'gaps' : 'demand');
  const [searchQuery, setSearchQuery] = useState(incomingQuery);
  const [activeBrief, setActiveBrief] = useState<ProjectBrief | null>(null);
  const [copyStatus, setCopyStatus] = useState<Record<string, boolean>>({});
  const plan = usePlanToggle('build_brief');

  const briefTitleById = useMemo(
    () => new Map(BRIEF_LIST.map((b) => [b.id, b.title])),
    [],
  );

  const openBrief = useCallback((summary: ProjectBrief) => {
    void loadFullBrief(summary.id).then((full) => setActiveBrief(full ?? summary));
  }, []);

  useEffect(() => {
    if (incomingQuery) setSearchQuery(incomingQuery);
  }, [incomingQuery]);

  useEffect(() => {
    if (skillFilter) setSearchQuery('');
  }, [skillFilter]);

  const clearIncomingFilter = () => {
    const next = new URLSearchParams(searchParams);
    next.delete('query');
    next.delete('skill');
    next.delete('q');
    next.delete('brief');
    setSearchParams(next);
    setSearchQuery('');
  };

  const handleToggleSave = useCallback(
    (id: string) => {
      const brief = BRIEF_LIST.find((b) => b.id === id);
      plan.toggle(id, brief?.title ?? id);
    },
    [plan],
  );

  const handleCopyBullet = useCallback((id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopyStatus((prev) => ({ ...prev, [id]: true }));
    setTimeout(() => setCopyStatus((prev) => ({ ...prev, [id]: false })), 2200);
  }, []);

  // Resume gap skills (only when a real scan exists)
  const missingSkills = useMemo<string[]>(() => {
    if (!canPersonalise || !profile) return [];
    const low = profile.skills.filter((s) => s.evidenceLevel < 2).map((s) => s.displayName);
    return low.length > 0 ? low : profile.skills.map((s) => s.displayName);
  }, [canPersonalise, profile]);

  const bundleResult = useMemo(
    () => (missingSkills.length > 0 ? bundleBriefsForGaps(missingSkills, BRIEF_LIST, 4) : null),
    [missingSkills],
  );

  const suggestedReasonMap = useMemo(() => {
    const map = new Map<string, string>();
    if (!bundleResult) return map;
    for (const row of bundleResult.briefCoverageMap) {
      const demand = BRIEF_DEMAND[row.briefId];
      const topSkill = row.skillsCovered[0];
      if (!topSkill) continue;
      const roles = demand?.liveRoleCount ?? 0;
      map.set(
        row.briefId,
        roles > 0
          ? `Suggested because your resume is missing ${topSkill}, and this brief's specific skills appear in ${roles} live-verified roles.`
          : `Suggested because your resume is missing ${topSkill}.`,
      );
    }
    return map;
  }, [bundleResult]);

  // Track counts ordered by size
  const trackCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const b of BRIEF_LIST) {
      const tid = b.track || 'other';
      counts[tid] = (counts[tid] || 0) + 1;
    }
    return counts;
  }, []);

  const tracksWithCounts = useMemo(
    () =>
      BRIEF_TRACKS.map((t) => ({ ...t, count: trackCounts[t.id] || 0 }))
        .filter((t) => t.count > 0)
        .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label)),
    [trackCounts],
  );

  const filteredBriefs = useMemo(() => {
    const base = skillBriefs && skillBriefs.length > 0 ? skillBriefs : BRIEF_LIST;
    const list = base.filter((b) => {
      if (selectedTrack !== 'all' && b.track !== selectedTrack) return false;
      if (selectedDiff !== 'all' && b.difficulty !== selectedDiff) return false;
      if (hoursBand === 'short' && b.estimatedHours > 45) return false;
      if (hoursBand === 'medium' && (b.estimatedHours < 46 || b.estimatedHours > 75)) return false;
      if (hoursBand === 'long' && b.estimatedHours < 76) return false;
      if (evidenceFilter !== 'all') {
        const badge = getBriefEvidenceLevel(b, BRIEF_DEMAND[b.id]);
        if (badge !== evidenceFilter) return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const hit =
          b.title.toLowerCase().includes(q) ||
          b.domain.toLowerCase().includes(q) ||
          (b.canonicalSkills || []).some((s) => s.toLowerCase().includes(q)) ||
          (b.coveredSkills || []).some((s) => s.toLowerCase().includes(q)) ||
          (b.techStack || []).some((s) => s.toLowerCase().includes(q)) ||
          (b.realWorldAnchor?.system || '').toLowerCase().includes(q) ||
          (b.problemStatement || '').toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });

    const diffOrder: Record<string, number> = { beginner: 1, intermediate: 2, advanced: 3 };
    return [...list].sort((a, b) => {
      if (sortBy === 'gaps' && suggestedReasonMap.size > 0) {
        const aHit = suggestedReasonMap.has(a.id) ? 1 : 0;
        const bHit = suggestedReasonMap.has(b.id) ? 1 : 0;
        if (aHit !== bHit) return bHit - aHit;
      }
      if (sortBy === 'hours') return a.estimatedHours - b.estimatedHours;
      if (sortBy === 'difficulty') return (diffOrder[a.difficulty] || 9) - (diffOrder[b.difficulty] || 9);
      return (BRIEF_DEMAND[b.id]?.liveRoleCount ?? 0) - (BRIEF_DEMAND[a.id]?.liveRoleCount ?? 0) || a.title.localeCompare(b.title);
    });
  }, [
    skillBriefs,
    selectedTrack,
    selectedDiff,
    hoursBand,
    evidenceFilter,
    searchQuery,
    sortBy,
    suggestedReasonMap,
  ]);

  const libraryPage = usePagedList(
    filteredBriefs,
    `${selectedTrack}|${selectedDiff}|${hoursBand}|${evidenceFilter}|${searchQuery}|${sortBy}|${skillFilter?.label ?? ''}`,
    12,
  );

  const showPathView = selectedTrack !== 'all' && !searchQuery.trim() && !skillFilter;
  const activeTrackMeta = tracksWithCounts.find((t) => t.id === selectedTrack);

  return (
    <div className="min-h-screen bg-black text-white">
      <PublicNavbar />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-24 pb-16 space-y-8 animate-fade-in">
        {/* Header */}
        <PhoneHead title="Projects to build" lead={`${BRIEF_LIST.length} projects in ${tracksWithCounts.length} areas. Each has steps, checks and real sources, and runs on free tools.`}>
          <Link className="hm-chip" to="/my-space/plan">My plan</Link>
          <Link className="hm-chip" to="/tools/build-briefs/method">How we check them</Link>
        </PhoneHead>
        <header className="max-md:hidden flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-charcoal pb-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs text-silver">
              <Link to="/tools" className="hover:text-white transition-colors">Tools</Link>
              <span>/</span>
              <span className="font-medium text-white">Build Briefs</span>
            </div>
            <h1 className="text-[34px] sm:text-[44px] leading-[1.08] text-white">Build Briefs</h1>
            <p className="text-[15.5px] text-silver max-w-2xl leading-relaxed">
              <span className="text-white font-semibold">{BRIEF_LIST.length} project briefs</span> across{' '}
              <span className="text-white font-semibold">{tracksWithCounts.length} engineering tracks</span>. Every brief cites live official sources, shows computed job demand, and runs locally on free tools.
            </p>
          </div>
          <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
            <Link
              to="/tools/build-briefs/method"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded border border-white/25 bg-black hover:border-white/60 text-white transition-colors"
            >
              <ShieldCheck className="w-3.5 h-3.5" /> How we check briefs
            </Link>
            <Link
              to="/my-space/plan"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded border border-charcoal bg-black hover:border-white/50 text-white transition-colors"
            >
              My plan <ArrowRight className="w-3.5 h-3.5" />
            </Link>
            <Link
              to="/tools/resume-checker"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded border border-charcoal bg-black hover:border-white/50 text-white transition-colors"
            >
              Check my resume <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </header>

        {/* Incoming skill / brief filter banners */}
        {skillFilter && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-near-black border border-sky/40 rounded-xl text-sm text-white">
            <span>
              <strong className="text-sky">
                {skillBriefs && skillBriefs.length > 0
                  ? `${skillBriefs.length} ${skillBriefs.length === 1 ? 'brief builds' : 'briefs build'} ${skillFilter.label}`
                  : `No brief builds ${skillFilter.label} yet.`}
              </strong>
            </span>
            <button
              type="button"
              onClick={clearIncomingFilter}
              className="inline-flex items-center justify-center gap-1 h-9 px-3.5 text-xs font-bold rounded bg-black border border-white/25 text-white hover:border-white/60"
            >
              <X className="w-3 h-3" /> Show all briefs
            </button>
          </div>
        )}

        {incomingQuery && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-near-black border border-sky/40 rounded-xl text-sm text-white">
            <span>Showing briefs matching “{incomingQuery}”</span>
            <button
              type="button"
              onClick={clearIncomingFilter}
              className="inline-flex items-center justify-center gap-1 h-9 px-3.5 text-xs font-bold rounded bg-black border border-white/25 text-white hover:border-white/60"
            >
              <X className="w-3 h-3" /> Clear filter
            </button>
          </div>
        )}

        {/* Resume gap suggestions banner (only with a real scan) */}
        {!TOOLS_HELD && !canPersonalise && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-charcoal bg-near-black p-4 text-sm">
            <p className="text-silver">
              Want briefs sorted by the exact skills missing from your resume? Run a Resume Checker scan first.
            </p>
            <Link
              to="/tools/resume-checker"
              className="inline-flex items-center justify-center gap-1.5 rounded bg-black border border-white/25 px-3.5 py-2 text-xs font-bold text-white hover:border-white/60 shrink-0"
            >
              Run Resume Checker <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        )}

        {/* Picked for the newest scan's job post and resume */}
        {!rawQuery && <LatestJobSuggestions show={['projects']} />}

        {/* Track picker with counts */}
        <section aria-label="Engineering tracks" className="space-y-3">
          <p className="text-xs font-bold uppercase tracking-wider text-silver">
            Pick a track for its Foundation → Core → Signature path
          </p>
          <div className="hm-scrollrow flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setSelectedTrack('all')}
              className={`px-3 py-1.5 text-xs font-bold rounded border transition-colors ${
                selectedTrack === 'all'
                  ? 'bg-black text-white border-white/60'
                  : 'bg-near-black text-silver border-charcoal hover:border-white/40 hover:text-white'
              }`}
            >
              All tracks ({BRIEF_LIST.length})
            </button>
            {tracksWithCounts.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setSelectedTrack(t.id)}
                className={`px-3 py-1.5 text-xs font-bold rounded border transition-colors ${
                  selectedTrack === t.id
                    ? 'bg-black text-white border-white/60'
                    : 'bg-near-black text-silver border-charcoal hover:border-white/40 hover:text-white'
                }`}
              >
                {t.shortLabel} ({t.count})
              </button>
            ))}
          </div>
        </section>

        {/* Search, Sort & Filters */}
        <section className="flex flex-col lg:flex-row lg:items-center gap-3 border-y border-charcoal py-4">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-3.5 h-3.5 text-silver absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Search projects or skills"
              placeholder="Search projects or skills"
              className="w-full h-10 pl-9 pr-3 text-xs rounded bg-black border border-charcoal text-white placeholder-silver/60 focus:outline-none focus:border-white/60 font-medium"
            />
          </div>
          <div className="hm-scrollrow flex flex-wrap items-center gap-2">
            <select
              aria-label="Sort briefs"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortMode)}
              className="h-10 px-3 text-xs rounded bg-black border border-charcoal text-white focus:outline-none focus:border-white/60 font-medium cursor-pointer"
            >
              {canPersonalise && <option value="gaps">Sort: Fills gaps in my resume</option>}
              <option value="demand">Sort: Most in-demand skills</option>
              <option value="hours">Sort: Fits my time (shortest first)</option>
              <option value="difficulty">Sort: Difficulty (beginner first)</option>
            </select>
            <select
              aria-label="Filter by hours"
              value={hoursBand}
              onChange={(e) => setHoursBand(e.target.value as HoursBand)}
              className="h-10 px-3 text-xs rounded bg-black border border-charcoal text-white focus:outline-none focus:border-white/60 font-medium cursor-pointer"
            >
              <option value="all">All durations</option>
              <option value="short">≤ 45 hours</option>
              <option value="medium">46–75 hours</option>
              <option value="long">76+ hours</option>
            </select>
            <select
              aria-label="Filter by difficulty"
              value={selectedDiff}
              onChange={(e) => setSelectedDiff(e.target.value)}
              className="h-10 px-3 text-xs rounded bg-black border border-charcoal text-white focus:outline-none focus:border-white/60 font-medium cursor-pointer"
            >
              <option value="all">All difficulties</option>
              <option value="beginner">Beginner</option>
              <option value="intermediate">Intermediate</option>
              <option value="advanced">Advanced</option>
            </select>
            <select
              aria-label="Filter by evidence badge"
              value={evidenceFilter}
              onChange={(e) => setEvidenceFilter(e.target.value as EvidenceFilter)}
              className="h-10 px-3 text-xs rounded bg-black border border-charcoal text-white focus:outline-none focus:border-white/60 font-medium cursor-pointer"
            >
              <option value="all">All evidence badges</option>
              <option value="anchored-demand-backed">Demand-backed</option>
              <option value="anchored">Anchored (lower demand)</option>
            </select>
            <span className="text-xs text-silver font-mono px-1">{filteredBriefs.length} briefs</span>
          </div>
        </section>

        {/* Path View inside a selected track: Foundation -> Core -> Signature */}
        {showPathView && activeTrackMeta ? (
          <section className="space-y-6">
            <div>
              <h2 className="text-2xl text-white">{activeTrackMeta.label}</h2>
              <p className="text-sm text-silver mt-1">{activeTrackMeta.description}</p>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {TIER_ORDER.map((tier) => {
                const items = filteredBriefs.filter((b) => (b.tier || 'core') === tier);
                return (
                  <div key={tier} className="space-y-4">
                    <div className="border-b border-charcoal pb-2">
                      <h3 className="text-sm font-black uppercase tracking-wider text-white">
                        {TIER_HEADING[tier].label} ({items.length})
                      </h3>
                      <p className="text-xs text-silver mt-0.5">{TIER_HEADING[tier].hint}</p>
                    </div>
                    {items.length === 0 ? (
                      <p className="text-xs text-silver border border-dashed border-charcoal rounded-lg p-4">
                        No {TIER_HEADING[tier].label.toLowerCase()} briefs match the current filters.
                      </p>
                    ) : (
                      <div className="space-y-4">
                        {items.map((brief) => (
                          <BriefCard
                            key={brief.id}
                            brief={brief}
                            demand={getDemandForBrief(brief.id)}
                            isSaved={plan.isInPlan(brief.id)}
                            reasonLine={suggestedReasonMap.get(brief.id)}
                            prerequisiteTitles={(brief.prerequisiteBriefIds || [])
                              .map((pid) => briefTitleById.get(pid))
                              .filter((x): x is string => Boolean(x))}
                            onOpen={() => openBrief(brief)}
                            onToggleSave={handleToggleSave}
                            onCopyBullet={handleCopyBullet}
                            copied={!!copyStatus[brief.id]}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        ) : (
          /* All-tracks fact-sorted catalogue grid */
          <section className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
              {libraryPage.visible.map((brief) => (
                <BriefCard
                  key={brief.id}
                  brief={brief}
                  demand={getDemandForBrief(brief.id)}
                  isSaved={plan.isInPlan(brief.id)}
                  reasonLine={suggestedReasonMap.get(brief.id)}
                  onOpen={() => openBrief(brief)}
                  onToggleSave={handleToggleSave}
                  onCopyBullet={handleCopyBullet}
                  copied={!!copyStatus[brief.id]}
                />
              ))}
            </div>
            <ShowMoreButton
              remaining={libraryPage.remaining}
              nextCount={libraryPage.nextCount}
              onClick={libraryPage.showMore}
              noun="briefs"
            />
            {filteredBriefs.length === 0 && (
              <div className="text-center py-16 text-silver space-y-3">
                <p className="text-sm">No briefs match your current filters.</p>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedTrack('all');
                    setSelectedDiff('all');
                    setHoursBand('all');
                    setEvidenceFilter('all');
                    setSearchQuery('');
                  }}
                  className="rounded bg-black border border-white/25 px-4 py-2 text-xs font-bold text-white hover:border-white/60"
                >
                  Clear all filters
                </button>
              </div>
            )}
          </section>
        )}

        {activeBrief && (
          <React.Suspense fallback={null}>
            <BriefDetailModal
              brief={activeBrief}
              demand={getDemandForBrief(activeBrief.id)}
              onClose={() => setActiveBrief(null)}
              isSaved={plan.isInPlan(activeBrief.id)}
              onToggleSave={handleToggleSave}
            />
          </React.Suspense>
        )}
      </div>
    </div>
  );
}

export default BuildBriefsPage;
