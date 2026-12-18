// ============================================================
// Suite UI — Build Briefs (/tools/build-briefs)
// Decision Group: "What do I build or fix?"
// Reviewed project briefs with:
//  - useCases, recruiterSignal, problemItSolves context
//  - Rich detail modal with X close button
//  - Download full brief as .txt + Copy to clipboard
//  - Greedy set-cover bundler + full library tab
// ============================================================

import { readSkillQuery } from '../skillQuery';
import { briefsForSkill } from './briefSkillMatch';
import React, { useState, useMemo, useEffect, useCallback, useRef, useLayoutEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { PublicNavbar } from '../../../components/common/PublicNavbar';
import {
  ArrowLeft,
  ArrowUp,
  Home,
  Hammer,
  CheckCircle2,
  Clock,
  Layers,
  Search,
  Filter,
  Copy,
  Check,
  Bookmark,
  BookmarkCheck,
  ChevronRight,
  Target,
  ArrowRight,
  Code2,
  Terminal,
  ShieldCheck,
  X,
  Download,
  Zap,
  Users,
  TrendingUp,
  Building2,
  AlertCircle,
  Globe,
} from 'lucide-react';
import {
  bundleBriefsForGaps,
  ProjectBrief,
  BriefDifficulty,
  getBriefHoursRange,
} from './briefCore';
import { BRIEF_LIST, loadFullBrief } from './briefIndex';
import { useProfile } from '../profile/ProfileContext';
import { useAuthStore } from '../../auth/useAuthStore';
import { usePlanToggle } from '../../my-space/useMySpaceStore';
import { DataProvenanceModal } from '../../../components/common/DataProvenanceModal';
import { domainColor, DIFFICULTY_BADGE, buildBriefText } from './components/briefHelpers';
const BriefDetailModal = React.lazy(() => import('./components/BriefDetailModal').then((m) => ({ default: m.BriefDetailModal })));
import { BriefCard } from './components/BriefCard';
import { usePagedList } from '../../../hooks/usePagedList';
import { ShowMoreButton } from '../../../components/common/ShowMoreButton';
import { useRevealOnChange } from '../../../lib/useRevealOnChange';

// ── Main Page ─────────────────────────────────────────────
export function BuildBriefsPage() {
  const { profile } = useProfile();
  // Suggestions are personal: they appear only for a signed-in user whose own scans gave us
  // skills to work from. Everyone else sees the whole library, never a made-up "suggested" set.
  const isSignedIn = useAuthStore((s) => s.status) === 'authenticated';
  const canPersonalise = isSignedIn && !!profile && profile.skills.length > 0;
  const [searchParams, setSearchParams] = useSearchParams();
  // ?brief=<id> (from My Space "Continue") opens the library filtered to that brief by its title.
  const incomingBriefTitle = (() => {
    const id = searchParams.get('brief');
    return id ? BRIEF_LIST.find((b) => b.id === id)?.title || '' : '';
  })();
  const rawQuery = searchParams.get('query') || searchParams.get('skill') || searchParams.get('q') || '';
  // A link that names a skill ("?q=Kafka" from a gap) lists the briefs whose stack, skills, domain or
  // title build that skill. A substring search found nothing for most skills ("REST APIs",
  // "Machine Learning") and the wrong briefs for others ("Go" matched "Google").
  const skillFilter = useMemo(() => (incomingBriefTitle ? null : readSkillQuery(rawQuery)), [rawQuery, incomingBriefTitle]);
  const skillBriefs = useMemo(() => (skillFilter ? briefsForSkill(skillFilter) : null), [skillFilter]);
  const incomingQuery = skillFilter ? '' : rawQuery || incomingBriefTitle;

  const [gapMode,         setGapMode]         = useState<'profile' | 'custom'>('profile');
  const [customGapsInput, setCustomGapsInput] = useState('Kafka, Go, Redis, Docker, System Design');
  const [selectedDomain,  setSelectedDomain]  = useState('all');
  const [selectedDiff,    setSelectedDiff]    = useState('all');
  const [sortBy,          setSortBy]          = useState<'default' | 'title' | 'difficulty' | 'hours'>('default');
  const [searchQuery,     setSearchQuery]     = useState(incomingQuery);
  const [activeTab,       setActiveTab]       = useState<'bundle' | 'library'>(rawQuery || incomingBriefTitle || !canPersonalise ? 'library' : 'bundle');
  const sectionSwitcherRef = useRevealOnChange(activeTab);
  const [activeBrief,     setActiveBrief]     = useState<ProjectBrief | null>(null);
  // The list holds only summary fields; opening a brief loads the whole one.
  const openBrief = useCallback((summary: ProjectBrief) => {
    void loadFullBrief(summary.id).then((full) => setActiveBrief(full ?? summary));
  }, []);
  const plan = usePlanToggle('build_brief');
  const [copyStatus,      setCopyStatus]      = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (incomingQuery) {
      setSearchQuery(incomingQuery);
      setActiveTab('library');
    }
  }, [incomingQuery]);

  useEffect(() => {
    if (skillFilter) {
      setSearchQuery('');
      setActiveTab('library');
    }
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

  const activeGaps = useMemo<string[]>(() => {
    if (gapMode === 'profile') {
      if (canPersonalise && profile) {
        const low = profile.skills.filter((s) => s.evidenceLevel < 2).map((s) => s.displayName);
        if (low.length > 0) return low;
        return profile.skills.map((s) => s.displayName);
      }
      return [];
    }
    return customGapsInput.split(/[,;\n]+/).map((s) => s.trim()).filter(Boolean);
  }, [gapMode, customGapsInput, profile, canPersonalise]);

  const bundleResult = useMemo(() => bundleBriefsForGaps(activeGaps, BRIEF_LIST, 4), [activeGaps]);

  useEffect(() => {
    // Synced brief saves live in-memory via MySpace/PlanItems (cloud-backed when signed in).
  }, []);

  const handleToggleSave = useCallback((id: string) => {
    const brief = BRIEF_LIST.find((b) => b.id === id);
    plan.toggle(id, brief?.title ?? id);
  }, [plan]);

  const handleCopyBullet = useCallback((id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopyStatus((prev) => ({ ...prev, [id]: true }));
    setTimeout(() => setCopyStatus((prev) => ({ ...prev, [id]: false })), 2200);
  }, []);

  const uniqueDomains = useMemo(() => Array.from(new Set(BRIEF_LIST.map((b) => b.domain))).sort(), []);

  const filteredLibrary = useMemo(() => {
    // Skill links with no matching brief fall back to the whole library (the banner says so).
    const base = skillBriefs && skillBriefs.length > 0 ? skillBriefs : BRIEF_LIST;
    const list = base.filter((b) => {
      if (selectedDomain !== 'all' && b.domain !== selectedDomain) return false;
      if (selectedDiff   !== 'all' && b.difficulty !== selectedDiff) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        if (!b.title.toLowerCase().includes(q) &&
            !b.coveredSkills.some((s) => s.toLowerCase().includes(q)) &&
            !b.domain.toLowerCase().includes(q) &&
            !b.techStack.some((s) => s.toLowerCase().includes(q)) &&
            !(b.problemStatement?.toLowerCase().includes(q)))
          return false;
      }
      return true;
    });

    if (sortBy === 'title') {
      return [...list].sort((a, b) => a.title.localeCompare(b.title));
    }
    if (sortBy === 'difficulty') {
      const diffOrder: Record<string, number> = { beginner: 1, intermediate: 2, advanced: 3 };
      return [...list].sort((a, b) => (diffOrder[a.difficulty] || 0) - (diffOrder[b.difficulty] || 0));
    }
    if (sortBy === 'hours') {
      return [...list].sort((a, b) => a.estimatedHours - b.estimatedHours);
    }
    return list;
  }, [selectedDomain, selectedDiff, searchQuery, sortBy, skillBriefs]);
  const libraryPage = usePagedList(filteredLibrary, `${selectedDomain}|${selectedDiff}|${searchQuery}|${sortBy}|${skillFilter?.label ?? ''}`, 12);

  const domainCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    BRIEF_LIST.forEach((b) => { counts[b.domain] = (counts[b.domain] || 0) + 1; });
    return counts;
  }, []);

  return (
    <div className="min-h-screen bg-black text-white">
      <PublicNavbar />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-24 pb-12 space-y-8 animate-fade-in relative">

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-charcoal pb-6">
        <div>
          <div className="flex items-center gap-2 mb-2 text-xs text-silver">
            <Link to="/tools" className="hover:text-white transition-colors">Tools</Link>
            <span>/</span>
            <span className="font-medium text-white">Build Briefs</span>
          </div>
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-[34px] sm:text-[44px] leading-[1.08] text-white">
              Build Briefs
            </h1>
          </div>
          <p className="text-[16px] text-silver mt-3 max-w-2xl leading-relaxed">
            <span className="text-white">{BRIEF_LIST.length} project briefs</span>, each with a design, milestones, self-checks and a resume line. Pick the ones that build the skills your target jobs ask for.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0 flex-wrap">
          <DataProvenanceModal triggerButtonText="Where the data comes from" />
          <Link
            to="/my-space/plan"
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-bold rounded border border-charcoal bg-near-black hover:bg-hover-gray text-white hover:text-volt transition-colors"
          >
            My plan <ArrowRight className="w-3.5 h-3.5" />
          </Link>
          <Link
            to="/tools/resume-checker"
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-bold rounded border border-charcoal bg-near-black hover:bg-hover-gray text-white hover:text-volt transition-colors"
          >
            Check my resume <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* Skill filter banner: which briefs build the skill a gap asked for */}
      {skillFilter && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-near-black border border-volt/40 rounded-xl text-sm text-white animate-fade-in">
          <div className="min-w-0">
            {skillBriefs && skillBriefs.length > 0 ? (
              <>
                <strong className="text-volt">{skillBriefs.length} {skillBriefs.length === 1 ? 'brief builds' : 'briefs build'} {skillFilter.label}</strong>
                <span className="text-silver"> · each one uses it in its stack or makes it the point of the project. Easiest first.</span>
              </>
            ) : (
              <>
                <strong className="text-volt">No brief builds {skillFilter.label} yet.</strong>
                <span className="text-silver"> Showing the whole library; pick one in the same area and add {skillFilter.label} to it.</span>
              </>
            )}
          </div>
          <button
            onClick={clearIncomingFilter}
            className="inline-flex items-center justify-center gap-1 h-9 px-3.5 text-xs font-bold rounded-full bg-black border border-charcoal hover:border-volt text-silver hover:text-white transition-colors cursor-pointer shrink-0"
          >
            <X className="w-3 h-3" />
            Show all briefs
          </button>
        </div>
      )}

      {/* Search filter banner (a brief opened from My Space, or a non-skill search) */}
      {incomingQuery && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-near-black border border-volt/40 rounded-xl text-sm text-white animate-fade-in">
          <span className="min-w-0">
            <strong className="text-volt">Showing briefs for “{incomingQuery}”</strong>
          </span>
          <button
            onClick={clearIncomingFilter}
            className="inline-flex items-center justify-center gap-1 h-9 px-3.5 text-xs font-bold rounded-full bg-black border border-charcoal hover:border-volt text-silver hover:text-white transition-colors cursor-pointer shrink-0"
            title="Clear filter and show all briefs"
          >
            <X className="w-3 h-3" />
            Clear filter
          </button>
        </div>
      )}

      {/* Domain quick-stats bar (a swipe rail on phones) */}
      <div className="app-rail flex flex-wrap gap-2">
        {Object.entries(domainCounts)
          .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
          .map(([domain, count]) => (
          <button
            key={domain}
            onClick={() => { setSelectedDomain(domain); setActiveTab('library'); }}
            className={`text-[11px] font-bold px-2.5 py-1 rounded transition-colors ${
 selectedDomain === domain
 ? 'bg-black !text-white border border-white/25 shadow-[0_10px_30px_-14px_rgba(0,0,0,0.95)] hover:border-white/50 '
 : 'bg-near-black text-silver border-charcoal hover:border-silver'
 }`}
          >
            {domain} ({count})
          </button>
        ))}
      </div>

      {!canPersonalise && !skillFilter && !incomingQuery && (
        <div className="rounded-xl border border-charcoal bg-near-black px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-[14.5px] text-silver">
            Showing all {BRIEF_LIST.length} briefs. <span className="text-white">Sign in and scan your resume</span> to see the few projects that close your own gaps.
          </p>
          <Link to="/tools/resume-checker" className="text-[14px] font-semibold text-sky hover:underline shrink-0">Check my resume →</Link>
        </div>
      )}

      {canPersonalise && (
        <>
      {/* Gap Control Panel */}
      <div className="bg-near-black border border-charcoal rounded-lg p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <span className="text-xs font-black uppercase tracking-wider text-silver flex items-center gap-2">
            <Target className="w-4 h-4 text-volt" /> Target Skill Gaps Source
          </span>
          <div className="flex items-center gap-2 bg-black p-1 rounded border border-charcoal">
            <button
              id="gap-mode-profile"
              onClick={() => setGapMode('profile')}
              className={`px-3 py-1 text-xs rounded transition-colors ${
 gapMode === 'profile' ? 'bg-black !text-white border border-white/25 shadow-[0_10px_30px_-14px_rgba(0,0,0,0.95)] hover:border-white/50 font-black' : 'text-silver '
 }`}
            >
              My Profile Gaps
            </button>
            <button
              id="gap-mode-custom"
              onClick={() => setGapMode('custom')}
              className={`px-3 py-1 text-xs rounded transition-colors ${
 gapMode === 'custom' ? 'bg-black !text-white border border-white/25 shadow-[0_10px_30px_-14px_rgba(0,0,0,0.95)] hover:border-white/50 font-black' : 'text-silver '
 }`}
            >
              Custom Skills
            </button>
          </div>
        </div>

        {gapMode === 'custom' && (
          <input
            type="text"
            value={customGapsInput}
            onChange={(e) => setCustomGapsInput(e.target.value)}
            placeholder="e.g. Kafka, Go, Redis, Docker, System Design"
            className="w-full px-3 py-2 text-xs rounded bg-black border border-charcoal text-white placeholder-silver/60 focus:outline-none focus:border-volt focus:ring-2 focus:ring-volt font-mono"
          />
        )}

        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          <span className="text-[11px] text-silver mr-1">Active Gaps ({activeGaps.length}):</span>
          {activeGaps.map((gap, i) => {
            const covered = bundleResult.coveredSkills.includes(gap);
            return (
              <span key={i} className={`text-[11px] px-2 py-0.5 rounded font-bold border inline-flex items-center gap-1 ${
                covered
                  ? 'bg-black text-volt border-charcoal'
                  : 'bg-black text-silver border-charcoal'
              }`}>
                {covered && <Check className="w-3 h-3 text-volt inline" aria-hidden="true" />}
                <span>{gap}</span>
              </span>
            );
          })}
        </div>
      </div>

      {/* Bundle Overview */}
      <div className="bg-near-black border border-charcoal rounded-lg p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <span className="text-[14px] font-medium text-sky">Suggested set</span>
          </div>
          <h2 className="text-[26px] sm:text-[30px] text-white">
            {bundleResult.recommendedBriefs.length} {bundleResult.recommendedBriefs.length === 1 ? 'project covers' : 'projects cover'} {bundleResult.coveredSkills.length} of your {activeGaps.length} skill gaps
          </h2>
          <p className="text-[15px] text-silver max-w-2xl leading-relaxed">
            A small set of projects picked to cover as many of your gaps as possible. About <span className="text-white">{bundleResult.totalEstimatedHours} hours</span> in total.
          </p>
        </div>
        <div className="flex items-center gap-4 shrink-0">
          <div className="text-center px-4 py-2 rounded bg-black border border-charcoal">
            <span className="block text-[28px] font-semibold text-sky">{bundleResult.coveragePercentage}%</span>
            <span className="text-[12.5px] text-silver">of gaps covered</span>
          </div>
          <div className="text-center px-4 py-2 rounded bg-black border border-charcoal">
            <span className="block text-[28px] font-semibold text-white">{bundleResult.totalEstimatedHours}h</span>
            <span className="text-[12.5px] text-silver">estimated</span>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div ref={sectionSwitcherRef} className="flex border-b border-charcoal space-x-2 scroll-mt-28">
        <button
          id="tab-bundle"
          onClick={() => setActiveTab('bundle')}
          className={`px-4 py-2.5 text-[14px] font-semibold border-b-2 transition-colors flex items-center gap-2 cursor-pointer ${
            activeTab === 'bundle' ? 'border-sky text-sky' : 'border-transparent text-silver hover:text-white'
          }`}
        >
          Suggested set ({bundleResult.recommendedBriefs.length})
        </button>
        <button
          id="tab-library"
          onClick={() => setActiveTab('library')}
          className={`px-4 py-2.5 text-[14px] font-semibold border-b-2 transition-colors flex items-center gap-2 cursor-pointer ${
            activeTab === 'library' ? 'border-sky text-sky' : 'border-transparent text-silver hover:text-white'
          }`}
        >
          All briefs ({BRIEF_LIST.length})
        </button>
      </div>

      {/* Tab: Bundle (2x2 Grid) */}
      {activeTab === 'bundle' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {bundleResult.recommendedBriefs.map((brief, idx) => {
            const coverageInfo = bundleResult.briefCoverageMap.find((m) => m.briefId === brief.id);
            return (
              <BriefCard
                key={brief.id}
                brief={brief}
                index={idx}
                isSaved={plan.isInPlan(brief.id)}
                coverageSkills={coverageInfo?.skillsCovered}
                onOpen={() => openBrief(brief)}
                onToggleSave={handleToggleSave}
                onCopyBullet={handleCopyBullet}
                copied={!!copyStatus[brief.id]}
                showIndex
              />
            );
          })}
        </div>
      )}

        </>
      )}

      {/* Tab: Library */}
      {activeTab === 'library' && (
        <div className="space-y-6">
          {/* Filters Bar */}
          <div className="bg-near-black border border-charcoal rounded-lg p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-2 flex-1 w-full sm:max-w-md">
              <Search className="w-4 h-4 text-silver shrink-0" />
              <input
                id="briefs-search"
                type="text"
                placeholder="Search by title, stack, or skill (e.g. Kafka, LLM, React)..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full px-3 py-1.5 text-xs rounded bg-black border border-charcoal text-white placeholder-silver/60 focus:outline-none focus:border-volt focus:ring-2 focus:ring-volt font-medium"
              />
            </div>
            <div className="grid grid-cols-2 gap-2 w-full sm:w-auto sm:flex sm:items-center sm:gap-3 sm:flex-wrap">
              <select
                id="filter-domain"
                value={selectedDomain}
                onChange={(e) => setSelectedDomain(e.target.value)}
                className="col-span-2 sm:col-auto min-w-0 h-10 sm:h-auto px-3 py-1.5 text-xs rounded bg-black border border-charcoal text-white focus:outline-none focus:border-volt font-medium cursor-pointer"
              >
                <option value="all" className="bg-black text-white">All Domains ({uniqueDomains.length})</option>
                {uniqueDomains.map((d) => (
                  <option key={d} value={d} className="bg-black text-white">{d} ({domainCounts[d]})</option>
                ))}
              </select>
              <select
                id="filter-difficulty"
                value={selectedDiff}
                onChange={(e) => setSelectedDiff(e.target.value)}
                className="min-w-0 h-10 sm:h-auto px-3 py-1.5 text-xs rounded bg-black border border-charcoal text-white focus:outline-none focus:border-volt font-medium cursor-pointer"
              >
                <option value="all" className="bg-black text-white">All Difficulties</option>
                <option value="beginner" className="bg-black text-white">Beginner</option>
                <option value="intermediate" className="bg-black text-white">Intermediate</option>
                <option value="advanced" className="bg-black text-white">Advanced</option>
              </select>
              <select
                id="filter-sort"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
                className="min-w-0 h-10 sm:h-auto px-3 py-1.5 text-xs rounded bg-black border border-charcoal text-white focus:outline-none focus:border-volt font-medium cursor-pointer"
              >
                <option value="default" className="bg-black text-white">Sort: Recommended Order</option>
                <option value="title" className="bg-black text-white">Sort: Title (A-Z)</option>
                <option value="difficulty" className="bg-black text-white">Sort: Difficulty (Beginner First)</option>
                <option value="hours" className="bg-black text-white">Sort: Duration (Shortest First)</option>
              </select>
              {(selectedDomain !== 'all' || selectedDiff !== 'all' || searchQuery) && (
                <button
                  onClick={() => { setSelectedDomain('all'); setSelectedDiff('all'); setSearchQuery(''); }}
                  className="text-xs text-volt hover:underline flex items-center gap-1 font-bold cursor-pointer"
                >
                  <X className="w-3 h-3" /> Clear
                </button>
              )}
              <span className="text-xs text-silver font-mono">{filteredLibrary.length} results</span>
            </div>
          </div>

          {/* Library Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
            {libraryPage.visible.map((brief) => (
              <BriefCard
                key={brief.id}
                brief={brief}
                isSaved={plan.isInPlan(brief.id)}
                onOpen={() => openBrief(brief)}
                onToggleSave={handleToggleSave}
                onCopyBullet={handleCopyBullet}
                copied={!!copyStatus[brief.id]}
              />
            ))}
          </div>

          <ShowMoreButton remaining={libraryPage.remaining} nextCount={libraryPage.nextCount} onClick={libraryPage.showMore} noun="briefs" />

          {filteredLibrary.length === 0 && (
            <div className="text-center py-16 text-silver">
              <Search className="w-8 h-8 mx-auto mb-3 opacity-40 text-silver" />
              <p className="text-sm font-medium">No briefs match your filters.</p>
              <button onClick={() => { setSelectedDomain('all'); setSelectedDiff('all'); setSearchQuery(''); }} className="text-xs text-volt mt-2 hover:underline font-bold cursor-pointer">
                Clear all filters
              </button>
            </div>
          )}
        </div>
      )}

      {/* Detail Modal */}
      {activeBrief && (
        <React.Suspense fallback={null}>
          <BriefDetailModal
            brief={activeBrief}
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
