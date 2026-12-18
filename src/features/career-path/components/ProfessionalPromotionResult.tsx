import React, { useState } from 'react';
import {
  TrendingUp,
  Clock,
  Target,
  Sparkles,
  RotateCcw,
  Info,
  GitBranch,
  Code2,
  Users,
} from 'lucide-react';
import type { PromotionPlan, PerformanceBracket } from '../../../lib/careerEngine';
import { formatINR, formatINRRange, formatINRChange, formatPctChange } from '../../../lib/careerEngine';
import { CAREER_PATH_LABELS } from '../../../config/careerPath';
import { CompensationTrajectoryChart } from './CompensationTrajectoryChart';
import { PromotionBlockersChecklist } from './PromotionBlockersChecklist';
import { CompanyLogo } from '../../../components/common/CompanyLogo';
import { payDisplay } from '../sourceQuality';

export interface ProfessionalPromotionResultProps {
  profResult: PromotionPlan;
  profPerformance: PerformanceBracket;
  prefersReducedMotion: boolean;
  onReset: () => void;
  sectionRef?: React.RefObject<HTMLDivElement | null> | React.Ref<HTMLDivElement>;
  headingRef?: React.RefObject<HTMLHeadingElement | null> | React.Ref<HTMLHeadingElement>;
}

export function ProfessionalPromotionResult({
  profResult,
  profPerformance,
  prefersReducedMotion,
  onReset,
  sectionRef,
  headingRef,
}: ProfessionalPromotionResultProps) {
  const [showFormulaDetails, setShowFormulaDetails] = useState(false);

  const lateralSteps = profResult.steps.filter((s) => s.isCompanySwitch);
  const compPct = formatPctChange(profResult.compJump.from, profResult.compJump.to);
  const compDiff = profResult.compJump.diff;
  const compChangeClass = compDiff > 0 ? 'text-volt' : compDiff < 0 ? 'text-warning-text' : 'text-foreground';

  const isSeniorOrAbove =
    profResult.targetLevel &&
    ['SENIOR', 'STAFF', 'PRINCIPAL', 'DISTINGUISHED'].includes(profResult.targetLevel.equivalenceGroup);

  return (
    <div ref={sectionRef} className="space-y-8 animate-fade-in">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onReset}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded text-xs font-mono font-bold bg-surface border border-border text-foreground hover:bg-surface-2 active:shadow-[inset_0_2px_4px_rgba(0,0,0,0.6)] transition-all cursor-pointer min-h-[44px]"
        >
          <RotateCcw className="w-3.5 h-3.5" /> Start Over / Reconfigure
        </button>

        <div className="flex items-center gap-2">
          <CompanyLogo company={profResult.sourceLevel.companyId} size="xs" showBorder={false} interactive={false} />
          <span className="text-xs text-muted font-mono font-bold uppercase">{profResult.sourceLevel.companyId}</span>
          <span className="text-xs text-muted font-mono">&rarr;</span>
          <CompanyLogo company={profResult.targetLevel.companyId} size="xs" showBorder={false} interactive={false} />
          <span className="text-xs text-muted font-mono font-bold uppercase">{profResult.targetLevel.companyId}</span>
        </div>
      </div>

      {/* Primary Heading with tabIndex={-1} for accessibility focus */}
      <h2
        ref={headingRef}
        tabIndex={-1}
        className="text-xl sm:text-2xl font-black text-foreground outline-none flex items-center gap-2.5 tracking-tight"
      >
        <TrendingUp className="w-6 h-6 text-volt" />
        Your Level-Up &amp; Switch Plan
      </h2>

      {/* 1. WHERE CAN I REACH? */}
      <div className="bg-surface rounded-md p-6 border border-border space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
          <div>
            <span className="text-[10px] font-black uppercase text-volt font-mono tracking-wider">
              Question 1 of 4
            </span>
            <h3 className="text-base sm:text-lg font-black text-foreground mt-0.5 flex items-center gap-2">
              <Target className="w-5 h-5 text-volt" />
              Where can I reach? (Target Level &amp; Switch Plan)
            </h3>
          </div>
          <span className="px-3 py-1 rounded-full text-xs font-mono font-black bg-surface-2 text-muted border border-border">
            Heuristic plan • not a probability
          </span>
        </div>

        {/* Top Metrics Cards */}
        <div className="grid sm:grid-cols-3 gap-4">
          <div className="bg-surface-2/40 rounded p-4 border border-border">
            <span className="text-xs font-bold text-muted uppercase font-mono">Target Transition</span>
            <span className="text-xl font-mono font-black text-foreground block mt-1">
              {profResult.sourceLevel.levelCode} &rarr; {profResult.targetLevel.levelCode}
            </span>
            <div className="flex items-center gap-1.5 mt-1">
              <CompanyLogo company={profResult.sourceLevel.companyId} size="xs" showBorder={false} interactive={false} />
              <span className="text-xs text-secondary uppercase font-bold">{profResult.sourceLevel.companyId}</span>
              <span className="text-xs text-muted">to</span>
              <CompanyLogo company={profResult.targetLevel.companyId} size="xs" showBorder={false} interactive={false} />
              <span className="text-xs text-secondary uppercase font-bold">{profResult.targetLevel.companyId}</span>
            </div>
          </div>

          <div className="bg-surface-2/40 rounded p-4 border border-border">
            <span className="text-xs font-bold text-muted uppercase font-mono">Estimated Progression Range</span>
            <span className="text-2xl font-mono font-black text-foreground block mt-1">
              {profResult.totalTime.min}–{profResult.totalTime.max} Years
            </span>
            <span className="text-xs text-muted mt-1 block font-mono">
              Median pace: ~{profResult.totalTime.likely} yrs (varies by performance and budget)
            </span>
          </div>

          <div className="bg-surface-2/40 rounded p-4 border border-border">
            <span className="text-xs font-bold text-muted uppercase font-mono">Path Composition</span>
            <span className="text-2xl font-mono font-black text-foreground block mt-1">
              {profResult.steps.length - lateralSteps.length} internal • {lateralSteps.length} cross-company
            </span>
            <span className="text-xs text-muted mt-1 block">
              {lateralSteps.length > 0
                ? `${CAREER_PATH_LABELS.externalHiringBarNotModelled}. Timing assumes a ${profPerformance} rating.`
                : `Internal ladder steps only. Timing assumes a ${profPerformance} rating.`}
            </span>
          </div>
        </div>

        {/* Expandable Probability Calculation Formula */}
        <div className="pt-1">
          <button
            type="button"
            onClick={() => setShowFormulaDetails(!showFormulaDetails)}
            className="text-xs font-bold text-volt hover:underline flex items-center gap-1 cursor-pointer font-mono"
          >
            <Info className="w-3.5 h-3.5" />
            {showFormulaDetails ? 'Hide Ladder Template Details' : 'View Ladder Template Details'}
          </button>

          {showFormulaDetails && (
            <div className="mt-3 bg-surface-2/40 rounded p-4 border border-border text-xs space-y-2">
              <span className="font-mono font-black text-foreground block uppercase">
                Ladder Template Details
              </span>
              <p className="text-secondary leading-relaxed">
                Per-level stall rates below are {CAREER_PATH_LABELS.stallRateEstimate}: they come from
                ladder templates, not from observed promotion data, so we do not combine them into a
                success percentage.
              </p>
              {lateralSteps.length > 0 && (
                <p className="text-secondary leading-relaxed">
                  {lateralSteps.map((s) => `${s.fromLevel.companyId.toUpperCase()} ${s.fromLevel.levelCode} → ${s.toLevel.companyId.toUpperCase()} ${s.toLevel.levelCode}`).join(', ')}
                  : {CAREER_PATH_LABELS.externalHiringBarNotModelled}.
                </p>
              )}
              <div className="grid sm:grid-cols-3 gap-2 pt-1">
                {profResult.probability.levelStallRates.map((sr, idx) => (
                  <div key={idx} className="p-2.5 bg-surface rounded border border-border">
                    <span className="font-mono font-bold text-foreground block">
                      {sr.companyId.toUpperCase()} • {sr.levelCode}
                    </span>
                    <span className="text-muted text-[10px] font-mono">
                      Stall rate ~{sr.stallRate}% ({CAREER_PATH_LABELS.stallRateEstimate})
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 2. WHAT WILL I EARN? */}
      <div className="bg-surface rounded-md p-6 border border-border space-y-5">
        <div className="border-b border-border pb-3">
          <span className="text-[10px] font-black uppercase text-volt font-mono tracking-wider">
            Question 2 of 4
          </span>
          <h3 className="text-base sm:text-lg font-black text-foreground mt-0.5 flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-volt" />
            What will I earn? (Projected Compensation Jump &amp; Trajectory)
          </h3>
          <p className="text-xs text-secondary mt-0.5">
            market estimate for India (Bangalore / Hyderabad / NCR baseline, 2024–2026).
          </p>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div className="bg-surface-2/40 rounded p-4 border border-border">
            <span className="text-xs font-bold text-muted uppercase font-mono">
              Comp change (estimate)
            </span>
            <span className={`text-2xl font-mono font-black block mt-1 ${compChangeClass}`}>
              {formatINRChange(compDiff)}
              {compPct ? ` (${compPct})` : ''}
            </span>
            <span className="text-xs text-muted mt-1 block font-mono">
              {formatINR(profResult.compJump.from)} &rarr; {formatINR(profResult.compJump.to)}
            </span>
          </div>

          <div className="bg-surface-2/40 rounded p-4 border border-border">
            <span className="text-xs font-bold text-muted uppercase font-mono">
              Target Level Total Annual CTC Range
            </span>
            <span className="text-xl font-mono font-black text-foreground block mt-1">
              {payDisplay(profResult.targetLevel).text}
            </span>
            <span className="text-xs text-secondary mt-1 block">
              Estimated quartile band for {profResult.targetLevel.companyId.toUpperCase()}{' '}
              {profResult.targetLevel.levelCode}
            </span>
          </div>
        </div>

        {/* Rebuilt Compensation Trajectory Chart */}
        <div className="pt-2">
          <CompensationTrajectoryChart
            timeline={profResult.compTimeline}
            title="Projected Compensation Trajectory (Per Year in INR)"
            subtitle="Year 0 to Target Level"
            ariaLabel={`Projected compensation trajectory from ${formatINR(
              profResult.compTimeline[0]?.salary || 0
            )} to ${formatINR(
              profResult.compTimeline[profResult.compTimeline.length - 1]?.salary || 0
            )} over ${profResult.totalTime.min}–${profResult.totalTime.max} years.`}
            tableCaption="Projected Professional Career Compensation Timeline"
            gradientId="emeraldGradientProf"
            prefersReducedMotion={prefersReducedMotion}
          />
        </div>

        {/* Disclaimer */}
        <p className="text-[11px] text-muted leading-relaxed pt-1">
          Salaries are crowdsourced estimates and may not reflect current offers. Verify through peer networks, LeetCode compensation threads or Glassdoor before negotiating.
        </p>
      </div>

      {/* 3. WHEN WILL IT HAPPEN? */}
      <div className="bg-surface rounded-md p-6 border border-border space-y-6">
        <div className="border-b border-border pb-3">
          <span className="text-[10px] font-black uppercase text-volt font-mono tracking-wider">
            Question 3 of 4
          </span>
          <h3 className="text-base sm:text-lg font-black text-foreground mt-0.5 flex items-center gap-2">
            <Clock className="w-5 h-5 text-volt" />
            When will it happen? (Promotion Plan Timeline)
          </h3>
          <p className="text-xs text-secondary mt-0.5">
            Progression milestones based on verified company ladder data and calibration cycles. No step is guaranteed.
          </p>
        </div>

        <div className="space-y-6">
          {profResult.steps.map((step) => (
            <div
              key={step.stepIndex}
              className="p-5 rounded border border-border bg-surface-2/30 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
                <div className="flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-black !text-white border border-white/25 shadow-[0_10px_30px_-14px_rgba(0,0,0,0.95)] hover:border-white/50 text-xs font-mono font-black flex items-center justify-center">
                    {step.stepIndex}
                  </span>
                  <h4 className="text-sm font-black text-foreground">
                    {step.fromLevel.companyId.toUpperCase()} {step.fromLevel.levelCode} &rarr;{' '}
                    {step.toLevel.companyId.toUpperCase()} {step.toLevel.levelCode}
                  </h4>
                  <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-surface border border-border uppercase">
                    {step.stepType.replace('_', ' ')}
                  </span>
                </div>
                <div className="text-right">
                  <span className="text-xs font-mono font-black text-volt block">
                    Typically ~{step.durationYears.min}–{step.durationYears.max} yrs (median ~{step.durationYears.likely} yrs, varies by performance &amp; budget)
                  </span>
                  <span className="text-[10px] text-muted font-mono">{step.cycleWindow}</span>
                </div>
              </div>

              {/* Requirements */}
              <div className="grid sm:grid-cols-3 gap-3 text-xs">
                <div className="bg-surface p-3 rounded border border-border space-y-1">
                  <span className="font-mono font-bold uppercase text-[11px] text-foreground block">Scope Required</span>
                  <p className="text-secondary leading-relaxed">{step.requirements.scope}</p>
                </div>
                <div className="bg-surface p-3 rounded border border-border space-y-1">
                  <span className="font-mono font-bold uppercase text-[11px] text-foreground block">Measurable Impact</span>
                  <p className="text-secondary leading-relaxed">{step.requirements.impact}</p>
                </div>
                <div className="bg-surface p-3 rounded border border-border space-y-1">
                  <span className="font-mono font-bold uppercase text-[11px] text-foreground block">
                    Leadership &amp; Mentorship
                  </span>
                  <p className="text-secondary leading-relaxed">{step.requirements.influence}</p>
                </div>
              </div>

              {/* Blockers on this step */}
              <PromotionBlockersChecklist
                blockers={step.blockers}
                mode="card-grid"
                maxCards={4}
                title={`Promotion Blockers to Address (${step.blockers.length} Documented)`}
              />
            </div>
          ))}
        </div>
      </div>

      {/* Branching Path: IC vs EM Notice if Senior+ */}
      {isSeniorOrAbove && (
        <div className="bg-surface rounded-md p-6 border border-border space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <GitBranch className="w-5 h-5 text-volt" />
              <h3 className="text-sm font-black text-foreground uppercase tracking-wider font-mono">
                Branching Path: Individual Contributor (IC) vs. Engineering Management (EM)
              </h3>
            </div>
            <span className="px-2.5 py-0.5 rounded text-[10px] font-mono font-bold bg-volt/10 text-volt border border-volt/30">
              Senior+ Bifurcation
            </span>
          </div>
          <p className="text-xs text-secondary leading-relaxed">
            At {profResult.targetLevel.levelCode} and above, you can specialize into technical leadership (Staff / Principal Engineer) or people leadership (Engineering Manager / Director). Both tracks maintain equivalent salary bands.
          </p>
          <div className="grid sm:grid-cols-2 gap-3 pt-1">
            <div className="p-3.5 rounded bg-surface-2/40 border border-border space-y-1 text-xs">
              <span className="font-bold text-foreground flex items-center gap-1.5">
                <Code2 className="w-3.5 h-3.5 text-volt" /> Technical IC Branch
              </span>
              <p className="text-[11px] text-secondary">
                Focus on distributed system architecture, technical risk mitigation, code velocity, and multi-quarter architectural strategy.
              </p>
            </div>
            <div className="p-3.5 rounded bg-surface-2/40 border border-border space-y-1 text-xs">
              <span className="font-bold text-foreground flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-warning-text" /> People Management Branch
              </span>
              <p className="text-[11px] text-secondary">
                Focus on engineering hiring, team retention, performance calibrations, sprint execution cadence, and cross-functional partnerships.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* 4. WHAT SHOULD I DO NEXT? */}
      <div className="bg-surface rounded-md p-6 border border-border space-y-5">
        <div className="border-b border-border pb-3">
          <span className="text-[10px] font-black uppercase text-volt font-mono tracking-wider">
            Question 4 of 4
          </span>
          <h3 className="text-base sm:text-lg font-black text-foreground mt-0.5 flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-volt" />
            What should I do next? (Action Steps &amp; Promo Packet Evidence)
          </h3>
          <p className="text-xs text-secondary mt-0.5">
            Concrete steps to assemble evidence for your promotion packet or target interview loops.
          </p>
        </div>

        <div className="grid sm:grid-cols-3 gap-3 text-xs">
          <div className="p-4 bg-surface-2/40 rounded border border-border space-y-2">
            <span className="font-mono font-black text-foreground block text-sm">1. Scope Expansion</span>
            <p className="text-secondary leading-relaxed">
              Anchor ownership over a multi-team project or critical architectural subsystem
              required for {profResult.targetLevel.levelCode}.
            </p>
          </div>

          <div className="p-4 bg-surface-2/40 rounded border border-border space-y-2">
            <span className="font-mono font-black text-foreground block text-sm">2. Quantified Evidence</span>
            <p className="text-secondary leading-relaxed">
              Document business impact metrics (latency reduction, revenue enablement, incident
              reduction) in your brag document.
            </p>
          </div>

          <div className="p-4 bg-surface-2/40 rounded border border-border space-y-2">
            <span className="font-mono font-black text-foreground block text-sm">
              3. Calibration Alignment
            </span>
            <p className="text-secondary leading-relaxed">
              Align with your manager 6 months before the cycle window on explicit promotion
              criteria and peer feedback nominations.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
