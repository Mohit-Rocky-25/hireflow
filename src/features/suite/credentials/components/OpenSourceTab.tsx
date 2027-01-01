// ============================================================
// Credential & Opportunity Engine — Open-Source & Fellowships Tab
// Comprehensive guide to GSoC 2027, C4GT India, IIT Fellowships, LFX, & Outreachy
// Schema 2.0: Trust levels, active windows (Hacktoberfest live!), stipend models, & operable syllabus guides
// ============================================================

import React, { useState, useMemo } from 'react';
import { usePagedList } from '../../../../hooks/usePagedList';
import { ShowMoreButton } from '../../../../components/common/ShowMoreButton';
import {
  Search,
  GitBranch,
  Calendar,
  ExternalLink,
  Sparkles,
  ChevronRight,
  Bookmark,
  BookmarkCheck,
  CheckCircle2,
  AlertTriangle,
  Lightbulb,
  Award,
  IndianRupee,
  Coins,
  ShieldCheck,
  Check,
  FileText,
  Clock,
  RotateCcw,
  X,
  Filter,
} from 'lucide-react';
import { ALL_OPPORTUNITIES } from '../data/opportunitiesData';
import { DomainChips } from './DomainChips';
import { OpportunityRecord, OpportunityFlag, EngineeringBranch, TrustLevel } from '../types';
import { CredentialsStorage, rememberOpportunityTitle } from '../storage';
import { getVerifiedTimeline, hasEffectiveFlag } from '../engine/timelineEngine';
import { getEffectiveTrustBadge, isVerified, EFFECTIVE_TRUST_OPTIONS } from '../engine/trustBadge';
import { TrustBadge } from './TrustBadge';
import { ModalTab } from './OpportunityDetailModal';
import { FreshnessBadge, OfficialSourceLink, DatesChangeNotice } from './FreshnessBadge';

interface OpenSourceTabProps {
  onSelectOpportunity: (opportunity: OpportunityRecord, tab?: ModalTab) => void;
  onPlanUpdated?: () => void;
  /** Injected for deterministic window status; defaults to the current date. */
  today?: Date;
}

export function OpenSourceTab({
  onSelectOpportunity,
  onPlanUpdated,
  today: todayProp,
}: OpenSourceTabProps) {
  const today = useMemo(() => todayProp ?? new Date(), [todayProp]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedType, setSelectedType] = useState<string>('All');
  const [selectedDomain, setSelectedDomain] = useState<string>('All');
  const [selectedTrust, setSelectedTrust] = useState<string>('All');
  const [selectedFlag, setSelectedFlag] = useState<string>('All');
  const [selectedBranch, setSelectedBranch] = useState<string>('All');
  const [onlyPaidStipend, setOnlyPaidStipend] = useState(false);
  const [onlyIndian, setOnlyIndian] = useState(false);
  const [hideUnverified, setHideUnverified] = useState(false);
  const [sortBy, setSortBy] = useState<'default' | 'verified_desc'>('default');
  const [savedIds, setSavedIds] = useState<Set<string>>(() => {
    const items = CredentialsStorage.loadPlanItems();
    return new Set(items.map((i) => i.opportunityId));
  });

  const osOpportunities = useMemo(() => {
    return ALL_OPPORTUNITIES.filter(
      (o) =>
        o.kind === 'open_source' ||
        o.type === 'mentorship' ||
        o.type === 'fellowship' ||
        o.type === 'contribution_program' ||
        o.type === 'seasonal_program'
    );
  }, []);

  const filteredOpps = useMemo(() => {
    return osOpportunities.filter((opp) => {
      if (selectedDomain !== 'All' && !opp.category.includes(selectedDomain as any)) return false;
      if (onlyIndian && !opp.isIndianFlagship && !opp.id.includes('c4gt') && !opp.id.includes('fossee') && !opp.id.includes('sonic')) {
        return false;
      }

      if (onlyPaidStipend) {
        const hasStipend =
          opp.flags?.includes('paid_stipend') ||
          Boolean(opp.stipendAmount) ||
          opp.stipendDisplay?.headline?.toLowerCase().includes('stipend') ||
          opp.stipendDisplay?.headline?.toLowerCase().includes('$') ||
          opp.stipendDisplay?.headline?.toLowerCase().includes('₹') ||
          opp.cost?.toLowerCase().includes('stipend');
        if (!hasStipend) return false;
      }

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesName = opp.name.toLowerCase().includes(q);
        const matchesOrg = opp.organizer.toLowerCase().includes(q);
        const matchesSkills = opp.relatedSkills.some((s) => s.toLowerCase().includes(q));
        const matchesRoles = opp.targetRoles.some((r) => r.toLowerCase().includes(q));
        if (!matchesName && !matchesOrg && !matchesSkills && !matchesRoles) return false;
      }

      if (selectedType !== 'All' && opp.type !== selectedType) {
        return false;
      }

      if (selectedTrust !== 'All') {
        const trust = getEffectiveTrustBadge(opp).level;
        if (trust !== selectedTrust) return false;
      }

      if (selectedFlag !== 'All') {
        if (!hasEffectiveFlag(opp, selectedFlag, today)) return false;
      }

      if (selectedBranch !== 'All') {
        const branches = opp.branches || ['ALL'];
        if (!branches.includes('ALL') && !branches.includes(selectedBranch as EngineeringBranch)) return false;
      }

      // Hide unverified filter
      if (hideUnverified && !isVerified(opp)) {
        return false;
      }

      return true;
    });
  }, [
    selectedDomain,
    osOpportunities,
    onlyIndian,
    onlyPaidStipend,
    searchQuery,
    selectedType,
    selectedTrust,
    selectedFlag,
    selectedBranch,
    hideUnverified,
    today,
  ]);

  const sortedOpps = useMemo(() => {
    if (sortBy === 'verified_desc') {
      return [...filteredOpps].sort((a, b) => {
        const timeA = a.lastVerified ? new Date(a.lastVerified).getTime() : 0;
        const timeB = b.lastVerified ? new Date(b.lastVerified).getTime() : 0;
        return timeB - timeA;
      });
    }
    return filteredOpps;
  }, [filteredOpps, sortBy]);
  const listPage = usePagedList(sortedOpps, sortedOpps, 10);

  const handleTogglePlan = (e: React.MouseEvent, oppId: string) => {
    e.stopPropagation();
    if (savedIds.has(oppId)) {
      CredentialsStorage.removePlanItem(oppId);
      const next = new Set(savedIds);
      next.delete(oppId);
      setSavedIds(next);
    } else {
      const opp = osOpportunities.find((c) => c.id === oppId);
      if (opp) {
        if (opp) rememberOpportunityTitle(oppId, opp.name);
      CredentialsStorage.savePlanItem({
          opportunityId: opp.id,
          status: 'interested',
          targetTimeline: '30_day',
          priority: 'high',
          reasonForRecommendation: `Saved from Open Source catalog: ${opp.name}`,
          evidenceCreated: `Merged open-source contributions for ${opp.targetRoles[0] || 'Target Role'}`,
          resumeImprovementSupported: `High-signal verifiable commit history in ${opp.relatedSkills.slice(0, 3).join(', ')}`,
          estimatedEffort: opp.duration,
          completionCondition: 'Merged PRs and mentor sign-off.',
          addedAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        });
        const next = new Set(savedIds);
        next.add(oppId);
        setSavedIds(next);
      }
    }
    if (onPlanUpdated) onPlanUpdated();
  };

  const handleExternalRedirect = (e: React.MouseEvent, url?: string) => {
    e.stopPropagation();
    if (url && !(e.currentTarget as HTMLAnchorElement)?.href) {
      window.open(url, '_blank', 'noopener,noreferrer');
    }
  };

  const getDomainFromUrl = (url?: string) => {
    if (!url) return '';
    try {
      return new URL(url).hostname.replace(/^www\./, '');
    } catch {
      return '';
    }
  };

  const renderTrustBadge = (opp: OpportunityRecord) => <TrustBadge opportunity={opp} />;

  const openNowCount = useMemo(
    () => osOpportunities.filter((o) => hasEffectiveFlag(o, 'open_now', today)).length,
    [osOpportunities, today]
  );

  return (
    <div className="space-y-6 animate-fade-in">
      <DomainChips items={osOpportunities} selected={selectedDomain} onSelect={setSelectedDomain} />

      {/* Season Banner: open-now count is computed from dated windows vs today */}
      <div className="p-5 sm:p-6 rounded-3xl bg-success-bg border border-success-text/25 shadow-sm relative overflow-hidden">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-3 py-1 rounded-full bg-success-text/15 border border-success-text/30 text-success-text dark:text-success-text text-xs font-black uppercase tracking-wider flex items-center gap-1.5">
                <span>
                  {openNowCount > 0
                    ? `${openNowCount} with a dated window open today`
                    : 'No dated application window open today'}
                </span>
              </span>
            </div>

            <h2 className="text-xl sm:text-2xl font-black text-foreground tracking-tight">
              Open-Source Fellowships & Mentorship Programs
            </h2>
            <p className="text-xs sm:text-sm text-text-secondary leading-relaxed">
              Build checkable public evidence on enterprise repositories. Programs like <strong>Hacktoberfest</strong>, <strong>Google Summer of Code (GSoC)</strong>, <strong>LFX Mentorship</strong>, <strong>C4GT India</strong>, and <strong>Outreachy</strong> run on yearly cycles; several list paid stipends. Check each program's official site for current dates.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              onClick={() => setOnlyPaidStipend(!onlyPaidStipend)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all border flex items-center gap-1.5 cursor-pointer ${
                onlyPaidStipend
                  ? 'bg-black text-white border-success-text shadow-md shadow-emerald-500/20'
                  : 'bg-surface border-border text-foreground hover:bg-surface-2'
              }`}
            >
              <Coins className="w-3.5 h-3.5" />
              <span>{onlyPaidStipend ? 'Showing Paid Stipends Only' : 'Filter Paid Stipends'}</span>
            </button>

            <button
              onClick={() => setOnlyIndian(!onlyIndian)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all border flex items-center gap-1.5 cursor-pointer ${
                onlyIndian
                  ? 'bg-black !text-white border-white/50 font-bold'
                  : 'bg-surface border-border text-foreground hover:bg-surface-2'
              }`}
            >
              <span className="font-mono text-xs font-bold px-1.5 py-0.5 rounded bg-surface-2 border border-border">IN</span>
              <span>{onlyIndian ? 'Showing Indian Programs' : 'Filter Indian Only'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="p-5 sm:p-6 rounded-2xl bg-surface/80 backdrop-blur-md border border-border space-y-4 shadow-sm relative overflow-hidden">
        <div className="relative">
          <Search className="w-5 h-5 text-primary absolute left-4 top-1/2 -translate-y-1/2" />
          <input
 aria-label="Search open-source programs"
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search open-source programs (e.g. GSoC, Hacktoberfest, C4GT, LFX, Outreachy, SONiC, Linux Kernel, FOSSEE)..."
            className="w-full pl-11 pr-4 py-3 rounded-xl bg-surface-2 border border-border text-sm text-foreground placeholder:text-muted focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all shadow-inner"
          />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
          {/* Program Type */}
          <div className="space-y-1.5">
            <label htmlFor="opensourcetab-program-type" className="text-xs font-black uppercase tracking-wider text-foreground block">
              Program Type
            </label>
            <select
 id="opensourcetab-program-type"
              value={selectedType}
              onChange={(e) => setSelectedType(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl bg-surface-2 hover:bg-surface border-2 border-border/90 hover:border-success-text/50 focus:border-success-text text-sm font-bold text-foreground focus:outline-none transition-all cursor-pointer shadow-2xs"
            >
              <option value="All" className="bg-surface text-foreground font-bold">All Formats</option>
              <option value="mentorship" className="bg-surface text-foreground font-semibold">Mentorship Program</option>
              <option value="fellowship" className="bg-surface text-foreground font-semibold">Fellowship</option>
              <option value="contribution_program" className="bg-surface text-foreground font-semibold">Contribution Sprint</option>
            </select>
          </div>

          {/* Active Status / Flag */}
          <div className="space-y-1.5">
            <label htmlFor="opensourcetab-active-status-flag" className="text-xs font-black uppercase tracking-wider text-foreground block">
              Active Status & Flag
            </label>
            <select
 id="opensourcetab-active-status-flag"
              value={selectedFlag}
              onChange={(e) => setSelectedFlag(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl bg-surface-2 hover:bg-surface border-2 border-border/90 hover:border-success-text/50 focus:border-success-text text-sm font-bold text-foreground focus:outline-none transition-all cursor-pointer shadow-2xs"
            >
              <option value="All" className="bg-surface text-foreground font-bold">All Statuses</option>
              <option value="open_now" className="bg-surface text-foreground font-semibold">Open now (dated window includes today)</option>
              <option value="start_now" className="bg-surface text-foreground font-semibold">Preparation Window Open</option>
              <option value="paid_stipend" className="bg-surface text-foreground font-semibold">Paid Stipend</option>
              <option value="hidden_gem" className="bg-surface text-foreground font-semibold">High Signal Opportunity</option>
              <option value="evidence_builder" className="bg-surface text-foreground font-semibold">High Evidence Builder</option>
            </select>
          </div>

          {/* College Branch */}
          <div className="space-y-1.5">
            <label htmlFor="opensourcetab-college-branch" className="text-xs font-black uppercase tracking-wider text-foreground block">
              College Branch
            </label>
            <select
 id="opensourcetab-college-branch"
              value={selectedBranch}
              onChange={(e) => setSelectedBranch(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl bg-surface-2 hover:bg-surface border-2 border-border/90 hover:border-success-text/50 focus:border-success-text text-sm font-bold text-foreground focus:outline-none transition-all cursor-pointer shadow-2xs"
            >
              <option value="All" className="bg-surface text-foreground font-bold">All Branches</option>
              <option value="CSE" className="bg-surface text-foreground font-semibold">CSE / IT</option>
              <option value="ECE" className="bg-surface text-foreground font-semibold">ECE / Systems Edge</option>
              <option value="MECH" className="bg-surface text-foreground font-semibold">Mechanical / Civil</option>
            </select>
          </div>

          {/* Trust Level */}
          <div className="space-y-1.5">
            <label htmlFor="opensourcetab-verification-trust" className="text-xs font-black uppercase tracking-wider text-foreground block">
              How sure we are
            </label>
            <select
 id="opensourcetab-verification-trust"
              value={selectedTrust}
              onChange={(e) => setSelectedTrust(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl bg-surface-2 hover:bg-surface border-2 border-border/90 hover:border-success-text/50 focus:border-success-text text-sm font-bold text-foreground focus:outline-none transition-all cursor-pointer shadow-2xs"
            >
              <option value="All" className="bg-surface text-foreground font-bold">All Trust Levels</option>
              {EFFECTIVE_TRUST_OPTIONS.map((o) => (
                <option key={o.value} value={o.value} className="bg-surface text-foreground font-semibold">{o.label}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Sort & Freshness Filter Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-border/70">
          <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-surface-2 hover:bg-surface-3 border border-border text-xs font-bold text-foreground cursor-pointer transition-colors select-none">
            <input
              type="checkbox"
              checked={hideUnverified}
              onChange={(e) => setHideUnverified(e.target.checked)}
              className="rounded text-success-text focus:ring-success-text w-4 h-4 cursor-pointer"
            />
            <span>Hide unverified listings</span>
          </label>

          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-text-secondary">Sort by:</span>
            <select
 aria-label="Sort by"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="px-3 py-1.5 rounded-xl bg-surface-2 hover:bg-surface border border-border text-xs font-bold text-foreground focus:outline-none transition-all cursor-pointer"
            >
              <option value="default">Default Catalog Order</option>
              <option value="verified_desc">Most recently verified</option>
            </select>
          </div>
        </div>

        {/* Active Filter Chips and Reset Bar */}
        {(selectedType !== 'All' ||
          selectedTrust !== 'All' ||
          selectedFlag !== 'All' ||
          selectedBranch !== 'All' ||
          onlyPaidStipend ||
          onlyIndian ||
          hideUnverified ||
          sortBy !== 'default' ||
          searchQuery) && (
          <div className="pt-3 border-t border-border flex flex-wrap items-center justify-between gap-3 animate-fade-in">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-3.5 py-1.5 rounded-xl bg-success-text/15 border-2 border-success-text/30 text-xs sm:text-sm font-black text-success-text dark:text-success-text">
                Showing {sortedOpps.length} of {osOpportunities.length} OSS Programs
              </span>

              {selectedType !== 'All' && (
                <button
                  onClick={() => setSelectedType('All')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-2 border border-border text-xs font-bold text-foreground hover:bg-danger-text/10 hover:border-danger-text/30 hover:text-danger-text transition-all cursor-pointer"
                  title="Remove Program Type filter"
                >
                  <span>Type: <strong>{selectedType}</strong></span>
                  <X className="w-3.5 h-3.5" />
                </button>
              )}

              {selectedFlag !== 'All' && (
                <button
                  onClick={() => setSelectedFlag('All')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-2 border border-border text-xs font-bold text-foreground hover:bg-danger-text/10 hover:border-danger-text/30 hover:text-danger-text transition-all cursor-pointer"
                  title="Remove Status/Flag filter"
                >
                  <span>Status: <strong>{selectedFlag.replace('_', ' ')}</strong></span>
                  <X className="w-3.5 h-3.5" />
                </button>
              )}

              {selectedBranch !== 'All' && (
                <button
                  onClick={() => setSelectedBranch('All')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-2 border border-border text-xs font-bold text-foreground hover:bg-danger-text/10 hover:border-danger-text/30 hover:text-danger-text transition-all cursor-pointer"
                  title="Remove Branch filter"
                >
                  <span>Branch: <strong>{selectedBranch}</strong></span>
                  <X className="w-3.5 h-3.5" />
                </button>
              )}

              {selectedTrust !== 'All' && (
                <button
                  onClick={() => setSelectedTrust('All')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-2 border border-border text-xs font-bold text-foreground hover:bg-danger-text/10 hover:border-danger-text/30 hover:text-danger-text transition-all cursor-pointer"
                  title="Remove Trust filter"
                >
                  <span>Trust: <strong>{selectedTrust.replace('_', ' ')}</strong></span>
                  <X className="w-3.5 h-3.5" />
                </button>
              )}

              {hideUnverified && (
                <button
                  onClick={() => setHideUnverified(false)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-2 border border-border text-xs font-bold text-foreground hover:bg-danger-text/10 hover:border-danger-text/30 hover:text-danger-text transition-all cursor-pointer"
                  title="Show unverified listings"
                >
                  <span>Only Verified</span>
                  <X className="w-3.5 h-3.5" />
                </button>
              )}

              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-2 border border-border text-xs font-bold text-foreground hover:bg-danger-text/10 hover:border-danger-text/30 hover:text-danger-text transition-all cursor-pointer"
                  title="Clear search query"
                >
                  <span>Search: "{searchQuery}"</span>
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <button
              onClick={() => {
                setSearchQuery('');
                setSelectedType('All');
                setSelectedTrust('All');
                setSelectedFlag('All');
                setSelectedBranch('All');
                setOnlyPaidStipend(false);
                setOnlyIndian(false);
                setHideUnverified(false);
                setSortBy('default');
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-danger-text/15 hover:bg-danger-text/25 border-2 border-danger-text/30 font-black text-xs sm:text-sm text-danger-text dark:text-danger-text transition-all cursor-pointer shadow-2xs"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Reset All Filters</span>
            </button>
          </div>
        )}
      </div>

      {/* Programs Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6">
        {listPage.visible.map((opp) => {
          const isSaved = savedIds.has(opp.id);
          const portalUrl = opp.directPortalUrl || opp.officialUrl;
          const syllabusUrl = opp.syllabusUrl || portalUrl;
          const isOpenNow = hasEffectiveFlag(opp, 'open_now', today);
          const isStartNow = opp.flags?.includes('start_now') || opp.id.includes('gsoc');
          const hasStipend =
            opp.flags?.includes('paid_stipend') ||
            Boolean(opp.stipendAmount) ||
            opp.stipendDisplay?.headline;
          const timeline = getVerifiedTimeline(opp, today);

          return (
            <div
              key={opp.id}
              onClick={() => onSelectOpportunity(opp)}
              className="shiny-edge-card group relative bg-black border border-charcoal rounded-lg p-5 flex flex-col justify-between hover:border-volt transition-colors cursor-pointer space-y-4"
            >
              {/* Top Section */}
              <div>
                <div className="flex items-start justify-between gap-2 mb-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-near-black text-volt border border-charcoal">
                      {opp.type.replace('_', ' ')}
                    </span>
                    {hasStipend && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-success-text/10 text-success-text border border-success-text/30 flex items-center gap-1">
                        <Coins className="w-3 h-3" />
                        <span className="truncate max-w-[130px]">{opp.stipendDisplay?.headline || opp.stipendAmount || 'Paid Fellowship'}</span>
                      </span>
                    )}
                    {isOpenNow && (
                      <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-black text-white border border-white/25">
                        Open Now
                      </span>
                    )}
                    {renderTrustBadge(opp)}
                  </div>

                  <button
                    onClick={(e) => { e.stopPropagation(); handleTogglePlan(e, opp.id); }}
                    className="text-silver hover:text-volt transition-colors p-1 shrink-0 z-10 cursor-pointer"
                    title={isSaved ? 'Saved in My Opportunity Plan' : 'Save to Opportunity Plan'}
                    aria-label={isSaved ? 'Saved in My Opportunity Plan' : 'Save to Opportunity Plan'}
                  >
                    {isSaved ? <BookmarkCheck className="w-4 h-4 text-volt" /> : <Bookmark className="w-4 h-4" />}
                  </button>
                </div>

                <h3 className="text-base font-black text-white leading-snug mb-1.5 group-hover:text-volt transition-colors line-clamp-2">
                  {opp.name}
                </h3>
                <p className="text-xs font-semibold text-silver flex items-center gap-1.5 mb-2.5">
                  <GitBranch className="w-3.5 h-3.5 text-volt shrink-0" />
                  <span>{opp.organizer}</span>
                </p>
                <p className="text-xs text-silver leading-relaxed line-clamp-2">
                  {opp.whatItProves}
                </p>
              </div>

              {/* Highlights 2-column strip */}
              <div className="bg-near-black p-2.5 rounded border border-charcoal grid grid-cols-2 gap-2 text-xs">
                <div>
                  <span className="text-[10px] uppercase font-bold text-silver/70 block mb-0.5">Funding / Stipend</span>
                  <span className="font-bold text-success-text truncate block flex items-center gap-1">
                    <Coins className="w-3 h-3 shrink-0" />
                    <span className="truncate">{opp.stipendDisplay?.headline || opp.stipendAmount || opp.costInr || 'Free'}</span>
                  </span>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-silver/70 block mb-0.5">Program Duration</span>
                  <span className="font-bold text-white truncate block flex items-center gap-1">
                    <Clock className="w-3 h-3 text-volt shrink-0" />
                    <span className="truncate">{opp.duration}</span>
                  </span>
                </div>
              </div>

              {/* Target Roles Pills */}
              <div className="flex flex-wrap gap-1">
                {opp.targetRoles.slice(0, 3).map((role, idx) => (
                  <span
                    key={idx}
                    className="text-[10px] font-medium px-2 py-0.5 rounded bg-black border border-charcoal text-silver"
                  >
                    {role}
                  </span>
                ))}
                {opp.targetRoles.length > 3 && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded border bg-black border-charcoal text-silver/60">
                    +{opp.targetRoles.length - 3}
                  </span>
                )}
              </div>

              {/* Bottom Actions Footer */}
              <div className="pt-2 border-t border-charcoal flex items-center gap-2">
                <button
                  onClick={(e) => { e.stopPropagation(); onSelectOpportunity(opp, 'overview'); }}
                  className="flex-1 py-2 text-xs font-bold rounded bg-near-black hover:bg-hover-gray text-white hover:text-volt border border-charcoal transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  View Full Brief <ChevronRight className="w-3.5 h-3.5" />
                </button>
                {portalUrl && (
                  <a
                    href={portalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => handleExternalRedirect(e, portalUrl)}
                    className="p-2 rounded bg-near-black hover:bg-hover-gray text-silver hover:text-white border border-charcoal transition-colors flex items-center gap-1 text-xs font-semibold cursor-pointer shrink-0"
                    title="Open official portal"
                  >
                    <span>Portal</span>
                    <ExternalLink className="w-3.5 h-3.5 text-volt" />
                  </a>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <ShowMoreButton remaining={listPage.remaining} nextCount={listPage.nextCount} onClick={listPage.showMore} noun="programs" />

      {/* Prominent Empty State with Instant Filter Reset */}
      {filteredOpps.length === 0 && (
        <div className="p-10 sm:p-14 text-center rounded-3xl bg-surface border-2 border-dashed border-border/90 space-y-5 shadow-sm animate-fade-in">
          <div className="w-16 h-16 rounded-2xl bg-success-text/10 border-2 border-success-text/25 flex items-center justify-center text-success-text mx-auto shadow-inner">
            <Filter className="w-8 h-8" />
          </div>
          <div className="space-y-2">
            <h3 className="text-xl sm:text-2xl font-black text-foreground">
              No open-source programs match your active filters
            </h3>
            <p className="text-sm sm:text-base font-bold text-text-secondary max-w-lg mx-auto leading-relaxed">
              Try clearing specific branch, stipend, or cycle filters to discover global open-source fellowships and mentorship programs.
            </p>
          </div>

          <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
            <button
              onClick={() => {
                setSearchQuery('');
                setSelectedType('All');
                setSelectedTrust('All');
                setSelectedFlag('All');
                setSelectedBranch('All');
                setOnlyPaidStipend(false);
                setOnlyIndian(false);
              }}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-black !text-white border border-white/25 hover:border-white/50 font-black text-sm cursor-pointer transition-all hover:scale-[1.02]"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Reset All Filters & Show All {osOpportunities.length} Programs</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
