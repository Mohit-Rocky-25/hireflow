// ============================================================
// Pathways Architecture — Route 1: Eligibility Radar & CGPA Gap Page
// Wireframe C13 Screen 1. Zero component arithmetic (Constitution E6).
// ============================================================

import { CAMPUS_FACTS_NOTE, CAMPUS_FACTS_VERIFIED, STATUTORY_RULES_NOTE, STATUTORY_RULES_VERIFIED } from '../dataStatus';
import { UnverifiedBanner } from '../components/UnverifiedBanner';
import React, { useState, useMemo } from 'react';
import { usePagedList } from '../../hooks/usePagedList';
import { ShowMoreButton } from '../../components/common/ShowMoreButton';
import { PhoneHead } from '../../features/mobile/PhoneHead';
import { PublicNavbar } from '../../components/common/PublicNavbar';
import { Link } from 'react-router-dom';
import { Calculator, Check, X, AlertTriangle } from 'lucide-react';
import { PATHWAYS_PROGRAMS } from '../facts/programs.generated';
import { PATHWAYS_MANIFEST } from '../facts/manifest.generated';
import { evaluateEligibility, calculateCgpaGap } from '../engine/eligibility';
import { usePathwaysProfileStore } from '../profile/profileStore';
import { ProfileBudgetBar } from '../components/ProfileBudgetBar';
import { EvidenceChip } from '../components/EvidenceChip';
import { NonAffiliationFooter } from '../components/NonAffiliationFooter';
import { FeedbackModal } from '../components/FeedbackModal';
import { formatRupees } from '../utils/money';

/** The engine's names for what it still needs, in the words of the profile form. */
const INPUT_NAME: Record<string, string> = {
  percentAggregate: 'overall percentage',
  percent10: 'Class 10 percentage',
  percent12: 'Class 12 or diploma percentage',
  activeBacklogs: 'active backlogs',
  cgpa: 'CGPA',
};
const STATUS_NAME: Record<string, string> = { all: 'All', meets: 'Meets', check: 'To check', fails: 'Does not meet', unknown: 'Unknown' };

export const PathwaysRadarPage: React.FC = () => {
  const { profile } = usePathwaysProfileStore();
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [feedbackSubjectId, setFeedbackSubjectId] = useState<string | null>(null);

  // CGPA Gap Calculator State
  const [calcTargetCgpa, setCalcTargetCgpa] = useState(7.0);
  const [calcCompletedSems, setCalcCompletedSems] = useState(4);
  const [calcTotalSems] = useState(8);

  // Evaluate all programs deterministically via pure engine
  const evaluatedPrograms = useMemo(() => {
    return PATHWAYS_PROGRAMS.map((prog) => {
      const evalResult = evaluateEligibility(profile, prog);
      return {
        program: prog,
        evaluation: evalResult
      };
    });
  }, [profile]);

  // Filter and search
  const filteredPrograms = useMemo(() => {
    return evaluatedPrograms.filter((item) => {
      const matchesSearch =
        item.program.facts.officialName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.program.facts.programName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.program.id.toLowerCase().includes(searchQuery.toLowerCase());

      if (!matchesSearch) return false;
      if (filterStatus === 'all') return true;
      return item.evaluation.status === filterStatus;
    });
  }, [evaluatedPrograms, filterStatus, searchQuery]);
  const programPage = usePagedList(filteredPrograms, filteredPrograms, 8);

  // Compute CGPA gap via pure engine
  const cgpaGapResult = useMemo(() => {
    return calculateCgpaGap(profile.cgpa, calcCompletedSems, calcTotalSems, calcTargetCgpa);
  }, [profile.cgpa, calcCompletedSems, calcTotalSems, calcTargetCgpa]);

  const statusBadges: Record<string, { label: string; className: string }> = {
    meets: { label: 'Meets Criteria', className: 'bg-success-bg/80 border-success-text/50 text-success-text' },
    check: { label: 'Check Details', className: 'bg-warning-bg/80 border-warning-text/50 text-warning-text' },
    fails: { label: 'Does Not Meet', className: 'bg-danger-bg/80 border-danger-text/50 text-danger-text' },
    unknown: { label: 'No Data Recorded', className: 'bg-hover-gray border-border-strong text-foreground' }
  };

  return (
    <div className="min-h-screen pt-[76px] md:pt-[88px] bg-black text-foreground flex flex-col font-sans">
      <PublicNavbar />
      <div className="md:hidden px-4">
        <PhoneHead title="Campus programs" lead={`See which of ${PATHWAYS_MANIFEST.totalPrograms} hiring programs your branch, year and CGPA qualify for.`}>
          <Link className="hm-chip" to="/tools/pathways/plan">Action plan</Link>
          <Link className="hm-chip" to="/tools/pathways/offers">Offer calculator</Link>
        </PhoneHead>
      </div>
      <ProfileBudgetBar />

      <main className="flex-1 max-w-6xl w-full mx-auto p-4 sm:p-6 space-y-8">
        {!CAMPUS_FACTS_VERIFIED && <UnverifiedBanner note={CAMPUS_FACTS_NOTE} />}
        {/* Header */}
        <div className="max-md:hidden flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-charcoal pb-6">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded text-[11px] font-mono bg-volt/10 text-volt border border-volt/30 uppercase">
                Fresher Campus Intelligence
              </span>
              <span className="text-silver text-xs font-mono">{PATHWAYS_MANIFEST.totalPrograms} programs{CAMPUS_FACTS_VERIFIED ? '' : ', not yet verified'}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-white mt-2 tracking-tight">
              Pathways Eligibility Radar
            </h1>
            <p className="text-xs sm:text-sm text-silver mt-1 max-w-2xl">
              Rule-based checks against the campus criteria HireFlow has collected for each program.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Link
              to="/tools/pathways/offers"
              className="px-3 py-2 rounded-lg bg-near-black hover:bg-hover-gray border border-border-default text-xs font-mono text-white transition-colors"
            >
              Offer Evaluator
            </Link>
            <Link
              to="/tools/pathways/plan"
              className="px-3 py-2 rounded-lg bg-success-text/20 hover:bg-success-text/30 border border-success-text/40 text-xs font-mono text-success-text transition-colors"
            >
              Action Plan
            </Link>
          </div>
        </div>

        {/* Section 1: CGPA Gap Calculator Widget */}
        <section className="p-5 rounded-2xl bg-black border border-charcoal space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-white font-mono uppercase tracking-wider flex items-center gap-2">
                <Calculator className="w-4 h-4 text-volt" aria-hidden="true" />
                <span>CGPA Gap Bridge Calculator</span>
              </h2>
              <p className="text-xs text-silver mt-0.5">
                Calculates required future semester GPA using exact formula: R = (T·N - C·n) / (N - n)
              </p>
            </div>
            <span className="text-[11px] font-mono text-silver bg-near-black px-2 py-1 rounded">
              Current: {profile.cgpa.toFixed(2)} CGPA
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
            <div>
              <label className="block text-[11px] font-mono text-silver mb-1">Target Cutoff CGPA</label>
              <input
                type="number"
                step="0.1"
                min="0"
                max="10"
                value={calcTargetCgpa}
                onChange={(e) => setCalcTargetCgpa(parseFloat(e.target.value) || 0)}
                className="w-full px-3 py-2 rounded-lg bg-near-black border border-border-default text-white font-mono text-xs focus:border-volt"
              />
            </div>

            <div>
              <label className="block text-[11px] font-mono text-silver mb-1">Completed Semesters (n)</label>
              <select
                value={calcCompletedSems}
                onChange={(e) => setCalcCompletedSems(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg bg-near-black border border-border-default text-white font-mono text-xs focus:border-volt"
              >
                <option value={1}>Semester 1 (7 left)</option>
                <option value={2}>Semester 2 (6 left)</option>
                <option value={3}>Semester 3 (5 left)</option>
                <option value={4}>Semester 4 (4 left)</option>
                <option value={5}>Semester 5 (3 left)</option>
                <option value={6}>Semester 6 (2 left)</option>
                <option value={7}>Semester 7 (1 left)</option>
              </select>
            </div>

            <div className="p-3 rounded-xl bg-near-black border border-charcoal flex flex-col justify-center">
              <span className="text-[10px] font-mono uppercase text-silver">Required Future Average</span>
              {cgpaGapResult.isAchieved ? (
                <div className="text-success-text font-bold text-sm font-mono mt-1 flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5 text-success-text" aria-hidden="true" />
                  <span>Already Achieved ({profile.cgpa} ≥ {calcTargetCgpa})</span>
                </div>
              ) : !cgpaGapResult.isPossible ? (
                <div className="text-danger-text font-bold text-xs font-mono mt-1 flex items-center gap-1.5">
                  <X className="w-3.5 h-3.5 text-danger-text" aria-hidden="true" />
                  <span>Exceeds 10.0 scale ({cgpaGapResult.requiredRemainingCgpa})</span>
                </div>
              ) : (
                <div className="text-volt font-bold text-base font-mono mt-1">
                  {cgpaGapResult.requiredRemainingCgpa} CGPA / sem
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Section 2: Filters and Search */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
            {['all', 'meets', 'check', 'fails', 'unknown'].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setFilterStatus(st)}
                className={`px-3 py-1.5 rounded-lg text-xs font-mono uppercase transition-colors whitespace-nowrap cursor-pointer ${
                  filterStatus === st
                    ? 'bg-black !text-white border border-white/50 font-semibold'
                    : 'bg-near-black text-silver hover:text-white border border-charcoal'
                }`}
              >
                {STATUS_NAME[st]}
              </button>
            ))}
          </div>

          <div className="w-full sm:w-64">
            <input
              type="text"
              placeholder="Search companies or roles..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full px-3 py-1.5 rounded-lg bg-near-black border border-charcoal text-xs font-mono text-white placeholder-zinc-500 focus:outline-none focus:border-volt"
            />
          </div>
        </div>

        {/* Section 3: Programs Grid */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredPrograms.length === 0 ? (
            <div className="col-span-full p-8 text-center rounded-2xl bg-black border border-charcoal text-silver text-xs font-mono">
              No programs match your current filter. Try selecting 'All' or clearing search.
            </div>
          ) : (
            programPage.visible.map(({ program: p, evaluation: ev }) => {
              const badge = statusBadges[ev.status] || statusBadges.unknown;
              const elig = p.facts.eligibility || {};

              return (
                <div
                  key={p.id}
                  className="p-5 rounded-2xl bg-black border border-charcoal/80 hover:border-border-default transition-all space-y-4 flex flex-col justify-between"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <span className="text-xs font-mono font-bold uppercase tracking-wider text-silver">
                          {p.facts.officialName}
                        </span>
                        <h3 className="text-lg font-black text-white leading-snug">
                          {p.facts.programName}
                        </h3>
                      </div>
                      <span className={`px-2.5 py-1 rounded-full text-xs font-mono border font-bold whitespace-nowrap ${badge.className}`}>
                        {badge.label}
                      </span>
                    </div>

                    {/* Criteria Snapshot */}
                    <div className="grid grid-cols-2 gap-2.5 text-xs font-mono bg-near-black/60 p-3.5 rounded-xl border border-charcoal/50">
                      <div>
                        <span className="text-xs font-bold text-silver block mb-0.5">CGPA Cutoff</span>
                        <span className="text-sm font-bold text-white">
                          {elig.cgpaMin !== undefined ? `${elig.cgpaMin} / ${elig.cgpaScale || 10}` : 'Unstated'}
                        </span>
                      </div>
                      <div>
                        <span className="text-xs font-bold text-silver block mb-0.5">Active Backlogs</span>
                        <span className="text-sm font-bold text-white">
                          {elig.maxActiveBacklogs !== undefined ? `Max ${elig.maxActiveBacklogs}` : 'Unstated'}
                        </span>
                      </div>
                      <div>
                        <span className="text-xs font-bold text-silver block mb-0.5">Service Agreement</span>
                        <span className="text-sm font-bold text-white">
                          {p.facts.bondMonths ? `${p.facts.bondMonths} Mo (${formatRupees(p.facts.bondAmount || 0)})` : 'Nil (0 Bond)'}
                        </span>
                      </div>
                      <div>
                        <span className="text-xs font-bold text-silver block mb-0.5">Stipend</span>
                        <span className="text-sm font-bold text-volt">
                          {p.facts.stipend ? formatRupees(p.facts.stipend) : 'Unstated'}
                        </span>
                      </div>
                    </div>

                    {/* Caveats or Blocking Inputs */}
                    {ev.caveats.length > 0 && (
                      <div className="p-3 rounded-lg bg-warning-bg/40 border border-warning-text/30 text-warning-text text-xs space-y-1 font-medium">
                        {ev.caveats.map((c, idx) => (
                          <p key={idx} className="leading-relaxed flex items-start gap-1.5">
                            <AlertTriangle className="w-3.5 h-3.5 text-warning-text shrink-0 mt-0.5" aria-hidden="true" />
                            <span>{c}</span>
                          </p>
                        ))}
                      </div>
                    )}

                    {ev.blockingInputs.length > 0 && (
                      <div className="text-xs font-mono font-bold text-warning-text">
                        Check these details: add your {ev.blockingInputs.map((i) => INPUT_NAME[i] ?? i).join(', ')} to settle this evaluation.
                      </div>
                    )}
                  </div>

                  <div className="pt-3 border-t border-charcoal/60 flex items-center justify-between text-xs font-mono">
                    <div className="flex items-center gap-1.5">
                      <EvidenceChip evidence={p.evidence['officialName']} label="Source" />
                      <button
                        type="button"
                        onClick={() => setFeedbackSubjectId(p.id)}
                        className="text-silver hover:text-white text-[11px] underline cursor-pointer"
                      >
                        Report Error
                      </button>
                    </div>

                    <Link
                      to={`/tools/pathways/program/${p.id}`}
                      className="px-3 py-1.5 rounded-lg bg-near-black hover:bg-hover-gray text-foreground border border-border-default transition-colors"
                    >
                      View Details
                    </Link>
                  </div>
                </div>
              );
            })
          )}
        </section>
        <ShowMoreButton remaining={programPage.remaining} nextCount={programPage.nextCount} onClick={programPage.showMore} noun="programs" />
      </main>

      <FeedbackModal
        isOpen={Boolean(feedbackSubjectId)}
        onClose={() => setFeedbackSubjectId(null)}
        subjectId={feedbackSubjectId || ''}
      />

      <NonAffiliationFooter />
    </div>
  );
};
