// ============================================================
// HIREFLOW CAREER PATH — LADDER LEVEL EXPLORER
// Interactive comparison of engineering career ladders (crowdsourced estimates)
// Level progression (L3–L8, TCS Ninja/Digital/Prime, etc.)
// ============================================================

import React, { useState } from 'react';
import { OpenLink as Link } from '../../held/OpenLink';
import { Dropdown } from '../../../components/career-path/Dropdown';
import { sanitizeUrl } from '@/lib/security';
import { CompanyLogo } from '../../../components/common/CompanyLogo';
import { DataProvenanceModal } from '../../../components/common/DataProvenanceModal';
import { CAREER_PATH_LABELS } from '../../../config/careerPath';
import { classifyLadderSources, payDisplay } from '../sourceQuality';
import {
  Clock,
  ShieldCheck,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  Sparkles,
  HelpCircle,
  CheckCircle2,
  Target,
  Info,
  GitBranch,
  Code2,
  Users,
  AlertTriangle,
  TrendingUp,
  Maximize2,
  Minimize2,
} from 'lucide-react';
import {
  getAllCompanies,
  getCompanyLadder,
  getLevelsForCompanyAndTrack,
  getAllMarketSegments,
  filterByMarketSegment,
  getEquivalenceHumanLabel,
} from '../../../data/careerLadders';
import type {
  CareerLevel,
  CareerTrack,
  CompanyLadder,
  MarketSegment,
  StructuredBlocker,
} from '../../../data/careerLadders/types';
import { formatINR, formatINRRange } from '../../../lib/careerEngine';
import { PromotionBlockersChecklist } from './PromotionBlockersChecklist';
import { useUrlState } from '../../../lib/useUrlState';
import { ServicesToProductChecklist } from './ServicesToProductChecklist';

export interface LadderLevelExplorerProps {
  initialCompanyId?: string;
  initialTrack?: CareerTrack;
  initialSegment?: MarketSegment | 'ALL';
  onLevelSelect?: (level: CareerLevel, company: CompanyLadder) => void;
}

export function LadderLevelExplorer({
  initialCompanyId = 'google',
  initialTrack = 'SWE',
  initialSegment = 'ALL',
  onLevelSelect,
}: LadderLevelExplorerProps) {
  // Company, level, track and segment live in the URL so Back steps out of each choice.
  const url = useUrlState();
  const selectedTrack = url.get('track', initialTrack) as CareerTrack;
  const selectedSegment = url.get('segment', initialSegment) as MarketSegment | 'ALL';
  const selectedCompanyId = url.get('company', initialCompanyId);
  const setSelectedSegment = (seg: MarketSegment | 'ALL') =>
    url.set({ segment: seg === initialSegment ? null : seg }, { replace: true });
  const [isSourcesOpen, setIsSourcesOpen] = useState(false);
  const [detailTab, setDetailTab] = useState<'comp' | 'requirements' | 'process'>('comp');
  const [viewMode, setViewMode] = useState<'tabbed' | 'all'>('tabbed');
  const [isTransitionGuideOpen, setIsTransitionGuideOpen] = useState(true);

  const allMarketSegments = getAllMarketSegments();
  const allCompanies = getAllCompanies();

  const filteredCompanies =
    selectedSegment === 'ALL'
      ? allCompanies
      : allCompanies.filter((c) => c.marketSegment === selectedSegment);

  const activeCompanyLadder: CompanyLadder =
    getCompanyLadder(selectedCompanyId) || allCompanies[0];

  const activeLadderLevels: CareerLevel[] = getLevelsForCompanyAndTrack(
    activeCompanyLadder.id,
    selectedTrack
  );

  const selectedLevelCode = url.get('level', activeLadderLevels[0]?.levelCode || '');

  const activeDetailLevel: CareerLevel | undefined =
    activeLadderLevels.find((lvl) => lvl.levelCode === selectedLevelCode) ||
    activeLadderLevels[0];
  const activeSourceQuality = classifyLadderSources(activeDetailLevel?.sources);
  // Ladders HireFlow synthesized from job listings carry an internal placeholder source.
  const isHireflowEstimate = (activeDetailLevel?.sources ?? []).some((s) => s.url.includes('hireflow.internal'));

  const handleSelectLevel = (lvl: CareerLevel) => {
    url.set({ level: lvl.levelCode });
    onLevelSelect?.(lvl, activeCompanyLadder);
  };

  const isSeniorOrAbove =
    activeDetailLevel &&
    ['SENIOR', 'STAFF', 'PRINCIPAL', 'DISTINGUISHED'].includes(activeDetailLevel.equivalenceGroup);

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Market Segment & Filter Header */}
      <div className="shiny-edge-card bg-near-black rounded-xl p-6 sm:p-8 border border-charcoal space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-3 flex-wrap">
              <h2 className="text-xl font-black text-white">Explore India Ladders</h2>
              <DataProvenanceModal triggerButtonText="Data Sources & Disclosures" />
            </div>
            <p className="text-xs sm:text-sm text-silver mt-1">
              Promotion cadences, committee review criteria, time-in-level estimates, and crowdsourced India CTC estimates.
            </p>
          </div>
          {/* Track Selector */}
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-muted uppercase font-mono">Track:</span>
            <div className="w-60">
              <Dropdown
                value={selectedTrack}
                onChange={(val) => {
                  const newTrack = val as CareerTrack;
                  const firstLvl = getLevelsForCompanyAndTrack(selectedCompanyId, newTrack)[0];
                  url.set({ track: newTrack === initialTrack ? null : newTrack, level: firstLvl?.levelCode ?? null });
                }}
                options={[
                  { value: 'SWE', label: 'Software Engineering (SWE)', sublabel: 'IC Engineering track' },
                  { value: 'EM', label: 'Engineering Management (EM)', sublabel: 'People management track' },
                ]}
              />
            </div>
          </div>
        </div>

        {/* Market Segment Filter Pills */}
        <div className="hm-scrollrow flex flex-wrap items-center gap-2 pt-2 border-t border-border">
          <span className="text-[11px] font-bold text-muted mr-1 font-mono uppercase">Segment:</span>
          <button
            type="button"
            onClick={() => setSelectedSegment('ALL')}
            className={`px-3 py-1 rounded text-xs font-mono font-bold transition-all cursor-pointer ${
 selectedSegment === 'ALL'
 ? 'bg-black !text-white border border-white/25 shadow-[0_10px_30px_-14px_rgba(0,0,0,0.95)] hover:border-white/50 shadow-[inset_0_1px_2px_rgba(0,0,0,0.2)]'
 : 'bg-surface-2 text-muted border-border hover:text-foreground'
 }`}
          >
            All Segments ({allCompanies.length})
          </button>
          {allMarketSegments.map((seg) => {
            const count = filterByMarketSegment(seg).length;
            return (
              <button
                key={seg}
                type="button"
                onClick={() => setSelectedSegment(seg)}
                className={`px-3 py-1 rounded text-xs font-mono font-bold transition-all cursor-pointer ${
 selectedSegment === seg
 ? 'bg-black !text-white border border-white/25 shadow-[0_10px_30px_-14px_rgba(0,0,0,0.95)] hover:border-white/50 shadow-[inset_0_1px_2px_rgba(0,0,0,0.2)]'
 : 'bg-surface-2 text-muted border-border hover:text-foreground'
 }`}
              >
                {seg} ({count})
              </button>
            );
          })}
        </div>

        {/* Company Picker Dropdown */}
        <div className="pt-2">
          <label className="text-xs font-bold text-foreground block mb-1.5 uppercase font-mono">Select Company:</label>
          <div className="w-full sm:w-80">
            <Dropdown
              searchable={true}
              value={selectedCompanyId}
              onChange={(val) => {
                const firstLvl = getLevelsForCompanyAndTrack(val, selectedTrack)[0];
                url.set({ company: val, level: firstLvl?.levelCode ?? null });
              }}
              options={filteredCompanies.map((c) => ({
                value: c.id,
                label: c.name,
                sublabel: c.marketSegment,
                category: c.marketSegment,
              }))}
              placeholder="Select company..."
            />
          </div>
        </div>
      </div>

      {/* Ladder Stepper Layout */}
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Vertical Ladder Stepper (Sticky on desktop) */}
        <div className="lg:col-span-5 lg:sticky lg:top-24 lg:self-start shiny-edge-card bg-near-black rounded-xl p-5 sm:p-6 border border-charcoal space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-charcoal">
            <div className="flex items-center gap-2">
              <CompanyLogo company={activeCompanyLadder.id} size="xs" showBorder={false} interactive={false} />
              <h3 className="text-xs font-black text-white uppercase tracking-wider font-mono">
                {activeCompanyLadder.name} • {selectedTrack} Ladder
              </h3>
            </div>
            <span className="text-[11px] text-silver font-bold font-mono">
              {activeLadderLevels.length} Levels
            </span>
          </div>

          <div className="space-y-2 pt-1 max-h-[calc(100vh-260px)] overflow-y-auto pr-1">
            {activeLadderLevels.map((lvl) => {
              const isSelected = activeDetailLevel?.levelCode === lvl.levelCode;
              return (
                <div
                  key={lvl.levelCode}
                  role="button"
                  tabIndex={0}
                  aria-pressed={isSelected}
                  aria-label={`Show level ${lvl.levelCode}, ${lvl.title}`}
                  onClick={() => handleSelectLevel(lvl)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleSelectLevel(lvl);
                    }
                  }}
                  className={`group relative p-3.5 rounded border transition-all cursor-pointer flex max-md:flex-col max-md:items-stretch max-md:gap-2 items-center justify-between ${
                    isSelected
                      ? 'bg-surface-2 border-volt shadow-[inset_0_2px_4px_rgba(0,0,0,0.6)] ring-1 ring-volt/40'
                      : 'bg-surface border-border hover:bg-surface-2 hover:border-border-hover'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-9 h-9 rounded flex items-center justify-center font-mono font-black text-xs shrink-0 ${
 isSelected
 ? 'bg-black !text-white border border-white/25 shadow-[0_10px_30px_-14px_rgba(0,0,0,0.95)] hover:border-white/50 shadow-sm font-bold'
 : 'bg-surface-2 border-border text-foreground group-hover:border-volt/50'
 }`}
                    >
                      {lvl.levelCode}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="text-sm font-black text-foreground group-hover:text-volt transition-colors">
                          {lvl.title}
                        </h4>
                        {lvl.isTerminal ? (
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-volt/10 text-volt border border-volt/30">
                            Terminal
                          </span>
                        ) : lvl.upOrOutPolicy ? (
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-warning-text/10 text-warning-text border border-warning-text/30">
                            Up or Out
                          </span>
                        ) : null}
                      </div>
                      <p className="text-[11px] text-muted mt-0.5">
                        {lvl.yoeTypicalMin}–{lvl.yoeTypicalMax} yrs exp • Typically {lvl.timeInLevel.p25}–{lvl.timeInLevel.p75} yrs (median <span className="font-mono">{lvl.timeInLevel.median}</span> yrs)
                      </p>
                    </div>
                  </div>

                  <div className="text-right max-md:text-left max-md:pl-12 md:pl-2 shrink-0">
                    <p className="text-xs font-mono font-black text-foreground">
                      {payDisplay(lvl).text}
                    </p>
                    <span className="text-[10px] text-muted font-bold uppercase font-mono">Annual CTC</span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Ladder Progression Summary Footer */}
          {activeLadderLevels.length > 0 && (
            <div className="pt-3 border-t border-charcoal bg-black/40 -mx-5 -mb-5 sm:-mx-6 sm:-mb-6 p-4 rounded-b-xl text-xs space-y-2">
              <div className="flex items-center justify-between text-[11px] font-mono text-muted">
                <span className="uppercase tracking-wider">Ladder Span:</span>
                <span className="font-bold text-foreground">
                  {activeLadderLevels[0]?.levelCode} → {activeLadderLevels[activeLadderLevels.length - 1]?.levelCode}
                </span>
              </div>
              <div className="flex items-center justify-between text-[11px] text-silver">
                <span>Terminal Level:</span>
                <span className="font-mono text-volt font-bold">
                  {activeLadderLevels.find((l) => l.isTerminal)?.levelCode || 'None designated'} ({activeLadderLevels.find((l) => l.isTerminal)?.title || 'Continuous ladder'})
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Detailed Level Panel */}
        <div className="lg:col-span-7 shiny-edge-card bg-near-black rounded-xl p-6 sm:p-8 border border-charcoal space-y-6">
          {activeDetailLevel ? (
            <>
              {/* Header */}
              <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-border">
                <div>
                  <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                    <span className="px-2.5 py-0.5 rounded bg-black !text-white border border-white/25 shadow-[0_10px_30px_-14px_rgba(0,0,0,0.95)] hover:border-white/50 font-mono font-black text-xs">
                      {activeDetailLevel.levelCode}
                    </span>
                    <span className="text-xs text-muted font-mono font-bold">
                      {getEquivalenceHumanLabel(activeDetailLevel.equivalenceGroup)}
                    </span>
                    {activeSourceQuality === 'page-sourced' ? (
                      <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-volt/10 text-volt border border-volt/30 flex items-center gap-1">
                        <ShieldCheck className="w-3 h-3" /> {CAREER_PATH_LABELS.pageSourced}
                      </span>
                    ) : activeSourceQuality === 'crowdsourced-estimate' ? (
                      <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-surface-2 text-muted border border-border">
                        {CAREER_PATH_LABELS.crowdsourcedEstimate}
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-warning-text/10 text-warning-text border border-warning-text/30">
                        {isHireflowEstimate ? 'HireFlow estimate from job listings' : CAREER_PATH_LABELS.needsRecheck}
                      </span>
                    )}
                  </div>
                  <h2 className="text-2xl font-black text-foreground tracking-tight">
                    {activeDetailLevel.title}
                  </h2>
                  <div className="flex items-center gap-2 mt-1">
                    <CompanyLogo company={activeCompanyLadder.id} size="xs" showBorder={false} interactive={false} />
                    <p className="text-xs text-secondary">
                      {activeCompanyLadder.name} • Typical {activeDetailLevel.yoeTypicalMin}–{activeDetailLevel.yoeTypicalMax} Years Experience
                    </p>
                  </div>
                  <div className="pt-2">
                    <Link
                      to="/tools/resume-checker"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-black hover:bg-hover-gray !text-white border border-white/25 text-xs font-bold transition-colors"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      Check my resume against this level
                    </Link>
                  </div>
                </div>

                {/* Top CTC Card */}
                <div className="text-right bg-surface-2/60 p-3.5 rounded border border-border">
                  <span className="text-[10px] font-bold text-muted uppercase tracking-wider flex items-center gap-1 justify-end font-mono">
                    Typical Total Annual Pay Range
                    <span className="group relative cursor-help">
                      <HelpCircle className="w-3 h-3 text-muted hover:text-foreground" />
                      <span className="pointer-events-none absolute -left-48 top-5 w-56 rounded bg-foreground text-background p-2 text-[10px] font-normal leading-tight opacity-0 shadow-lg transition-opacity group-hover:opacity-100 z-30">
                        Estimated range (p25–p75) representing lower to upper quartile. Total annual pay = base + yearly bonus + yearly value of stock. Shown per year in INR.
                      </span>
                    </span>
                  </span>
                  <span className="text-2xl font-mono font-black text-volt block mt-0.5">
                    {payDisplay(activeDetailLevel).text}
                  </span>
                  {payDisplay(activeDetailLevel).showMedian && (
                    <span className="text-[10px] text-muted block mt-0.5 font-mono">
                      Median benchmark: {formatINR(activeDetailLevel.comp.total.p50)} • market estimate for India (Bangalore / Hyderabad / NCR baseline, 2024–2026)
                    </span>
                  )}
                </div>
              </div>

              {/* View Selector / Tabs Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 pb-2 border-b border-charcoal">
                <div className="flex items-center gap-1 bg-surface-2 p-1 rounded-lg border border-border text-xs font-bold flex-wrap">
                  <button
                    type="button"
                    onClick={() => { setViewMode('tabbed'); setDetailTab('comp'); }}
                    className={`px-3 py-1.5 rounded transition-colors flex items-center gap-1.5 cursor-pointer ${
 viewMode === 'tabbed' && detailTab === 'comp'
 ? 'bg-black !text-white border border-white/25 shadow-[0_10px_30px_-14px_rgba(0,0,0,0.95)] hover:border-white/50 font-black shadow-sm'
 : 'text-silver '
 }`}
                  >
                    <TrendingUp className="w-3.5 h-3.5" />
                    <span>Compensation & Velocity</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => { setViewMode('tabbed'); setDetailTab('requirements'); }}
                    className={`px-3 py-1.5 rounded transition-colors flex items-center gap-1.5 cursor-pointer ${
 viewMode === 'tabbed' && detailTab === 'requirements'
 ? 'bg-black !text-white border border-white/25 shadow-[0_10px_30px_-14px_rgba(0,0,0,0.95)] hover:border-white/50 font-black shadow-sm'
 : 'text-silver '
 }`}
                  >
                    <Target className="w-3.5 h-3.5" />
                    <span>Promotion Criteria</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => { setViewMode('tabbed'); setDetailTab('process'); }}
                    className={`px-3 py-1.5 rounded transition-colors flex items-center gap-1.5 cursor-pointer ${
 viewMode === 'tabbed' && detailTab === 'process'
 ? 'bg-black !text-white border border-white/25 shadow-[0_10px_30px_-14px_rgba(0,0,0,0.95)] hover:border-white/50 font-black shadow-sm'
 : 'text-silver '
 }`}
                  >
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>Process & Blockers</span>
                  </button>
                </div>

                {/* View Mode Toggle: Tabbed vs Full Dossier */}
                <button
                  type="button"
                  onClick={() => setViewMode(viewMode === 'tabbed' ? 'all' : 'tabbed')}
                  className="text-xs font-mono font-bold text-silver hover:text-white px-2.5 py-1.5 rounded border border-charcoal hover:border-silver/40 transition-colors flex items-center gap-1.5 cursor-pointer"
                  title={viewMode === 'tabbed' ? 'Switch to Full Continuous Dossier' : 'Switch to Compact Tabbed View'}
                >
                  {viewMode === 'tabbed' ? (
                    <>
                      <Maximize2 className="w-3 h-3 text-volt" />
                      <span>Full Dossier</span>
                    </>
                  ) : (
                    <>
                      <Minimize2 className="w-3 h-3 text-volt" />
                      <span>Tabbed View</span>
                    </>
                  )}
                </button>
              </div>

              {/* SECTION 1: COMPENSATION & VELOCITY */}
              {(viewMode === 'all' || detailTab === 'comp') && (
                <div className="space-y-5 animate-fade-in">
                  {viewMode === 'all' && (
                    <div className="flex items-center gap-2 pt-2 border-t border-border">
                      <TrendingUp className="w-4 h-4 text-volt" />
                      <h3 className="text-xs font-mono font-black uppercase tracking-wider text-white">
                        1. Annual Compensation & Velocity
                      </h3>
                    </div>
                  )}

                  {/* Detailed Compensation Breakdown in INR: only for page-sourced levels (D4) */}
                  {payDisplay(activeDetailLevel).showSplit && (
                  <div className="bg-surface-2/40 rounded p-4 border border-border space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="text-xs font-black text-foreground uppercase tracking-wider font-mono">
                        Annual Compensation Breakdown (Per Year in INR)
                      </h4>
                      <span className="text-[10px] text-muted font-mono">
                        market estimate for India (Bangalore / Hyderabad / NCR baseline, 2024–2026)
                      </span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs pt-1">
                      <div className="bg-surface p-2.5 rounded border border-border">
                        <span className="text-[10px] text-muted block font-bold uppercase font-mono">Fixed / Base</span>
                        <span className="font-mono font-black text-foreground">{formatINR(activeDetailLevel.comp.base)}</span>
                      </div>
                      <div className="bg-surface p-2.5 rounded border border-border">
                        <span className="text-[10px] text-muted block font-bold uppercase font-mono">Variable / Bonus</span>
                        <span className="font-mono font-black text-foreground">{formatINR(activeDetailLevel.comp.variable)}</span>
                      </div>
                      <div className="bg-surface p-2.5 rounded border border-border">
                        <span className="text-[10px] text-muted block font-bold uppercase font-mono">Stock (Annualized)</span>
                        <span className="font-mono font-black text-foreground">{formatINR(activeDetailLevel.comp.stock)}</span>
                        <span className="text-[9px] text-muted block mt-0.5 font-mono">4-yr grant / 4</span>
                      </div>
                      <div className="bg-surface p-2.5 rounded border border-border">
                        <span className="text-[10px] text-muted block font-bold uppercase font-mono">Joining Bonus</span>
                        <span className="font-mono font-black text-foreground">
                          {activeDetailLevel.comp.joiningBonus ? formatINR(activeDetailLevel.comp.joiningBonus) : 'Not known'}
                        </span>
                      </div>
                    </div>

                    {/* Sourcing & Crowdsource Disclaimer */}
                    <div className="pt-2 border-t border-border/40 text-[11px] text-muted leading-relaxed">
                      Salaries are crowdsourced estimates and may not reflect current offers. Verify through peer networks, LeetCode compensation threads or Glassdoor before negotiating.
                    </div>
                  </div>
                  )}

                  {/* Time in Level & Velocity Stats */}
                  <div className="space-y-2">
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                      <div className="p-3 bg-surface-2/40 rounded border border-border">
                        <span className="text-[10px] font-bold text-muted block uppercase font-mono">Fast-Track (p25)</span>
                        <span className="text-base font-mono font-black text-foreground">{activeDetailLevel.timeInLevel.p25} Years</span>
                      </div>
                      <div className="p-3 bg-surface-2/40 rounded border border-border">
                        <span className="text-[10px] font-bold text-muted block uppercase font-mono">Typical (Median)</span>
                        <span className="text-base font-mono font-black text-volt">{activeDetailLevel.timeInLevel.median} Years</span>
                      </div>
                      <div className="p-3 bg-surface-2/40 rounded border border-border">
                        <span className="text-[10px] font-bold text-muted block uppercase font-mono">Conservative (p75)</span>
                        <span className="text-base font-mono font-black text-foreground">{activeDetailLevel.timeInLevel.p75} Years</span>
                      </div>
                      <div className="p-3 bg-surface-2/40 rounded border border-border">
                        <span className="text-[10px] font-bold text-muted block uppercase font-mono">Stall Rate</span>
                        <span className="text-base font-mono font-black text-warning-text">{activeDetailLevel.timeInLevel.stallRatePct === null ? 'not known' : `~${activeDetailLevel.timeInLevel.stallRatePct}%`}</span>
                        <span className="text-[10px] text-muted block font-mono">{CAREER_PATH_LABELS.stallRateEstimate}</span>
                      </div>
                    </div>
                    <div className="p-2.5 rounded bg-black/60 border border-charcoal text-[11px] text-silver">
                      <span className="font-bold text-white">Promotion Velocity Reality: </span>
                      <span>
                        Typically {activeDetailLevel.timeInLevel.p25}–{activeDetailLevel.timeInLevel.p75} years at this tier (varies by performance, headcount budget, and calibration committee review). No promotion is deterministic or guaranteed.
                      </span>
                    </div>
                  </div>

                  {/* Branching Career Paths: IC vs Management Bifurcation */}
                  {isSeniorOrAbove && (
                    <div className="p-4 rounded-lg bg-surface-2/40 border border-border space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <GitBranch className="w-4 h-4 text-volt" />
                          <h4 className="text-xs font-black text-foreground uppercase tracking-wider font-mono">
                            Branching Career Paths: IC Track vs. Management Track
                          </h4>
                        </div>
                        <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-volt/10 text-volt border border-volt/30">
                          Bifurcation Point
                        </span>
                      </div>
                      <p className="text-xs text-secondary leading-relaxed">
                        From Senior Engineering ({activeDetailLevel.levelCode}) upwards, career trajectories bifurcate into parallel tracks with equivalent compensation parity:
                      </p>
                      <div className="grid sm:grid-cols-2 gap-3 pt-1">
                        <div className="p-3 rounded bg-surface border border-border space-y-1">
                          <span className="text-xs font-black text-foreground flex items-center gap-1.5">
                            <Code2 className="w-3.5 h-3.5 text-volt" /> Technical IC Track (Staff / Principal)
                          </span>
                          <p className="text-[11px] text-muted">
                            Deep architectural ownership, cross-pod technical strategy, high-leverage distributed systems design, and hands-on system modeling.
                          </p>
                        </div>
                        <div className="p-3 rounded bg-surface border border-border space-y-1">
                          <span className="text-xs font-black text-foreground flex items-center gap-1.5">
                            <Users className="w-3.5 h-3.5 text-warning-text" /> Management Track (EM / Director)
                          </span>
                          <p className="text-[11px] text-muted">
                            People growth &amp; mentorship, hiring pipeline, team delivery cadence, cross-functional stakeholder management, and org budget planning.
                          </p>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* SECTION 2: PROMOTION REQUIREMENTS & EVIDENCE */}
              {(viewMode === 'all' || detailTab === 'requirements') && (
                <div className="space-y-4 animate-fade-in">
                  {viewMode === 'all' && (
                    <div className="flex items-center gap-2 pt-4 border-t border-border">
                      <Target className="w-4 h-4 text-volt" />
                      <h3 className="text-xs font-mono font-black uppercase tracking-wider text-white">
                        2. Promotion Requirements Into {activeDetailLevel.levelCode}
                      </h3>
                    </div>
                  )}

                  <div className="grid sm:grid-cols-3 gap-3 text-xs">
                    <div className="p-3 bg-surface-2/40 rounded border border-border space-y-1">
                      <span className="font-extrabold text-foreground block uppercase font-mono text-[11px]">Scope of Ownership</span>
                      <p className="text-secondary leading-relaxed">{activeDetailLevel.promotionRequirements.scope}</p>
                    </div>
                    <div className="p-3 bg-surface-2/40 rounded border border-border space-y-1">
                      <span className="font-extrabold text-foreground block uppercase font-mono text-[11px]">Impact Expectations</span>
                      <p className="text-secondary leading-relaxed">{activeDetailLevel.promotionRequirements.impact}</p>
                    </div>
                    <div className="p-3 bg-surface-2/40 rounded border border-border space-y-1">
                      <span className="font-extrabold text-foreground block uppercase font-mono text-[11px]">Leadership &amp; Influence</span>
                      <p className="text-secondary leading-relaxed">{activeDetailLevel.promotionRequirements.influence}</p>
                    </div>
                  </div>

                  {/* Concrete Promo Packet Evidence */}
                  <div className="bg-surface-2/30 rounded p-4 border border-border space-y-2">
                    <span className="text-xs font-black text-foreground flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-volt" /> Expected Promo Packet Evidence
                    </span>
                    <ul className="space-y-1.5 text-xs text-secondary list-disc list-inside">
                      {activeDetailLevel.promotionRequirements.evidence.map((ev, idx) => (
                        <li key={idx} className="leading-relaxed">{ev}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}

              {/* SECTION 3: PROMOTION PROCESS & BLOCKERS */}
              {(viewMode === 'all' || detailTab === 'process') && (
                <div className="space-y-5 animate-fade-in">
                  {viewMode === 'all' && (
                    <div className="flex items-center gap-2 pt-4 border-t border-border">
                      <AlertTriangle className="w-4 h-4 text-volt" />
                      <h3 className="text-xs font-mono font-black uppercase tracking-wider text-white">
                        3. Promotion Process &amp; Documented Blockers
                      </h3>
                    </div>
                  )}

                  {/* How Promotion Process Works */}
                  <div className="space-y-3">
                    <h3 className="text-sm font-black text-foreground flex items-center gap-2">
                      <Clock className="w-4 h-4 text-volt" /> How Promotions Work at {activeCompanyLadder.name}
                    </h3>
                    <div className="grid sm:grid-cols-2 gap-3 text-xs">
                      <div className="p-3 bg-surface-2/40 rounded border border-border">
                        <span className="text-[10px] font-bold text-muted block uppercase font-mono">Cadence &amp; Cycle Months</span>
                        <p className="font-bold text-foreground mt-0.5">{activeDetailLevel.promotionProcess.cadence ?? 'Not known'}</p>
                        <span className="text-[11px] text-secondary mt-1 block">
                          Type: {activeDetailLevel.promotionProcess.cycleType === 'cycle' ? 'Cycle-bound only' : 'Rolling & Cycle'}
                        </span>
                      </div>
                      <div className="p-3 bg-surface-2/40 rounded border border-border">
                        <span className="text-[10px] font-bold text-muted block uppercase font-mono">Nominator &amp; Decider</span>
                        <p className="font-bold text-foreground mt-0.5">{activeDetailLevel.promotionProcess.nominator}</p>
                        <span className="text-[11px] text-secondary mt-1 block">
                          Decider: {activeDetailLevel.promotionProcess.decider} ({activeDetailLevel.promotionProcess.calibrationLayers} layers)
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Common Reasons Promotions Get Blocked */}
                  <PromotionBlockersChecklist
                    blockers={activeDetailLevel.promotionProcess.blockers}
                    mode="category-accordion"
                  />

                  {/* Where does this data come from? (Collapsible Section) */}
                  <div className="border border-border rounded bg-surface-2/20 overflow-hidden pt-1">
                    <button
                      type="button"
                      onClick={() => setIsSourcesOpen(!isSourcesOpen)}
                      className="w-full px-4 py-3 text-left text-xs font-black text-foreground flex items-center justify-between hover:bg-surface-2/50 transition-colors cursor-pointer"
                    >
                      <span className="flex items-center gap-2">
                        <Info className="w-3.5 h-3.5 text-volt" />
                        Where does this data come from? (Sources &amp; Last-Checked Date)
                      </span>
                      {isSourcesOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                    </button>

                    {isSourcesOpen && (
                      <div className="px-4 pb-4 pt-2 border-t border-border space-y-3 text-xs">
                        <div className="flex items-center justify-between text-[11px] text-muted pb-1 border-b border-border/40 font-mono">
                          <span>Last checked: <strong className="text-foreground">{activeDetailLevel.lastVerified}</strong></span>
                          <span>Source quality: <strong className="text-foreground">{activeSourceQuality === 'page-sourced' ? CAREER_PATH_LABELS.pageSourced : activeSourceQuality === 'crowdsourced-estimate' ? CAREER_PATH_LABELS.crowdsourcedEstimate : isHireflowEstimate ? 'HireFlow estimate from job listings (not a published ladder)' : CAREER_PATH_LABELS.needsRecheck}</strong></span>
                        </div>
                        <p className="text-secondary">
                          Salaries are crowdsourced estimates and may not reflect current offers. Links below that point to a site's
                          home or index page are general references, not page-level evidence for this level.
                        </p>
                        <div className="space-y-2">
                          {activeDetailLevel.sources.map((s, sIdx) => (
                            <div key={sIdx} className="p-2.5 rounded bg-surface border border-border flex items-center justify-between">
                              <div>
                                {s.url.includes('hireflow.internal') ? (
                                  <span className="font-extrabold text-warning-text">{s.name}</span>
                                ) : (
                                  <a
                                    href={sanitizeUrl(s.url)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="font-extrabold text-volt hover:underline flex items-center gap-1"
                                  >
                                    {s.name} <ExternalLink className="w-3 h-3" />
                                  </a>
                                )}
                                <span className="text-[10px] text-muted block mt-0.5 font-mono">
                                  Extracted: {s.extractedFields.join(', ')} • Retrieved on {s.retrievedAt}
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="text-center py-12 text-muted">Select a level on the left to inspect requirements.</div>
          )}
        </div>
      </div>

      {/* Services-to-Product Transition Checklist with Header */}
      <div className="pt-4 border-t border-charcoal/80 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 bg-near-black p-4 rounded-xl border border-charcoal">
          <div className="flex items-center gap-2.5">
            <span className="w-2.5 h-2.5 rounded-full bg-volt" />
            <div>
              <h3 className="text-sm font-black text-white uppercase tracking-wider font-mono">
                Honest Career Transition Guide: IT Services to Tier-1 Product
              </h3>
              <p className="text-xs text-silver mt-0.5">
                5 critical realities and tactical roadmaps for engineers moving from service companies to tech unicorns.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setIsTransitionGuideOpen(!isTransitionGuideOpen)}
            className="text-xs font-mono font-bold text-silver hover:text-white px-3 py-1.5 rounded border border-charcoal hover:border-silver/40 transition-colors flex items-center gap-1.5 cursor-pointer bg-black"
          >
            {isTransitionGuideOpen ? (
              <>
                <ChevronUp className="w-3.5 h-3.5 text-volt" />
                <span>Collapse Guide</span>
              </>
            ) : (
              <>
                <ChevronDown className="w-3.5 h-3.5 text-volt" />
                <span>Expand Guide (5 Realities)</span>
              </>
            )}
          </button>
        </div>

        {isTransitionGuideOpen && (
          <div className="animate-fade-in">
            <ServicesToProductChecklist />
          </div>
        )}
      </div>
    </div>
  );
}
