// ============================================================
// Pathways Architecture — Route 3: Action Plan Page
// Wireframe C13 Screen 3. Zero component arithmetic (Constitution E6).
// ============================================================

import { CAMPUS_FACTS_NOTE, CAMPUS_FACTS_VERIFIED, STATUTORY_RULES_NOTE, STATUTORY_RULES_VERIFIED } from '../dataStatus';
import { UnverifiedBanner } from '../components/UnverifiedBanner';
import React, { useState, useMemo } from 'react';
import { PhoneHead } from '../../features/mobile/PhoneHead';
import { PublicNavbar } from '../../components/common/PublicNavbar';
import { useSearchParams, Link } from 'react-router-dom';
import { Check, AlertTriangle, X } from 'lucide-react';
import { PATHWAYS_PROGRAMS } from '../facts/programs.generated';
import { generateActionPlan } from '../engine/plan';
import { resolveLocalReadiness } from '../engine/readiness';
import { EDITORIAL_ASSUMPTIONS } from '../models/assumptions';
import { usePathwaysProfileStore } from '../profile/profileStore';
import { ProfileBudgetBar } from '../components/ProfileBudgetBar';
import { NonAffiliationFooter } from '../components/NonAffiliationFooter';

export const ActionPlanPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const initialTarget = searchParams.get('target') || PATHWAYS_PROGRAMS[0]?.id || 'tcs-ninja';
  const { profile } = usePathwaysProfileStore();

  const [selectedTargetId, setSelectedTargetId] = useState<string>(initialTarget);
  const [selectedPace, setSelectedPace] = useState<'relaxed' | 'standard' | 'intense'>('standard');
  const [completedTaskIds, setCompletedTaskIds] = useState<Record<string, boolean>>({});
  const [showAssumptionsModal, setShowAssumptionsModal] = useState<boolean>(false);
  const [copiedStatus, setCopiedStatus] = useState<boolean>(false);

  const targetProgram = useMemo(() => {
    return PATHWAYS_PROGRAMS.find((p) => p.id === selectedTargetId) || PATHWAYS_PROGRAMS[0];
  }, [selectedTargetId]);

  const readinessSummary = useMemo(() => {
    return resolveLocalReadiness();
  }, []);

  const planResult = useMemo(() => {
    if (!targetProgram) return null;
    return generateActionPlan(profile, targetProgram, selectedPace);
  }, [profile, targetProgram, selectedPace]);

  const toggleTask = (id: string) => {
    setCompletedTaskIds((prev) => ({
      ...prev,
      [id]: !prev[id]
    }));
  };

  const handleCopyPlan = () => {
    if (!planResult || !targetProgram) return;
    const lines = [
      `# Pathways Action Plan: ${targetProgram.facts.officialName}`,
      `Pace: ${selectedPace.toUpperCase()} (${planResult.paceMultiplier}x)`,
      `Estimated Duration: ${planResult.totalWeeksRange.min} - ${planResult.totalWeeksRange.max} weeks (likely: ${planResult.totalWeeksRange.likely} weeks)`,
      '',
      '## Tasks',
      ...planResult.tasks.map(
        (t) =>
          `- [${completedTaskIds[t.id] ? 'x' : ' '}] ${t.title} (${t.effortMinWeeks}-${t.effortMaxWeeks} wks): ${t.actionRequired}`
      ),
      '',
      'Generated via HireFlow Pathways. Relative week ranges. Draft assumptions apply.'
    ];
    navigator.clipboard.writeText(lines.join('\n'));
    setCopiedStatus(true);
    setTimeout(() => setCopiedStatus(false), 2000);
  };

  const phaseOneTasks = useMemo(() => {
    return planResult ? planResult.tasks.filter((t) => t.category === 'eligibility_blocker') : [];
  }, [planResult]);

  const phaseTwoTasks = useMemo(() => {
    return planResult ? planResult.tasks.filter((t) => t.category === 'readiness_gap') : [];
  }, [planResult]);

  const phaseThreeTasks = useMemo(() => {
    return planResult ? planResult.tasks.filter((t) => t.category === 'process_prep') : [];
  }, [planResult]);

  return (
    <div className="min-h-screen pt-[76px] md:pt-[88px] bg-black text-foreground flex flex-col font-sans">
      <PublicNavbar />
      <div className="md:hidden px-4">
        <PhoneHead title="Action plan" lead="Week by week for one campus program, from its own stages. It stays in this browser.">
          <button type="button" className="hm-chip" onClick={handleCopyPlan}>{copiedStatus ? 'Copied' : 'Copy plan'}</button>
          <button type="button" className="hm-chip" onClick={() => setShowAssumptionsModal(true)}>What it assumes</button>
        </PhoneHead>
      </div>
      <ProfileBudgetBar />

      <main className="flex-1 max-w-4xl w-full mx-auto p-4 sm:p-6 space-y-6">
        {!CAMPUS_FACTS_VERIFIED && <UnverifiedBanner note={CAMPUS_FACTS_NOTE} />}
        {/* Header */}
        <div className="max-md:hidden flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-charcoal pb-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded text-[11px] font-mono bg-success-text/10 text-success-text border border-success-text/30 uppercase">
                Deterministic Action Planner
              </span>
              <span className="text-silver text-xs font-mono">Relative Weeks Only</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-white mt-2 tracking-tight">
              Action Plan: Engineering Career Path
            </h1>
            <p className="text-xs sm:text-sm text-silver mt-1">
              Stays in your browser. Never uploaded. Built from the program's recorded stages and your current profile.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleCopyPlan}
              className="px-3 py-2 rounded-lg bg-near-black hover:bg-hover-gray border border-border-default text-xs font-mono text-white transition-colors"
            >
              {copiedStatus ? 'Copied' : 'Copy Plan'}
            </button>
            <button
              onClick={() => setShowAssumptionsModal(true)}
              className="px-3 py-2 rounded-lg bg-warning-text/20 hover:bg-warning-text/30 border border-warning-text/40 text-warning-text text-xs font-mono transition-colors"
            >
              Assumptions Panel
            </button>
          </div>
        </div>

        {/* Inputs (Budget 3 Controls) */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 bg-near-black/40 border border-charcoal rounded-xl p-4">
          <div>
            <label className="block text-xs font-mono text-silver mb-1.5 uppercase">
              1. Target Program
            </label>
            <select
              value={selectedTargetId}
              onChange={(e) => setSelectedTargetId(e.target.value)}
              className="w-full bg-black border border-charcoal rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-volt"
            >
              {PATHWAYS_PROGRAMS.map((prog) => (
                <option key={prog.id} value={prog.id}>
                  {prog.facts.officialName}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-mono text-silver mb-1.5 uppercase">
              2. Preparation Pace
            </label>
            <div className="grid grid-cols-3 gap-1 bg-black p-1 rounded-lg border border-charcoal">
              <button
                type="button"
                onClick={() => setSelectedPace('relaxed')}
                className={`py-1.5 text-center text-xs rounded transition-colors ${
                  selectedPace === 'relaxed'
                    ? 'bg-hover-gray text-white font-medium'
                    : 'text-silver hover:text-foreground'
                }`}
              >
                Relaxed
              </button>
              <button
                type="button"
                onClick={() => setSelectedPace('standard')}
                className={`py-1.5 text-center text-xs rounded transition-colors ${
                  selectedPace === 'standard'
                    ? 'bg-hover-gray text-white font-medium'
                    : 'text-silver hover:text-foreground'
                }`}
              >
                Standard
              </button>
              <button
                type="button"
                onClick={() => setSelectedPace('intense')}
                className={`py-1.5 text-center text-xs rounded transition-colors ${
                  selectedPace === 'intense'
                    ? 'bg-hover-gray text-white font-medium'
                    : 'text-silver hover:text-foreground'
                }`}
              >
                Intense
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-mono text-silver mb-1.5 uppercase">
              3. Current Semester
            </label>
            <div className="bg-black border border-charcoal rounded-lg px-3 py-2 text-xs text-white">
              Semester {profile.currentSemester || 6} of 8
            </div>
          </div>
        </div>

        {/* Draft Assumptions Disclosure Banner */}
        {planResult?.draftAssumptionsInUse && (
          <div className="p-3.5 bg-warning-bg/40 border border-warning-text/40 rounded-xl flex items-start gap-3">
            <AlertTriangle className="w-4 h-4 text-warning-text shrink-0 mt-0.5" aria-hidden="true" />
            <div className="text-xs space-y-1">
              <div className="font-semibold text-warning-text">Draft Assumptions In Use</div>
              <p className="text-silver">
                Task timelines are editorial draft estimates. No calendar dates are promised; ranges are relative weeks. Click the Assumptions Panel to inspect rationale.
              </p>
            </div>
          </div>
        )}

        {/* Readiness Diagnostic Banner */}
        <div className="p-4 bg-near-black/60 border border-charcoal rounded-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="text-xs font-mono text-silver uppercase">Local Diagnostic Status</div>
            <div className="text-sm text-white font-medium">
              {readinessSummary.hasDiagnostic
                ? `Diagnostic Active: ${readinessSummary.talentLens?.archetype || 'TalentLens Record Found'}`
                : 'No diagnostic trace found in local storage.'}
            </div>
            <p className="text-xs text-silver">
              {readinessSummary.hasDiagnostic
                ? 'Readiness gap recommendations automatically integrated below.'
                : 'Scan your resume in Roaster to unlock personalized readiness tasks.'}
            </p>
          </div>
          <Link
            to={readinessSummary.callToActionUrl}
            className="px-3 py-1.5 rounded-lg bg-hover-gray hover:bg-charcoal text-volt text-xs font-mono transition-colors shrink-0"
          >
            {readinessSummary.callToAction}
          </Link>
        </div>

        {/* Total Timeline Overview */}
        {planResult && (
          <div className="bg-black border border-charcoal rounded-xl p-4 flex items-center justify-between text-xs font-mono">
            <span className="text-silver">Total Program Prep Window</span>
            <span className="text-volt font-bold text-sm">
              {planResult.totalWeeksRange.min} – {planResult.totalWeeksRange.max} Weeks (Likely: {planResult.totalWeeksRange.likely} wks)
            </span>
          </div>
        )}

        {/* 3 Ordered Roadmaps */}
        <div className="space-y-6">
          {/* Phase 1: Eligibility Blockers */}
          <section className="space-y-3">
            <div className="flex items-center gap-2 border-b border-charcoal pb-2">
              <span className="w-5 h-5 rounded-full bg-danger-text/20 text-danger-text flex items-center justify-center text-xs font-mono">
                1
              </span>
              <h2 className="text-sm font-bold uppercase tracking-wider text-white">
                Phase 1: Eligibility Blockers
              </h2>
            </div>

            {phaseOneTasks.length > 0 ? (
              <div className="space-y-2">
                {phaseOneTasks.map((t) => (
                  <div
                    key={t.id}
                    onClick={() => toggleTask(t.id)}
                    className={`p-3.5 rounded-xl border cursor-pointer transition-colors ${
                      completedTaskIds[t.id]
                        ? 'bg-black/40 border-charcoal/50 opacity-60'
                        : 'bg-near-black/40 border-charcoal hover:border-border-default'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <input
                        type="checkbox"
                        checked={!!completedTaskIds[t.id]}
                        onChange={() => {}}
                        className="mt-0.5 accent-emerald-500"
                      />
                      <div className="flex-1 space-y-1">
                        <div className="flex items-center justify-between">
                          <span
                            className={`text-xs font-medium ${
                              completedTaskIds[t.id] ? 'line-through text-silver' : 'text-white'
                            }`}
                          >
                            {t.title}
                          </span>
                          <span className="text-[11px] font-mono text-silver">
                            W{t.effortMinWeeks}–W{t.effortMaxWeeks}
                          </span>
                        </div>
                        <p className="text-xs text-silver">{t.actionRequired}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-3 bg-black/50 rounded-lg border border-charcoal/80 text-xs text-success-text flex items-center gap-1.5">
                <Check className="w-3.5 h-3.5 text-success-text shrink-0" aria-hidden="true" />
                <span>No active eligibility blockers identified for {targetProgram?.facts.officialName}.</span>
              </div>
            )}
          </section>

          {/* Phase 2: Readiness Gaps */}
          <section className="space-y-3">
            <div className="flex items-center gap-2 border-b border-charcoal pb-2">
              <span className="w-5 h-5 rounded-full bg-warning-text/20 text-warning-text flex items-center justify-center text-xs font-mono">
                2
              </span>
              <h2 className="text-sm font-bold uppercase tracking-wider text-white">
                Phase 2: Technical Readiness Gaps
              </h2>
            </div>

            {phaseTwoTasks.length > 0 ? (
              <div className="space-y-2">
                {phaseTwoTasks.map((t) => (
                  <div
                    key={t.id}
                    onClick={() => toggleTask(t.id)}
                    className={`p-3.5 rounded-xl border cursor-pointer transition-colors ${
                      completedTaskIds[t.id]
                        ? 'bg-black/40 border-charcoal/50 opacity-60'
                        : 'bg-near-black/40 border-charcoal hover:border-border-default'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <input
                        type="checkbox"
                        checked={!!completedTaskIds[t.id]}
                        onChange={() => {}}
                        className="mt-0.5 accent-emerald-500"
                      />
                      <div className="flex-1 space-y-1">
                        <div className="flex items-center justify-between">
                          <span
                            className={`text-xs font-medium ${
                              completedTaskIds[t.id] ? 'line-through text-silver' : 'text-white'
                            }`}
                          >
                            {t.title}
                          </span>
                          <span className="text-[11px] font-mono text-silver">
                            W{t.effortMinWeeks}–W{t.effortMaxWeeks}
                          </span>
                        </div>
                        <p className="text-xs text-silver">{t.actionRequired}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-3 bg-black/50 rounded-lg border border-charcoal/80 text-xs text-silver">
                Scan your resume in Roaster to uncover customized technical readiness gaps.
              </div>
            )}
          </section>

          {/* Phase 3: Process Prep */}
          <section className="space-y-3">
            <div className="flex items-center gap-2 border-b border-charcoal pb-2">
              <span className="w-5 h-5 rounded-full bg-volt/20 text-volt flex items-center justify-center text-xs font-mono">
                3
              </span>
              <h2 className="text-sm font-bold uppercase tracking-wider text-white">
                Phase 3: Selection Process Preparation
              </h2>
            </div>

            <div className="space-y-2">
              {phaseThreeTasks.map((t) => (
                <div
                  key={t.id}
                  onClick={() => toggleTask(t.id)}
                  className={`p-3.5 rounded-xl border cursor-pointer transition-colors ${
                    completedTaskIds[t.id]
                      ? 'bg-black/40 border-charcoal/50 opacity-60'
                      : 'bg-near-black/40 border-charcoal hover:border-border-default'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <input
                      type="checkbox"
                      checked={!!completedTaskIds[t.id]}
                      onChange={() => {}}
                      className="mt-0.5 accent-emerald-500"
                    />
                    <div className="flex-1 space-y-1">
                      <div className="flex items-center justify-between">
                        <span
                          className={`text-xs font-medium ${
                            completedTaskIds[t.id] ? 'line-through text-silver' : 'text-white'
                          }`}
                        >
                          {t.title}
                        </span>
                        <span className="text-[11px] font-mono text-silver">
                          W{t.effortMinWeeks}–W{t.effortMaxWeeks}
                        </span>
                      </div>
                      <p className="text-xs text-silver">{t.actionRequired}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      </main>

      {/* Assumptions Modal */}
      {showAssumptionsModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-near-black border border-border-default rounded-xl max-w-xl w-full p-5 space-y-4 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-charcoal pb-3">
              <h3 className="text-sm font-bold text-white uppercase tracking-wider">
                Editorial Assumptions Register
              </h3>
              <button
                onClick={() => setShowAssumptionsModal(false)}
                className="text-silver hover:text-white text-xs font-mono inline-flex items-center gap-1 cursor-pointer"
                aria-label="Close assumptions modal"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Close</span>
              </button>
            </div>

            <div className="space-y-3 text-xs">
              {Object.values(EDITORIAL_ASSUMPTIONS).map((assump) => (
                <div key={assump.id} className="p-3 bg-black rounded-lg border border-charcoal space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-volt font-semibold">{assump.id}</span>
                    <span className="px-1.5 py-0.5 rounded text-[10px] uppercase font-mono bg-warning-text/10 text-warning-text border border-warning-text/30">
                      {assump.status}
                    </span>
                  </div>
                  <p className="text-foreground">{assump.rationale}</p>
                  <div className="text-[11px] text-silver">
                    Reviewer Category: {assump.reviewerCategory || 'Unassigned'}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <NonAffiliationFooter />
    </div>
  );
};
