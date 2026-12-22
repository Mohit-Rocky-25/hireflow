// ============================================================
// Pathways Architecture — Route 2: Program Detail Page
// Wireframe C13 Screen 2. Zero component arithmetic (Constitution E6).
// ============================================================

import { CAMPUS_FACTS_NOTE, CAMPUS_FACTS_VERIFIED, STATUTORY_RULES_NOTE, STATUTORY_RULES_VERIFIED } from '../dataStatus';
import { UnverifiedBanner } from '../components/UnverifiedBanner';
import React, { useState, useMemo } from 'react';
import { PublicNavbar } from '../../components/common/PublicNavbar';
import { useParams, Link } from 'react-router-dom';
import { PATHWAYS_PROGRAMS } from '../facts/programs.generated';
import { evaluateEligibility } from '../engine/eligibility';
import { usePathwaysProfileStore } from '../profile/profileStore';
import { EvidenceChip } from '../components/EvidenceChip';
import { NonAffiliationFooter } from '../components/NonAffiliationFooter';
import { FeedbackModal } from '../components/FeedbackModal';
import { formatRupees } from '../utils/money';

export const ProgramDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { profile } = usePathwaysProfileStore();
  const [feedbackOpen, setFeedbackOpen] = useState(false);

  const program = useMemo(() => {
    return PATHWAYS_PROGRAMS.find((p) => p.id === id);
  }, [id]);

  const evaluation = useMemo(() => {
    if (!program) return null;
    return evaluateEligibility(profile, program);
  }, [program, profile]);

  if (!program || !evaluation) {
    return (
      <div className="min-h-screen pt-[76px] md:pt-[88px] bg-black text-foreground flex flex-col justify-between font-sans">
        <PublicNavbar />
        <main className="max-w-4xl mx-auto w-full p-6 text-center py-20 space-y-4">
          <h1 className="text-2xl font-bold text-white">Program Not Found</h1>
          <p className="text-silver text-sm">
            We could not find a campus program with ID &quot;{id}&quot;.
          </p>
          <Link
            to="/tools/pathways"
            className="inline-block px-4 py-2 rounded-lg bg-hover-gray hover:bg-charcoal text-volt text-xs font-mono"
          >
            Return to Eligibility Radar
          </Link>
        </main>
        <NonAffiliationFooter />
      </div>
    );
  }

  const statusBadges: Record<string, { label: string; className: string }> = {
    meets: { label: 'Meets Recorded Criteria', className: 'bg-success-bg/80 border-success-text/50 text-success-text' },
    check: { label: 'Check These Details', className: 'bg-warning-bg/80 border-warning-text/50 text-warning-text' },
    fails: { label: 'Does Not Meet a Criterion', className: 'bg-danger-bg/80 border-danger-text/50 text-danger-text' },
    unknown: { label: 'No Criteria Recorded', className: 'bg-hover-gray border-border-strong text-foreground' }
  };

  const currentBadge = statusBadges[evaluation.status] || statusBadges.unknown;
  const officialEvidence = program.evidence['officialName'] || Object.values(program.evidence)[0];

  return (
    <div className="min-h-screen pt-[76px] md:pt-[88px] bg-black text-foreground flex flex-col justify-between font-sans">
      <PublicNavbar />
      <main className="max-w-4xl mx-auto w-full p-4 sm:p-6 space-y-6">
        {!CAMPUS_FACTS_VERIFIED && <UnverifiedBanner note={CAMPUS_FACTS_NOTE} />}
        {/* Navigation & Actions */}
        <div className="flex items-center justify-between border-b border-charcoal pb-4">
          <Link
            to="/tools/pathways"
            className="max-md:hidden text-xs font-mono text-silver hover:text-white transition-colors"
          >
            Back to Radar
          </Link>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setFeedbackOpen(true)}
              className="text-xs font-mono text-silver hover:text-warning-text border border-charcoal hover:border-warning-text/40 px-3 py-1.5 rounded transition-colors"
            >
              Report an Error
            </button>
            {CAMPUS_FACTS_VERIFIED && <a
              href={program.facts.programPageUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs font-mono !text-white hover:underline flex items-center gap-1 border border-white/25 px-3 py-1.5 rounded bg-black font-bold"
            >
              Official Portal
            </a>}
          </div>
        </div>

        {/* Hero Header */}
        <div className="bg-near-black/60 border border-charcoal rounded-xl p-5 sm:p-6 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="max-md:!hidden text-xs font-mono px-2 py-0.5 rounded bg-hover-gray text-foreground">
              {program.id}
            </span>
            <span className={`text-xs font-mono px-2.5 py-0.5 rounded border ${currentBadge.className}`}>
              {currentBadge.label}
            </span>
            {officialEvidence && <EvidenceChip evidence={officialEvidence} />}
          </div>

          <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
            {program.facts.officialName}
          </h1>
          <p className="text-sm text-silver">
            {program.facts.programName} | Verified as of {program.lastChecked}
          </p>
        </div>

        {/* Published Criteria Section */}
        <section className="bg-near-black/40 border border-charcoal rounded-xl p-5 space-y-4">
          <h2 className="text-sm font-mono uppercase tracking-wider text-silver font-semibold">
            Eligibility Criteria
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="p-3 bg-black/60 rounded-lg border border-charcoal/80 space-y-1">
              <div className="text-silver">CGPA Cutoff</div>
              <div className="text-white font-medium text-sm">
                {program.facts.eligibility.cgpaMin !== undefined
                  ? `${program.facts.eligibility.cgpaMin} / ${program.facts.eligibility.cgpaScale || 10}`
                  : 'Not published'}
              </div>
              {program.evidence['eligibility.cgpaMin'] && (
                <EvidenceChip evidence={program.evidence['eligibility.cgpaMin']} />
              )}
            </div>

            <div className="p-3 bg-black/60 rounded-lg border border-charcoal/80 space-y-1">
              <div className="text-silver">Class X / 10th Minimum</div>
              <div className="text-white font-medium text-sm">
                {program.facts.eligibility.percent10Min !== undefined
                  ? `${program.facts.eligibility.percent10Min}%`
                  : 'Not published'}
              </div>
              {program.evidence['eligibility.percent10Min'] && (
                <EvidenceChip evidence={program.evidence['eligibility.percent10Min']} />
              )}
            </div>

            <div className="p-3 bg-black/60 rounded-lg border border-charcoal/80 space-y-1">
              <div className="text-silver">Class XII / 12th Minimum</div>
              <div className="text-white font-medium text-sm">
                {program.facts.eligibility.percent12Min !== undefined
                  ? `${program.facts.eligibility.percent12Min}%`
                  : 'Not published'}
              </div>
              {program.evidence['eligibility.percent12Min'] && (
                <EvidenceChip evidence={program.evidence['eligibility.percent12Min']} />
              )}
            </div>

            <div className="p-3 bg-black/60 rounded-lg border border-charcoal/80 space-y-1">
              <div className="text-silver">Active Backlogs Allowed</div>
              <div className="text-white font-medium text-sm">
                {program.facts.eligibility.maxActiveBacklogs !== undefined
                  ? `${program.facts.eligibility.maxActiveBacklogs} backlog(s)`
                  : 'Not published'}
              </div>
              {program.evidence['eligibility.maxActiveBacklogs'] && (
                <EvidenceChip evidence={program.evidence['eligibility.maxActiveBacklogs']} />
              )}
            </div>

            <div className="p-3 bg-black/60 rounded-lg border border-charcoal/80 space-y-1">
              <div className="text-silver">Academic Gap Limit</div>
              <div className="text-white font-medium text-sm">
                {program.facts.eligibility.maxGapMonths !== undefined
                  ? `${program.facts.eligibility.maxGapMonths} months maximum`
                  : 'Not published'}
              </div>
              {program.evidence['eligibility.maxGapMonths'] && (
                <EvidenceChip evidence={program.evidence['eligibility.maxGapMonths']} />
              )}
            </div>

            <div className="p-3 bg-black/60 rounded-lg border border-charcoal/80 space-y-1">
              <div className="text-silver">Service Bond Terms</div>
              <div className="text-white font-medium text-sm">
                {program.facts.bondMonths !== undefined && program.facts.bondAmount !== undefined
                  ? `${formatRupees(program.facts.bondAmount)} for ${program.facts.bondMonths} months`
                  : program.facts.bondMonths === 0
                  ? 'No bond'
                  : 'Not published'}
              </div>
              {program.evidence['bondMonths'] && (
                <EvidenceChip evidence={program.evidence['bondMonths']} />
              )}
            </div>
          </div>

          <div className="p-3 bg-black/60 rounded-lg border border-charcoal/80 space-y-1 text-xs">
            <div className="text-silver">Eligible Branches</div>
            <div className="text-foreground">
              {program.facts.eligibility.branches && program.facts.eligibility.branches.length > 0
                ? program.facts.eligibility.branches.join(', ')
                : 'All engineering branches'}
            </div>
          </div>

          <div className="p-3 bg-black/60 rounded-lg border border-charcoal/80 space-y-1 text-xs">
            <div className="text-silver">Eligible Degrees</div>
            <div className="text-foreground">
              {program.facts.eligibility.degrees && program.facts.eligibility.degrees.length > 0
                ? program.facts.eligibility.degrees.join(', ')
                : 'B.Tech / B.E. / MCA'}
            </div>
          </div>
        </section>

        {/* Selection Stages Section */}
        <section className="bg-near-black/40 border border-charcoal rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-mono uppercase tracking-wider text-silver font-semibold">
              Selection Stages
            </h2>
            <span className="text-[11px] font-mono text-silver">{CAMPUS_FACTS_VERIFIED ? 'Official process' : 'Not yet verified'}</span>
          </div>

          {program.facts.stages && program.facts.stages.length > 0 ? (
            <div className="space-y-2">
              {program.facts.stages.map((stage, idx) => (
                <div
                  key={idx}
                  className="flex items-center gap-3 p-3 bg-black/60 rounded-lg border border-charcoal/80"
                >
                  <div className="w-6 h-6 rounded-full bg-hover-gray text-foreground flex items-center justify-center font-mono text-xs">
                    {idx + 1}
                  </div>
                  <div className="flex-1">
                    <div className="text-white text-xs font-medium">{stage.name}</div>
                    {(stage.platform || stage.duration) && (
                      <div className="text-[11px] text-silver">
                        {stage.platform ? `Platform: ${stage.platform}` : ''}
                        {stage.platform && stage.duration ? ' | ' : ''}
                        {stage.duration ? `Duration: ${stage.duration}` : ''}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-silver italic">
              No selection stages are recorded for this program.
            </p>
          )}

          <div className="p-3 bg-black/40 rounded border border-charcoal text-[11px] text-silver">
            Note: Selection stage timelines and topics reflect standard campus drive patterns and are subject to change per institute drive.
          </div>
        </section>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row items-center gap-3 pt-2">
          <Link
            to={`/tools/pathways/plan?target=${program.id}`}
            className="w-full sm:w-1/2 py-3 px-4 rounded-lg bg-success-text/20 hover:bg-success-text/30 border border-success-text/50 text-success-text text-xs font-mono text-center font-medium transition-colors"
          >
            Create Action Plan for {program.facts.officialName}
          </Link>
          <Link
            to={`/tools/pathways/offers?program=${program.id}`}
            className="w-full sm:w-1/2 py-3 px-4 rounded-lg bg-near-black hover:bg-hover-gray border border-border-default text-white text-xs font-mono text-center font-medium transition-colors"
          >
            Evaluate an Offer from This Program
          </Link>
        </div>
      </main>

      {feedbackOpen && (
        <FeedbackModal
          isOpen={feedbackOpen}
          subjectId={program.id}
          onClose={() => setFeedbackOpen(false)}
        />
      )}

      <NonAffiliationFooter />
    </div>
  );
};
