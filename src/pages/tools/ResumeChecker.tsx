// ============================================================
// HireFlow — ATS Resume Roaster (Job Fit & Resume Improvement)
// Deterministic single source of truth with Quick Roast & Deep Roaster
// ============================================================

import { useScrollToResult } from '../../lib/useScrollToResult';
import React, { useState, useRef, useEffect, Suspense } from 'react';
import { ArrowLeft, X } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { PublicNavbar } from '../../components/common/PublicNavbar';
import { useProfile } from '../../features/suite/profile/ProfileContext';
import { AtsInputSection } from '../../features/ats/components/AtsInputSection';
import { ReportTabId } from '../../features/ats/components/TabBar';
import { ConfirmRequirementsModal } from '../../features/ats/components/ConfirmRequirementsModal';
import { DataProvenanceModal } from '../../components/common/DataProvenanceModal';
import { useAtsRoasterController } from '../../features/ats/hooks/useAtsRoasterController';
import { cloudRepository } from '../../lib/cloud/cloudRepository';
import { useAuthStore } from '../../features/auth/useAuthStore';
import { ResumePicker } from '../../features/resumes/ResumePicker';
import { useResumeStore } from '../../features/resumes/useResumeStore';
import { useAuditStore } from '../../features/journal/useAuditStore';
import { useMySpaceStore } from '../../features/my-space/useMySpaceStore';
import { useHandoffStore } from '../../features/handoff/useHandoffStore';
import { makeTargetKey } from '../../domain/ids';
import { sha256Hex } from '../../lib/crypto/sha256';
import { normalizeText } from '../../lib/text/normalize';
import type { AuditEntry } from '../../domain/types';
import { useIsPhone } from '../../features/mobile/useIsPhone';
import { useAppBar } from '../../features/mobile/useAppBar';
import { prefetchResumeEngine } from '../../lib/perf/prefetchTools';

// The results screen and the scoring engine load after the first scan, not with the page.
const ResumeReport = React.lazy(() => import('./ResumeReport'));
// Developer-only drawer (renders nothing outside development); it imports the engine, so it loads lazily.
const DebugDrawer = React.lazy(() => import('../../features/ats/components/DebugDrawer').then((m) => ({ default: m.DebugDrawer })));

const STAGED_MESSAGES = [
  'Reading your resume and the job description...',
  'AI is matching every requirement to your lines...',
  'Checking every quote against your resume...',
  'Calculating 7-category weights & penalty metrics...',
  'Synthesizing grounded recruiter intelligence...',
];


export function ResumeChecker() {
  const [searchParams, setSearchParams] = useSearchParams();
  const phone = useIsPhone();
  const { profile, saveFromResumeText, openDrawer } = useProfile();
  const {
    navigate,
    resumeText,
    setResumeText,
    jobText,
    setJobText,
    resumeFileName,
    setResumeFileName,
    jobFileName,
    setJobFileName,
    resumePageCount,
    setResumePageCount,
    jobPageCount,
    setJobPageCount,
    resumeExtractionMeta,
    jobExtractionMeta,
    resumeSource,
    setResumeSource,
    jobSource,
    setJobSource,
    userClearedResumeRef,
    userClearedJobRef,
    activeScanIdRef,
    targetTier,
    setTargetTier,
    experienceLevel,
    setExperienceLevel,
    fileError,
    setFileError,
    isScanning,
    stagedStageIndex,
    isFileExtracting,
    engineResult,
    setEngineResult,
    latestSnapshot,
    latestAuditEntry,
    setLatestAuditEntry,
    activeTab,
    setActiveTab,
    presentationMode,
    setPresentationMode,
    showFullReport,
    setShowFullReport,
    isConfirmModalOpen,
    setIsConfirmModalOpen,
    confirmedRequirements,
    setConfirmedRequirements,
    parsedJdData,
    setParsedJdData,
    selectedResumeMeta,
    setSelectedResumeMeta,
    detectedTargetCompany,
    detectedRoleTitle,
    jobRoleBridgeSkills,
    handleFileUpload,
    handleClearResume,
    handleClearJob,
    handleTabChange: controllerTabChange,
    handleImportTalentLensResume,
    handleAnalyze,
    handleAnswerUse,
    handleConfirmRequirements,
    handleTryAnotherJob,
    shadowNormalizedReport,
    runShadowDiagnostics,
    aiPause,
    rewriting,
    runRulesOnly,
    retryWithAi,
  } = useAtsRoasterController();

  const [lastTargetAudit, setLastTargetAudit] = useState<AuditEntry | null>(null);
  const [dismissTargetBanner, setDismissTargetBanner] = useState(false);

  // Consume handoff from other tools (Matrix, Watchlist)
  useEffect(() => {
    const handoff = useHandoffStore.getState().consume('/tools/resume-checker');
    const activeUserId = useAuthStore.getState().userId;
    if (handoff) {
      if (handoff.resumeVersionId) {
        const ver = useResumeStore.getState().versions[handoff.resumeVersionId];
        if (ver) {
          void cloudRepository.fetchSnapshot(ver.snapshotHash, activeUserId).then((snap) => {
            if (snap) {
              setResumeText(snap.text);
              setResumeFileName(ver.label);
              setSelectedResumeMeta({
                workspaceId: ver.workspaceId,
                versionId: ver.id,
                label: ver.label,
              });
            }
          });
        }
      }
      if (handoff.jdSnapshotHash) {
        void cloudRepository.fetchSnapshot(handoff.jdSnapshotHash, activeUserId).then((snap) => {
          if (snap) {
            setJobText(snap.text);
            setJobFileName('Saved Target JD');
          }
        });
      }
    }
  }, []);

  // Detect previous scan for this target
  useEffect(() => {
    if (!jobText.trim()) {
      setLastTargetAudit(null);
      return;
    }
    void (async () => {
      try {
        const snapHash = await sha256Hex(normalizeText(jobText));
        const tKey = await makeTargetKey({
          company: detectedTargetCompany,
          roleTitle: detectedRoleTitle,
          jdSnapshotHash: snapHash,
        });
        const entries = Object.values(useAuditStore.getState().entries);
        const matching = entries
          .filter((e) => e.targetKey === tKey && e.kind === 'ats_roast')
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        if (matching.length > 0) {
          setLastTargetAudit(matching[0]);
        } else {
          setLastTargetAudit(null);
        }
      } catch {
        setLastTargetAudit(null);
      }
    })();
  }, [jobText, detectedTargetCompany, detectedRoleTitle]);

  // Fetch the engine in the background once the page is idle, so Analyse starts straight away.
  useEffect(() => {
    prefetchResumeEngine();
  }, []);

  const headerRef = useRef<HTMLDivElement>(null);
  // New report: bring its top into view instead of leaving the window where the Analyse button was.
  const reportTopRef = useScrollToResult<HTMLDivElement>(engineResult);
  const tabBarRef = useRef<HTMLDivElement>(null);

  const handleTabChange = (tab: ReportTabId) => {
    void activeScanIdRef.current;
    controllerTabChange(tab);
    if (tabBarRef.current) {
      tabBarRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  };

  // The report is its own place in the browser's history (?view=report): Back returns to the inputs,
  // still filled in, instead of leaving the page.
  const reportInUrl = searchParams.get('view') === 'report';
  const reportPushed = useRef(reportInUrl && !!engineResult);
  // The report just closed with Back, so Forward can open it again while its inputs are unchanged.
  const closedReport = useRef<{ result: typeof engineResult; resumeText: string; jobText: string } | null>(null);
  useEffect(() => {
    const withView = (on: boolean) => (prev: URLSearchParams) => {
      const next = new URLSearchParams(prev);
      if (on) next.set('view', 'report');
      else next.delete('view');
      return next;
    };
    if (engineResult && !reportInUrl) {
      if (reportPushed.current) {
        reportPushed.current = false;
        closedReport.current = { result: engineResult, resumeText, jobText };
        setEngineResult(null);
        setShowFullReport(false);
      } else {
        reportPushed.current = true;
        setSearchParams(withView(true));
      }
    } else if (!engineResult && reportInUrl) {
      if (reportPushed.current) {
        reportPushed.current = false;
        navigate(-1);
      } else if (closedReport.current && closedReport.current.resumeText === resumeText && closedReport.current.jobText === jobText) {
        reportPushed.current = true;
        setEngineResult(closedReport.current.result);
      } else {
        setSearchParams(withView(false), { replace: true });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [engineResult, reportInUrl]);
  const backToInputs = React.useCallback(() => navigate(-1), [navigate]);
  useAppBar(engineResult ? 'Your report' : null, engineResult ? backToInputs : null);

  // Both stores are always read: a hook after "||" is skipped once the first is true, and React then crashes.
  const watchlist = useMySpaceStore((s) => s.watchlist);
  const savedResumes = useResumeStore((s) => s.workspaces);
  const hasSavedInputs = Object.keys(watchlist).length > 0 || Object.keys(savedResumes).length > 0;

  // Preserve lifecycle reset helper compatibility
  const resetScanOutputs = () => {
    setEngineResult(null);
    setLatestAuditEntry(null);
  };
  void resetScanOutputs;

  return (
    <div className="min-h-screen bg-black text-white pt-28 pb-20 px-4 sm:px-6 md:px-8 relative">
      <PublicNavbar />

      <div className="max-w-6xl mx-auto space-y-8 animate-fade-in">
        {/* In-Flow Navigation Bar */}
        <div className="flex max-md:hidden items-center justify-between pb-2 print:hidden">
          <button
            type="button"
            onClick={() => (engineResult ? navigate(-1) : navigate('/tools'))}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded bg-near-black border border-charcoal text-silver hover:text-white hover:border-sky/60 text-[13px] font-medium transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5 stroke-[1.5px]" />
            <span>{engineResult ? 'Change inputs' : 'All tools'}</span>
          </button>

          <div className="hidden sm:inline-flex items-center gap-2 px-3 py-1.5 rounded bg-near-black border border-charcoal text-[11px] font-semibold text-silver uppercase tracking-[1px]">
            <span>Tools</span>
            <span className="text-charcoal-deep">/</span>
            <span className="text-white">ATS Roaster</span>
          </div>
        </div>

        {/* Hero Section: intro for the input screen only, so the report reads as a clean report */}
        {!engineResult && (phone ? (
          <div data-testid="roaster-intro" style={{ marginBottom: 20 }}>
            <h1 className="hm-h1">Check your resume</h1>
            <p className="hm-lead">Get a score, the line that proves each requirement, and rewrites built only from your facts.</p>
          </div>
        ) : (
        <div className="max-w-3xl mb-8 mt-2 print:mb-4" data-testid="roaster-intro">
          <p className="text-[14px] font-medium text-sky mb-3">ATS Resume Roaster</p>
          <h1 className="text-[34px] sm:text-[48px] text-white leading-[1.08] mb-4">
            How well does your resume match, <span className="text-volt">and what should you improve?</span>
          </h1>
          <p className="text-silver text-[16px] sm:text-[17px] leading-relaxed max-w-2xl">
            Paste your resume and one job description. You get a score, the exact line that proves each requirement, and rewrites built only from your own facts.
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-[13.5px] text-silver/80">
            <span>Free with Google sign-in</span>
            <span className="h-1 w-1 rounded-full bg-charcoal-deep" aria-hidden="true" />
            <span>Scoring runs in your browser</span>
            <span className="h-1 w-1 rounded-full bg-charcoal-deep" aria-hidden="true" />
            <DataProvenanceModal
              triggerButtonText="Where the data comes from"
              triggerButtonClassName="text-sky hover:text-white text-[13.5px] font-medium transition-colors cursor-pointer inline-flex items-center gap-1"
            />
          </div>
        </div>
        ))}

        {/* Input Panel Section */}
        {!engineResult && (
          <div className="space-y-6">
            {/* Earlier Scan Banner */}
            {lastTargetAudit && !dismissTargetBanner && (
              <div className="max-w-6xl mx-auto p-3.5 rounded bg-[#10100d] border border-charcoal text-xs font-mono text-foreground flex items-center justify-between gap-3 animate-fade-in">
                <div className="flex items-center gap-2">
                  <span className="text-[#faff69] font-semibold">Earlier scan on file:</span>
                  <span>
                    Last scored {lastTargetAudit.overallScore}/100 on {new Date(lastTargetAudit.createdAt).toLocaleDateString()} with {lastTargetAudit.gaps.length} open gaps.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setDismissTargetBanner(true)}
                  className="text-silver hover:text-foreground transition-colors cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Candidate OS Resume & Target Selector Toolbar */}
            <div className={`max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-4 p-3 bg-[#10100d] border border-charcoal rounded text-xs font-mono ${hasSavedInputs ? '' : 'max-md:hidden'}`}>
              <div className="flex items-center gap-3">
                <span className="text-silver">Resume Source:</span>
                <ResumePicker
                  onSelectResume={(text, meta) => {
                    if (text) {
                      setResumeText(text);
                      setResumeFileName(meta.label);
                      setSelectedResumeMeta(meta);
                    }
                  }}
                />
              </div>
              {Object.keys(useMySpaceStore.getState().watchlist).length > 0 && (
                <div className="flex flex-wrap items-center gap-2 min-w-0 max-w-full">
                  <span className="text-silver">Target from Watchlist:</span>
                  <select
                    onChange={async (e) => {
                      const val = e.target.value;
                      if (!val) return;
                      const target = useMySpaceStore.getState().watchlist[val];
                      if (target && target.jdSnapshotHash) {
                        const snap = await cloudRepository.fetchSnapshot(
                          target.jdSnapshotHash,
                          useAuthStore.getState().userId
                        );
                        if (snap) {
                          setJobText(snap.text);
                          setJobFileName(`${target.companyName}, ${target.roleTitle || 'General'}`);
                        }
                      }
                    }}
                    className="min-w-0 max-w-full w-full sm:w-auto bg-[#141410] border border-charcoal text-foreground rounded px-2.5 py-1 text-xs outline-none focus:border-[#faff69]"
                  >
                    <option value="">Select saved target...</option>
                    {Object.values(useMySpaceStore.getState().watchlist).map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.companyName}, {t.roleTitle || 'General'}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <AtsInputSection
              resumeText={resumeText}
              jobText={jobText}
              resumeFileName={resumeFileName}
              jobFileName={jobFileName}
              resumePageCount={resumePageCount}
              jobPageCount={jobPageCount}
              targetTier={targetTier}
              experienceLevel={experienceLevel}
              isScanning={isScanning}
              isFileExtracting={isFileExtracting}
              stagedStageIndex={stagedStageIndex}
              stagedMessages={STAGED_MESSAGES}
              fileError={fileError}
              resumeSource={resumeSource}
              jobSource={jobSource}
              resumeExtractionMeta={resumeExtractionMeta}
              jobExtractionMeta={jobExtractionMeta}
              onResumeTextChange={(txt) => {
                userClearedResumeRef.current = false;
                setResumeText(txt);
                setFileError(null);
                if (!txt.trim()) {
                  setResumeFileName(null);
                  setResumePageCount(undefined);
                  setResumeSource(undefined);
                }
              }}
              onJobTextChange={(txt) => {
                userClearedJobRef.current = false;
                setJobText(txt);
                setConfirmedRequirements(null);
                setParsedJdData(null);
                setFileError(null);
                if (!txt.trim()) {
                  setJobFileName(null);
                  setJobPageCount(undefined);
                  setJobSource(undefined);
                }
              }}
              onTargetTierChange={setTargetTier}
              onExperienceLevelChange={setExperienceLevel}
              onFileUpload={handleFileUpload}
              onClearResume={handleClearResume}
              onClearJob={handleClearJob}
              onAnalyze={handleAnalyze}
              aiReading={{ pause: aiPause, onRulesOnly: runRulesOnly, onRetry: retryWithAi }}
              onImportTalentLensResume={handleImportTalentLensResume}
            />
          </div>
        )}

        {/* Results Screen */}
        {engineResult && (
          <Suspense fallback={<div role="status" className="py-16 text-center text-sm text-silver">Preparing your report…</div>}>
            <ResumeReport
              activeTab={activeTab}
              confirmedRequirements={confirmedRequirements}
              detectedRoleTitle={detectedRoleTitle}
              detectedTargetCompany={detectedTargetCompany}
              engineResult={engineResult}
              handleAnalyze={handleAnalyze}
              handleAnswerUse={handleAnswerUse}
              handleTryAnotherJob={handleTryAnotherJob}
              jobFileName={jobFileName}
              jobRoleBridgeSkills={jobRoleBridgeSkills}
              jobText={jobText}
              latestAuditEntry={latestAuditEntry}
              latestSnapshot={latestSnapshot}
              presentationMode={presentationMode}
              resumeFileName={resumeFileName}
              resumeText={resumeText}
              runShadowDiagnostics={runShadowDiagnostics}
              setActiveTab={setActiveTab}
              setIsConfirmModalOpen={setIsConfirmModalOpen}
              setParsedJdData={setParsedJdData}
              setPresentationMode={setPresentationMode}
              setShowFullReport={setShowFullReport}
              retryWithAi={retryWithAi}
              rewriting={rewriting}
              shadowNormalizedReport={shadowNormalizedReport}
              showFullReport={showFullReport}
              openDrawer={openDrawer}
              saveFromResumeText={saveFromResumeText}
              profile={profile}
              handleTabChange={handleTabChange}
              headerRef={headerRef}
              reportTopRef={reportTopRef}
              tabBarRef={tabBarRef}
            />
          </Suspense>
        )}

        {/* Legal & Data Provenance Strip */}
        <div className="max-md:hidden mt-12 p-4 rounded-lg bg-near-black border border-charcoal flex flex-col sm:flex-row items-center justify-between gap-4 text-xs font-mono text-silver">
          <div className="flex items-center gap-2.5">
            <span className="w-2 h-2 rounded-full bg-volt flex-shrink-0"></span>
            <span>
              <strong>Deterministic Matching & Fair Use:</strong> Scoring executes purely on lexical & token boundaries with zero generative hallucinations. All company benchmarks and role titles are processed under Nominative Fair Use and Section 52(1)(a) of the Indian Copyright Act (Educational research & private study).
            </span>
          </div>
          <DataProvenanceModal
            triggerButtonText="Data Sources & Disclosures"
            triggerButtonClassName="px-3 py-1.5 bg-black border border-charcoal hover:border-white/50 rounded text-xs font-bold uppercase tracking-[1px] !text-white hover:text-white transition-colors flex items-center gap-1.5 flex-shrink-0 cursor-pointer"
          />
        </div>
      </div>

      {/* Requirement Confirmation Modal (Stage 2C) */}
      {isConfirmModalOpen && parsedJdData && (
        <ConfirmRequirementsModal
          isOpen={isConfirmModalOpen}
          onClose={() => setIsConfirmModalOpen(false)}
          onConfirm={handleConfirmRequirements}
          extractedRequirements={parsedJdData.extractedRequirements || []}
          unrecognizedRequirements={parsedJdData.unrecognizedRequirements || []}
        />
      )}

      {/* Dev-Only Debug Drawer */}
      {import.meta.env.DEV && engineResult && (
        <Suspense fallback={null}>
          <DebugDrawer result={engineResult} />
        </Suspense>
      )}
    </div>
  );
}
