// ============================================================
// Resume Checker results screen. It loads after the first scan, together with the scoring engine,
// so opening the Resume Checker doesn't wait for either.
// ============================================================
// ============================================================
// HireFlow — ATS Resume Roaster (Job Fit & Resume Improvement)
// Deterministic single source of truth with Quick Roast & Deep Roaster
// ============================================================

import React, { useMemo, Suspense } from 'react';
import { RotateCcw, ArrowUpRight, Bookmark, ListChecks, Search, Star } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useProfile } from '../../features/suite/profile/ProfileContext';
import { QuickSummaryCard } from '../../features/suite/components/QuickSummaryCard';
import { buildQuickSummary } from '../../features/suite/engine/quickSummary';
import { SimulationFacts } from '../../features/suite/engine/simulateFix';
import type { ApplicationGuidance, QuickRoastProjection } from '../../features/ats/engine/types';
import { ScoreHeader } from '../../features/ats/components/ScoreHeader';
import { V6ChangesPanel, V6FirstLook, V6FitHeader, V6FixFirst, V6LevelBreakdown, V6PostTerms, V6Questions, V6RequirementTable, V6UncheckedAsks } from '../../features/ats/components/v6/V6Report';
import { RoasterNotices } from '../../features/ats/components/v6/RoasterNotices';
import { NOT_SCORED, fitScoreText, fitWithheld, provisionalText, rangeText } from '../../features/ats/v6/labels';
import { tagIndex } from '../../features/ats/v6/learning';
import { FixTheseFirst } from '../../features/ats/components/FixTheseFirst';
import { TabBar, ReportTabId } from '../../features/ats/components/TabBar';
import { OverviewTab } from '../../features/ats/components/OverviewTab';
import { SkillsTab } from '../../features/ats/components/SkillsTab';
import { AuditTab } from '../../features/ats/components/AuditTab';
import { LearningPathTab } from '../../features/ats/components/LearningPathTab';
import { RealityFactorsPanel } from '../../components/common/RealityFactorsPanel';
// Suggestions read the project and course catalogues; they only show after a scan, so they load on demand.
const JobSuggestions = React.lazy(() => import('../../features/suggest/JobSuggestions').then((m) => ({ default: m.JobSuggestions })));
import { ResumePreviewModal } from '../../components/common/ResumePreviewModal';
import { FresherChecksPanel } from '../../components/common/FresherChecksPanel';
import type { useAtsRoasterController } from '../../features/ats/hooks/useAtsRoasterController';
import { previewJdRequirementsForModal } from '../../features/ats/hooks/jdPreview';
import { useMySpaceStore } from '../../features/my-space/useMySpaceStore';
import { createAuthoritativeReportSnapshot, type AuthoritativeReportSnapshot } from '../../features/ats/engine/authoritativeSnapshot';
import { ExportDossierButton } from '../../features/dossier/ExportDossierButton';
import { AiEvidencePanel } from '@/features/ats/components/AiEvidencePanel';
import { normalizeText } from '../../lib/text/normalize';
import { useIsPhone } from '../../features/mobile/useIsPhone';
import { More } from '../../features/mobile/ui';
import { ReportScreen } from '../../features/mobile/screens/ReportScreen';
import { toast } from '../../components/ui/Toast';
import type { AuditEntry } from '../../domain/types';
import type { SuggestInput } from '../../features/suggest/suggest';
import { inputFromReport } from '../../features/suggest/input';

import { buildQuickRoastProjection, quickSummaryFromV6, deriveApplicationGuidance, buildFallbackAuditEntry } from './resumeReportModel';

/** V5.1 shadow diagnostics are an internal tool: shown in development, or with ?v51=1 / localStorage hireflow_v51=1. */
const SHOW_V51_DIAGNOSTICS: boolean = (() => {
  if (import.meta.env.DEV) return true;
  try {
    if (typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('v51') === '1') return true;
    return typeof localStorage !== 'undefined' && localStorage.getItem('hireflow_v51') === '1';
  } catch {
    return false;
  }
})();


type Controller = ReturnType<typeof useAtsRoasterController>;
type ProfileApi = ReturnType<typeof useProfile>;

export interface ResumeReportProps extends Pick<Controller, 'activeTab' | 'confirmedRequirements' | 'detectedRoleTitle' | 'detectedTargetCompany' | 'engineResult' | 'handleAnalyze' | 'handleAnswerUse' | 'handleTryAnotherJob' | 'jobFileName' | 'jobRoleBridgeSkills' | 'jobText' | 'latestAuditEntry' | 'latestSnapshot' | 'presentationMode' | 'resumeFileName' | 'resumeText' | 'runShadowDiagnostics' | 'setActiveTab' | 'setIsConfirmModalOpen' | 'setParsedJdData' | 'setPresentationMode' | 'setShowFullReport' | 'retryWithAi' | 'rewriting' | 'shadowNormalizedReport' | 'showFullReport' | 'targetTier'>, Pick<ProfileApi, 'openDrawer' | 'saveFromResumeText' | 'profile'> {
  handleTabChange: (tab: ReportTabId) => void;
  headerRef: React.RefObject<HTMLDivElement | null>;
  reportTopRef: React.RefObject<HTMLDivElement | null>;
  tabBarRef: React.RefObject<HTMLDivElement | null>;
}

export default function ResumeReport(props: ResumeReportProps) {
  const {
    activeTab,
    confirmedRequirements,
    detectedRoleTitle,
    detectedTargetCompany,
    engineResult,
    handleAnalyze,
    handleAnswerUse,
    handleTryAnotherJob,
    jobFileName,
    jobRoleBridgeSkills,
    jobText,
    latestAuditEntry,
    rewriting,
    latestSnapshot,
    presentationMode,
    resumeFileName,
    resumeText,
    runShadowDiagnostics,
    setActiveTab,
    setIsConfirmModalOpen,
    setParsedJdData,
    setPresentationMode,
    setShowFullReport,
    retryWithAi,
    shadowNormalizedReport,
    showFullReport,
    targetTier,
    openDrawer,
    saveFromResumeText,
    profile,
    handleTabChange,
    headerRef,
    reportTopRef,
    tabBarRef,
  } = props;

  const phone = useIsPhone();
  const quickRoast = useMemo<QuickRoastProjection | null>(() => {
    if (!engineResult) return null;
    return buildQuickRoastProjection(engineResult);
  }, [engineResult]);

  // Projects, certificates and open source for this post and this resume.
  const suggestInput = useMemo<SuggestInput | null>(() => {
    if (!engineResult) return null;
    const ctx = { roleTitle: detectedRoleTitle, jobText, resumeText };
    if (engineResult.v6) return inputFromReport(engineResult.v6, ctx);
    // Scans saved before the V6 report have skills but no job-post rows.
    return { ...inputFromReport({ requirements: [] }, ctx), needs: jobRoleBridgeSkills.map((s) => ({ label: s.name, skillIds: [], tag: s.isMandatory ? 'required' as const : 'preferred' as const, level: s.status === 'verified' ? 'project' as const : 'missing' as const, quote: '' })) };
  }, [engineResult, detectedRoleTitle, jobText, resumeText, jobRoleBridgeSkills]);

  const applicationGuidance = useMemo<ApplicationGuidance | null>(() => {
    if (!engineResult) return null;
    return deriveApplicationGuidance(engineResult);
  }, [engineResult]);

  const effectiveSnapshot = useMemo<AuthoritativeReportSnapshot | null>(() => {
    if (!engineResult) return null;
    if (latestSnapshot) return latestSnapshot;
    return createAuthoritativeReportSnapshot(
      engineResult,
      normalizeText(resumeText),
      normalizeText(jobText),
      {
        resumeFileName: resumeFileName || 'resume.pdf',
        targetCompany: engineResult.employerName || detectedTargetCompany,
        targetRole: detectedRoleTitle || engineResult.bestFitTier || 'Standard Role',
        candidateName: engineResult.candidateName || engineResult.audit?.contactInfo?.name || undefined,
      }
    );
  }, [engineResult, latestSnapshot, resumeText, jobText, resumeFileName, detectedTargetCompany, detectedRoleTitle]);

  const quickSummary = React.useMemo(() => {
    if (!engineResult) return null;
    const facts: SimulationFacts = {
      skillResults: engineResult.skillResults,
      baseScore: engineResult.trace?.composite ?? engineResult.score,
      wordCount: engineResult.audit.wordCount,
    };
    const summary = buildQuickSummary(facts, profile);
    const v6 = engineResult.v6;
    return v6 ? quickSummaryFromV6(v6, summary.eligibility) : summary;
  }, [engineResult, profile]);


  if (!engineResult) return null;
          const authoritativeScore = engineResult.v6 ? engineResult.v6.fit.value : engineResult.trace?.composite ?? engineResult.score;
          const v6 = engineResult.v6;
          const baseAudit: AuditEntry =
            latestAuditEntry ||
            buildFallbackAuditEntry({
              engineResult,
              quickRoast,
              effectiveSnapshot,
              quickSummary,
              detectedTargetCompany,
              detectedRoleTitle,
              resumeFileName,
              jobRoleBridgeSkills,
            });
          const effectiveAudit: AuditEntry = shadowNormalizedReport
            ? {
                ...baseAudit,
                findingsJson: {
                  ...(baseAudit.findingsJson as Record<string, any>),
                  normalizedCompetencyReport: shadowNormalizedReport,
                },
              }
            : baseAudit;

          const startingOut = Boolean(v6?.fresherRole) || (engineResult.seniorityFit?.candidateYears ?? 0) < 2;
          const editRequirements = () => {
            const pj = previewJdRequirementsForModal(resumeText, jobText, confirmedRequirements);
            if (!pj) return;
            setParsedJdData(pj);
            setIsConfirmModalOpen(true);
          };

          if (phone && v6) {
            const delta = latestAuditEntry?.delta?.overallDeltaPts;
            return (
              <div ref={reportTopRef}>
                <ReportScreen
                  report={v6}
                  targetRole={engineResult.targetRoleTitle || engineResult.jobAnalysis?.roleTitle}
                  onAnswer={handleAnswerUse}
                  rewriting={rewriting}
                  notices={<RoasterNotices result={engineResult} variant="classic" />}
                  change={delta ? `${delta > 0 ? '+' : ''}${delta} since your last scan` : null}
                  download={<ExportDossierButton audit={effectiveAudit} resumeText={resumeText} jdText={jobText} engineResult={engineResult} highlighted label="Download report" className="hm-download" />}
                  skills={
                    <>
                      <V6RequirementTable report={v6} variant="classic" onAnswer={handleAnswerUse} />
                      <V6UncheckedAsks report={v6} variant="classic" />
                      <More title="More about these skills">
                        <SkillsTab
                          skills={engineResult.skillResults}
                          inferredRecommendations={engineResult.jobAnalysis?.inferredRecommendations}
                          tagOf={((idx) => (id: string) => idx.get(id))(tagIndex(v6.requirements))}
                        />
                      </More>
                    </>
                  }
                  projects={
                    <>
                      {suggestInput && <JobSuggestions input={suggestInput} />}
                      <More title="Courses and practice for each gap">
                        <LearningPathTab result={engineResult} />
                      </More>
                    </>
                  }
                  checks={
                    <>
                      <AiEvidencePanel
                        report={engineResult.evidencePipeline}
                        rows={v6.requirements}
                        asks={v6.uncheckedAsks}
                        computerScience={v6.computerScience}
                        onRescanWithAi={retryWithAi}
                        variant="classic"
                      />
                      <V6FirstLook report={v6} variant="classic" />
                      <V6PostTerms report={v6} variant="classic" />
                      <AuditTab result={engineResult} />
                      {startingOut && (
                        <More title="Checks for freshers">
                          <FresherChecksPanel resumeText={resumeText} />
                        </More>
                      )}
                      <More title="What else decides an interview">
                        <RealityFactorsPanel />
                      </More>
                    </>
                  }
                  resumeText={resumeText}
                  jobText={jobText}
                  menu={[
                    { icon: RotateCcw, title: 'Check another job', sub: 'Keeps your resume', run: handleTryAnotherJob },
                    { icon: ListChecks, title: 'Change what this job requires', sub: 'Move or remove requirements, then check again', run: editRequirements },
                    ...(latestAuditEntry
                      ? [
                          {
                            icon: Star,
                            title: 'Save this job to my targets',
                            run: () => {
                              useMySpaceStore.getState().addWatchlistTarget({
                                targetKey: latestAuditEntry.targetKey,
                                companyName: detectedTargetCompany || 'Target Company',
                                roleTitle: detectedRoleTitle || undefined,
                                jdSnapshotHash: latestAuditEntry.jd.snapshotHash,
                              });
                              toast('success', 'Saved to your targets.');
                            },
                          },
                        ]
                      : []),
                    {
                      icon: Bookmark,
                      title: 'Save resume to my profile',
                      run: () => {
                        void saveFromResumeText(resumeText);
                        openDrawer();
                      },
                    },
                  ]}
                />
              </div>
            );
          }

          return (
          <div ref={reportTopRef} className="space-y-8 animate-fade-in">
            {/* The Fit score opens the report: score, range, grade, what is shown, quality and eligibility. */}
            {v6 && (
              <div ref={headerRef as React.RefObject<HTMLDivElement>} tabIndex={-1} className="outline-none">
                <V6FitHeader report={v6} variant="classic" targetRole={engineResult.targetRoleTitle || engineResult.jobAnalysis?.roleTitle}>
                  <RoasterNotices result={engineResult} variant="classic" />
                </V6FitHeader>
              </div>
            )}

            {/* Quick Summary Card */}
            {quickSummary && (
              <QuickSummaryCard
                summary={quickSummary}
                score={authoritativeScore}
                scoreText={v6 ? `Fit score ${fitScoreText(v6)}` : undefined}
                hideFixes={Boolean(v6)}
                isFullReportVisible={showFullReport}
                onToggleFullReport={() => setShowFullReport((prev) => !prev)}
                onFixClick={() => {
                  setPresentationMode('deep');
                  setActiveTab('skills');
                  setShowFullReport(true);
                }}
              />
            )}

            {shadowNormalizedReport && (
              <div
                data-testid="v51-experimental-panel"
                className="rounded-lg border border-info-text/40 bg-info-bg/15 p-4 space-y-3 text-xs font-mono text-foreground"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-info-text/30 pb-2">
                  <span className="font-bold text-info-text uppercase tracking-wider">
                    Experimental V5.1 Competency Intelligence
                  </span>
                  <span className="px-2 py-0.5 rounded bg-info-bg/50 text-info-text text-[10px]">
                    {shadowNormalizedReport.experimental_scoring.designation}
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[11px] text-foreground">
                  <div>
                    <span className="text-silver">Evaluation ID:</span>{' '}
                    {shadowNormalizedReport.evaluation_id}
                  </div>
                  <div>
                    <span className="text-silver">Document ID:</span>{' '}
                    {shadowNormalizedReport.document_id}
                  </div>
                  <div>
                    <span className="text-silver">Parsed Name:</span>{' '}
                    {shadowNormalizedReport.parsed_candidate_identity.candidate_name ?? 'REDACTED/MISSING'} (
                    {shadowNormalizedReport.integrity_and_confidence.identity_resolution_status})
                  </div>
                  <div>
                    <span className="text-silver">Profile ID:</span>{' '}
                    {shadowNormalizedReport.candidate_profile_id ?? 'UNBOUND'}
                  </div>
                </div>
                {shadowNormalizedReport.integrity_and_confidence.identity_conflicts.length > 0 && (
                  <div className="text-warning-text text-[11px]">
                    Identity Conflict: {shadowNormalizedReport.integrity_and_confidence.identity_conflicts.join('; ')}
                  </div>
                )}
                <div className="flex flex-wrap gap-1.5">
                  {shadowNormalizedReport.competency_inventory.map(item => (
                    <span
                      key={item.canonical_skill_id}
                      className="px-2 py-1 rounded bg-black/50 border border-info-text/30 text-[11px]"
                    >
                      {item.canonical_name}: {item.assessment_state} (
                      {item.assessed_tier_id ?? (item.assessment_state === 'PROFILE_UNAVAILABLE' ? 'PROFILE_UNAVAILABLE' : 'UNASSESSED')})
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Scanned Resume & Job Description Content Preview Banners */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <ResumePreviewModal
                resumeText={resumeText}
                fileName={resumeFileName}
                documentType="resume"
                showSnippetBanner={true}
              />
              <ResumePreviewModal
                resumeText={jobText}
                fileName={jobFileName || 'Target Job Description'}
                documentType="jd"
                showSnippetBanner={true}
              />
            </div>

            {/* Top Re-Scan Action Bar with Mode Switcher & Download Button */}
            <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-lg bg-near-black border border-charcoal shadow-level-1 print:hidden">
              <div className="flex items-center gap-3 min-w-0 text-sm">
                <span className="text-xs font-bold text-silver uppercase tracking-[1.4px]">Target:</span>
                <span className="font-bold text-white truncate">
                  {detectedRoleTitle || 'This job'}{targetTier !== 'Auto' ? ` · ${targetTier}` : ''}
                </span>

                {applicationGuidance && (
                  <span
                    className={`text-xs font-bold px-2.5 py-0.5 rounded uppercase tracking-[1px] border ${
                      applicationGuidance === 'Ready to apply'
                        ? 'bg-black text-volt border-volt/60'
                        : applicationGuidance === 'Apply after high-priority fixes'
                        ? 'bg-black text-pale-yellow border-pale-yellow/60'
                        : applicationGuidance === 'Insufficient evidence to evaluate'
                        ? 'bg-black text-silver border-charcoal'
                        : 'bg-black text-danger border-danger/60'
                    }`}
                  >
                    {applicationGuidance}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-3 flex-wrap">
                {/* Prominently Highlighted Download Complete Report Action */}
                <ExportDossierButton
                  audit={effectiveAudit}
                  resumeText={resumeText}
                  jdText={jobText} engineResult={engineResult}
                  highlighted={true}
                  label="Download ATS Roast Report"
                />

                {SHOW_V51_DIAGNOSTICS && (
                  <button
                    type="button"
                    data-testid="run-shadow-diagnostics-btn"
                    onClick={() => runShadowDiagnostics()}
                    className="px-3 py-1.5 text-xs font-mono uppercase tracking-[1px] rounded border border-info-text/50 bg-info-bg/30 text-info-text hover:border-info-text transition-colors cursor-pointer"
                  >
                    Internal diagnostics
                  </button>
                )}

                {/* Mode Switcher Toggle */}
                <div className="inline-flex rounded bg-black p-1 border border-charcoal">
                  <button
                    type="button"
                    onClick={() => setPresentationMode('quick')}
                    className={`px-3 py-1.5 text-xs font-bold uppercase tracking-[1px] rounded transition-all cursor-pointer ${
                      presentationMode === 'quick'
                        ? 'bg-near-black !text-white border border-white/25 shadow-level-4'
                        : 'text-silver hover:text-white'
                    }`}
                  >
                    Quick Roast
                  </button>
                  <button
                    type="button"
                    onClick={() => setPresentationMode('deep')}
                    className={`px-3 py-1.5 text-xs font-bold uppercase tracking-[1px] rounded transition-all cursor-pointer ${
                      presentationMode === 'deep'
                        ? 'bg-near-black !text-white border border-white/25 shadow-level-4'
                        : 'text-silver hover:text-white'
                    }`}
                  >
                    Deep Roaster
                  </button>
                </div>

                <button
                  type="button"
                  onClick={editRequirements}
                  className="px-3.5 py-2 bg-near-black hover:bg-hover-gray border border-charcoal hover:border-volt text-xs font-bold uppercase tracking-[1px] rounded text-white transition-colors flex items-center gap-1.5 cursor-pointer"
                  title="Review and adjust mandatory vs preferred requirements for this job"
                >
                  <Search className="w-3.5 h-3.5 text-volt stroke-[1.5px]" /> Confirm Requirements
                </button>

                <ResumePreviewModal
                  resumeText={resumeText}
                  fileName={resumeFileName}
                  triggerButtonText="Inspect Scanned Resume"
                  triggerClassName="px-3.5 py-2 bg-near-black hover:bg-hover-gray border border-charcoal hover:border-volt text-xs font-bold uppercase tracking-[1px] rounded text-white transition-colors flex items-center gap-1.5 cursor-pointer"
                />

                <button
                  type="button"
                  onClick={handleTryAnotherJob}
                  className="px-4 py-2 bg-near-black hover:bg-hover-gray border border-charcoal hover:border-volt text-xs font-bold uppercase tracking-[1px] rounded text-white transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-volt stroke-[1.5px]" /> Try Another Job
                </button>

                <button
                  type="button"
                  onClick={() => {
                    void saveFromResumeText(resumeText);
                    openDrawer();
                  }}
                  className="px-4 py-2 bg-black !text-white border border-white/25 hover:border-white/50 text-xs font-bold uppercase tracking-[1px] rounded transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <Bookmark className="w-3.5 h-3.5 stroke-[1.5px]" /> Save to my profile
                </button>
              </div>
            </div>

            {showFullReport && (
              <>
                {/* PRESENTATION MODE 1: QUICK ROAST */}
                {presentationMode === 'quick' && quickRoast && (
                  <div className="space-y-6 animate-fade-in">
                    {/* Score & Verdict Card */}
                    <div className="bg-near-black rounded-lg p-6 sm:p-8 border border-charcoal shadow-level-1 text-center">
                      <div className="inline-flex items-center px-3 py-1 bg-black text-volt border border-volt/60 rounded text-xs font-bold uppercase tracking-[1.4px] mb-4">
                        Grounded Quick Roast
                      </div>

                      <div className="flex items-center justify-center gap-3 mb-2">
                        {v6 && fitWithheld(v6) ? (
                          <div className="text-4xl sm:text-5xl font-black text-white" data-testid="quick-fit-score">
                            {NOT_SCORED}
                          </div>
                        ) : v6 ? (
                          <div className="text-6xl sm:text-7xl font-black font-mono text-white" data-testid="quick-fit-score">
                            {v6.fit.value}
                            <span className="text-2xl text-silver ml-1">/ 100</span>
                          </div>
                        ) : (
                        <div className="text-6xl sm:text-7xl font-black font-mono text-white">
                          {authoritativeScore}
                          <span className="text-3xl text-volt ml-1">%</span>
                        </div>
                        )}
                      </div>

                      <div className="text-xl sm:text-2xl font-bold text-white mb-2">
                        {quickRoast.oneLineVerdict}
                      </div>

                      <p className="text-sm text-silver max-w-xl mx-auto mb-6">
                        {v6 && fitWithheld(v6) ? (
                          <>No number is shown, because it would not be fair.{provisionalText(v6) && <> • {provisionalText(v6)}</>}</>
                        ) : v6 ? (
                          <>
                            Fit score range {rangeText(v6.fit)} • Grade:{' '}
                            <span className="font-bold text-white">{v6.fit.grade}</span>
                            {provisionalText(v6) && <> • {provisionalText(v6)}</>}
                          </>
                        ) : (
                          <>
                            Confidence: <span className="font-bold text-white capitalize">{engineResult.confidence}</span> • Band:{' '}
                            <span className="font-bold text-white">{engineResult.band}</span>
                          </>
                        )}
                        {applicationGuidance && (
                          <>
                            {' '}• Guidance: <span className="font-bold text-white">{applicationGuidance}</span>
                          </>
                        )}
                      </p>

                      <div className="flex justify-center items-center gap-3 flex-wrap">
                        <ExportDossierButton
                          audit={effectiveAudit}
                          resumeText={resumeText}
                          jdText={jobText} engineResult={engineResult}
                          highlighted={true}
                          label="Download ATS Roast Report"
                        />
                        {SHOW_V51_DIAGNOSTICS && (
                          <button
                            type="button"
                            data-testid="run-shadow-diagnostics-btn"
                            onClick={() => runShadowDiagnostics()}
                            className="px-3 py-2 text-xs font-mono uppercase tracking-[1px] rounded border border-info-text/50 bg-info-bg/30 text-info-text hover:border-info-text transition-colors cursor-pointer"
                          >
                            Internal diagnostics
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setPresentationMode('deep')}
                          className="group px-5 py-2.5 bg-black text-white text-xs font-bold uppercase tracking-[1.4px] rounded border border-charcoal hover:border-volt hover:text-volt transition-colors inline-flex items-center gap-2 cursor-pointer font-mono"
                        >
                          <span>Inspect Full Deep Breakdown</span>
                          <ArrowUpRight className="w-4 h-4 stroke-[2px]" />
                        </button>
                      </div>
                    </div>

                    {/* 3 Strengths & 3 Gaps Grid */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      {/* Strengths */}
                      <div className="bg-near-black rounded-lg p-6 border border-charcoal shadow-level-1">
                        <h3 className="text-base font-bold text-white uppercase tracking-tight mb-4">
                          Key Verified Strengths (Up to 3)
                        </h3>
                        <div className="space-y-3">
                          {quickRoast.strengths.length === 0 ? (
                            <p className="text-sm text-silver">No strong verified strengths detected.</p>
                          ) : (
                            quickRoast.strengths.map((s, i) => (
                              <div key={i} className="p-4 bg-black rounded-lg border border-charcoal text-sm">
                                <div className="font-bold text-white text-base">{s.title}</div>
                                <div className="text-foreground mt-1.5 italic leading-relaxed">&ldquo;{s.evidenceQuote}&rdquo;</div>
                              </div>
                            ))
                          )}
                        </div>
                      </div>

                      {/* Gaps */}
                      <div className="bg-near-black rounded-lg p-6 border border-charcoal shadow-level-1">
                        <h3 className="text-base font-bold text-danger uppercase tracking-tight mb-4">
                          Top Priority Gaps (Up to 3)
                        </h3>
                        <div className="space-y-3">
                          {quickRoast.gaps.length === 0 ? (
                            <p className="text-sm text-silver">No critical skill gaps found.</p>
                          ) : (
                            quickRoast.gaps.map((g, i) => (
                              <div key={i} className="p-4 bg-black rounded-lg border border-danger/40 text-sm">
                                <div className="font-bold text-white text-base">{g.title}</div>
                                <div className="text-danger mt-1 uppercase tracking-wider text-xs font-bold">Gap type: {g.gapType.replace(/_/g, ' ')}</div>
                              </div>
                            ))
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Prioritized Actions */}
                    <div className="bg-near-black rounded-lg p-6 border border-charcoal shadow-level-1">
                      <h3 className="text-base font-bold text-white uppercase tracking-tight mb-4 flex items-center gap-2">
                        Top Prioritized Action Items
                      </h3>
                      <div className="space-y-3">
                        {quickRoast.prioritizedActions.map((act, i) => (
                          <div key={i} className="p-4 sm:p-5 bg-black rounded-lg border border-charcoal text-sm flex items-start gap-3.5">
                            <span className="w-7 h-7 rounded-full bg-near-black border border-charcoal text-volt font-bold text-sm flex items-center justify-center shrink-0">
                              {i + 1}
                            </span>
                            <div>
                              <div className="font-bold text-white text-base">{act.title}</div>
                              <div className="text-foreground text-sm mt-1 leading-relaxed">{act.action}</div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    <Suspense fallback={null}>
                    {suggestInput && <JobSuggestions input={suggestInput} className="mt-6" />}
                    </Suspense>

                    <RealityFactorsPanel className="mt-6" />
                  </div>
                )}

                {/* PRESENTATION MODE 2: DEEP ROASTER */}
                {presentationMode === 'deep' && (
              <>
                {/* Candidate OS Progression & Actions */}
                {latestAuditEntry && (
                  <div className="p-4 rounded bg-[#10100d] border border-charcoal text-xs font-mono mb-6 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        {latestAuditEntry.delta ? (
                          <span className={`px-2.5 py-1 rounded font-bold text-sm ${
                            latestAuditEntry.delta.overallDeltaPts > 0
                              ? 'bg-[#faff69]/10 text-[#faff69] border border-[#faff69]/30'
                              : latestAuditEntry.delta.overallDeltaPts < 0
                              ? 'bg-danger-text/10 text-danger-text border border-danger-text/30'
                              : 'bg-hover-gray text-foreground'
                          }`}>
                            {latestAuditEntry.delta.overallDeltaPts >= 0 ? `+${latestAuditEntry.delta.overallDeltaPts}%` : `${latestAuditEntry.delta.overallDeltaPts}%`}
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded bg-hover-gray text-silver text-[10px] uppercase">
                            Baseline Scan
                          </span>
                        )}
                        <span className="text-foreground font-semibold">
                          {latestAuditEntry.delta
                            ? `${latestAuditEntry.delta.resolvedGapIds.length} gaps resolved · ${latestAuditEntry.delta.newGapIds.length} new`
                            : `${latestAuditEntry.gaps.length} things to improve`}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            useMySpaceStore.getState().addWatchlistTarget({
                              targetKey: latestAuditEntry.targetKey,
                              companyName: detectedTargetCompany || 'Target Company',
                              roleTitle: detectedRoleTitle || undefined,
                              jdSnapshotHash: latestAuditEntry.jd.snapshotHash,
                            });
                          }}
                          className="px-3 py-1.5 rounded border border-border-default bg-[#141410] text-foreground hover:text-[#faff69] hover:border-[#faff69]/40 transition-colors cursor-pointer"
                        >
                          Save to Watchlist
                        </button>
                        <ExportDossierButton
                          audit={effectiveAudit}
                          resumeText={resumeText}
                          jdText={jobText} engineResult={engineResult}
                          highlighted={true}
                          label="Download ATS Roast Report"
                        />
                        {SHOW_V51_DIAGNOSTICS && (
                          <button
                            type="button"
                            data-testid="run-shadow-diagnostics-btn"
                            onClick={() => runShadowDiagnostics()}
                            className="px-3 py-2 text-xs font-mono uppercase tracking-[1px] rounded border border-info-text/50 bg-info-bg/30 text-info-text hover:border-info-text transition-colors cursor-pointer"
                          >
                            Internal diagnostics
                          </button>
                        )}
                        <Link
                          to="/my-space/scans"
                          className="px-3 py-1.5 rounded border border-border-default text-silver hover:text-white transition-colors"
                        >
                          View in My Space
                        </Link>
                      </div>
                    </div>
                    {latestAuditEntry.delta && (
                      <div className="text-[10px] text-silver">
                        Progression compared to baseline audit ({latestAuditEntry.delta.baselineAuditId.slice(0, 8)}) recorded on {new Date(latestAuditEntry.delta.baselineCreatedAt).toLocaleDateString()}.
                      </div>
                    )}
                  </div>
                )}

                {/* Layout Section A: Score Header (V6 shows it at the top of the report) */}
                {!v6 && <ScoreHeader result={engineResult} headerRef={headerRef} />}

                {v6 && <V6Questions report={v6} variant="classic" onAnswer={handleAnswerUse} />}

                {/* Reality Factors (Stage 3D, Unscored) */}
                <RealityFactorsPanel className="mb-6" />

                {/* Fresher & Student Checks (Stage 4): advice for someone starting out, so not for a person with years at work */}
                {startingOut && <FresherChecksPanel resumeText={resumeText} className="mb-6" />}

                {/* Layout Section B: Fix These First */}
                {v6 ? (
                  <div className="space-y-6 mb-6">
                    <V6FixFirst report={v6} variant="classic" />
                    <V6FirstLook report={v6} variant="classic" />
                    <V6PostTerms report={v6} variant="classic" />
                  </div>
                ) : (
                  <FixTheseFirst
                    items={engineResult.fixFirst}
                  />
                )}

                {/* Target Role Skills & Project Brief Bridge */}
                <Suspense fallback={null}>
                {suggestInput && <JobSuggestions input={suggestInput} className="mb-6" />}
                </Suspense>

                {/* How the resume was read: AI + rules (every quote checked) or rules only */}
                <div className="mb-6">
                  <AiEvidencePanel
                  report={engineResult.evidencePipeline}
                  rows={v6?.requirements}
                  asks={v6?.uncheckedAsks}
                  computerScience={v6?.computerScience}
                  onRescanWithAi={retryWithAi}
                  variant="classic"
                />
                </div>

                {/* Layout Section C: Tab Bar with Exactly 4 Tabs */}
                <div className="space-y-6">
                  <TabBar
                    activeTab={activeTab}
                    skillsCount={v6 ? v6.requirements.length : engineResult.skillResults.length}
                    onTabChange={handleTabChange}
                    tabBarRef={tabBarRef}
                  />

                  {/* Tab Content Panes */}
                  <div className="min-h-[450px]">
                    {activeTab === 'overview' && (v6 ? (
                      <div className="space-y-6">
                        <V6ChangesPanel report={v6} variant="classic" rewriting={rewriting} role={detectedRoleTitle} onShowAll={(tab) => handleTabChange(tab)} />
                        <V6LevelBreakdown report={v6} variant="classic" />
                      </div>
                    ) : <OverviewTab result={engineResult} />)}
                    {activeTab === 'skills' && (
                      <div className="space-y-6">
                        {v6 && <V6RequirementTable report={v6} variant="classic" onAnswer={handleAnswerUse} />}
                        {v6 && <V6UncheckedAsks report={v6} variant="classic" />}
                        {/* The engine's per-skill detail repeats the table above, so it is folded away for V6 reports. */}
                        {v6 ? (
                          <More title="More about these skills">
                            <SkillsTab
                              skills={engineResult.skillResults}
                              inferredRecommendations={engineResult.jobAnalysis?.inferredRecommendations}
                              tagOf={((idx) => (id: string) => idx.get(id))(tagIndex(v6.requirements))}
                            />
                          </More>
                        ) : (
                          <SkillsTab skills={engineResult.skillResults} inferredRecommendations={engineResult.jobAnalysis?.inferredRecommendations} />
                        )}
                      </div>
                    )}
                    {activeTab === 'audit' && <AuditTab result={engineResult} />}
                    {activeTab === 'learning_path' && <LearningPathTab result={engineResult} />}
                  </div>
                </div>
              </>
            )}
              </>
            )}
          </div>
          );
}
