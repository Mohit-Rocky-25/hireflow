// ============================================================
// HireFlow — Job Role Skill Blueprint & Project Brief Bridge
// Dynamic gap-to-project recommendation section displayed on
// ATS Resume Roaster and TalentLens scan results.
// Pinpoints left-out skills and recommends 3 to 4 distinct
// production project brief options so candidates can choose either
// option to close their skill holes and ace technical interviews.
// ============================================================

import { PLATFORM_DATA_META } from '@/data/meta';
import { usePlanToggle } from '../../../my-space/useMySpaceStore';
import React, { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Check,
  CheckCircle2,
  AlertCircle,
  Clock,
  ArrowRight,
  Hammer,
  Eye,
  Layers,
  ChevronRight,
  TrendingUp,
} from 'lucide-react';
import {
  matchJobRoleToProjects,
  JobRoleSkillItem,
  JobRoleProjectMatchResult,
} from '../engine/jobRoleProjectMatcher';
import { ProjectBrief } from '../bundleBriefs';
import { domainColor, DIFFICULTY_BADGE } from './briefHelpers';
import { BriefDetailModal } from './BriefDetailModal';

export interface JobRoleProjectBridgeProps {
  skills: JobRoleSkillItem[];
  roleTitle?: string;
  className?: string;
  /**
   * Show the links that open Project Briefs. The ATS Resume Roaster turns them off: leaving the
   * report there loses it, with no way back. Preview and save-to-plan stay in place.
   */
  linkToBriefs?: boolean;
}

export function JobRoleProjectBridge({
  skills,
  roleTitle = 'Target Role',
  className = '',
  linkToBriefs = true,
}: JobRoleProjectBridgeProps) {
  const [activeModalBrief, setActiveModalBrief] = useState<ProjectBrief | null>(null);
  const plan = usePlanToggle('build_brief');
  const handleToggleSave = (id: string) => {
    plan.toggle(id, activeModalBrief?.id === id ? activeModalBrief.title : id);
  };

  const matchResult: JobRoleProjectMatchResult = useMemo(() => {
    return matchJobRoleToProjects({
      skills,
      roleTitle,
      maxRecommendations: 4,
    });
  }, [skills, roleTitle]);

  if (matchResult.totalRequired === 0) {
    return null;
  }

  return (
    <section className={`bg-near-black border border-charcoal rounded-xl p-5 sm:p-7 shadow-level-2 animate-fade-in ${className}`}>
      {/* ── Section Header ── */}
      <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 pb-6 border-b border-charcoal">
        <div className="space-y-1.5">
          <p className="text-[13px] font-medium text-sky">Skills and projects</p>
          <h2 className="text-[26px] sm:text-[30px] text-white">
            What this job needs, and how to prove the rest
          </h2>
          <p className="text-[15px] text-silver max-w-2xl leading-relaxed">
            Every skill from the job description, checked against your resume. For the ones you can't show yet, pick one project that makes you build them.
          </p>
        </div>

        {/* Telemetry Summary Counters */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="px-3 py-2 bg-black border border-charcoal rounded-lg text-center min-w-[76px]">
            <span className="block text-lg font-bold font-mono text-white leading-tight">
              {matchResult.totalRequired}
            </span>
            <span className="text-[10px] font-mono uppercase tracking-wider text-silver">
              Asked for
            </span>
          </div>

          <div className="px-3 py-2 bg-black border border-volt/40 rounded-lg text-center min-w-[76px]">
            <span className="block text-lg font-bold font-mono text-volt leading-tight">
              {matchResult.verifiedCount}
            </span>
            <span className="text-[10px] font-mono uppercase tracking-wider text-silver">
              Verified
            </span>
          </div>

          <div className="px-3 py-2 bg-black border border-danger/40 rounded-lg text-center min-w-[76px]">
            <span className="block text-lg font-bold font-mono text-danger leading-tight">
              {matchResult.gapCount}
            </span>
            <span className="text-[10px] font-mono uppercase tracking-wider text-silver">
              To show
            </span>
          </div>
        </div>
      </div>

      {/* ── Subsection 1: Skills Required For Target Role ── */}
      <div className="py-6 border-b border-charcoal space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h3 className="text-sm font-bold font-mono uppercase tracking-wider text-white flex items-center gap-2">
            <Layers className="w-4 h-4 text-volt" />
            <span>Role Skills Status ({matchResult.roleTitle})</span>
          </h3>
          <span className="text-xs text-silver font-mono">
            Includes required and nice-to-have skills
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Verified Skills */}
          <div className="bg-black/80 rounded-lg border border-charcoal p-4 space-y-2.5">
            <div className="flex items-center justify-between text-xs font-mono">
              <span className="text-volt font-bold uppercase tracking-wider flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-volt" /> Shown in your resume ({matchResult.verifiedCount})
              </span>
              <span className="text-silver/60">In a work or project line</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {matchResult.verifiedSkills.map((skill) => (
                <span
                  key={skill}
                  className="px-2.5 py-1 rounded bg-[#141414] border border-volt/30 text-volt text-xs font-mono inline-flex items-center gap-1"
                >
                  <CheckCircle2 className="w-3 h-3 text-volt" />
                  <span>{skill}</span>
                </span>
              ))}
              {matchResult.verifiedSkills.length === 0 && (
                <p className="text-xs text-silver/60 italic py-1">
                  No verified skills detected for this role requirements list.
                </p>
              )}
            </div>
          </div>

          {/* Missing / Gap Skills */}
          <div className="bg-black/80 rounded-lg border border-charcoal p-4 space-y-2.5">
            <div className="flex items-center justify-between text-xs font-mono">
              <span className="text-danger font-bold uppercase tracking-wider flex items-center gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 text-danger" /> Not shown yet ({matchResult.gapCount})
              </span>
              <span className="text-silver/60">No work or project line</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {matchResult.gapSkills.map((skill) => (
                <span
                  key={skill}
                  className="px-2.5 py-1 rounded bg-[#141414] border border-danger/40 text-danger text-xs font-mono inline-flex items-center gap-1"
                >
                  <AlertCircle className="w-3 h-3 text-danger" />
                  <span>{skill}</span>
                </span>
              ))}
              {matchResult.gapSkills.length === 0 && (
                <p className="text-xs text-success-text font-mono py-1 flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5 text-success-text shrink-0" aria-hidden="true" />
                  <span>All identified role skills have verified resume evidence.</span>
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ── Subsection 2: Recommended Project Briefs to Close Skill Holes ── */}
      <div className="pt-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <p className="text-[13px] font-medium text-sky mb-1.5">Pick any one</p>
            <h3 className="text-[22px] text-white">
              {matchResult.gapCount > 0
                ? `${matchResult.recommendations.length} projects that would close these gaps`
                : `${matchResult.recommendations.length} projects that would add more proof`}
            </h3>
            <p className="text-[14px] text-silver mt-1 max-w-2xl">
              Each one is a complete project on its own. Choose the stack that fits what you already know.
            </p>
          </div>
          {linkToBriefs && (
            <Link
              to="/tools/build-briefs"
              className="text-[14px] font-medium text-sky hover:underline inline-flex items-center gap-1 shrink-0"
            >
              <span>See all {PLATFORM_DATA_META.catalogCounts.buildBriefs} briefs</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {matchResult.recommendations.map((rec, recIdx) => {
            const { brief, matchedGapSkills, reinforcedSkills, hoursRange, interviewProofPoint, pathLabel, pathFocus, coverageRatio } = rec;
            const dc = domainColor(brief.domain);
            const diffClass = DIFFICULTY_BADGE[brief.difficulty] ?? DIFFICULTY_BADGE.intermediate;
            const optionTitle = pathLabel || `Option ${recIdx + 1} · ${brief.domain} Track`;
            const percentCovered = coverageRatio !== undefined ? Math.round(coverageRatio * 100) : null;

            return (
              <div
                key={brief.id}
                className="shiny-edge-card bg-black border border-charcoal rounded-lg p-5 flex flex-col justify-between space-y-4 hover:border-sky/50 transition-colors"
              >
                <div className="space-y-3">
                  {/* Track / Option Header Badge */}
                  <div className="flex items-center justify-between gap-2 border-b border-charcoal/80 pb-2.5">
                    <span className="px-2 py-1 rounded-md bg-sky/10 border border-sky/30 text-sky text-[12.5px] font-semibold inline-flex items-center gap-1.5">
                      <Layers className="w-3 h-3 text-volt shrink-0" />
                      <span>{optionTitle}</span>
                    </span>
                    {percentCovered !== null && percentCovered > 0 && (
                      <span className="text-[12px] px-2 py-0.5 rounded-md bg-volt/10 text-volt border border-volt/30 font-semibold shrink-0">
                        Closes {percentCovered}% of gaps
                      </span>
                    )}
                  </div>

                  {/* Top Badges */}
                  <div className="flex items-center justify-between gap-2 flex-wrap text-[11px] font-mono">
                    <span className={`px-2 py-0.5 rounded border ${dc.border} ${dc.text} ${dc.bg} font-semibold uppercase tracking-wider`}>
                      {brief.domain}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className={`px-2 py-0.5 rounded border uppercase font-bold text-[10px] ${diffClass}`}>
                        {brief.difficulty}
                      </span>
                      <span className="text-silver/80 flex items-center gap-1">
                        <Clock className="w-3 h-3 text-silver" />
                        <span>{hoursRange.label}</span>
                      </span>
                    </div>
                  </div>

                  {/* Title & Problem */}
                  <div>
                    <h4 className="text-base font-bold text-white hover:text-volt transition-colors leading-snug">
                      {brief.title}
                    </h4>
                    {pathFocus && (
                      <p className="text-[11px] font-mono text-silver/90 mt-1 italic">
                        {pathFocus}
                      </p>
                    )}
                    <p className="text-xs text-silver/80 mt-1.5 line-clamp-2 leading-relaxed">
                      {brief.problemStatement}
                    </p>
                  </div>

                  {/* Targeted Gaps Filled (Pills) */}
                  {matchedGapSkills.length > 0 && (
                    <div className="p-2.5 rounded bg-near-black border border-volt/30 space-y-1.5">
                      <div className="flex items-center justify-between text-[10px] font-mono font-bold uppercase tracking-wider">
                        <span className="text-volt flex items-center gap-1">
                          <Check className="w-3 h-3 text-volt" />
                          <span>Closes these gaps:</span>
                        </span>
                        <span className="text-silver/70">
                          {matchedGapSkills.length} of {matchResult.gapCount || matchedGapSkills.length} skills
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {matchedGapSkills.map((gap) => (
                          <span
                            key={gap}
                            className="px-2 py-0.5 rounded bg-black border border-volt/50 text-white text-[11px] font-mono font-semibold"
                          >
                            +{gap}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Reinforced Candidate Skills */}
                  {reinforcedSkills && reinforcedSkills.length > 0 && (
                    <div className="px-2.5 py-1.5 rounded bg-black border border-charcoal/80 text-[11px] font-mono flex items-center gap-1.5 text-silver/80">
                      <CheckCircle2 className="w-3 h-3 text-volt shrink-0" />
                      <span className="text-[12.5px] font-semibold text-sky">Builds on what you have:</span>
                      <span className="text-white truncate">{reinforcedSkills.slice(0, 3).join(', ')}</span>
                    </div>
                  )}

                  {/* Tech Stack Pills */}
                  {brief.techStack && brief.techStack.length > 0 && (
                    <div className="text-[11px] font-mono text-silver/70 flex items-center gap-1.5 flex-wrap">
                      <span className="text-[10px] uppercase tracking-wider text-silver/50 font-bold">Stack:</span>
                      <span className="text-silver/90">{brief.techStack.slice(0, 4).join(' · ')}</span>
                    </div>
                  )}

                  {/* Interview Talking Point */}
                  <div className="p-2.5 rounded bg-near-black/60 border border-charcoal text-xs space-y-1">
                    <p className="text-[10px] font-mono font-bold uppercase tracking-wider text-silver flex items-center gap-1">
                      <TrendingUp className="w-3 h-3 text-volt" />
                      <span>What to show in an interview:</span>
                    </p>
                    <p className="text-silver/90 italic text-[11px] leading-relaxed line-clamp-2">
                      "{interviewProofPoint}"
                    </p>
                  </div>
                </div>

                {/* Card Actions */}
                <div className="pt-2 border-t border-charcoal/60 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setActiveModalBrief(brief)}
                    className="px-3 py-1.5 rounded bg-[#141414] hover:bg-near-black border border-charcoal hover:border-silver text-xs font-mono font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <Eye className="w-3.5 h-3.5 text-volt" />
                    <span>Preview the design</span>
                  </button>

                  {linkToBriefs && (
                    <Link
                      to={`/tools/build-briefs?query=${encodeURIComponent(brief.title)}`}
                      className="px-3 py-1.5 rounded bg-black !text-white border border-white/25 shadow-[0_10px_30px_-14px_rgba(0,0,0,0.95)] hover:border-white/50 hover:bg-hover-gray text-xs font-mono font-bold uppercase tracking-wider inline-flex items-center gap-1.5 transition-colors"
                    >
                      <span>Choose this one</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Bottom Candidate Guidance Callout */}
        <div className="p-3.5 rounded-lg bg-black border border-volt/30 flex items-start sm:items-center gap-3 text-xs font-mono">
          <CheckCircle2 className="w-4 h-4 text-volt shrink-0 mt-0.5 sm:mt-0" />
          <div className="text-silver leading-relaxed">
            <span className="text-volt font-bold uppercase tracking-wider">Candidate Tip: </span>
            You only need to complete <span className="text-white font-semibold">one of these project paths</span> to demonstrate practical proof for technical screenings. Choose the architecture and language you are most enthusiastic about.
          </div>
        </div>
      </div>

      {/* ── Modal Preview ── */}
      {activeModalBrief && (
        <BriefDetailModal
          brief={activeModalBrief}
          onClose={() => setActiveModalBrief(null)}
          isSaved={plan.isInPlan(activeModalBrief.id)}
          onToggleSave={handleToggleSave}
        />
      )}
    </section>
  );
}
