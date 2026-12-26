import React from 'react';
import { Link } from 'react-router-dom';
import { Check } from 'lucide-react';
import type { FresherProgram } from '../../../careers-core';
import type { Company } from '../talentLensData';
import { ProgramEligibilityBadge } from './ProgramEligibilityBadge';
import { officialCheckFor } from '../../../careers-core/derive/shownPrograms';
import { EvaluateHereButton } from './EvaluateHereButton';
import { CompanyLogo } from '../../../components/common/CompanyLogo';

export interface FresherProgramCardProps {
  prog: FresherProgram;
  company: Company;
  isSelected: boolean;
  candidateFacts: any;
  resumeText: string;
  activeResume: any;
  analyzing: boolean;
  onSelect: () => void;
  onRunAnalysis: () => void;
}

export function FresherProgramCard({
  prog,
  company,
  isSelected,
  candidateFacts,
  resumeText,
  activeResume,
  analyzing,
  onSelect,
  onRunAnalysis,
}: FresherProgramCardProps) {
  // Pay and rules are here only when the employer's own page states them.
  const { fixedMinLPA, fixedMaxLPA } = prog.compensation;
  const { minCgpa, backlogPolicy, gapYearPolicy, graduationYears } = prog.eligibility;
  const check = officialCheckFor(prog.id);
  const officialUrl = check?.url ?? prog.provenance?.sources?.[0]?.url;
  const facts: Array<[string, string]> = [];
  if (fixedMinLPA) facts.push(['Pay', `₹${fixedMinLPA}${fixedMaxLPA && fixedMaxLPA !== fixedMinLPA ? ` to ₹${fixedMaxLPA}` : ''} LPA`]);
  if (minCgpa) facts.push(['Cut-offs', [`${minCgpa} CGPA or equivalent`, backlogPolicy, gapYearPolicy].filter(Boolean).join(', ')]);
  if (graduationYears.length) facts.push(['Batches', graduationYears.join(', ')]);

  return (
    <div className="flex flex-col">
      <div
        onClick={onSelect}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onSelect();
          }
        }}
        className={`shiny-edge-card group w-full p-5 rounded-lg border transition-all duration-200 flex flex-col justify-between gap-3.5 cursor-pointer select-none text-left ${
          isSelected
            ? 'bg-near-black border-volt shadow-level-5 shiny-edge-highlight'
            : 'bg-near-black border-charcoal hover:border-volt/60'
        }`}
      >
        <div className="flex items-start justify-between gap-3.5">
          <div className="space-y-1.5 flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <CompanyLogo company={company} size="xs" showBorder={false} interactive={false} />
              <h3 className="text-lg sm:text-xl font-bold text-white tracking-tight leading-snug group-hover:text-volt transition-colors">
                {prog.programName}
              </h3>
              {minCgpa !== null && <ProgramEligibilityBadge programId={prog.id} facts={candidateFacts} />}
            </div>
            <div className="text-sm font-semibold text-foreground">
              {prog.roleTitle}
            </div>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSelect();
            }}
            className={`shrink-0 px-4 py-2 rounded text-xs font-bold uppercase tracking-wider transition-colors flex items-center gap-1.5 cursor-pointer ${
              isSelected
                ? 'bg-black !text-white border border-white/25 shadow-level-4'
                : 'bg-black border border-charcoal text-white hover:border-white/50 hover:!text-white'
            }`}
          >
            {isSelected ? (
              <>
                <Check className="w-3.5 h-3.5 text-volt shrink-0" aria-hidden="true" />
                <span>Selected</span>
              </>
            ) : (
              <span>Select Role</span>
            )}
          </button>
        </div>

        {facts.length > 0 && (
          <dl className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-sm py-1">
            {facts.map(([label, value]) => (
              <div key={label} className="p-3 rounded-lg bg-black border border-charcoal">
                <dt className="text-xs text-silver mb-1">{label}</dt>
                <dd className="font-semibold text-white">{value}</dd>
              </div>
            ))}
          </dl>
        )}

        {/* What the employer's own page confirms */}
        <div className="pt-2.5 border-t border-charcoal text-xs text-silver space-y-1" data-testid="official-check">
          {check ? (
            <>
              {check.closed && <p className="text-pale-yellow font-semibold">{check.closed}</p>}
              <p>
                <span className="font-semibold text-white">Confirmed on {company.name}&rsquo;s page:</span> {check.confirms}.
              </p>
              {check.notStated && <p>The page does not state {check.notStated}, so HireFlow does not show them.</p>}
            </>
          ) : (
            <p>HireFlow could not confirm this program&rsquo;s pay, cut-offs or rounds on {company.name}&rsquo;s own pages, so none are shown.</p>
          )}
          {officialUrl && (
            <a
              href={officialUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="inline-block font-semibold text-sky hover:underline"
            >
              {check ? `Open the official page (read ${check.checkedOn})` : `Open ${company.name}'s careers page`}
            </a>
          )}
        </div>

        {/* Competency tags & Actions */}
        <div className="flex items-center justify-between gap-3 flex-wrap pt-2.5 border-t border-charcoal">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-bold text-silver uppercase tracking-wider">
              Skills:
            </span>
            {Object.keys(prog.competencyProfile).map((c) => (
              <span
                key={c}
                className="text-xs font-semibold px-2.5 py-0.5 rounded bg-black text-foreground border border-charcoal uppercase tracking-wide"
              >
                {c}
              </span>
            ))}
          </div>

          <EvaluateHereButton onEvaluate={onRunAnalysis} analyzing={analyzing} disabled={!resumeText.trim()} />
        </div>
      </div>

      {/* Mobile-Only Action Panel */}
      {isSelected && (
        <div className="lg:hidden mt-2.5 mb-3 bg-black border border-charcoal rounded-lg p-4 shadow-level-2">
          <div className="flex items-center gap-2.5 mb-3">
            <span className="font-mono text-[11px] font-bold text-volt bg-near-black px-2 py-1 rounded border border-charcoal shrink-0">
              Campus Program
            </span>
            <div>
              <div className="text-sm font-bold text-white uppercase tracking-tight">
                {company.name} — {prog.programName}
              </div>
              <div className="text-xs text-silver font-mono">
                {Object.keys(prog.competencyProfile).length} competencies ready for calibration
              </div>
            </div>
          </div>

          {!resumeText.trim() ? (
            <div className="p-3 bg-near-black border border-charcoal rounded mb-3 text-xs space-y-2">
              <div className="font-semibold text-pale-yellow flex items-center gap-1.5 uppercase tracking-[1px] font-mono">
                <span className="text-volt font-bold">[!]</span> Resume needed for calibration
              </div>
              <Link to="/demo?step=1" className="inline-flex w-full items-center justify-center gap-1.5 py-2 px-3 rounded bg-black !text-white border border-white/25 font-bold text-xs uppercase tracking-wider hover:border-white/50 hover:bg-hover-gray transition-colors">
                <span className="!text-white font-black">Add your resume (Step 1)</span>
              </Link>
            </div>
          ) : (
            <div className="p-2.5 bg-near-black border border-charcoal rounded mb-3 flex items-center justify-between text-xs text-volt font-bold uppercase tracking-[1px] font-mono">
              <div className="flex items-center gap-2">
                <Check className="w-3.5 h-3.5 text-volt shrink-0" aria-hidden="true" />
                <span>
                  {activeResume?.ledger?.rawText === resumeText
                    ? `Profile: ${activeResume.label}`
                    : 'Resume ready'}{' '}
                  ({resumeText.split(/\s+/).filter(Boolean).length} words)
                </span>
              </div>
              {activeResume?.ledger?.rawText === resumeText && (
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-black text-volt border border-volt/60 font-mono">
                  Synced
                </span>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={onRunAnalysis}
            disabled={analyzing || !resumeText.trim()}
            className="group w-full bg-black !text-white border border-white/25 shadow-[0_10px_30px_-14px_rgba(0,0,0,0.95)] hover:border-white/50 py-2.5 px-4 rounded font-bold text-xs uppercase tracking-[1.4px] hover:bg-hover-gray transition-colors flex items-center justify-center gap-2 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
          >
            {analyzing ? (
              <>
                <span className="inline-block w-3.5 h-3.5 border-2 border-black group-hover:border-white border-t-transparent rounded-full animate-spin" />
                <span className="!text-white font-black">Working it out...</span>
              </>
            ) : (
              <span className="!text-white font-black">Analyse My Fit</span>
            )}
          </button>
        </div>
      )}
    </div>
  );
}
