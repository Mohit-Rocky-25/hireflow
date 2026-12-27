import { gradeLabel } from '@/features/ats/v6/labels';
import { versionLabel } from '@/config/release';
import { inputFromReport } from '../../../features/suggest/input';
import React, { useState, useMemo } from 'react';
import { ChevronUp, ChevronDown } from 'lucide-react';
import type { Company, Role, AnalysisResult } from '../talentLensEngine';
import { STATUS_CONFIG, formatCompetencyName, rewriteFromV6, roleJdText } from '../talentLensEngine';
import type { AiEvidenceInput } from '../../../features/ats/engine/aiEvidenceMerge';
import { TalentLensAiPanel } from './TalentLensAiPanel';
import { buildSkillStates, extractResumeParseSummary, type SkillState } from '../engine/skillStateEngine';
import { matchProjectsWithIntegrity } from '../engine/projectMatcherIntegrity';
import { ExplainScorePanel } from './ExplainScorePanel';
import { HonestyExplainerModal } from '../../../components/common/HonestyExplainerModal';
import { DataProvenanceModal } from '../../../components/common/DataProvenanceModal';
import { ResumePreviewModal } from '../../../components/common/ResumePreviewModal';
import { CalculationBreakdownCollapsible, CalculationDetails } from '../../../components/common/CalculationBreakdownCollapsible';
import { RealityFactorsPanel } from '../../../components/common/RealityFactorsPanel';
import { SwapResumeButton } from './SwapResumeButton';
import { CompanyLogo } from '../../../components/common/CompanyLogo';
import { WhyThisScoreDrawer, StaleVersionBanner } from '../../../components/scoring';
import { useTalentLensStore } from '../useTalentLensStore';
import type { AuditEntry } from '@/domain/types';
import { useAuthStore } from '@/features/auth/useAuthStore';
import { reportPrivacyText } from '../privacyText';
import { ExportDossierButton } from '@/features/dossier/ExportDossierButton';
import { slug } from '@/domain/ids';
import { Building2, CircleHelp, ListChecks, RotateCcw } from 'lucide-react';
import { useIsPhone } from '../../../features/mobile/useIsPhone';
import { ReportScreen } from '../../../features/mobile/screens/ReportScreen';
import { useRewrites } from '../../../features/ats/hooks/useRewrites';
import { tidyPlans } from '../../../features/dossier/tidyPlans';
import { V6FitHeader, V6FixFirst, V6QualityChecks, V6Questions, V6RequirementTable, V6RewriteLines, type AnswerUse } from '../../../features/ats/components/v6/V6Report';

const JobSuggestions = React.lazy(() => import('../../../features/suggest/JobSuggestions').then((m) => ({ default: m.JobSuggestions })));

export interface AnalysisResultViewProps {
  result: AnalysisResult;
  selectedRole: Role;
  company: Company;
  audit?: AuditEntry | null;
  resumeText?: string;
  jdText?: string;
  onBackToRoles: () => void;
  onChangeCompany: () => void;
  onNewResume: () => void;
  /** Re-run the same role with another resume file. */
  onRetest?: (text: string, fileName: string) => void;
  /** Yes / No answer to one of the report's questions. */
  onAnswer?: AnswerUse;
  /** Score this role again with one checked AI reading. */
  onAiReading?: (reading: AiEvidenceInput) => void;
}

export function AnalysisResultView({
  result: scored,
  selectedRole,
  company,
  audit,
  resumeText,
  jdText,
  onBackToRoles,
  onChangeCompany,
  onNewResume,
  onRetest,
  onAnswer,
  onAiReading,
}: AnalysisResultViewProps) {
  const phone = useIsPhone();
  // The same AI rewrites as the Resume Checker. The report on screen and every download carry them.
  const { report: v6WithLines, rewriting, ask: askForRewrites } = useRewrites({
    report: scored.v6,
    resumeText: resumeText || '',
    role: selectedRole.title,
    scan: `${company.id}|${selectedRole.title}|${resumeText ?? ''}`,
    signInFor: 'talentlens_score',
  });
  const result = useMemo(
    () => (v6WithLines && v6WithLines !== scored.v6 ? { ...scored, v6: v6WithLines, bulletRewrites: v6WithLines.learning.rewrites.map(rewriteFromV6) } : scored),
    [scored, v6WithLines],
  );
  // An AI reading goes on to ask for the rewrites, as a scan in the Resume Checker does.
  const readWithAi = onAiReading
    ? (reading: AiEvidenceInput) => {
        onAiReading(reading);
        askForRewrites();
      }
    : undefined;
  const savedToAccount = useAuthStore((a) => a.status === 'authenticated' && !a.isDemo);
  // "Deepen Java", "Deepen AWS"... are one action, said once.
  const plans = useMemo(() => tidyPlans(result.plans), [result.plans]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [isWhyScoreOpen, setIsWhyScoreOpen] = useState(false);

  const skillStates = useMemo(() => {
    return buildSkillStates({
      resumeText: resumeText || '',
      competencies: (result.breakdown || []).map((b) => b.competency),
      reqLevels: Object.fromEntries((result.breakdown || []).map((b) => [b.competency, b.reqLevel || 'strong'])),
      role: selectedRole,
      company,
    });
  }, [resumeText, result.breakdown, selectedRole, company]);

  const parseSummary = useMemo(() => {
    return extractResumeParseSummary(resumeText || '', skillStates);
  }, [resumeText, skillStates]);

  const matchedProjects = useMemo(() => {
    return matchProjectsWithIntegrity({
      skillStates,
      company,
      role: selectedRole,
    });
  }, [skillStates, company, selectedRole]);

  const verifiedStrengths = useMemo(() => {
    return skillStates
      .filter((s) => s.status === 'demonstrated' && s.evidence.length > 0)
      .map((s) => ({
        skill: s.id,
        label: s.label,
        kind: s.kind,
        contextScore: s.evidence[0]?.contextScore || 0.8,
        evidenceText: s.evidence[0]?.text || '',
      }));
  }, [skillStates]);

  const skillStateMap = useMemo(() => {
    const map = new Map<string, SkillState>();
    for (const s of skillStates) {
      map.set(s.id.toLowerCase().trim(), s);
      map.set(s.label.toLowerCase().trim(), s);
    }
    return map;
  }, [skillStates]);

  const missingComps = result.breakdown.filter((b) => b.analysis.status === 'absent');
  const provenComps = result.breakdown.filter(
    (b) => b.analysis.status === 'expert' || b.analysis.status === 'strong'
  );
  const partialComps = result.breakdown.filter((b) => b.analysis.status === 'working');

  const isInvalid = result.isValidResume === false;
  // One scoring system per screen: V6 results hide the old engine's pillars, layers and market scores.
  const useV6View = !!result.v6 && !isInvalid;

  const roleFitStatus = isInvalid
    ? 'Unscoreable — Non-Resume Document'
    : result.score >= 75 && missingComps.length === 0
    ? 'Strong fit'
    : (result.score >= 50 && missingComps.length <= 1) ||
      (missingComps.length === 0 && partialComps.length > 0)
    ? 'Developing fit'
    : missingComps.length > 0
    ? 'Potential fit with evidence gaps'
    : partialComps.length > 0
    ? 'Developing fit'
    : 'Low current fit';

  const roleFitStyles = isInvalid
    ? 'bg-black text-danger border-danger'
    : roleFitStatus === 'Strong fit'
    ? 'bg-black text-volt border-volt'
    : roleFitStatus === 'Developing fit'
    ? 'bg-black text-pale-yellow border-pale-yellow/50'
    : roleFitStatus === 'Potential fit with evidence gaps'
    ? 'bg-black text-pale-yellow border-pale-yellow/40'
    : 'bg-black text-danger border-danger/50';

  const effectiveJdText = jdText || selectedRole.fullText || roleJdText(selectedRole, company.name);
  // Projects, certificates and open source for this role and this resume.
  const suggestInput = useMemo(
    () => (result.v6 && !isInvalid ? inputFromReport(result.v6, { roleTitle: selectedRole.title, jobText: effectiveJdText, resumeText: resumeText || '', about: company.industry }) : null),
    [result.v6, isInvalid, selectedRole.title, effectiveJdText, resumeText, company.industry],
  );
  // The saved scan as it was, with the rewrites that arrived after it was saved.
  const saved = audit?.findingsJson as { result?: object } | undefined;
  const effectiveAudit: AuditEntry = (audit && result !== scored && saved?.result ? { ...audit, findingsJson: { ...saved, result: { ...saved.result, bulletRewrites: result.bulletRewrites, v6: result.v6 } } } : audit) || {
    schemaVersion: 1,
    id: 'tl-audit-' + Date.now(),
    targetKey: `tl:${company.id || slug(company.name)}:${slug(selectedRole.title)}`,
    kind: 'talentlens',
    engineVersion: '4.1.0',
    runKey: 'local-tl-run',
    overallScore: result.score,
    createdAt: new Date().toISOString(),
    resume: {
      workspaceId: null,
      versionId: null,
      label: 'Current Resume',
      snapshotHash: 'tl-resume-snap',
    },
    jd: {
      origin: 'talentlens',
      company: company.name,
      roleTitle: selectedRole.title,
      snapshotHash: 'tl-jd-snap',
    },
    breakdown: (result.breakdown || []).map((b) => ({
      key: b.competency.toLowerCase().replace(/[^a-z0-9]/g, '_'),
      label: formatCompetencyName(b.competency),
      score: Math.round(Math.min(100, Math.max(0, b.analysis?.confidence ?? 0))),
      weight: 1,
      status: b.analysis?.status,
      reqLevel: b.reqLevel,
      confidence: b.analysis?.confidence,
      layerScores: b.analysis?.layerScores,
      evidenceQuotes: b.analysis?.contextSentences || b.analysis?.evidence || [],
      gaps: b.analysis?.gaps || [],
    })),
    strengths: (result.breakdown || [])
      .filter((b) => b.analysis?.status === 'expert' || b.analysis?.status === 'strong')
      .map((b) => `${formatCompetencyName(b.competency)}: ${b.analysis?.evidence?.[0] || 'Strong verified match'}`),
    gaps: (result.breakdown || [])
      .filter((b) => b.analysis?.status === 'absent' || b.analysis?.status === 'working')
      .map((b, idx) => ({
        id: `gap-${idx}`,
        category: 'skill' as const,
        label: formatCompetencyName(b.competency),
        severity: (b.reqLevel === 'expert' || b.reqLevel === 'strong' ? 3 : 2) as 3 | 2,
        detail: b.analysis?.gaps?.join('; ') || `Requires ${b.reqLevel} level competency`,
      })),
    delta: null,
    findingsJson: {
      kind: 'talentlens',
      result,
      selectedRole,
      company,
      roleFitStatus,
    },
    evidence: [],
  };

  const projectsBlock = suggestInput ? (
    <React.Suspense fallback={<p className="mb-6 text-[15px] text-silver" role="status">Finding projects…</p>}>
      <JobSuggestions input={suggestInput} className="mb-6" />
    </React.Suspense>
  ) : (
      <div className="bg-[#141414] border border-charcoal rounded-xl p-5 sm:p-6 mb-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-bold text-white text-base sm:text-lg flex items-center gap-2 uppercase tracking-wide">
            <span className="text-volt font-bold text-base">&gt;_</span> Recommended Proof-of-Work Project Drops
          </h3>
          {matchedProjects.hasMatches && (
            <span className="text-xs font-mono font-semibold text-silver bg-black border border-charcoal px-2.5 py-1 rounded">
              {matchedProjects.projects.length} {matchedProjects.projects.length === 1 ? 'project' : 'projects'} matched
            </span>
          )}
        </div>
        {matchedProjects.hasMatches ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {matchedProjects.projects.map((p) => (
              <div key={p.id} className="bg-black border border-charcoal rounded-xl p-4 sm:p-5 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="text-xs font-bold uppercase px-2 py-0.5 rounded bg-[#161616] border border-volt/40 text-volt font-mono">
                      {p.domain}
                    </span>
                    <span className="text-xs font-mono text-silver">{p.hoursDisplay}</span>
                  </div>
                  <h4 className="font-bold text-white text-sm sm:text-base mb-1">{p.title}</h4>
                  <p className="text-xs text-foreground line-clamp-2 mb-3">{p.problemStatement}</p>
                  <div className="space-y-1.5 text-xs font-mono">
                    <div className="text-volt">
                      <strong>Why this project:</strong> {p.whyThisProject}
                    </div>
                    {p.closes && p.closes.length > 0 && (
                      <div className="text-white">
                        <strong>Closes:</strong> <span className="text-volt font-bold">{p.closes.join(', ')}</span>
                      </div>
                    )}
                    <div className="text-silver">
                      <strong>Covers:</strong> {p.coveredSkills.join(', ')}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="p-4 rounded-lg bg-black border border-charcoal text-sm text-silver font-mono">
            {matchedProjects.emptyStateMessage || 'No project in the current library matches the missing skills for this role.'}
          </div>
        )}
      </div>
  );

  const planBlock = (
      <div className="bg-[#141414] border border-charcoal rounded-xl p-5 sm:p-6 mb-6">
        <button
          type="button"
          onClick={() => setShowSuggestions(!showSuggestions)}
          className="w-full flex items-center justify-between cursor-pointer"
        >
          <h3 className="font-bold text-white text-base sm:text-lg flex items-center gap-2 uppercase tracking-wide">
            TalentLens Career Acceleration Plan ({plans.length} actions)
          </h3>
          {showSuggestions ? (
            <ChevronUp className="w-4 h-4 text-silver" aria-hidden="true" />
          ) : (
            <ChevronDown className="w-4 h-4 text-silver" aria-hidden="true" />
          )}
        </button>
        {showSuggestions && (
          <div className="mt-4 space-y-4">
            {plans.map((plan, i) => (
              <div
                key={i}
                className="rounded-xl border border-charcoal bg-black p-4 sm:p-5"
              >
                <div className="flex items-start justify-between mb-2">
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`text-xs font-bold uppercase px-2.5 py-1 rounded tracking-wide border ${
                        plan.priority === 'critical'
                          ? 'bg-black text-danger border-danger/40'
                          : plan.priority === 'high'
                          ? 'bg-black text-pale-yellow border-pale-yellow/40'
                          : plan.priority === 'optional'
                          ? 'bg-black text-silver border-border-default'
                          : 'bg-black text-volt border-volt'
                      }`}
                    >
                      {plan.priority}
                    </span>
                    <h4 className="font-bold text-white text-sm sm:text-base">{plan.title}</h4>
                  </div>
                  <span className="text-xs font-semibold text-foreground whitespace-nowrap ml-2 bg-[#141414] border border-charcoal px-2.5 py-1 rounded">
                    {plan.timeframe}
                  </span>
                </div>
                {plan.hypotheticalScoreGain && (
                  <div className="text-xs font-mono font-semibold text-volt mb-2.5">
                    {plan.hypotheticalScoreGain}
                  </div>
                )}
                <p className="text-sm text-foreground leading-relaxed mb-3">
                  {plan.detail}
                </p>
                {/What Came of It/i.test(plan.title) && result.v6 && result.v6.learning.rewrites.length > 0 ? (
                  <p className="mt-3 mb-4 text-sm text-silver">Your lines, with a clearer way to say each, are under "Lines to make clearer" in this report.</p>
                ) : /Quantify|What Came of It/i.test(plan.title) && result.bulletRewrites && result.bulletRewrites.length > 0 ? (
                  <div className="mt-3 mb-4 pt-3 border-t border-charcoal/60 space-y-3">
                    <div className="text-xs font-bold text-volt uppercase tracking-wider">
                      Evidence-Safe Bullet Rewrites ({result.bulletRewrites.length})
                    </div>
                    {result.bulletRewrites.map((rw, rwi) => (
                      <div key={rwi} className="bg-[#181818] rounded-lg p-3 border border-charcoal/80 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-mono text-silver uppercase">
                            Original Bullet
                          </span>
                          {rw.isNoChangeNeeded ? (
                            <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-volt/10 text-volt border border-volt/30">
                              No change needed
                            </span>
                          ) : (
                            <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-pale-yellow/10 text-pale-yellow border border-pale-yellow/30">
                              {rw.qualityClass}
                            </span>
                          )}
                        </div>
                        <p className="text-xs font-mono text-foreground italic">
                          &quot;{rw.originalBullet}&quot;
                        </p>
                        {!rw.isNoChangeNeeded && (
                          <div className="pt-1.5 border-t border-charcoal/40">
                            <span className="text-[11px] font-mono text-volt uppercase block mb-1">
                              Restructured Accomplishment Statement
                            </span>
                            <p className="text-xs font-mono text-white whitespace-pre-line leading-relaxed">
                              {rw.rewrittenBullet}
                            </p>
                          </div>
                        )}
                        {rw.reasons.length > 0 && (
                          <div className="text-[11px] text-silver space-y-0.5">
                            <span className="font-semibold text-foreground">Verified signals: </span>
                            {rw.reasons.join(' • ')}
                          </div>
                        )}
                        {rw.warnings && rw.warnings.length > 0 && (
                          <div className="text-[11px] text-danger/90 font-mono space-y-0.5">
                            <span className="font-bold">Claims needing evidence: </span>
                            {rw.warnings.join(' • ')}
                          </div>
                        )}
                        {rw.defendPrompt && (
                          <div className="text-[11px] text-pale-yellow font-mono pt-1">
                            {rw.defendPrompt}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                ) : plan.bulletTemplate ? (
                  <div className="mt-3 mb-4 pt-2 border-t border-charcoal/60">
                    <span className="text-xs font-bold text-silver uppercase tracking-wide block mb-1">
                      Fill-in template:
                    </span>
                    <p className="text-xs font-mono text-foreground bg-[#181818] p-2.5 rounded border border-charcoal">
                      {plan.bulletTemplate}
                    </p>
                  </div>
                ) : null}
                <div className="space-y-1.5">
                  <div className="text-xs font-bold text-silver uppercase tracking-wide mb-1">
                    Curated resources:
                  </div>
                  {plan.resources.map((r, ri) => (
                    <div key={ri} className="flex items-start gap-2">
                      <span className="text-volt font-bold text-sm flex-shrink-0">
                        {ri + 1}.
                      </span>
                      <p className="text-sm text-foreground leading-normal">{r}</p>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
  );

  if (phone && useV6View && result.v6) {
    return (
      <ReportScreen
        report={result.v6}
        targetRole={`${selectedRole.title} at ${company.name}`}
        notices={null}
        change={audit?.delta?.overallDeltaPts ? `${audit.delta.overallDeltaPts > 0 ? '+' : ''}${audit.delta.overallDeltaPts} since your last check` : null}
        download={<ExportDossierButton audit={effectiveAudit} resumeText={resumeText} jdText={effectiveJdText} highlighted label="Download report" className="hm-download" />}
        extra={
          resumeText && onAiReading ? (
            <TalentLensAiPanel
              key={`${company.id}:${selectedRole.title}:${resumeText.length}`}
              resumeText={resumeText}
              jdText={roleJdText(selectedRole, company.name)}
              roleTitle={selectedRole.title}
              score={result.v6.fit.withheld ? null : result.score}
              onReading={readWithAi!}
            />
          ) : null
        }
        onAnswer={onAnswer}
        rewriting={rewriting}
        skills={<V6RequirementTable report={result.v6} variant="classic" onAnswer={onAnswer} />}
        projects={
          <>
            {projectsBlock}
            {planBlock}
          </>
        }
        checks={
          <>
            <V6QualityChecks report={result.v6} variant="classic" />
            <RealityFactorsPanel />
          </>
        }
        resumeText={resumeText || ''}
        jobText={effectiveJdText}
        menu={[
          { icon: ListChecks, title: 'Other roles here', sub: company.name, run: onBackToRoles },
          { icon: Building2, title: 'Another company', run: onChangeCompany },
          { icon: RotateCcw, title: 'Use another resume', run: onNewResume },
          { icon: CircleHelp, title: 'How scoring works', run: () => void window.open('/methodology', '_blank', 'noopener') },
        ]}
      />
    );
  }

  return (
    <div className="max-w-[960px] mx-auto animate-fade-in text-white">
      {/* Stale Version Notification (Task 5.4) */}
      <StaleVersionBanner
        storedSpecVersion={result.trace?.specVersion}
        storedFingerprint={result.trace?.specFingerprint}
        className="mb-4"
      />

      {/* Level 1 Gatekeeper Card: Shown when submitted text is not a resume */}
      {isInvalid && (
        <div className="bg-[#141414] border-2 border-danger/70 rounded-xl p-6 sm:p-8 mb-6 shadow-2xl animate-fade-in text-left">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-6 border-b border-charcoal">
            <div className="flex items-start gap-4">
              <div className="p-3 bg-black border border-danger rounded-lg text-danger flex-shrink-0 font-mono text-2xl font-bold flex items-center justify-center w-12 h-12">
                [!]
              </div>
              <div>
                <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded bg-black text-danger text-[11px] font-mono font-bold uppercase tracking-wider border border-danger/40 mb-2">
                  Level 1 Gatekeeper: Non-Resume Input Detected
                </div>
                <h2 className="text-2xl font-black text-white uppercase tracking-tight">
                  Document Not Recognized as a Resume
                </h2>
                <p className="text-sm text-silver mt-1.5 leading-relaxed max-w-2xl">
                  TalentLens evaluated your submitted text and halted scoring. The input lacks the fundamental structural anatomy of an engineering resume (missing Experience, Technical Skills, Education, or Projects).
                </p>
              </div>
            </div>
            <div className="text-right flex-shrink-0 bg-black p-3.5 rounded border border-danger/40">
              <span className="text-3xl sm:text-4xl font-black font-mono text-danger">0%</span>
              <div className="text-[10px] font-mono uppercase text-silver">Refused to Score</div>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-4 bg-black border border-charcoal rounded-lg">
              <div className="text-[11px] font-mono uppercase text-silver mb-1">Standard Sections</div>
              <div className="text-base font-bold text-danger">0 / 4 Detected</div>
              <div className="text-xs text-silver mt-1">Requires: Experience, Skills, Education, or Projects</div>
            </div>
            <div className="p-4 bg-black border border-charcoal rounded-lg">
              <div className="text-[11px] font-mono uppercase text-silver mb-1">Technical Vocabulary</div>
              <div className="text-base font-bold text-danger">0 Verified Signals</div>
              <div className="text-xs text-silver mt-1">No recognized programming languages or frameworks found</div>
            </div>
            <div className="p-4 bg-black border border-charcoal rounded-lg">
              <div className="text-[11px] font-mono uppercase text-silver mb-1">Integrity Policy</div>
              <div className="text-base font-bold text-danger">Zero Arbitrary Scoring</div>
              <div className="text-xs text-silver mt-1">Will not generate false ratings for random text</div>
            </div>
          </div>

          <div className="mt-6 p-4 bg-black border border-charcoal rounded-lg">
            <div className="text-xs font-bold font-mono text-white uppercase tracking-wider mb-2">
              Diagnosis & Rejection Reason:
            </div>
            <div className="text-xs text-silver font-mono leading-relaxed">
              {result.invalidReason || 'The submitted text does not contain recognizable resume structure or career history.'}
            </div>
          </div>

          <div className="mt-6 flex flex-wrap gap-4 items-center justify-between pt-6 border-t border-charcoal">
            <div className="text-xs text-silver font-mono">
              Add a resume with your experience, skills and projects, then run {company.name} — {selectedRole.title} again:
            </div>
            <div className="flex gap-3 flex-wrap">
              <button
                type="button"
                onClick={onBackToRoles}
                className="px-4 py-2.5 rounded bg-black text-white hover:text-volt border border-charcoal hover:border-volt text-xs font-mono uppercase tracking-[1px] transition-colors cursor-pointer"
              >
                Back to Roles
              </button>
              <button
                type="button"
                onClick={onNewResume}
                className="px-4 py-2.5 rounded bg-black text-silver hover:text-white border border-charcoal hover:border-silver text-xs font-mono uppercase tracking-[1px] transition-colors cursor-pointer"
              >
                Upload a different resume
              </button>
            </div>
          </div>
        </div>
      )}

      {/* What happened to the resume in this scan */}
      <div className="mb-4 p-3.5 rounded-lg bg-[#0e0e10] border border-charcoal/80 flex items-center justify-between gap-3 text-xs font-mono text-silver">
        <div className="flex items-center gap-2.5">
          <span className="w-2 h-2 rounded-full bg-volt shrink-0 shadow-[0_0_6px_rgba(212,255,0,0.5)]" />
          <span>
            <strong className="text-white">Your privacy:</strong> {reportPrivacyText(result.v6?.readMode === 'rules_plus_ai', savedToAccount)}
          </span>
        </div>
        <span className="text-[11px] text-silver/60 shrink-0 hidden sm:inline">{versionLabel(Boolean(result.v6))}</span>
      </div>

      {resumeText && (
        <div className="mb-6">
          <ResumePreviewModal
            resumeText={resumeText}
            fileName={useTalentLensStore.getState().resumeFileName}
            documentType="resume"
            showSnippetBanner={true}
          />
        </div>
      )}

      {/* 1. Placement Readiness Quick Summary Card */}
      <div className="bg-[#141414] border border-charcoal rounded-xl p-6 sm:p-8 mb-6 space-y-6">
        {/* Status Banner */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5 pb-6 border-b border-charcoal">
          <div>
            <div className="flex items-center gap-2 mb-2 flex-wrap">
              <span className="text-xs uppercase tracking-wider text-volt font-bold bg-volt/10 px-3 py-1 rounded-full border border-volt/30">
                Placement Readiness Assessment
              </span>
              <span className="text-silver/60">•</span>
              <span className="text-sm font-semibold text-white">
                {company.name} <span className="text-silver text-xs">({company.tier})</span>
              </span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
              Targeting: <span className="text-volt">{selectedRole.title}</span> <span className="text-silver text-base sm:text-lg font-normal">({selectedRole.level})</span>
            </h2>
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            {!isInvalid && (
              <ExportDossierButton
                audit={effectiveAudit}
                resumeText={resumeText}
                jdText={effectiveJdText}
                highlighted={true}
                label="Download TalentLens Report"
              />
            )}
            {useV6View && (
              <a
                href="/methodology"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center text-xs font-bold uppercase tracking-wider !text-white py-2 px-3.5 rounded-lg border border-white/25 bg-black hover:bg-hover-gray transition-colors"
              >
                How scoring works
              </a>
            )}
            {/* The old five-part breakdown explains only results saved before the current rules. */}
            {!isInvalid && !useV6View && (
              <button
                type="button"
                onClick={() => setIsWhyScoreOpen(true)}
                className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider !text-white py-2 px-3.5 rounded-lg border border-white/25 bg-black hover:bg-hover-gray transition-colors cursor-pointer"
              >
                <span className="text-xs font-black text-volt">?</span>
                <span>Why this score</span>
              </button>
            )}
            <HonestyExplainerModal tool="talentlens" />
            <DataProvenanceModal triggerButtonText="Sourcing & Legal" />
            <span
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wider border ${roleFitStyles}`}
            >
              {useV6View && result.v6 ? gradeLabel(result.v6) : result.readinessLabel || roleFitStatus}
            </span>
            <div className="text-right">
              {isInvalid ? (
                <>
                  <span className="text-2xl sm:text-3xl font-black text-danger">Can't be scored</span>
                  <div className="text-xs uppercase text-silver mt-1">
                    Non-Resume Input Refused
                  </div>
                </>
              ) : (
                <>
                  <span className="text-4xl sm:text-5xl font-black text-volt" data-testid="tl-fit">
                    {result.v6 ? (result.v6.fit.withheld ? 'Not scored' : `${result.score}`) : `${result.score}%`}
                  </span>
                  <div className="text-xs uppercase tracking-wider text-silver mt-1 font-semibold">
                    {result.v6
                      ? result.v6.fit.withheld
                        ? 'See the report below'
                        : `Fit · Grade ${result.v6.fit.grade} · range ${result.v6.fit.low}–${result.v6.fit.high}`
                      : result.band
                      ? `Sensitivity Band: ${result.band.low}% – ${result.band.high}% (${result.band.label})`
                      : 'Market Readiness Estimate'}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        {/* The Roaster's V6 report for this role (D2): same Fit, grade and fixes as the Roaster. */}
        {!isInvalid && result.v6 && (
          <div className="space-y-4" data-testid="tl-v6">
            <V6FitHeader report={result.v6} variant="classic" targetRole={selectedRole.title} />
            <V6Questions report={result.v6} variant="classic" onAnswer={onAnswer} />
            <V6FixFirst report={result.v6} variant="classic" />
          </div>
        )}

        {/* Grounded Role-Fit Explanation */}
        {isInvalid ? (
          <div className="p-5 rounded-xl bg-black border-2 border-danger/60 text-sm space-y-3">
            <div className="flex items-center gap-2 text-danger font-bold uppercase tracking-wider text-sm">
              <span className="text-danger font-bold">[!]</span>
              <span>Document Rejected by Authenticity Engine</span>
            </div>
            <p className="text-white text-base leading-relaxed">
              {result.invalidReason || 'The submitted text does not appear to be an authentic resume or CV. It lacks recognized section structure (Experience, Education, Skills) and career milestones. TalentLens strictly refuses to compute speculative scores or placement predictions on non-resume text.'}
            </p>
            {result.invalidIssues && result.invalidIssues.length > 0 && (
              <div className="bg-near-black p-4 rounded-lg border border-charcoal space-y-2">
                <div className="text-silver text-xs font-bold uppercase tracking-wider">Detection Diagnostics:</div>
                {result.invalidIssues.map((issue, idx) => (
                  <div key={idx} className="text-silver text-sm flex items-start gap-2">
                    <span className="text-danger font-bold">•</span>
                    <span>{issue}</span>
                  </div>
                ))}
              </div>
            )}
            <div className="pt-2 flex items-center gap-3 flex-wrap">
              <button
                type="button"
                onClick={onNewResume}
                className="px-4 py-2 rounded bg-black !text-white border border-white/25 shadow-[0_10px_30px_-14px_rgba(0,0,0,0.95)] hover:border-white/50 font-bold text-xs hover:bg-hover-gray transition-colors uppercase tracking-wider cursor-pointer"
              >
                Upload Real Resume
              </button>
              <span className="text-xs text-silver">
                Upload a genuine PDF or DOCX containing your work history, technical projects, and educational qualifications.
              </span>
            </div>
          </div>
        ) : useV6View ? (
          selectedRole.desc && <p className="text-base sm:text-lg text-silver/90 leading-relaxed font-normal">{selectedRole.desc}</p>
        ) : (
          <p className="text-base sm:text-lg text-silver/90 leading-relaxed font-normal">
            Based on evidence found in your resume text, your profile currently demonstrates a{' '}
            <strong className="text-volt font-bold">{(result.readinessLabel || roleFitStatus).toLowerCase()}</strong> readiness for{' '}
            <strong className="text-white font-bold">{selectedRole.title}</strong> at{' '}
            <strong className="text-white font-bold">{company.name}</strong>. {selectedRole.desc}
          </p>
        )}

        {/* Old-engine view, shown only for results without V6 (saved before Phase 4). */}
        {!useV6View && (
        <>
        {/* How this was calculated collapsible */}
        {(() => {
          const calcDetails: CalculationDetails = {
            effectiveScore: result.score,
            scoreMin: result.band?.low ?? Math.max(0, result.score - 5),
            scoreMax: result.band?.high ?? Math.min(100, result.score + 5),
            band: result.readinessLabel || roleFitStatus,
            activePillars: result.trace?.pillars
              ? result.trace.pillars
                  .filter((p) => p.applicable)
                  .map((p) => ({
                    name: p.label,
                    weightPercent: Math.round(p.effectiveWeight * 100),
                    earnedScore: p.rawScore,
                    statusNote: p.flags.join(', ') || 'Applicable',
                  }))
              : result.breakdown.map((b) => ({
                  name: b.competency.toUpperCase(),
                  weightPercent: Math.round(100 / (result.breakdown.length || 1)),
                  earnedScore: Math.round(b.analysis.confidence),
                  statusNote: b.analysis.status,
                })),
            excludedPillars: result.trace?.pillars
              ? result.trace.pillars
                  .filter((p) => !p.applicable)
                  .map((p) => ({
                    name: p.label,
                    reason: p.notApplicableReason || 'Not applicable for candidate context',
                  }))
              : [],
            lastReviewedDate: 'October 2026',
          };
          return <CalculationBreakdownCollapsible details={calcDetails} />;
        })()}

        </>
        )}
        {/* Anti-gaming notice if detected */}
        {result.breakdown.some((b) => b.analysis.antiGamingFlag) && (
          <div className="p-4 bg-black border border-pale-yellow/40 rounded-xl text-sm text-pale-yellow">
            <span className="font-bold uppercase tracking-wide mr-2">Notice:</span>
            <span>
              TalentLens detected keyword stuffing in{' '}
              {result.breakdown.filter((b) => b.analysis.antiGamingFlag).length} competency area(s).
              Skills must be supported with project bullets.
            </span>
          </div>
        )}

        {/* Reality Factors (Stage 3D, Unscored) */}
        <RealityFactorsPanel className="my-4" />

        {/* Old-engine view, shown only for results without V6 (saved before Phase 4). */}
        {!useV6View && (
        <>
        {/* Explain-This-Score Collapsed Panel (Stage 5) */}
        <ExplainScorePanel
          trace={result.trace}
          score={result.score}
          breakdown={result.breakdown}
        />

        {/* 8-Facet Quick Summary Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="bg-black p-4 sm:p-5 rounded-xl border border-charcoal">
            <div className="text-xs font-bold uppercase tracking-wider text-silver mb-1.5">
              Best-Fit Roles
            </div>
            <div className="text-base font-bold text-white">{selectedRole.title}</div>
            <div className="text-xs sm:text-sm text-silver mt-1">{roleFitStatus}</div>
          </div>

          <div className="bg-black p-4 sm:p-5 rounded-xl border border-charcoal">
            <div className="text-xs font-bold uppercase tracking-wider text-volt mb-1.5">
              Strongest Evidence
            </div>
            <div className="text-base font-bold text-volt truncate">
              {provenComps.length > 0
                ? provenComps.map((p) => formatCompetencyName(p.competency).toUpperCase()).slice(0, 3).join(', ')
                : partialComps.length > 0
                ? partialComps.map((p) => formatCompetencyName(p.competency).toUpperCase()).slice(0, 3).join(', ') +
                  ' (Partial)'
                : 'Foundational'}
            </div>
            <div className="text-xs sm:text-sm text-silver mt-1">
              {provenComps.length > 0
                ? `${provenComps.length} demonstrated areas`
                : partialComps.length > 0
                ? `${partialComps.length} partial evidence areas`
                : '0 demonstrated areas'}
            </div>
          </div>

          <div className="bg-black p-4 sm:p-5 rounded-xl border border-charcoal">
            <div className="text-xs font-bold uppercase tracking-wider text-pale-yellow mb-1.5">
              Partial Competencies
            </div>
            <div className="text-base font-bold text-pale-yellow truncate">
              {partialComps.map((p) => formatCompetencyName(p.competency).toUpperCase()).slice(0, 3).join(', ') ||
                'None'}
            </div>
            <div className="text-xs sm:text-sm text-silver mt-1">
              {partialComps.length} need deeper metrics
            </div>
          </div>

          <div className="bg-black p-4 sm:p-5 rounded-xl border border-charcoal">
            <div className="text-xs font-bold uppercase tracking-wider text-danger mb-1.5">
              Missing Competencies
            </div>
            <div className="text-base font-bold text-danger truncate">
              {missingComps.map((m) => formatCompetencyName(m.competency).toUpperCase()).slice(0, 3).join(', ') ||
                'Zero missing'}
            </div>
            <div className="text-xs sm:text-sm text-silver mt-1">
              {missingComps.length} critical gaps
            </div>
          </div>

          <div className="bg-black p-4 sm:p-5 rounded-xl border border-charcoal">
            <div className="text-xs font-bold uppercase tracking-wider text-silver mb-1.5">
              Best-Fit Company Groups
            </div>
            <div className="text-base font-bold text-white">{company.tier} Tier</div>
            <div className="text-xs sm:text-sm text-silver mt-1">
              {company.industry} focus
            </div>
          </div>

          <div className="bg-black p-4 sm:p-5 rounded-xl border border-charcoal">
            <div className="text-xs font-bold uppercase tracking-wider text-silver mb-1.5">
              Main Risk Factor
            </div>
            <div className="text-base font-bold text-white truncate">
              {missingComps.length > 0
                ? `Missing ${formatCompetencyName(missingComps[0].competency).toUpperCase()}`
                : 'Scale metrics required'}
            </div>
            <div className="text-xs sm:text-sm text-silver mt-1">Top screening filter</div>
          </div>

          <div className="bg-black p-4 sm:p-5 rounded-xl border border-charcoal sm:col-span-2">
            <div className="text-xs font-bold uppercase tracking-wider text-silver mb-1.5">
              Three Next Actions
            </div>
            <div className="text-sm text-silver space-y-1.5">
              <div>1. {plans[0]?.title || 'Quantify project impact metrics'}</div>
              <div>2. {plans[1]?.title || 'Deploy demo project with modern stack'}</div>
            </div>
          </div>
        </div>

        {/* Competency Pill Status Badges */}
        <div className="pt-2 flex justify-center gap-2.5 flex-wrap">
          {result.breakdown.map((b) => {
            const st = skillStateMap.get(b.competency.toLowerCase().trim());
            const isNotAssessed = st?.status === 'not-assessed';
            const isExpertOrStrong = !isNotAssessed && (b.analysis.status === 'expert' || b.analysis.status === 'strong' || st?.status === 'demonstrated');
            const isWorking = !isNotAssessed && (b.analysis.status === 'working' || st?.status === 'mentioned');
            return (
              <span
                key={b.competency}
                className={`text-xs sm:text-sm font-bold px-3 py-1.5 rounded-lg border flex items-center gap-1.5 ${
                  isNotAssessed
                    ? 'border-border-default text-silver bg-black'
                    : isExpertOrStrong
                    ? 'border-volt text-volt bg-black'
                    : isWorking
                    ? 'border-pale-yellow/40 text-pale-yellow bg-black'
                    : 'border-danger/40 text-danger bg-black'
                }`}
              >
                {formatCompetencyName(b.competency).toUpperCase()}
                {isNotAssessed && <span className="text-[10px] font-mono text-silver uppercase ml-1">(Not assessed)</span>}
              </span>
            );
          })}
        </div>

        </>
        )}
        {/* Test another version of the resume against the same role, on this page */}
        {onRetest && (
          <div className="p-4 rounded-lg bg-black border border-charcoal flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="text-sm font-bold text-white">Edited your resume? Test it again</div>
              <p className="text-xs text-silver mt-0.5">
                Upload the new version and this report updates for {selectedRole.title} at {company.name}.
              </p>
            </div>
            <SwapResumeButton
              onResume={onRetest}
              label="Upload and re-evaluate"
              className="px-4 py-2 rounded bg-black !text-white border border-white/25 hover:border-white/50 hover:bg-hover-gray text-xs font-bold transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
            />
          </div>
        )}

        {/* Stored Company Benchmark Provenance Box */}
        <div className="text-xs font-mono text-silver bg-black p-3 rounded border border-charcoal flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="font-bold text-white">Role data:</span> HireFlow&rsquo;s own summary of public information
            | <span className="font-bold text-white">Scored with:</span> {versionLabel(Boolean(result.v6))}
          </div>
          <div className="text-[11px] text-silver/60">An estimate to help you prepare, not a hiring decision.</div>
        </div>
      </div>

      {!isInvalid && resumeText && onAiReading && (
        <TalentLensAiPanel
          key={`${company.id}:${selectedRole.title}:${resumeText.length}`}
          resumeText={resumeText}
          jdText={roleJdText(selectedRole, company.name)}
          roleTitle={selectedRole.title}
          score={result.v6?.fit.withheld ? null : result.score}
          onReading={readWithAi!}
        />
      )}
      {/* Parse Transparency Summary Block (Stage 5) */}
      {parseSummary && (
        <div className="bg-[#141414] border border-charcoal rounded-xl p-5 mb-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-charcoal">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-volt" />
              <span className="text-xs sm:text-sm font-bold uppercase tracking-wider text-white font-mono">
                How We Read Your Resume
              </span>
            </div>
            <span
              className={`text-xs font-mono font-bold px-2.5 py-0.5 rounded border inline-flex items-center gap-1.5 self-start sm:self-auto ${
                parseSummary.parseConfidence === 'High'
                  ? 'border-success-text/40 text-success-text bg-success-text/10'
                  : parseSummary.parseConfidence === 'Medium'
                  ? 'border-pale-yellow/40 text-pale-yellow bg-pale-yellow/10'
                  : 'border-danger/40 text-danger bg-danger/10'
              }`}
            >
              Parse Confidence: {parseSummary.parseConfidence}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div className="p-3 bg-black rounded-lg border border-charcoal text-center">
              <div className="text-xl font-black font-mono text-white">{parseSummary.sectionsCount}</div>
              <div className="text-[10px] font-mono uppercase text-silver mt-0.5">Sections Found</div>
            </div>
            <div className="p-3 bg-black rounded-lg border border-charcoal text-center">
              <div className="text-xl font-black font-mono text-white">{parseSummary.projectsCount}</div>
              <div className="text-[10px] font-mono uppercase text-silver mt-0.5">Projects Found</div>
            </div>
            <div className="p-3 bg-black rounded-lg border border-charcoal text-center">
              <div className="text-xl font-black font-mono text-white">{parseSummary.bulletsCount}</div>
              <div className="text-[10px] font-mono uppercase text-silver mt-0.5">Bullets Found</div>
            </div>
            <div className="p-3 bg-black rounded-lg border border-charcoal text-center">
              <div className="text-xl font-black font-mono text-volt">{parseSummary.skillsDetectedCount}</div>
              <div className="text-[10px] font-mono uppercase text-silver mt-0.5">Skills Detected</div>
            </div>
            <div className="p-3 bg-black rounded-lg border border-charcoal text-center">
              <div className="text-xl font-black font-mono text-white">{parseSummary.evidenceSentencesCount}</div>
              <div className="text-[10px] font-mono uppercase text-silver mt-0.5">Evidence Sentences</div>
            </div>
          </div>

          {parseSummary.warningMessage && (
            <div className="p-3 rounded-lg bg-danger/10 border border-danger/40 text-xs font-mono text-danger-text">
              [Warning] {parseSummary.warningMessage}
            </div>
          )}
        </div>
      )}

      {/* Old-engine view, shown only for results without V6 (saved before Phase 4). */}
      {!useV6View && (
      <>
      {/* Verified Strengths Block (Stage 6) */}
      {verifiedStrengths.length > 0 && (
        <div className="bg-[#141414] border border-volt/30 rounded-xl p-5 mb-5 space-y-3">
          <div className="text-xs sm:text-sm font-bold uppercase tracking-wider text-volt font-mono">
            Strengths We Verified
          </div>
          <div className="space-y-2.5">
            {verifiedStrengths.map((st, sIdx) => (
              <div
                key={sIdx}
                className="p-3.5 bg-black rounded-lg border border-charcoal flex flex-col sm:flex-row sm:items-start justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs sm:text-sm font-bold text-volt uppercase font-mono">{st.label}</span>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-hover-gray text-foreground uppercase">
                      {st.kind}
                    </span>
                  </div>
                  <p className="text-xs text-foreground font-mono leading-relaxed italic">
                    &ldquo;{st.evidenceText}&rdquo;
                  </p>
                </div>
                <div className="shrink-0">
                  <span className="text-[10px] font-mono uppercase font-bold text-success-text bg-success-text/10 px-2 py-0.5 rounded border border-success-text/30">
                    Verified Match
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {!useV6View && (
      <>
        {/* 6-Layer analysis legend */}
      <div className="bg-[#141414] border border-charcoal rounded-xl p-4 sm:p-5 mb-5">
        <div className="flex flex-wrap gap-2.5 items-center">
          <span className="text-xs sm:text-sm font-bold text-foreground uppercase tracking-wide mr-1">
            TalentLens 6-Layer Competency Framework:
          </span>
          {[
            'L1 Keywords',
            'L2 Context',
            'L3 Production Depth',
            'L4 Quantified Impact',
            'L5 Cognitive Screening',
            'L6 Progression',
          ].map((layer, i) => (
            <span
              key={i}
              className="text-xs sm:text-sm font-semibold px-2.5 py-1 rounded-md bg-black border border-charcoal text-volt"
            >
              {layer}
            </span>
          ))}
          <span className="text-xs sm:text-sm text-silver ml-auto font-medium">
            Weighted calculation — anti-gaming enabled
          </span>
        </div>
      </div>

      </>
      )}

      </>
      )}
      {/* Company context */}
      <div className="bg-[#141414] border border-charcoal rounded-xl p-5 sm:p-6 mb-5">
        <h3 className="font-bold text-white text-base sm:text-lg mb-4 flex items-center gap-2.5 uppercase tracking-wide">
          <CompanyLogo company={company} size="xs" showBorder={false} interactive={false} />
          <span>Company Hiring Context — {company.name}</span>
        </h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            {
              label: 'Hires 2024',
              value: company.hiring2024 != null ? company.hiring2024.toLocaleString() : '—',
              sub: company.hiring2024 != null ? 'Public estimate 2024-25 (AI-extracted, unverified)' : 'Estimate unavailable',
              subColor: 'text-silver',
            },
            {
              label: 'Open Roles',
              value: company.openRoles != null ? `${company.openRoles}+` : `${company.roles?.length || 1}+`,
              sub: 'Public portal listings 2024-25 (estimate)',
              subColor: 'text-silver',
            },
            {
              label: 'Avg Package',
              value: company.avgPackage || 'Market Competitive',
              sub: 'Compensation band 2024-25 (AI-extracted, unverified)',
              subColor: 'text-silver',
            },
            {
              label: 'Glassdoor',
              value: company.glassdoor ? `${company.glassdoor} / 5` : 'Not available',
              sub: 'Public aggregate rating (unverified)',
              subColor: 'text-silver',
            },
          ].map(({ label, value, sub, subColor }) => (
            <div key={label} className="bg-black border border-charcoal rounded-xl p-4 text-center">
              <div className="text-xs font-bold uppercase tracking-wider text-silver mb-1">{label}</div>
              <div className="text-2xl sm:text-3xl font-black text-white">{value}</div>
              <div className={`text-xs sm:text-sm font-semibold mt-1 ${subColor || 'text-silver'}`}>
                {sub}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Old-engine view, shown only for results without V6 (saved before Phase 4). */}
      {!useV6View && (
      <>
      {/* Deep skill breakdown */}
      <div className="bg-[#141414] border border-charcoal rounded-xl p-5 sm:p-6 mb-5">
        <h3 className="font-bold text-white text-base sm:text-lg mb-4 flex items-center gap-2 uppercase tracking-wide">
          <span className="text-volt font-bold text-base">◎</span> 6-Layer Competency Intelligence Report
        </h3>
        <div className="space-y-4">
          {result.breakdown.map((b) => {
            const st = skillStateMap.get(b.competency.toLowerCase().trim());
            const isNotAssessed = st?.status === 'not-assessed';
            const isExpertOrStrong = !isNotAssessed && (b.analysis.status === 'expert' || b.analysis.status === 'strong' || st?.status === 'demonstrated');
            const isWorking = !isNotAssessed && (b.analysis.status === 'working' || st?.status === 'mentioned');
            const statusLabel = isNotAssessed
              ? 'Not assessed from resume text'
              : st?.status === 'demonstrated'
              ? 'Demonstrated'
              : st?.status === 'mentioned'
              ? 'Mentioned'
              : st?.status === 'not-found'
              ? 'Not Found'
              : b.analysis.status === 'expert'
              ? 'Expert'
              : b.analysis.status === 'strong'
              ? 'Strong'
              : b.analysis.status === 'working'
              ? 'Partial'
              : 'Not Found';
            const confidenceTag = isNotAssessed
              ? 'Low'
              : st?.confidenceTag || (b.analysis.confidence >= 75 ? 'High' : b.analysis.confidence >= 45 ? 'Medium' : 'Low');

            return (
              <div
                key={b.competency}
                className="p-4 sm:p-5 rounded-xl border border-charcoal bg-black"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <span className={`text-sm sm:text-base font-bold uppercase tracking-wide ${
                      isNotAssessed ? 'text-silver' : isExpertOrStrong ? 'text-volt' : isWorking ? 'text-pale-yellow' : 'text-danger'
                    }`}>
                      {formatCompetencyName(b.competency)}
                    </span>
                    <span className="text-xs font-semibold bg-[#141414] border border-charcoal text-foreground px-2.5 py-0.5 rounded">
                      Role requires: {b.reqLevel}
                    </span>
                    <span className="text-[11px] font-medium text-silver">
                      ({selectedRole.fullText?.toLowerCase().includes(b.competency.toLowerCase()) || selectedRole.desc?.toLowerCase().includes(b.competency.toLowerCase())
                        ? 'from job description'
                        : 'expected at this company tier (inferred)'})
                    </span>
                    {b.analysis.antiGamingFlag && (
                      <span className="text-xs bg-black text-pale-yellow px-2.5 py-0.5 rounded font-bold border border-pale-yellow/40 flex items-center gap-1">
                        [!] Gaming Detected
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2.5">
                    <span className="text-xs text-silver">Your resume shows:</span>
                    <span className={`text-sm font-bold ${
                      isNotAssessed ? 'text-silver' : isExpertOrStrong ? 'text-volt' : isWorking ? 'text-pale-yellow' : 'text-danger'
                    }`}>{statusLabel}</span>
                    <span className={`text-xs font-mono font-bold px-2 py-0.5 rounded border ${
                      confidenceTag === 'High'
                        ? 'border-success-text/40 text-success-text bg-success-text/10'
                        : confidenceTag === 'Medium'
                        ? 'border-pale-yellow/40 text-pale-yellow bg-pale-yellow/10'
                        : 'border-border-default text-silver bg-black'
                    }`}>
                      {confidenceTag} Confidence
                    </span>
                  </div>
                </div>

                {/* 5-layer score bars or not-assessed explanation */}
                {isNotAssessed ? (
                  <div className="p-3 bg-[#141414] rounded-lg border border-charcoal text-xs text-silver font-mono mb-3">
                    Soft skills and behavioral competencies cannot be reliably evaluated from resume text alone. Structured interviews and work samples are the primary evaluation mechanisms.
                  </div>
                ) : (
                  <div className="grid grid-cols-5 gap-2 mb-3">
                    {[
                      { label: 'L1 Keywords', val: b.analysis.layerScores.l1 },
                      { label: 'L2 Context', val: b.analysis.layerScores.l2 },
                      { label: 'L3 Depth', val: b.analysis.layerScores.l3 },
                      { label: 'L4 Impact', val: b.analysis.layerScores.l4 },
                      { label: 'L5 Auth', val: b.analysis.layerScores.l5 },
                    ].map((layer) => (
                      <div key={layer.label} className="text-center">
                        <div className="h-2 bg-[#1c1c1c] rounded-full mb-1.5 overflow-hidden">
                          <div
                            className={`h-full ${
                              layer.val > 60
                                ? 'bg-volt'
                                : layer.val > 30
                                ? 'bg-pale-yellow'
                                : 'bg-danger'
                            }`}
                            style={{ width: `${Math.max(0, Math.min(100, layer.val))}%` }}
                          />
                        </div>
                        <div className="text-xs font-semibold text-foreground">{layer.label}</div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Context sentences */}
                {b.analysis.contextSentences.length > 0 && (
                  <div className="p-3 bg-[#141414] rounded-lg border border-charcoal">
                    <div className="text-xs font-bold text-silver uppercase tracking-wide mb-1">
                      Matched in your resume:
                    </div>
                    {b.analysis.contextSentences.slice(0, 2).map((s, i) => (
                      <p
                        key={i}
                        className="text-xs sm:text-sm text-foreground leading-relaxed italic break-words"
                      >
                        &ldquo;{s}&rdquo;
                      </p>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      </>
      )}
      {useV6View && result.v6 && (
        <div className="mb-5">
          <V6RequirementTable report={result.v6} variant="classic" onAnswer={onAnswer} />
        </div>
      )}
      {useV6View && result.v6 && result.v6.learning.rewrites.length > 0 && (
        <section className="mb-5 space-y-3 rounded-lg border border-charcoal bg-near-black p-5 sm:p-6" aria-labelledby="tl-lines-heading" data-testid="tl-rewrites">
          <h3 id="tl-lines-heading" className="text-[22px] text-white">Lines to make clearer</h3>
          <V6RewriteLines report={result.v6} variant="classic" rewriting={rewriting} role={selectedRole.title} />
        </section>
      )}
      {projectsBlock}

      {planBlock}

      {/* Old-engine view, shown only for results without V6 (saved before Phase 4). */}
      {!useV6View && (
      <>
      {/* Market Intelligence Report */}
      <div className="bg-[#141414] border border-charcoal rounded-xl p-5 sm:p-6 mb-7">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 mb-5">
          <div>
            <h3 className="font-bold text-white text-base sm:text-lg mb-1 flex items-center gap-2 uppercase tracking-wide">
              <span className="text-volt font-bold text-base">&gt;_</span> Market Intelligence &amp; Build Verification Report
            </h3>
            <p className="text-sm text-foreground">
              Deterministic Evaluation — cross-references your demonstrated technical signals against curated industry role profiles (Oct 2026 snapshot).
            </p>
          </div>
          <div
            className="px-3.5 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wide flex-shrink-0 bg-black border border-volt text-volt self-start"
          >
            {result.marketIntel.marketPosition}
          </div>
        </div>

        {/* 4 metric scores */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-5">
          {[
            {
              label: 'Overall Market Fit',
              val: result.marketIntel.overallMarketFit,
              sub: 'vs curated benchmark',
            },
            {
              label: 'Tech Currency',
              val: result.marketIntel.techCurrencyScore,
              sub: 'Modern vs legacy stack',
            },
            {
              label: 'Delivery Signals',
              val: result.marketIntel.buildAuthenticity,
              sub: 'Deployment, tests, monitoring',
            },
            {
              label: 'Fundamental Depth',
              val: result.marketIntel.fundamentalDepth,
              sub: 'Production patterns used',
            },
          ].map((m) => (
            <div key={m.label} className="bg-black border border-charcoal rounded-xl p-4 text-center">
              <div className="text-3xl font-black text-white">
                {m.val}
                <span className="text-sm text-silver font-normal">%</span>
              </div>
              <div className="text-xs font-bold uppercase tracking-wider text-foreground mt-1">{m.label}</div>
              <div className="text-xs text-silver mt-0.5">{m.sub}</div>
            </div>
          ))}
        </div>

        {/* Verdict */}
        <div className="p-4 bg-black rounded-xl border border-charcoal mb-5">
          <div className="text-xs font-bold text-silver uppercase tracking-wide mb-1.5">
            Build Research Verdict
          </div>
          <p className="text-sm sm:text-base text-foreground leading-relaxed font-medium">
            {result.marketIntel.buildVerdict}
          </p>
        </div>

        {/* Per-competency findings */}
        <div className="space-y-3 mb-5">
          <div className="text-xs font-bold text-silver uppercase tracking-wide">
            Per-Competency Market Research
          </div>
          {result.marketIntel.findings.map((f, i) => (
            <div
              key={i}
              className="rounded-xl border border-charcoal bg-black p-4"
            >
              <div className="flex flex-wrap items-center gap-2 mb-2">
                <span className="text-sm font-bold uppercase tracking-wide text-white">
                  {f.category}
                </span>
                <span
                  className="text-xs uppercase font-bold px-2.5 py-1 rounded border border-charcoal bg-[#141414] text-foreground ml-auto"
                >
                  {f.status.replace('-', ' ')}
                </span>
              </div>
              <p className="text-sm text-foreground leading-relaxed mb-2">
                {f.finding}
              </p>
              {f.evidence.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {f.evidence.map((ev, ei) => (
                    <span
                      key={ei}
                      className="text-xs font-medium px-2 py-0.5 rounded bg-[#141414] border border-charcoal text-foreground"
                    >
                      {ev}
                    </span>
                  ))}
                </div>
              )}
              <div className="mt-2 text-xs text-silver italic">
                {f.marketContext}
              </div>
            </div>
          ))}
        </div>
      </div>

      </>
      )}
      {/* Step 3 Action Buttons */}
      <div className="flex flex-wrap gap-3.5 justify-center items-center pt-2 pb-8">
        <button
          type="button"
          onClick={onBackToRoles}
          className="group flex items-center gap-2 px-6 py-3 rounded-lg border border-charcoal bg-black text-white hover:text-volt hover:border-volt transition-all shadow-sm cursor-pointer uppercase tracking-wider font-semibold text-sm"
        >
          <span>Back to Roles</span>
        </button>

        {!isInvalid && (
          <ExportDossierButton
            audit={effectiveAudit}
            resumeText={resumeText}
            jdText={effectiveJdText}
            highlighted={true}
            label="Download TalentLens Report"
          />
        )}

        <button
          type="button"
          onClick={onChangeCompany}
          className="flex items-center gap-2 px-6 py-3 rounded-lg border border-charcoal bg-black text-white hover:text-volt hover:border-volt text-sm font-semibold transition-all cursor-pointer uppercase tracking-wider"
        >
          <span>Change Company</span>
        </button>
        <button
          type="button"
          onClick={onNewResume}
          className="flex items-center gap-2 px-6 py-3 rounded-lg border border-charcoal bg-black text-foreground hover:text-white hover:border-silver text-sm font-semibold transition-all cursor-pointer uppercase tracking-wider"
        >
          <span className="text-sm font-bold">↺</span> New Resume
        </button>
      </div>

      {/* Sourcing & Disclosures Footer */}
      <div className="mb-6 p-4 rounded-lg bg-[#0e0e0e] border border-charcoal/80 flex flex-col md:flex-row items-center justify-between gap-4 text-xs font-mono text-silver">
        <div className="flex items-center gap-3">
          <span className="w-2 h-2 rounded-full bg-volt flex-shrink-0" />
          <span>
            <strong>How this works:</strong> your resume was checked against public career information for {company.name} ({selectedRole.title}), with fixed rules. Company names belong to their owners, and HireFlow is not connected to them.
          </span>
        </div>
        <DataProvenanceModal
          triggerButtonText="Data Sources & Disclosures"
          triggerButtonClassName="px-3 py-1.5 bg-black border border-charcoal hover:border-white/50 rounded text-xs font-bold uppercase tracking-[1px] !text-white hover:text-white transition-colors cursor-pointer"
        />
      </div>

      {!useV6View && (
        <WhyThisScoreDrawer
          isOpen={isWhyScoreOpen}
          onClose={() => setIsWhyScoreOpen(false)}
          trace={result.trace}
          toolName="TalentLens"
        />
      )}
    </div>
  );
}
