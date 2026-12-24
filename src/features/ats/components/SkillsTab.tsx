// ============================================================
// ATS Resume Roaster — Skills Tab Component (Stage 4)
// Grounded skills inventory, filters, proficiency dots, verified quotes
// ============================================================

import { TAG_LABEL } from '../v6/labels';
import type { ScoredTag } from '../v6/types';
import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  Layers,
  ChevronDown,
  ChevronUp,
  GraduationCap,
} from 'lucide-react';
import type { SkillResult } from '../engine/types';
import type { ClaimSupportStatus } from '../engine/citationModel';
import { claimSupportLabel, findMatchingCitation, formatMetaToken, noEvidenceText, skillStatusKey, SKILL_STATUS_TEXT, type ClaimTone, type SkillStatusKey } from './skillStatus';

export { findMatchingCitation };

const CLAIM_CLASS: Record<ClaimTone, string> = {
  good: 'bg-volt/10 text-volt border border-volt/40',
  warn: 'bg-pale-yellow/10 text-pale-yellow border border-pale-yellow/40',
  quiet: 'bg-charcoal text-silver border border-charcoal-deep',
  bad: 'bg-danger/15 text-danger border border-danger/50',
};

function getClaimSupportBadge(status: ClaimSupportStatus): { label: string; className: string } {
  const c = claimSupportLabel(status);
  return { label: c.label, className: CLAIM_CLASS[c.tone] };
}

const BADGE = 'inline-flex items-center gap-1.5 text-[11px] font-semibold px-2 py-0.5 rounded bg-black uppercase tracking-[1px]';
const STATUS_STYLE: Record<SkillStatusKey, { cls: string; icon?: React.ReactNode }> = {
  satisfied: { cls: 'text-volt border border-volt/60', icon: <CheckCircle2 className="w-3.5 h-3.5 text-volt stroke-[1.5px]" /> },
  partial: { cls: 'text-pale-yellow border border-pale-yellow/60', icon: <HelpCircle className="w-3.5 h-3.5 text-pale-yellow stroke-[1.5px]" /> },
  non_equivalent: { cls: 'text-silver border border-charcoal' },
  contradicted: { cls: 'text-danger border border-danger/60', icon: <AlertCircle className="w-3.5 h-3.5 text-danger stroke-[1.5px]" /> },
  ambiguous: { cls: 'text-pale-yellow border border-pale-yellow/60', icon: <HelpCircle className="w-3.5 h-3.5 text-pale-yellow stroke-[1.5px]" /> },
  not_demonstrated: { cls: 'text-danger border border-danger/60', icon: <AlertCircle className="w-3.5 h-3.5 text-danger stroke-[1.5px]" /> },
  proven: { cls: 'text-volt border border-volt/60', icon: <CheckCircle2 className="w-3.5 h-3.5 text-volt stroke-[1.5px]" /> },
  strongly_supported: { cls: 'text-volt border border-volt/60', icon: <CheckCircle2 className="w-3.5 h-3.5 text-volt stroke-[1.5px]" /> },
  partially_supported: { cls: 'text-white border border-charcoal', icon: <CheckCircle2 className="w-3.5 h-3.5 text-white stroke-[1.5px]" /> },
  claimed_only: { cls: 'text-pale-yellow border border-pale-yellow/60', icon: <HelpCircle className="w-3.5 h-3.5 text-pale-yellow stroke-[1.5px]" /> },
  inferred: { cls: 'text-white border border-charcoal', icon: <Layers className="w-3.5 h-3.5 text-silver stroke-[1.5px]" /> },
  related: { cls: 'text-silver border border-charcoal' },
  missing: { cls: 'text-danger border border-danger/60', icon: <AlertCircle className="w-3.5 h-3.5 text-danger stroke-[1.5px]" /> },
};

function StatusBadge({ skill }: { skill: SkillResult }) {
  const key = skillStatusKey(skill);
  const st = STATUS_STYLE[key];
  return (
    <span className={`${BADGE} ${st.cls}`}>
      {st.icon} {SKILL_STATUS_TEXT[key]}
    </span>
  );
}

interface Props {
  skills: SkillResult[];
  inferredRecommendations?: Array<{
    skillId: string;
    canonical: string;
    sourceRole: string;
    reason: string;
  }>;
  /** V6 tag for a skill row. When given, the importance column and filter use the job post's own groups. */
  tagOf?: (skillId: string) => ScoredTag | undefined;
}

type FilterType = 'all' | 'missing' | 'must' | 'weak';

export const SkillsTab: React.FC<Props> = ({ skills, inferredRecommendations, tagOf }) => {
  const isRequired = (s: SkillResult) => (tagOf ? tagOf(s.skillId) === 'required' : s.required === 'must');
  const importanceLabel = (s: SkillResult) => {
    if (!tagOf) return s.required === 'must' ? 'Must-Have' : 'Nice-to-Have';
    const t = tagOf(s.skillId);
    return t ? TAG_LABEL[t] : 'Not scored';
  };
  const [filter, setFilter] = useState<FilterType>('all');
  const [expandedSkillId, setExpandedSkillId] = useState<string | null>(null);

  const missingCount = skills.filter(s => s.status === 'missing').length;
  const verifiedCount = skills.filter(s => s.status === 'verified').length;
  const weakCount = skills.filter(s => s.status === 'weak').length;

  const filteredSkills = skills.filter(s => {
    if (filter === 'missing') return s.status === 'missing';
    if (filter === 'must') return isRequired(s);
    if (filter === 'weak') return s.status === 'weak';
    return true;
  });

  const toggleExpand = (skillId: string) => {
    setExpandedSkillId(prev => (prev === skillId ? null : skillId));
  };

  const renderProficiencyDots = (proficiency: number) => {
    return (
      <div className="flex items-center gap-1">
        {[1, 2, 3, 4, 5].map(dot => (
          <div
            key={dot}
            className={`w-2 h-2 rounded-full ${
              dot <= proficiency
                ? proficiency >= 4
                  ? 'bg-volt'
                  : proficiency >= 2
                  ? 'bg-pale-yellow'
                  : 'bg-silver'
                : 'bg-charcoal-deep'
            }`}
          />
        ))}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* 1. Header & Summary Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-near-black rounded-lg p-5 border border-charcoal shadow-level-1">
          <div className="text-xs font-semibold text-silver uppercase tracking-[1.4px]">Requirements</div>
          <div className="text-2xl font-bold font-mono text-white mt-1">{skills.length}</div>
          <div className="text-[11px] text-silver mt-0.5">Total job skills</div>
        </div>

        <div className="bg-near-black rounded-lg p-5 border border-charcoal shadow-level-1">
          <div className="text-xs font-semibold text-volt uppercase tracking-[1.4px]">Evidence in Bullets</div>
          <div className="text-2xl font-bold font-mono text-volt mt-1">{verifiedCount}</div>
          <div className="text-[11px] text-silver mt-0.5">Verified in experience text</div>
        </div>

        <div className="bg-near-black rounded-lg p-5 border border-charcoal shadow-level-1">
          <div className="text-xs font-semibold text-pale-yellow uppercase tracking-[1.4px]">Skills List Only</div>
          <div className="text-2xl font-bold font-mono text-pale-yellow mt-1">{weakCount}</div>
          <div className="text-[11px] text-silver mt-0.5">Mentioned without context</div>
        </div>

        <div className="bg-near-black rounded-lg p-5 border border-charcoal shadow-level-1">
          <div className="text-xs font-semibold text-danger uppercase tracking-[1.4px]">Missing Skills</div>
          <div className="text-2xl font-bold font-mono text-danger mt-1">{missingCount}</div>
          <div className="text-[11px] text-silver mt-0.5">Not detected in resume</div>
        </div>
      </div>

      {/* 2. Filter Chips */}
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            { id: 'all', label: `All Skills (${skills.length})` },
            { id: 'must', label: `${tagOf ? 'Required' : 'Must-Have'} Only (${skills.filter(isRequired).length})` },
            { id: 'missing', label: `Missing (${missingCount})` },
            { id: 'weak', label: `Weak Evidence (${weakCount})` },
          ] as const
        ).map(chip => (
          <button
            key={chip.id}
            type="button"
            onClick={() => setFilter(chip.id)}
            className={`px-3 py-1.5 rounded text-xs font-semibold uppercase tracking-[1.2px] transition-all cursor-pointer ${
              filter === chip.id
                ? 'bg-near-black !text-white border border-white/25 shadow-level-4 font-bold'
                : 'bg-black text-silver hover:text-white hover:bg-hover-gray border border-charcoal'
            }`}
          >
            {chip.label}
          </button>
        ))}
      </div>

      {/* 3. Skills Table Panel */}
      <div className="bg-near-black rounded-lg border border-charcoal shadow-level-1 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[650px]">
            <thead>
              <tr className="border-b border-charcoal bg-black text-xs font-semibold text-silver uppercase tracking-[1.4px]">
                <th className="py-3.5 px-6">Skill</th>
                <th className="py-3.5 px-4">Importance</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4">Proficiency</th>
                <th className="py-3.5 px-6">Verbatim Resume Evidence</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-charcoal/80 text-[14px]">
              {filteredSkills.map(skill => {
                const isExpanded = expandedSkillId === skill.skillId;
                const primaryEvidence = skill.evidence[0];
                return (
                  <tr key={skill.skillId} className="hover:bg-hover-gray/20 transition-colors">
                    {/* Skill Name & Category */}
                    <td className="py-4 px-6 font-bold text-white align-top">
                      <div>
                        {skill.canonical}
                        {skill.isSubstituteMatch && skill.satisfiedByCanonical && (
                          <span className="ml-1.5 text-xs font-normal text-volt">
                            (satisfied via {skill.satisfiedByCanonical})
                          </span>
                        )}
                      </div>
                      <span className="text-xs text-silver font-normal capitalize">
                        {skill.category.replace('_', ' ')}
                      </span>
                      {skill.matchResult?.explanation && (
                        <p className="text-[11px] text-silver font-normal mt-1 max-w-xs">
                          {skill.matchResult.explanation}
                        </p>
                      )}
                    </td>

                    {/* Importance */}
                    <td className="py-4 px-4 align-top">
                      <span
                        className={`inline-block px-2 py-0.5 rounded text-xs font-semibold uppercase tracking-[1px] ${
                          isRequired(skill)
                            ? 'bg-black text-volt border border-volt/60'
                            : 'bg-black text-silver border border-charcoal'
                        }`}
                      >
                        {importanceLabel(skill)}
                      </span>
                    </td>

                    {/* Status */}
                    <td className="py-4 px-4 align-top">
                      <StatusBadge skill={skill} />
                    </td>

                    {/* Proficiency Dots */}
                    <td className="py-4 px-4 align-top">
                      {renderProficiencyDots(skill.proficiency)}
                      <span className="text-[11px] text-silver font-mono block mt-1">
                        {skill.proficiency}/5
                      </span>
                    </td>

                    {/* Verbatim Evidence Quote */}
                    <td className="py-4 px-6 align-top">
                      {skill.evidence.length === 0 ? (
                        <div className="space-y-2">
                          {skill.claimSupport && (
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className={`text-[10px] px-1.5 py-0.5 rounded font-sans font-semibold uppercase tracking-wider ${getClaimSupportBadge(skill.claimSupport).className}`}
                              >
                                {getClaimSupportBadge(skill.claimSupport).label}
                              </span>
                              {skill.substituteSkillName && (
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-black text-silver border border-charcoal font-sans">
                                  Closest: {skill.substituteSkillName}
                                </span>
                              )}
                            </div>
                          )}
                          <span className="text-xs text-danger font-medium block">
                            {noEvidenceText(skill)}
                          </span>
                          <div className="flex flex-wrap gap-1.5 pt-0.5">
                            <Link
                              to={`/tools/credential-engine?q=${encodeURIComponent(skill.canonical)}`}
                              className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-[1px] px-2.5 py-1 rounded bg-black text-silver hover:text-white border border-charcoal hover:border-silver transition-colors"
                              title="Find industry certifications"
                            >
                              <GraduationCap className="w-3 h-3 stroke-[1.5px]" />
                              Certify
                            </Link>
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-2">
                          {(() => {
                            const primaryCitation = findMatchingCitation(
                              primaryEvidence,
                              skill.validatedCitations
                            );
                            const effectiveClaimSupport =
                              primaryCitation?.claimSupport ?? skill.claimSupport;
                            const claimBadge = effectiveClaimSupport
                              ? getClaimSupportBadge(effectiveClaimSupport)
                              : null;
                            const sourceLabel = formatMetaToken(
                              primaryCitation?.sourceType ??
                                primaryEvidence.sourceType ??
                                skill.provenance
                            );
                            const maturityLabel = formatMetaToken(
                              primaryCitation?.environmentMaturity ??
                                primaryEvidence.environmentMaturity
                            );
                            const attributionLabel = formatMetaToken(
                              primaryCitation?.candidateContribution ??
                                primaryEvidence.candidateContribution ??
                                skill.attribution
                            );
                            return (
                              <>
                                <div className="text-xs text-white bg-black p-2.5 rounded border border-charcoal leading-relaxed font-mono">
                                  <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                                    <span className="text-volt font-sans font-bold">
                                      [{primaryEvidence.section}]:
                                    </span>
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      {primaryCitation && (
                                        <span
                                          className={`text-[10px] px-1.5 py-0.5 rounded font-sans font-semibold uppercase tracking-wider ${
                                            primaryCitation.validationStatus === 'VERIFIED_EXACT' ||
                                            primaryCitation.validationStatus === 'VERIFIED_CONTEXTUAL'
                                              ? 'bg-volt/10 text-volt border border-volt/30'
                                              : primaryCitation.validationStatus === 'PARTIALLY_SUPPORTED'
                                              ? 'bg-pale-yellow/10 text-pale-yellow border border-pale-yellow/30'
                                              : 'bg-danger/15 text-danger border border-danger/40'
                                          }`}
                                        >
                                          {primaryCitation.validationStatus.replace(/_/g, ' ')}
                                        </span>
                                      )}
                                      {claimBadge && (
                                        <span
                                          className={`text-[10px] px-1.5 py-0.5 rounded font-sans font-semibold uppercase tracking-wider ${claimBadge.className}`}
                                        >
                                          {claimBadge.label}
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                  "{isExpanded || primaryEvidence.quote.length <= 110
                                    ? primaryEvidence.quote
                                    : `${primaryEvidence.quote.slice(0, 110)}...`}"

                                  {(sourceLabel || maturityLabel || attributionLabel) && (
                                    <div className="flex flex-wrap items-center gap-1.5 mt-2 pt-1.5 border-t border-charcoal/80 text-[10px] font-sans text-silver">
                                      {sourceLabel && (
                                        <span className="px-1.5 py-0.5 rounded bg-near-black border border-charcoal">
                                          Source: {sourceLabel}
                                        </span>
                                      )}
                                      {maturityLabel && (
                                        <span className="px-1.5 py-0.5 rounded bg-near-black border border-charcoal">
                                          Env: {maturityLabel}
                                        </span>
                                      )}
                                      {attributionLabel && (
                                        <span className="px-1.5 py-0.5 rounded bg-near-black border border-charcoal">
                                          Role: {attributionLabel}
                                        </span>
                                      )}
                                    </div>
                                  )}

                                  {primaryCitation?.limitations && primaryCitation.limitations.length > 0 && (
                                    <div className="text-[11px] text-pale-yellow font-sans mt-2 pt-1.5 border-t border-charcoal">
                                      <span className="font-semibold">Limitation:</span> {primaryCitation.limitations.join(' ')}
                                    </div>
                                  )}

                                  {skill.matchResult?.branchResults && skill.matchResult.branchResults.length > 0 && (
                                    <div className="text-[11px] font-sans mt-2 pt-1.5 border-t border-charcoal space-y-1">
                                      <span className="text-silver font-semibold block">Compound Branches:</span>
                                      {skill.matchResult.branchResults.map((br, bIdx) => (
                                        <div key={bIdx} className="flex items-center justify-between text-[10px]">
                                          <span className="text-white font-mono">{br.expression}</span>
                                          <span className={br.satisfied ? 'text-volt font-semibold' : 'text-danger font-semibold'}>
                                            {br.satisfied ? '✓ Satisfied' : '✗ Incomplete'}
                                          </span>
                                        </div>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              </>
                            );
                          })()}

                          {primaryEvidence.quote.length > 110 && (
                            <button
                              type="button"
                              onClick={() => toggleExpand(skill.skillId)}
                              className="text-xs text-volt font-bold hover:underline inline-flex items-center gap-1 cursor-pointer uppercase tracking-[1px]"
                            >
                              {isExpanded ? (
                                <>
                                  <ChevronUp className="w-3.5 h-3.5" /> Collapse quote
                                </>
                              ) : (
                                <>
                                  <ChevronDown className="w-3.5 h-3.5" /> Read full quote
                                </>
                              )}
                            </button>
                          )}

                          {skill.evidence.length > 1 && (
                            <div className="text-[11px] text-silver font-medium">
                              +{skill.evidence.length - 1} additional citation(s) in resume
                            </div>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Role-typical competencies (explicitly separated from Target JD skills) */}
      {inferredRecommendations && inferredRecommendations.length > 0 && (
        <div className="bg-near-black rounded-lg p-5 border border-charcoal shadow-level-1 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold text-silver uppercase tracking-[1.4px]">
              Role-typical, not stated in this JD ({inferredRecommendations.length})
            </h4>
            <span className="text-[11px] text-silver">{tagOf ? 'Not counted in the Fit score' : 'Excluded from Target JD must-have coverage'}</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {inferredRecommendations.map((rec) => (
              <span
                key={rec.skillId}
                title={rec.reason}
                className="px-2.5 py-1 rounded text-xs bg-black text-silver border border-charcoal"
              >
                {rec.canonical} ({rec.sourceRole})
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
