import { useState, useRef, useEffect, useMemo } from 'react';
import { requireSignIn, gatesActive } from '../../auth/signInGate';
import { pauseMessage, pausesScan, RULES_ONLY_NOTE, type AiPause } from '../aiPause';
import { useAuthStore as useAuthStatusStore } from '../../auth/useAuthStore';
import { useSearchParams, useNavigate, useLocation } from 'react-router-dom';
import { useSavedJdStore } from '@/store/savedJdStore';
import { useProfile } from '../../suite/profile/ProfileContext';
import { checkForNewVersion } from '../../../lib/pwa/registerServiceWorker';
import { extractFromFile } from '../../../lib/ats/fileExtractor';
import { validateResumeAuthenticity } from '../../../lib/resumeValidator';
import { TargetTier, ExperienceLevel, ExtractionMetaInfo } from '../components/AtsInputSection';
import type { AtsEngineResult, TargetTierId, ExperienceLevelId } from '../../../lib/ats';
import type { AtsEngineOptions } from '../engine';
import type { NormalizedCompetencyReport } from '../v51/types';
import { ReportTabId } from '../components/TabBar';
import { useTalentLensStore } from '../../../pages/demo/useTalentLensStore';
import { useAtsToolStore } from '../../../store/tools/atsStore';
import { WordLimitSource } from '../../../lib/config/limits';
import { ConfirmedRequirement } from '../components/ConfirmRequirementsModal';
import type { ModalParsedJdPreview } from './jdPreview';

// autoSync removed (cloud-first)
import type { AuthoritativeReportSnapshot } from '../engine/authoritativeSnapshot';
import { normalizeText } from '../../../lib/text/normalize';
import { detectTargetRoleTitle } from '../roleTitle';
import { asksOf, waitingLines, withAiLines, type AiLines, type RewriteState } from '../aiRewrites';
import { AI_PIPELINE } from '@/config/aiPipeline';
import { useAuditStore } from '../../journal/useAuditStore';
import type { AuditEntry } from '../../../domain/types';

export const STAGED_MESSAGES = [
  'Reading your resume and the job description...',
  'AI is matching every requirement to your lines...',
  'Checking every quote against your resume...',
  'Working out your Fit score...',
  'Preparing your report...',
  'Your score is ready. AI is writing clearer versions of your weak lines...',
];
/** Shown while the finished report waits for its rewrites; the others take turns before it. */
const WRITING_STAGE = STAGED_MESSAGES.length - 1;

/**
 * The Resume Checker's last inputs and report, so leaving for another page and coming back does not lose
 * them. Memory only: never written to storage, gone when the tab closes, and cleared on sign-out.
 */
interface CheckerMemory {
  resumeText: string;
  resumeFileName: string | null;
  jobText: string;
  jobFileName: string | null;
  engineResult: AtsEngineResult | null;
  latestSnapshot: AuthoritativeReportSnapshot | null;
  latestAuditEntry: AuditEntry | null;
  confirmedRequirements: ConfirmedRequirement[] | null;
  rewriteState: RewriteState | null;
}
let memory: CheckerMemory | null = null;
export function clearCheckerMemory(): void {
  memory = null;
}
useAuthStatusStore.subscribe((now, before) => {
  if (before.status === 'authenticated' && now.status !== 'authenticated') clearCheckerMemory();
});

export function useAtsRoasterController() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { saveFromResumeText, openDrawer } = useProfile();
  const [showFullReport, setShowFullReport] = useState(true);

  const queryCompanyId = searchParams.get('company');
  const queryRoleTitle = searchParams.get('role');
  const queryProgramId = searchParams.get('program');

  const initialStoredResume = useTalentLensStore.getState().resumeText;
  const initialStoredFileName = useTalentLensStore.getState().resumeFileName;

  const location = useLocation();
  const querySavedJdId = searchParams.get('jd');

  const initialResolvedJob = useMemo(() => {
    // Handoffs from My Space and the JD Library: a saved JD by id (?jd=) or JD text passed in route
    // state. Both win over the company/role catalogue lookup because the user picked that exact JD.
    const state = (location.state || {}) as { prefillJdText?: string; prefillJdTitle?: string };
    if (state.prefillJdText && state.prefillJdText.trim()) {
      return { text: state.prefillJdText, fileName: state.prefillJdTitle || 'Saved JD' };
    }
    if (querySavedJdId) {
      const saved = useSavedJdStore.getState().getJdById(querySavedJdId);
      if (saved) return { text: saved.text, fileName: saved.title };
    }
    // A company/role/program link is resolved by the effect below, which loads the 2 MB company catalogue
    // only when such a link is used.
    return { text: '', fileName: null as string | null };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryCompanyId, queryRoleTitle, queryProgramId, querySavedJdId]);

  const [resumeText, setResumeTextState] = useState<string>(() => {
    // Only the user's own stored resume is carried over; never the sample resume (audit C-01).
    if (memory?.resumeText) return memory.resumeText;
    if (initialStoredResume) return initialStoredResume;
    return '';
  });
  const setResumeText = (val: string) => {
    setResumeTextState(val);
  };

  // A job handed over by another page wins over the one remembered from the last visit.
  const jobHandedOver = Boolean(initialResolvedJob.text || queryCompanyId || queryRoleTitle || queryProgramId);
  const [jobText, setJobText] = useState<string>(() => {
    return jobHandedOver ? initialResolvedJob.text : memory?.jobText ?? '';
  });

  const detectedTargetCompany = useMemo(() => {
    if (queryCompanyId) return queryCompanyId;
    const match = jobText.match(/(?:Company|Employer|Organization):\s*([^\r\n,]+)/i);
    if (match && match[1]) return match[1].trim();
    return undefined;
  }, [queryCompanyId, jobText]);

  const [resumeFileName, setResumeFileName] = useState<string | null>(() => {
    if (memory?.resumeText) return memory.resumeFileName;
    if (initialStoredResume) return initialStoredFileName || 'TalentLens resume';
    return null;
  });

  const [jobFileName, setJobFileName] = useState<string | null>(() => {
    return jobHandedOver ? initialResolvedJob.fileName : memory?.jobFileName ?? null;
  });

  const [resumeSource, setResumeSource] = useState<WordLimitSource>(() => {
    if (initialStoredResume) return 'talentlens';
    return undefined;
  });

  const [jobSource, setJobSource] = useState<WordLimitSource>(() => {
    if (initialResolvedJob.text) return 'prefilled';
    return undefined;
  });

  const [resumePageCount, setResumePageCount] = useState<number | undefined>();
  const [jobPageCount, setJobPageCount] = useState<number | undefined>();
  const [resumeExtractionMeta, setResumeExtractionMeta] = useState<ExtractionMetaInfo | undefined>();
  const [jobExtractionMeta, setJobExtractionMeta] = useState<ExtractionMetaInfo | undefined>();
  const [targetTier, setTargetTier] = useState<TargetTier>('Auto');
  const [experienceLevel, setExperienceLevel] = useState<ExperienceLevel>('Auto');
  const [fileError, setFileError] = useState<string | null>(null);

  const [isScanning, setIsScanning] = useState(false);
  // Every scan is read by AI (owner decision, 24 Dec 2026): scans need a sign-in, and there is no off switch.
  // Only when the AI cannot answer (daily limit used up, busy, down) does the scan stop and offer the
  // rule engine alone, which the person then chooses. The engine re-checks every AI quote either way.
  const authStatus = useAuthStatusStore((s) => s.status);
  const signedIn = authStatus === 'authenticated' || !gatesActive();
  const useAiReading = signedIn;
  const [aiPause, setAiPause] = useState<AiPause | null>(null);
  const [stagedStageIndex, setStagedStageIndex] = useState(0);
  const [isFileExtracting, setIsFileExtracting] = useState(false);
  const reopened = searchParams.get('view') === 'report' && !jobHandedOver ? memory : null;
  const [engineResult, setEngineResult] = useState<AtsEngineResult | null>(() => reopened?.engineResult ?? null);
  const [latestSnapshot, setLatestSnapshot] = useState<AuthoritativeReportSnapshot | null>(() => reopened?.latestSnapshot ?? null);
  const [latestAuditEntry, setLatestAuditEntry] = useState<AuditEntry | null>(() => reopened?.latestAuditEntry ?? null);
  // The score is on screen first; the rewrites of the weak lines arrive after it.
  const [rewriteState, setRewriteState] = useState<RewriteState | null>(() => (reopened?.rewriteState?.status === 'loading' ? { status: 'idle' } : reopened?.rewriteState ?? null));
  const aiLinesRef = useRef<AiLines>({});
  const [shadowNormalizedReport, setShadowNormalizedReport] = useState<NormalizedCompetencyReport | null>(null);
  const [activeTab, setActiveTab] = useState<ReportTabId>('overview');
  const [presentationMode, setPresentationMode] = useState<'deep' | 'quick'>('deep');
  const [isConfirmModalOpen, setIsConfirmModalOpen] = useState(false);
  const [confirmedRequirements, setConfirmedRequirements] = useState<ConfirmedRequirement[] | null>(() => reopened?.confirmedRequirements ?? null);
  const [parsedJdData, setParsedJdData] = useState<ModalParsedJdPreview | null>(null);
  const [selectedResumeMeta, setSelectedResumeMeta] = useState<{
    workspaceId: string | null;
    versionId: string | null;
    label: string;
  }>({
    workspaceId: null,
    versionId: null,
    label: 'Custom Resume',
  });

  useEffect(() => {
    memory = { resumeText, resumeFileName, jobText, jobFileName, engineResult, latestSnapshot, latestAuditEntry, confirmedRequirements, rewriteState };
  }, [resumeText, resumeFileName, jobText, jobFileName, engineResult, latestSnapshot, latestAuditEntry, confirmedRequirements, rewriteState]);

  const jobRoleBridgeSkills = useMemo(() => {
    // V6 scans: the post's own Required rows, and "verified" means shown in work or a project.
    const v6 = engineResult?.v6;
    if (v6) {
      return v6.requirements.map((r) => ({
        name: r.label,
        isMandatory: r.tag === 'required',
        status: (r.level === 'work' || r.level === 'project' ? 'verified' : 'gap') as 'verified' | 'gap',
      }));
    }
    if (!engineResult?.skillResults) return [];
    return engineResult.skillResults.map((s: any) => ({
      name: s.canonical,
      isMandatory: s.required === 'must',
      status: (s.found && s.status === 'verified' ? 'verified' : 'gap') as 'verified' | 'gap',
    }));
  }, [engineResult?.skillResults, engineResult?.v6]);

  const detectedRoleTitle = useMemo(() => {
    return detectTargetRoleTitle(jobText, queryCompanyId);
  }, [queryCompanyId, jobText]);

  const userClearedJobRef = useRef(false);
  const userClearedResumeRef = useRef(false);
  const activeScanIdRef = useRef(0);
  /** The last scan's exact inputs, so an answer can be worked in without a second AI reading. */
  const lastRunRef = useRef<{ resume: string; jd: string; options: AtsEngineOptions; answers: Record<string, boolean> } | null>(null);

  useEffect(() => {
    const compId = searchParams.get('company');
    const rTitle = searchParams.get('role');
    const pId = searchParams.get('program');
    if (compId && (rTitle || pId)) {
      const stored = useTalentLensStore.getState().resumeText;
      const storedFile = useTalentLensStore.getState().resumeFileName;
      // Only the user's own TalentLens resume is carried over. Never substitute the sample resume
      // silently (audit C-01): with nothing stored, the resume box stays empty for the user to fill.
      if (!userClearedResumeRef.current && !resumeText && stored) {
        setResumeText(stored);
        setResumeFileName(storedFile || null);
        setResumeSource('talentlens');
      }
    }

    if ((compId || rTitle || pId) && !userClearedJobRef.current && !jobText) {
      let cancelled = false;
      void import('../../career-path/resolveTargetJob').then(({ resolveTargetJob }) => {
        if (cancelled || userClearedJobRef.current) return;
        const resolved = resolveTargetJob(compId, rTitle, pId);
        if (resolved.text) {
          setJobText((current) => current || resolved.text);
          setJobFileName(resolved.fileName);
          setJobSource('prefilled');
        }
      });
      return () => {
        cancelled = true;
      };
    }
  }, [searchParams]);

  useEffect(() => {
    if (!isScanning) {
      setStagedStageIndex(0);
      return;
    }
    if (rewriteState?.status === 'loading') {
      setStagedStageIndex(WRITING_STAGE);
      return;
    }
    const timer = setInterval(() => {
      setStagedStageIndex((prev) => (prev + 1) % WRITING_STAGE);
    }, 600);
    return () => clearInterval(timer);
  }, [isScanning, rewriteState?.status]);

  const clearPriorUploadState = (type: 'resume' | 'job') => {
    activeScanIdRef.current += 1;
    setEngineResult(null);
    setLatestSnapshot(null);
    setLatestAuditEntry(null);
    setShadowNormalizedReport(null);
    setShowFullReport(false);
    if (type === 'resume') {
      userClearedResumeRef.current = true;
      setResumeTextState('');
      setResumeFileName(null);
      setResumePageCount(undefined);
      setResumeExtractionMeta(undefined);
      setResumeSource(undefined);
    } else {
      userClearedJobRef.current = true;
      setJobText('');
      setJobFileName(null);
      setJobPageCount(undefined);
      setJobExtractionMeta(undefined);
      setJobSource(undefined);
      setConfirmedRequirements(null);
      setParsedJdData(null);
    }
  };

  const handleFileUpload = async (file: File, type: 'resume' | 'job') => {
    setIsFileExtracting(true);
    setFileError(null);
    try {
      const outcome = await extractFromFile(file);
      if (!outcome.ok) {
        let msg = outcome.message;
        if (outcome.reason === 'image-only') {
          msg =
            'Scanned / Image-Only Document: This file contains raster images without selectable text. ATS engines require digital text. Please export your resume directly as a text PDF from Google Docs / Microsoft Word, or switch to the Paste Text tab.';
        } else if (outcome.reason === 'encrypted') {
          msg = 'Password Protected File: This document is encrypted and cannot be processed without a password.';
        } else if (outcome.reason === 'corrupt') {
          msg = 'Corrupt File Signature: File structure is damaged or invalid. Please re-export or re-save the document.';
        }
        clearPriorUploadState(type);
        setFileError(msg);
        return;
      }

      const meta: ExtractionMetaInfo = {
        confidencePct: Math.round(outcome.data.confidence * 100),
        methodLabel:
          outcome.data.method === 'pdf-text'
            ? 'PDF Text'
            : outcome.data.method === 'docx'
            ? 'DOCX XML'
            : 'Local Text',
        warnings: outcome.data.warnings || [],
      };

      if (type === 'resume') {
        const validity = validateResumeAuthenticity(outcome.data.text);
        if (!validity.isValid) {
          clearPriorUploadState('resume');
          setFileError(
            validity.reason ||
              'Uploaded file is not a resume. It lacks standard resume sections (Experience, Education, Skills).'
          );
          return;
        }
        userClearedResumeRef.current = false;
        setResumeTextState(outcome.data.text);
        setResumeFileName(file.name);
        setResumePageCount(outcome.data.pages);
        setResumeExtractionMeta(meta);
        setResumeSource('upload');
      } else {
        userClearedJobRef.current = false;
        setJobText(outcome.data.text);
        setJobFileName(file.name);
        setJobPageCount(outcome.data.pages);
        setJobExtractionMeta(meta);
        setJobSource('upload');
        setConfirmedRequirements(null);
        setParsedJdData(null);
      }
    } catch (err: any) {
      clearPriorUploadState(type);
      setFileError(err?.message || 'Error processing uploaded file.');
    } finally {
      setIsFileExtracting(false);
    }
  };

  const handleClearResume = () => {
    activeScanIdRef.current += 1;
    userClearedResumeRef.current = true;
    setIsScanning(false);
    setResumeText('');
    setResumeFileName(null);
    setResumePageCount(undefined);
    setResumeExtractionMeta(undefined);
    setResumeSource(undefined);
    setEngineResult(null);
    setLatestSnapshot(null);
    setLatestAuditEntry(null);
    setShadowNormalizedReport(null);
    setShowFullReport(false);
    setFileError(null);
  };

  const handleClearJob = () => {
    activeScanIdRef.current += 1;
    userClearedJobRef.current = true;
    setIsScanning(false);
    setJobText('');
    setJobFileName(null);
    setJobPageCount(undefined);
    setJobExtractionMeta(undefined);
    setJobSource(undefined);
    setEngineResult(null);
    setLatestSnapshot(null);
    setLatestAuditEntry(null);
    setShadowNormalizedReport(null);
    setShowFullReport(false);
    setFileError(null);
    setConfirmedRequirements(null);
    setParsedJdData(null);
  };

  const handleTabChange = (tab: ReportTabId) => {
    setActiveTab(tab);
  };

  const handleImportTalentLensResume = (text: string, fileName: string) => {
    userClearedResumeRef.current = false;
    setResumeText(text);
    setResumeFileName(fileName || 'TalentLens resume');
    setResumePageCount(1);
    setResumeSource('talentlens');
    setFileError(null);
  };

  /**
   * Asks AI for this scan's rewrites and puts them on the report. The score never changes. Settles to the finished
   * result, or null when nothing was added.
   */
  const loadRewrites = async (result: AtsEngineResult, resume: string, jd: string, names: { targetCompany?: string; targetRole: string; candidateName?: string }): Promise<AtsEngineResult | null> => {
    const scanId = activeScanIdRef.current;
    const lines = result.v6 ? waitingLines(result.v6) : [];
    if (!result.v6 || lines.length === 0) {
      setRewriteState({ status: 'ready' });
      return null;
    }
    setRewriteState({ status: 'loading' });
    const { requestRewrites } = await import('@/lib/ai/rewriteClient');
    const out = await requestRewrites({ role: names.targetRole, asks: asksOf(result.v6), lines, resumeText: resume });
    if (activeScanIdRef.current !== scanId) return null;
    if (!out.ok) {
      setRewriteState({ status: 'failed', message: out.message });
      return null;
    }
    aiLinesRef.current = { ...aiLinesRef.current, ...out.lines };
    const done = withAiLines(result, out.lines);
    const { createAuthoritativeReportSnapshot } = await import('../engine/authoritativeSnapshot');
    if (activeScanIdRef.current !== scanId) return null;
    setEngineResult(done);
    setLatestSnapshot(createAuthoritativeReportSnapshot(done, resume, jd, { resumeFileName: resumeFileName || 'Pasted Resume', ...names }));
    setRewriteState({ status: 'ready' });
    return done;
  };
  /** "Get rewrites": the scan ran without AI, or the rewrites did not arrive. */
  const getRewrites = () => {
    const run = lastRunRef.current;
    const result = engineResult;
    const resume = run?.resume ?? normalizeText(resumeText);
    const jd = run?.jd ?? normalizeText(jobText);
    if (!result || !requireSignIn('roaster')) return;
    void loadRewrites(result, resume, jd, {
      targetCompany: result.employerName || detectedTargetCompany,
      targetRole: detectedRoleTitle || result.bestFitTier || 'Target Role',
      candidateName: result.candidateName || result.audit?.contactInfo?.name || undefined,
    }).then((done) => done && putOnEntry(done, resume, jd));
  };
  /** Downloads read the saved scan, so the copy in memory gets the rewrites too. What is stored is left as it was. */
  const putOnEntry = async (result: AtsEngineResult, resume: string, jd: string) => {
    const { atsToAuditInput } = await import('../journalAdapter');
    setLatestAuditEntry((entry) => {
      if (!entry) return entry;
      const was = entry.findingsJson as { targetCompany?: string; targetRole?: string; candidateName?: string };
      const { findings } = atsToAuditInput({ result, resumeText: resume, jdText: jd, source: 'paste', targetCompany: was.targetCompany, targetRole: was.targetRole, candidateName: was.candidateName });
      return { ...entry, findingsJson: JSON.parse(JSON.stringify(findings)) };
    });
  };

  const executeAnalysis = (confirmedList?: ConfirmedRequirement[], opts: { rulesOnly?: boolean } = {}) => {
    // Scans need a Google sign-in (owner decision, 17 Dec 2026): the result is saved to My Space.
    if (!requireSignIn('roaster')) return;
    const currentScanId = ++activeScanIdRef.current;
    setAiPause(null);
    setIsScanning(true);
    setFileError(null);
    setLatestSnapshot(null);
    setLatestAuditEntry(null);
    setShadowNormalizedReport(null);
    setRewriteState(null);
    aiLinesRef.current = {};
    setActiveTab('overview');

    const tierMap: Record<string, TargetTierId> = {
      'Top Product': 'top_product',
      'Startup / Unicorn': 'startup_unicorn',
      'Service / MNC': 'service_mnc',
    };
    const levelMap: Record<string, ExperienceLevelId> = {
      Fresher: 'fresher',
      '1-3 yrs': '1-3',
      '3-6 yrs': '3-6',
      '6+ yrs': '6+',
    };

    const mappedTier = tierMap[targetTier] || 'auto';
    const mappedLevel = levelMap[experienceLevel] || 'auto';

    setTimeout(async () => {
      if (activeScanIdRef.current !== currentScanId) {
        return;
      }
      try {
        const activeRequirements = confirmedList || confirmedRequirements || undefined;
        // Text pasted from a job board or a PDF arrives with its line breaks gone. Give them back before
        // anything reads it, so the AI, the engine and the highlights all work on the same lines.
        const { repairJobText, repairResumeText } = await import('../engine/pastedText');
        const normalizedResume = repairResumeText(normalizeText(resumeText));
        const normalizedJd = repairJobText(normalizeText(jobText));
        // One AI reading of the whole resume + JD (redacted before it leaves the browser). The engine
        // re-checks every quote; if the AI is off, out of quota or slow, the scan runs on rules alone.
        // The scoring engine, AI client and audit adapter load here, on the first scan, not with the page.
        const [{ runAtsEngine }, { requestAiEvidence }, { createAuthoritativeReportSnapshot }, { atsToAuditInput }] = await Promise.all([
          import('../../../lib/ats'),
          import('@/lib/ai/aiExtractionClient'),
          import('../engine/authoritativeSnapshot'),
          import('../journalAdapter'),
        ]);
        const aiOutcome = opts.rulesOnly
          ? ({ ok: false, reason: 'rules_only', message: RULES_ONLY_NOTE } as const)
          : useAiReading
            ? await requestAiEvidence(normalizedResume, normalizedJd)
            : ({ ok: false, reason: 'off', message: 'This scan used the rule engine in your browser. Sign in with Google to add AI reading.' } as const);
        if (activeScanIdRef.current !== currentScanId) {
          return;
        }
        // The AI could not answer: stop here and let the person choose the rule engine or try again.
        if (!aiOutcome.ok && pausesScan(aiOutcome.reason)) {
          setAiPause({ reason: aiOutcome.reason, message: pauseMessage(aiOutcome.message) });
          return;
        }
        const engineOptions: AtsEngineOptions = {
          aiEvidence: aiOutcome.ok ? { provider: aiOutcome.provider, model: aiOutcome.model, extraction: aiOutcome.extraction } : null,
          aiUnavailableReason: aiOutcome.ok ? undefined : aiOutcome.message,
          today: new Date(),
          tier: mappedTier,
          level: mappedLevel,
          resumeSource,
          jdSource: jobSource,
          confirmedRequirements: activeRequirements ? activeRequirements.map((r) => ({ id: r.id, text: r.text, type: r.type })) : undefined,
          confirmedInBox: Boolean(activeRequirements),
        };
        const response = runAtsEngine(normalizedResume, normalizedJd, engineOptions);

        if (activeScanIdRef.current !== currentScanId) {
          return;
        }

        if (!response.success) {
          setEngineResult(null);
          const isPdf = (resumeFileName || '').toLowerCase().endsWith('.pdf');
          const scannedHint =
            isPdf && response.error === 'UNREADABLE_RESUME'
              ? ' If this is a scanned or image-only PDF, export a text-based PDF, upload DOCX, or paste your resume text.'
              : '';
          setFileError(`${response.message}${scannedHint}`);
          return;
        }

        lastRunRef.current = { resume: normalizedResume, jd: normalizedJd, options: engineOptions, answers: {} };
        const effectiveTargetCompany = response.result.employerName || detectedTargetCompany;
        const effectiveTargetRole = detectedRoleTitle || response.result.bestFitTier || 'Target Role';
        const candidateName = response.result.candidateName || response.result.audit?.contactInfo?.name || undefined;
        const snapshot = createAuthoritativeReportSnapshot(
          response.result,
          normalizedResume,
          normalizedJd,
          {
            resumeFileName: resumeFileName || 'Pasted Resume',
            targetCompany: effectiveTargetCompany,
            targetRole: effectiveTargetRole,
            candidateName,
          }
        );
        setLatestAuditEntry(null);
        setShadowNormalizedReport(null);

        // Only a scan AI could read goes on to ask for rewrites by itself; a rules-only scan offers the button.
        const writing = aiOutcome.ok
          ? loadRewrites(response.result, normalizedResume, normalizedJd, { targetCompany: effectiveTargetCompany, targetRole: effectiveTargetRole, candidateName })
          : (setRewriteState(opts.rulesOnly ? { status: 'idle' } : null), Promise.resolve(null));

        void (async () => {
          try {
            // A saved scan is written once and never changed, so it waits a short while to be saved with its rewrites.
            const late = new Promise<null>((r) => setTimeout(() => r(null), AI_PIPELINE.saveWaitMs));
            const rewritten = await Promise.race([writing.catch(() => null), late]);
            const auditInput = atsToAuditInput({
              result: rewritten ?? response.result,
              resumeText: normalizedResume,
              jdText: normalizedJd,
              source: (resumeSource === 'upload' ? 'upload' : 'paste') as any,
              workspaceId: null,
              resumeVersionId: null,
              resumeLabel: resumeFileName || 'Scanned Resume',
              targetCompany: effectiveTargetCompany,
              targetRole: effectiveTargetRole,
              candidateName,
            });
            const { entry } = await useAuditStore.getState().record(auditInput);
            if (activeScanIdRef.current === currentScanId) {
              setLatestAuditEntry(entry);
              if (!rewritten) {
                const done = await writing.catch(() => null);
                if (done && activeScanIdRef.current === currentScanId) await putOnEntry(done, normalizedResume, normalizedJd);
              }
            }
          } catch (recordErr) {
            console.warn('Candidate OS audit record notice:', recordErr);
          }
        })();

        const missingCount = response.result.skillResults.filter((s) => !s.found).length;
        const matchedCount = response.result.skillResults.length - missingCount;
        useAtsToolStore.getState().addHistoryEntry({
          resumeFileName: resumeFileName || 'Pasted Resume',
          targetRole: effectiveTargetRole,
          score: response.result.score,
          matchedCount,
          missingCount,
          specVersion: response.result.specVersion,
          engineVersion: response.result.engineVersion,
          specFingerprint: response.result.specFingerprint,
          candidateName,
          targetCompany: effectiveTargetCompany,
          seniorityStatus: response.result.seniorityMatchResult?.status,
          isEligible: response.result.seniorityMatchResult?.isEligible,
          authoritativeSnapshot: snapshot,
        });

        // The report opens with its rewrites in place, or without them when they take too long (owner decision, 27 Dec 2026).
        const settled = await Promise.race([
          writing.then((done) => done ?? 'none', () => 'none' as const),
          new Promise<'late'>((r) => setTimeout(() => r('late'), AI_PIPELINE.reportHoldMs)),
        ]);
        if (activeScanIdRef.current !== currentScanId) return;
        if (typeof settled === 'string') {
          setEngineResult(response.result);
          setLatestSnapshot(snapshot);
        }
        setShowFullReport(true);
      } catch (err: any) {
        if (activeScanIdRef.current === currentScanId) {
          setEngineResult(null);
          setFileError(err?.message || 'Calculation exception during ATS parsing.');
        }
      } finally {
        if (activeScanIdRef.current === currentScanId) {
          setIsScanning(false);
        }
      }
    }, 1200);
  };

  /** One Yes / No answer: the same scan is worked out again with it. Nothing is sent anywhere. */
  const handleAnswerUse = async (key: string, yes: boolean) => {
    const run = lastRunRef.current;
    if (!run) return;
    const scanId = activeScanIdRef.current;
    run.answers = { ...run.answers, [key]: yes };
    const [{ runAtsEngine }, { createAuthoritativeReportSnapshot }, { atsToAuditInput }] = await Promise.all([
      import('../../../lib/ats'),
      import('../engine/authoritativeSnapshot'),
      import('../journalAdapter'),
    ]);
    const response = runAtsEngine(run.resume, run.jd, { ...run.options, useAnswers: run.answers });
    if (activeScanIdRef.current !== scanId || !response.success) return;
    response.result = withAiLines(response.result, aiLinesRef.current);
    const names = {
      targetCompany: response.result.employerName || detectedTargetCompany,
      targetRole: detectedRoleTitle || response.result.bestFitTier || 'Target Role',
      candidateName: response.result.candidateName || response.result.audit?.contactInfo?.name || undefined,
    };
    setEngineResult(response.result);
    setLatestSnapshot(createAuthoritativeReportSnapshot(response.result, run.resume, run.jd, { resumeFileName: resumeFileName || 'Pasted Resume', ...names }));
    // Downloads use the report on screen until the settled one is saved.
    setLatestAuditEntry(null);
    if ((response.result.v6?.questions ?? []).length > 0) return;
    try {
      const input = atsToAuditInput({
        result: response.result,
        resumeText: run.resume,
        jdText: run.jd,
        source: (resumeSource === 'upload' ? 'upload' : 'paste') as any,
        workspaceId: null,
        resumeVersionId: null,
        resumeLabel: resumeFileName || 'Scanned Resume',
        ...names,
      });
      const said = Object.values(run.answers);
      // Saved for My Space; the page keeps showing this report, not a "change since your last scan".
      await useAuditStore.getState().record({ ...input, engineVersion: `${input.engineVersion}+confirmed.${said.filter(Boolean).length}.${said.length}` });
    } catch (err) {
      console.warn('Candidate OS audit record notice:', err);
    }
  };

  const handleAnalyze = () => {
    checkForNewVersion();
    if (!resumeText.trim() || !jobText.trim()) return;
    if (!confirmedRequirements) {
      void import('./jdPreview').then(({ previewJdRequirementsForModal }) => {
        const preview = previewJdRequirementsForModal(resumeText, jobText);
        // Text that cannot be read: the scan itself says what is wrong with it.
        if (!preview) return executeAnalysis();
        setParsedJdData(preview);
        setIsConfirmModalOpen(true);
      });
      return;
    }
    executeAnalysis(confirmedRequirements);
  };

  const handleConfirmRequirements = (
    confirmed: ConfirmedRequirement[],
    hasCustomizations = false
  ) => {
    if (!hasCustomizations) {
      setConfirmedRequirements(null);
      executeAnalysis(undefined);
      return;
    }
    setConfirmedRequirements(confirmed);
    executeAnalysis(confirmed);
  };

  /** After the AI could not answer: the person chose the rule engine alone for this scan. */
  const runRulesOnly = () => executeAnalysis(confirmedRequirements || undefined, { rulesOnly: true });
  /** After the AI could not answer: try the AI again. */
  const retryWithAi = () => executeAnalysis(confirmedRequirements || undefined);

  const handleTryAnotherJob = () => {
    handleClearJob();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const runShadowDiagnostics = async (override?: { resume?: string; jd?: string; candidateProfileId?: string | null; candidateProfileDisplayName?: string | null }) => {
    const rText = normalizeText(override?.resume ?? resumeText);
    const jText = normalizeText(override?.jd ?? jobText);
    if (!rText.trim() || !jText.trim()) return null;
    const { runAtsWithShadowDiagnostics } = await import('../engine');
    const bundle = runAtsWithShadowDiagnostics(rText, jText, {
      tier: targetTier as TargetTierId,
      level: experienceLevel as ExperienceLevelId,
    });
    if (bundle.shadow.status === 'SUCCEEDED') {
      // Data minimization: strip session_user_id before attaching to UI/stored audit diagnostics
      const report: NormalizedCompetencyReport = {
        ...bundle.shadow.evaluation.normalizedReport,
        session_user_id: null,
      };
      setShadowNormalizedReport(report);
      return report;
    }
    return null;
  };

  return {
    useAiReading,
    aiPause,
    runRulesOnly,
    retryWithAi,
    rewriting: rewriteState ? { ...rewriteState, onGet: getRewrites } : undefined,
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
    setEngineResult,
    setLatestAuditEntry,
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
    latestSnapshot,
    latestAuditEntry,
    shadowNormalizedReport,
    runShadowDiagnostics,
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
    handleTabChange,
    handleImportTalentLensResume,
    handleAnalyze,
    handleAnswerUse,
    handleConfirmRequirements,
    handleTryAnotherJob,
    executeAnalysis,
  };
}
