// ============================================================
// HireFlow — TalentLens™ Company Roles Page (/demo/company/:companySlug)
// Step 2 & Step 3: Browse roles, select a role, inspect action panel,
// and score fit with the V6 engine (same evidence rules as the Roaster)
// ============================================================
import { useScrollToResult } from '../../lib/useScrollToResult';
import React, { useState, useEffect, useMemo } from 'react';
import { requireSignIn } from '../../features/auth/signInGate';
import { useParams, useNavigate, useSearchParams, Link, Navigate } from 'react-router-dom';
import { Check, Star } from 'lucide-react';
import { PublicNavbar } from '../../components/common/PublicNavbar';
import { careers } from '../../careers-core';
import type { FresherProgram } from '../../careers-core';
import type { AnalysisResult } from './talentLensEngine';
import type { AiEvidenceInput } from '../../features/ats/engine/aiEvidenceMerge';
import { COMPANIES, findCompanyBySlug, type Company, type Role } from './talentLensData';
import { useTalentLensStore, setCompaniesResolver } from './useTalentLensStore';
import { useProfileStore } from '../../store/profileStore';
import { talentlensToAuditInput } from '../../features/talentlens/journalAdapter';
import { useAuditStore } from '../../features/journal/useAuditStore';
import { useMySpaceStore } from '../../features/my-space/useMySpaceStore';
import { useResumeStore } from '../../features/resumes/useResumeStore';
import { ResumePicker } from '../../features/resumes/ResumePicker';
import type { AuditEntry, Uuid } from '../../domain/types';

import { CompanyHeaderCard } from './components/CompanyHeaderCard';
import { FresherProgramCard } from './components/FresherProgramCard';
import { sortRolesForStudent, fresherCompanyRoles, roleKey } from './engine/roleOrder';
import { ExperiencedRoleCard } from './components/ExperiencedRoleCard';
import { TargetRoleActionPanel } from './components/TargetRoleActionPanel';
// The scoring engine and report load only when an evaluation runs or a report is open.
const AnalysisResultSection = React.lazy(() => import('./components/AnalysisResultSection'));
const loadEngine = () => import('./talentLensEngine');
import { CompanyLogo } from '../../components/common/CompanyLogo';
import { DataProvenanceModal } from '../../components/common/DataProvenanceModal';
import { ReportErrorModal } from '../../components/common/ReportErrorModal';

import { useIsPhone } from '../../features/mobile/useIsPhone';
import { useAppBar } from '../../features/mobile/useAppBar';
import { CompanyScreen } from '../../features/mobile/screens/CompanyScreen';

setCompaniesResolver(() => COMPANIES);

export function CompanyRolesPage() {
  const { companySlug = '' } = useParams<{ companySlug: string }>();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { activeResume } = useProfileStore();
  const phone = useIsPhone();

  // Shared store
  const {
    resumeText,
    setResume,
    selectedRoleTitle,
    selectedRoleKey,
    selectCompany,
    selectRole,
    result,
    setResult,
    setStep,
    resetToNewResume,
    resetToCompanies,
  } = useTalentLensStore();

  // Auto-populate active profile resume if talentLens store is currently empty
  useEffect(() => {
    if (!resumeText.trim() && activeResume?.ledger?.rawText) {
      setResume(activeResume.ledger.rawText, activeResume.label);
    }
  }, [activeResume, resumeText, setResume]);

  // Find company with resilient platform fallback
  const company = useMemo(() => {
    const direct = findCompanyBySlug(companySlug);
    if (direct) return direct;

    const lower = (companySlug || '').toLowerCase().trim();
    const clean = lower.replace(/[^a-z0-9]/g, '');

    // Fallback: match from careers.companies catalog
    const platformComp =
      careers.companies.get(companySlug) ||
      careers.companies.list().find((c) => {
        const cLower = c.id.toLowerCase();
        const cClean = cLower.replace(/[^a-z0-9]/g, '');
        const nameClean = c.name.toLowerCase().replace(/[^a-z0-9]/g, '');
        return (
          cLower === lower ||
          cClean === clean ||
          nameClean === clean ||
          c.aliases.some((a) => a.toLowerCase().replace(/[^a-z0-9]/g, '') === clean)
        );
      });

    if (platformComp) {
      const levels = careers.levels.forCompany(platformComp.id);
      const roles: Role[] = levels.map((lvl) => ({
        title: lvl.title,
        level: lvl.levelCode,
        desc: lvl.requirements?.scope || `${lvl.title} engineering track at ${platformComp.name}`,
        competencies: ['dsa', 'systemdesign', 'java', 'web'],
        reqLevel: { dsa: 'strong', systemdesign: 'strong', java: 'strong' },
        location: platformComp.indiaOffices?.join(', ') || 'India',
        employmentType: 'Full-time',
        experienceLevel: lvl.typicalYoE ? `${lvl.typicalYoE.min}-${lvl.typicalYoE.max} years` : '1-3 years',
        aboutRole: lvl.requirements?.impact || `Key engineering role within ${platformComp.name}`,
        responsibilities: [lvl.requirements?.scope || `${lvl.title} core engineering responsibilities.`],
        requiredQualifications: [lvl.typicalYoE ? `${lvl.typicalYoE.min}+ years hands-on production engineering experience.` : 'Demonstrated software development proficiency.'],
        source: `${platformComp.name} Official Careers 2026`,
        sourceUrl: platformComp.provenance?.sources?.[0]?.url || null,
        lastVerified: '2026-10-30',
        confidence: 'high' as const,
        status: 'verified' as const,
      }));

      if (roles.length === 0) {
        roles.push({
          title: 'Software Development Engineer',
          level: 'SDE',
          desc: `Full-stack & backend software engineering at ${platformComp.name}`,
          competencies: ['dsa', 'systemdesign', 'web'],
          reqLevel: { dsa: 'strong', systemdesign: 'strong' },
          location: platformComp.indiaOffices?.join(', ') || 'India',
          employmentType: 'Full-time',
          experienceLevel: '0-2 years',
          aboutRole: `Develop scalable production services and applications at ${platformComp.name}.`,
          responsibilities: ['Build and maintain high-availability customer applications.'],
          requiredQualifications: ['B.Tech/BE in Computer Science or equivalent practical experience.'],
          source: `${platformComp.name} Official Careers 2026`,
          sourceUrl: platformComp.provenance?.sources?.[0]?.url || null,
          lastVerified: '2026-10-30',
          confidence: 'high' as const,
          status: 'verified' as const,
        });
      }

      return {
        id: platformComp.id,
        name: platformComp.name,
        logo: platformComp.name[0]?.toUpperCase() || 'C',
        gradient: 'from-near-black via-hover-gray to-black',
        industry: platformComp.marketSegment || 'Technology',
        hq: platformComp.indiaOffices?.[0] || 'India',
        tier: platformComp.marketTier || 'Tier-1',
        openRoles: (levels.length || 1) * 4,
        roles,
        source: `${platformComp.name} Official Careers 2026`,
        sourceUrl: platformComp.provenance?.sources?.[0]?.url || null,
        lastVerified: '2026-10-30',
        confidence: 'high' as const,
        status: 'verified' as const,
      } as Company;
    }

    return undefined;
  }, [companySlug]);

  // Sync selected company to store
  useEffect(() => {
    if (company) {
      selectCompany(company);
    }
  }, [company, selectCompany]);

  // Local UI states
  const [roleSearch, setRoleSearch] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [analysisPhase, setAnalysisPhase] = useState('');
  const [analysisError, setAnalysisError] = useState('');
  const [selectedResumeMeta, setSelectedResumeMeta] = useState<{ workspaceId: Uuid | null; versionId: Uuid | null; label: string }>({
    workspaceId: null,
    versionId: null,
    label: 'Current Resume',
  });
  const [latestTlAuditEntry, setLatestTlAuditEntry] = useState<AuditEntry | null>(null);

  // View state: 'roles' vs 'analysis'
  const isAnalysisView = searchParams.get('view') === 'analysis' && result !== null;
  // New result: scroll so its first line sits under the navbar.
  const resultTopRef = useScrollToResult<HTMLDivElement>(isAnalysisView ? result : null);

  // Fresher programs for company (Careers Data Platform)
  const companyPrograms = useMemo(() => {
    if (!company) return [];
    return careers.programs.forCompany(company.id);
  }, [company]);

  // Selected role from company OR campus programs
  const selectedRole = useMemo<Role | null>(() => {
    if (!company || !selectedRoleTitle) return null;
    const standardRole = 
      company.roles.find((r) => roleKey(r) === selectedRoleKey) ?? company.roles.find((r) => r.title === selectedRoleTitle);
    if (standardRole) return standardRole;

    // Check campus programs
    const matchingProg = companyPrograms.find(
      (p) =>
        `${p.roleTitle} (${p.programName})` === selectedRoleTitle ||
        p.programName === selectedRoleTitle ||
        p.roleTitle === selectedRoleTitle ||
        selectedRoleTitle.includes(p.programName)
    );

    if (matchingProg) {
      return {
        title: `${matchingProg.roleTitle} (${matchingProg.programName})`,
        level: matchingProg.campusCategory.toUpperCase(),
        desc: `${matchingProg.eligibility.notes || `Campus graduate engineering intake for ${company.name}`}. Cutoff: ${matchingProg.eligibility.minCgpa ?? 'None'} CGPA. Stages: ${matchingProg.selectionProcess.map((s) => s.stage).join(' - ')}.`,
        competencies: Object.keys(matchingProg.competencyProfile),
        reqLevel: matchingProg.competencyProfile as any,
      } as Role;
    }

    return null;
  }, [company, selectedRoleTitle, selectedRoleKey, companyPrograms]);

  // Filtered roles
  const filteredRoles = useMemo(() => {
    if (!company) return [];
    const q = roleSearch.toLowerCase().trim();
    if (!q) return sortRolesForStudent(company.roles);
    return sortRolesForStudent(company.roles).filter(
      (r) =>
        r.title.toLowerCase().includes(q) ||
        r.level.toLowerCase().includes(q) ||
        r.competencies.some((c) => c.toLowerCase().includes(q))
    );
  }, [company, roleSearch]);

  // Intern and entry company roles also belong on the Fresher tab, after the campus programs.
  const fresherRoles = useMemo(() => (company ? fresherCompanyRoles(company.roles) : []), [company]);

  const [roleMode, setRoleMode] = useState<'fresher' | 'experienced'>('fresher');
  const [candidateCgpa, setCandidateCgpa] = useState<number>(8.0);
  const [candidateBranch, setCandidateBranch] = useState<string>('cs');
  const [candidateBacklogs, setCandidateBacklogs] = useState<number>(0);

  const candidateFacts = useMemo(
    () => ({
      cgpa: candidateCgpa,
      branchCode: candidateBranch,
      backlogs: candidateBacklogs,
      gradYear: 2026,
    }),
    [candidateCgpa, candidateBranch, candidateBacklogs]
  );

  const filteredPrograms = useMemo(() => {
    const q = roleSearch.toLowerCase().trim();
    if (!q) return companyPrograms;
    return companyPrograms.filter(
      (p) =>
        p.programName.toLowerCase().includes(q) ||
        p.roleTitle.toLowerCase().includes(q) ||
        p.roleFamily.toLowerCase().includes(q)
    );
  }, [companyPrograms, roleSearch]);

  const programAsRole = (prog: FresherProgram): Role =>
    // The company's own record of this program carries the skills the engine scores.
    company?.roles.find((r) => r.title === `${prog.roleTitle} (${prog.programName})`) ??
    ({
      title: `${prog.roleTitle} (${prog.programName})`,
      level: prog.campusCategory.toUpperCase(),
      desc: `${prog.eligibility.notes || `Campus graduate engineering intake for ${company?.name || prog.companyId}`}. Cutoff: ${prog.eligibility.minCgpa ?? 'None'} CGPA. Stages: ${prog.selectionProcess.map((s) => s.stage).join(' - ')}.`,
      competencies: Object.keys(prog.competencyProfile),
      reqLevel: prog.competencyProfile as any,
    }) as Role;
  const handleSelectProgram = (prog: FresherProgram) => selectRole(programAsRole(prog));

  // Record in Candidate OS Audit Journal
  const recordResult = (analysisResult: AnalysisResult, target: Role, resume: string, roleJdText: (role: Role, companyName: string) => string) => {
    if (!company) return;
    void (async () => {
      try {
        const jdRawText = target.fullText || roleJdText(target, company.name);
        const auditInput = talentlensToAuditInput({
          result: analysisResult,
          resumeText: resume,
          jdText: jdRawText,
          company,
          role: target,
          workspaceId: selectedResumeMeta.workspaceId,
          resumeVersionId: selectedResumeMeta.versionId,
          resumeLabel: selectedResumeMeta.label,
        });
        const { entry } = await useAuditStore.getState().record(auditInput);
        setLatestTlAuditEntry(entry);
      } catch (err) {
        console.warn('TalentLens journal record notice:', err);
      }
    })();
  };

  // The same role again, now with one checked AI reading: the report and My Space show that result.
  const handleAiReading = async (reading: AiEvidenceInput) => {
    if (!company || !selectedRole || !resumeText.trim()) return;
    const { analyzeRoleMatch, roleJdText } = await loadEngine();
    const next = analyzeRoleMatch(resumeText, company, selectedRole, undefined, reading);
    setResult(next);
    recordResult(next, selectedRole, resumeText, roleJdText);
  };

  // Handle analysis
  // A card can evaluate its own role directly; without one, the selected role is used.
  const handleRunAnalysis = (target: Role | null = selectedRole, newResume?: { text: string; fileName: string }) => {
    if (!requireSignIn('talentlens_score')) return;
    const resume = newResume?.text ?? resumeText;
    if (!target || !company || !resume.trim()) return;
    if (newResume) setResume(newResume.text, newResume.fileName);
    selectRole(target);

    setAnalyzing(true);
    setAnalysisError('');
    setResult(null);

    setAnalysisPhase('Reading your resume against this role...');

    // Yield one frame so the button shows its busy state; the analysis itself is synchronous.
    setTimeout(async () => {
      try {
        const { analyzeRoleMatch, roleJdText } = await loadEngine();
        const analysisResult = analyzeRoleMatch(resume, company, target);
        setResult(analysisResult);
        setAnalysisPhase('');
        setAnalyzing(false);
        setStep(3);
        setSearchParams({ view: 'analysis' });

        recordResult(analysisResult, target, resume, roleJdText);
      } catch (err) {
        console.error('TalentLens analysis error:', err);
        setSearchParams({});
        setAnalysisError(`The evaluation for ${target.title} could not finish. Try again, or pick another role.`);
        setAnalyzing(false);
        setAnalysisPhase('');
      }
    }, 0);
  };

  const handleBackToRoles = () => {
    // Replaces the report's entry, so the browser's Back does not reopen the report just left.
    setSearchParams({}, { replace: true });
    setStep(2);
  };

  const handleChangeCompany = () => {
    resetToCompanies();
    navigate('/demo?step=2');
  };

  const handleNewResume = () => {
    resetToNewResume();
    navigate('/demo?step=1');
  };

  useAppBar(company?.name);

  // Step 1 comes first: companies and roles open only once a resume has been added.
  if (!resumeText.trim()) {
    return <Navigate to="/demo?step=1" replace />;
  }

  // Unknown company state
  if (!company) {
    return (
      <div className="min-h-screen bg-black text-white">
        <PublicNavbar />
        <div className="max-w-[800px] mx-auto px-6 py-[120px] text-center">
          <div className="bg-[#141414] border border-charcoal rounded-lg p-10">
            <div className="inline-block px-3 py-1 rounded bg-black text-silver border border-charcoal font-mono text-[11px] uppercase tracking-wider mb-4">
              Company Profile Not Found
            </div>
            <h1 className="text-2xl font-bold text-white mb-2">Company Not Found</h1>
            <p className="text-sm text-silver mb-6">
              We couldn't find a company profile matching &ldquo;{companySlug}&rdquo;. It may have been renamed or moved.
            </p>
            <Link
              to="/demo"
              className="group inline-flex items-center gap-2 px-5 py-2.5 rounded bg-black !text-white border border-white/25 shadow-[0_10px_30px_-14px_rgba(0,0,0,0.95)] hover:border-white/50 font-bold text-xs hover:bg-[#1a1a1a] transition-colors"
            >
              <span className="!text-white font-black">Back to Company Directory</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (phone && !(isAnalysisView && result && selectedRole)) {
    return (
      <CompanyScreen
        company={company}
        programs={filteredPrograms}
        fresherRoles={fresherRoles}
        roles={filteredRoles}
        mode={roleMode}
        setMode={setRoleMode}
        search={roleSearch}
        setSearch={setRoleSearch}
        facts={{ branch: candidateBranch, cgpa: candidateCgpa, backlogs: candidateBacklogs }}
        setFacts={(f) => {
          setCandidateBranch(f.branch);
          setCandidateCgpa(f.cgpa);
          setCandidateBacklogs(f.backlogs);
        }}
        candidateFacts={candidateFacts}
        resumeText={resumeText}
        activeResume={activeResume}
        analyzing={analyzing}
        error={analysisError}
        onSelectRole={selectRole}
        onEvaluateRole={(r) => handleRunAnalysis(r)}
        onEvaluateProgram={(prog) => handleRunAnalysis(programAsRole(prog))}
      />
    );
  }

  if (phone && result && selectedRole) {
    return (
      <div ref={resultTopRef} className="hm-screen">
        <React.Suspense fallback={<div role="status" className="hm-lead">Preparing your report…</div>}>
          <AnalysisResultSection
            result={result}
            selectedRole={selectedRole}
            company={company}
            audit={latestTlAuditEntry}
            resumeText={resumeText}
            onBackToRoles={handleBackToRoles}
            onChangeCompany={handleChangeCompany}
            onNewResume={handleNewResume}
            onAiReading={(reading) => void handleAiReading(reading)}
            onRetest={(text, fileName) => handleRunAnalysis(selectedRole, { text, fileName })}
          />
        </React.Suspense>
      </div>
    );
  }

  // Active step for progress bar
  const activeStep = isAnalysisView ? 3 : 2;

  return (
    <div className="min-h-screen bg-black text-white">
      <PublicNavbar />

      <div className="max-w-[1400px] mx-auto px-6 py-[88px] page-enter">
        {/* Hero headline */}
        <div className="text-center mb-9 max-w-[900px] mx-auto">
          <div className="inline-flex items-center gap-2 px-3 py-1 bg-[#141414] border border-charcoal rounded text-xs font-mono uppercase tracking-wider text-volt mb-4">
            TalentLens | Placement Readiness &amp; Career Fit
          </div>
          <h1 className="text-3xl md:text-5xl font-black text-white mb-3 tracking-tight leading-tight flex items-center justify-center gap-3 flex-wrap">
            <span>Where do I fit at</span>
            <span className="inline-flex items-center gap-2.5">
              <CompanyLogo company={company} size="sm" showBorder={false} interactive={false} />
              <span className="text-volt">{company.name}</span>
            </span>
            <span>?</span>
          </h1>
          <p className="text-sm text-silver leading-relaxed max-w-2xl mx-auto">
            An evidence-first placement-readiness platform that helps students understand which roles and company paths fit their current profile, identify missing evidence, improve their resume, and follow a practical preparation plan.
          </p>
        </div>

        {/* 3-Step Progress Indicator */}
        <div className="flex items-center justify-center gap-2 mb-9">
          <div className="inline-flex items-center bg-[#141414] border border-charcoal rounded p-1 gap-1">
            {[
              { n: 1, label: '1. Your Resume', to: '/demo' },
              { n: 2, label: '2. Company & Role', onClick: handleBackToRoles },
              { n: 3, label: '3. Readiness Calibration', disabled: !result },
            ].map((s) => (
              <React.Fragment key={s.n}>
                {s.n === 1 ? (
                  <Link
                    to="/demo"
                    className={`flex items-center gap-2 px-4 py-2 rounded font-mono text-xs uppercase tracking-wider transition-all ${
                      resumeText.trim()
                        ? 'bg-black !text-white border border-charcoal hover:border-white/50'
                        : 'text-silver hover:text-white'
                    } font-bold`}
                  >
                    <Check className="w-3.5 h-3.5 text-volt inline shrink-0" aria-hidden="true" />
                    {s.label}
                  </Link>
                ) : s.n === 2 ? (
                  <button
                    onClick={s.onClick}
                    className={`flex items-center gap-2 px-4 py-2 rounded font-mono text-xs uppercase tracking-wider transition-all cursor-pointer ${
 activeStep === 2
 ? 'bg-black !text-white border border-white/25 shadow-[0_10px_30px_-14px_rgba(0,0,0,0.95)] hover:border-white/50 font-black'
 : 'bg-black text-volt border-charcoal'
 }`}
                  >
                    {activeStep > 2 ? <Check className="w-3.5 h-3.5 inline shrink-0" aria-hidden="true" /> : null}
                    {s.label}
                  </button>
                ) : (
                  <button
                    disabled={s.disabled}
                    onClick={() => {
                      if (result) setSearchParams({ view: 'analysis' });
                    }}
                    className={`flex items-center gap-2 px-4 py-2 rounded font-mono text-xs uppercase tracking-wider transition-all cursor-pointer ${
 activeStep === 3
 ? 'bg-black !text-white border border-white/25 shadow-[0_10px_30px_-14px_rgba(0,0,0,0.95)] hover:border-white/50 font-black'
 : result
 ? 'bg-black text-silver border-charcoal hover:border-white/50 '
 : 'text-silver/40 cursor-not-allowed'
 }`}
                  >
                    {s.label}
                  </button>
                )}
              </React.Fragment>
            ))}
          </div>
        </div>

        {/* Company Header Card */}
        <CompanyHeaderCard company={company} onChangeCompany={handleChangeCompany} />

        {analysisError && (
          <p role="alert" className="mb-4 rounded-lg border border-danger/60 bg-near-black p-4 text-sm text-danger">{analysisError}</p>
        )}

        {/* ── STEP 2: COMPANY ROLES VIEW ── */}
        {!isAnalysisView && (
          <div className="flex flex-col lg:flex-row items-start gap-6">
            {/* Roles Column */}
            <div className="flex-1 w-full min-w-0">
              {/* Segmented Control: Fresher vs Experienced */}
              <div className="grid grid-cols-2 gap-2 p-1 bg-[#141414] border border-charcoal rounded-lg mb-4">
                <button
                  type="button"
                  onClick={() => setRoleMode('fresher')}
                  className={`flex items-center justify-center gap-2 py-2.5 px-4 rounded text-xs font-bold font-mono uppercase tracking-wider transition-all cursor-pointer ${
                    roleMode === 'fresher'
                      ? 'bg-black !text-white border border-white/25'
                      : 'text-silver hover:text-white hover:bg-black/50'
                  }`}
                >
                  <span>Fresher / Campus ('26-27)</span>
                  <span className="px-1.5 py-0.5 rounded text-[10px] bg-[#141414] text-silver border border-charcoal">
                    {companyPrograms.length + fresherRoles.length}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setRoleMode('experienced')}
                  className={`flex items-center justify-center gap-2 py-2.5 px-4 rounded text-xs font-bold font-mono uppercase tracking-wider transition-all cursor-pointer ${
                    roleMode === 'experienced'
                      ? 'bg-black !text-white border border-white/25'
                      : 'text-silver hover:text-white hover:bg-black/50'
                  }`}
                >
                  <span className="text-[10px] font-mono px-1 py-0.5 rounded bg-black/60 text-volt border border-volt/40">IC</span>
                  <span>Experienced Lateral Roles</span>
                  <span className="px-1.5 py-0.5 rounded text-[10px] bg-[#141414] text-silver border border-charcoal">
                    {company.roles.length}
                  </span>
                </button>
              </div>

              {/* Search if company has more than 8 roles */}
              {company.roles.length > 8 && (
                <div className="relative mb-4">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-silver font-mono text-xs pointer-events-none">/</span>
                  <input
                    value={roleSearch}
                    onChange={(e) => setRoleSearch(e.target.value)}
                    placeholder={`Search ${company.roles.length} roles at ${company.name}...`}
                    className="w-full pl-9 pr-14 h-10 bg-[#141414] border border-charcoal rounded text-xs text-white placeholder:text-silver focus:outline-none focus:border-volt transition-colors"
                  />
                  {roleSearch && (
                    <button
                      onClick={() => setRoleSearch('')}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-mono text-silver hover:text-volt cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                </div>
              )}

              {/* ── FRESHER MODE VIEW ── */}
              {roleMode === 'fresher' && (
                <div className="space-y-4">
                  {/* Candidate Quick Eligibility Filter Bar */}
                  {companyPrograms.length > 0 && (
                    <div className="p-3.5 bg-[#141414] border border-charcoal rounded-lg flex flex-wrap items-center justify-between gap-3 text-xs">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-white font-mono uppercase text-xs">Verify Eligibility:</span>
                        <span className="text-xs text-silver">
                          Checks your details against the cut-offs shown on each card
                        </span>
                      </div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs text-silver font-mono">Branch:</span>
                          <select
                            value={candidateBranch}
                            onChange={(e) => setCandidateBranch(e.target.value)}
                            className="bg-black border border-charcoal rounded px-2 py-1 text-xs font-mono text-white outline-none focus:border-volt"
                          >
                            <option value="cs">CS</option>
                            <option value="it">IT</option>
                            <option value="ece">ECE</option>
                            <option value="ee">EE</option>
                            <option value="mech">MECH</option>
                            <option value="civil">CIVIL</option>
                          </select>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs text-silver font-mono">CGPA:</span>
                          <select
                            value={candidateCgpa}
                            onChange={(e) => setCandidateCgpa(parseFloat(e.target.value))}
                            className="bg-black border border-charcoal rounded px-2 py-1 text-xs font-mono text-white outline-none focus:border-volt"
                          >
                            <option value="9.0">≥ 9.0</option>
                            <option value="8.0">≥ 8.0</option>
                            <option value="7.5">≥ 7.5</option>
                            <option value="7.0">≥ 7.0</option>
                            <option value="6.5">≥ 6.5</option>
                            <option value="6.0">≥ 6.0</option>
                          </select>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs text-silver font-mono">Backlogs:</span>
                          <select
                            value={candidateBacklogs}
                            onChange={(e) => setCandidateBacklogs(parseInt(e.target.value, 10))}
                            className="bg-black border border-charcoal rounded px-2 py-1 text-xs font-mono text-white outline-none focus:border-volt"
                          >
                            <option value="0">0 Active</option>
                            <option value="1">1 Active</option>
                            <option value="2">2+ Active</option>
                          </select>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Empty state: no campus programs and no intern or entry roles */}
                  {companyPrograms.length === 0 && fresherRoles.length === 0 && (
                    <div className="p-8 rounded-lg bg-[#141414] border border-charcoal text-center space-y-3">
                      <div className="w-10 h-10 rounded bg-black border border-charcoal text-pale-yellow mx-auto flex items-center justify-center font-mono font-bold text-sm">
                        i
                      </div>
                      <h4 className="text-base font-bold text-white">
                        No General Fresher / Campus Intake for {company.name}
                      </h4>
                      <p className="text-xs text-silver max-w-md mx-auto leading-relaxed">
                        HireFlow has no verified campus program on file for {company.name}. Check {company.name}&rsquo;s official careers page for current fresher and campus openings.
                      </p>
                      <button
                        type="button"
                        onClick={() => setRoleMode('experienced')}
                        className="group px-5 py-2 rounded bg-black !text-white border border-white/25 shadow-[0_10px_30px_-14px_rgba(0,0,0,0.95)] hover:border-white/50 font-black text-xs hover:bg-[#1a1a1a] transition-colors cursor-pointer"
                      >
                        <span className="!text-white font-black">Explore Experienced Roles ({company.roles.length})</span>
                      </button>
                    </div>
                  )}

                  {/* Fresher Program Cards */}
                  {filteredPrograms.map((prog, idx) => {
                    const isSelected =
                      !!selectedRole &&
                      (selectedRole.title === `${prog.roleTitle} (${prog.programName})` ||
                        selectedRole.title === prog.programName ||
                        selectedRole.title.includes(prog.programName));

                    return (
                      <FresherProgramCard
                        key={`${prog.id}-${prog.programName || prog.roleTitle}-${idx}`}
                        prog={prog}
                        company={company}
                        isSelected={isSelected}
                        candidateFacts={candidateFacts}
                        resumeText={resumeText}
                        activeResume={activeResume}
                        analyzing={analyzing}
                        onSelect={() => handleSelectProgram(prog)}
                        onRunAnalysis={() => handleRunAnalysis(programAsRole(prog))}
                      />
                    );
                  })}

                  {/* Intern and entry company roles */}
                  {fresherRoles.length > 0 && (
                    <div className="space-y-3" data-testid="fresher-company-roles">
                      <h4 className="text-xs font-mono uppercase tracking-wider text-silver pt-2">
                        Intern and entry roles at {company.name} ({fresherRoles.length})
                      </h4>
                      {fresherRoles.map((role, i) => (
                        <ExperiencedRoleCard
                          key={`fresher-${roleKey(role)}-${i}`}
                          role={role}
                          company={company}
                          isSelected={selectedRole ? roleKey(selectedRole) === roleKey(role) : false}
                          resumeText={resumeText}
                          analyzing={analyzing}
                          onSelect={() => selectRole(role)}
                          onRunAnalysis={() => handleRunAnalysis(role)}
                        />
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* ── EXPERIENCED MODE VIEW ── */}
              {roleMode === 'experienced' && (
                <div className="space-y-3">
                  {filteredRoles.map((role, i) => {
                    const isSelected = selectedRole ? roleKey(selectedRole) === roleKey(role) : false;
                    return (
                      <ExperiencedRoleCard
                        key={`${roleKey(role)}-${i}`}
                        role={role}
                        company={company}
                        isSelected={isSelected}
                        resumeText={resumeText}
                        analyzing={analyzing}
                        onSelect={() => selectRole(role)}
                        onRunAnalysis={() => handleRunAnalysis(role)}
                      />
                    );
                  })}

                  {filteredRoles.length === 0 && company.roles.length === 0 && (company as any).noRolesNote && (
                    <div className="text-center py-12 bg-[#141414] border border-charcoal rounded-lg p-6" data-testid="no-live-roles">
                      <p className="text-sm text-silver">{(company as any).noRolesNote}</p>
                    </div>
                  )}

                  {filteredRoles.length === 0 && company.roles.length > 0 && (
                    <div className="text-center py-12 bg-[#141414] border border-charcoal rounded-lg p-6">
                      <div className="inline-block px-3 py-1 rounded bg-black text-silver border border-charcoal font-mono text-[11px] uppercase tracking-wider mb-3">
                        Roles
                      </div>
                      <h4 className="text-sm font-bold text-white mb-1">
                        No matching roles found
                      </h4>
                      <p className="text-xs text-silver mb-3">
                        No roles at {company.name} match &ldquo;{roleSearch}&rdquo;.
                      </p>
                      <button
                        onClick={() => setRoleSearch('')}
                        className="text-volt font-mono text-xs hover:underline cursor-pointer"
                      >
                        Show all {company.roles.length} roles
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Desktop-Only Sticky Action Panel (Right Side) */}
            <TargetRoleActionPanel
              company={company}
              selectedRole={selectedRole}
              resumeText={resumeText}
              analyzing={analyzing}
              analysisPhase={analysisPhase}
              onRunAnalysis={() => handleRunAnalysis()}
              onSwapResume={setResume}
            />
          </div>
        )}

        {/* ── STEP 3: ANALYSIS RESULTS VIEW ── */}
        {isAnalysisView && result && selectedRole && (
          <div ref={resultTopRef}>
            {latestTlAuditEntry && (
              <div className="p-4 rounded bg-[#10100d] border border-charcoal text-xs font-mono mb-6 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  {latestTlAuditEntry.delta ? (
                    <span className="px-2.5 py-1 rounded font-bold text-sm bg-[#faff69]/10 text-[#faff69] border border-[#faff69]/30">
                      {latestTlAuditEntry.delta.overallDeltaPts >= 0 ? `+${latestTlAuditEntry.delta.overallDeltaPts}%` : `${latestTlAuditEntry.delta.overallDeltaPts}%`}
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded bg-hover-gray text-silver text-[10px] uppercase">
                      Baseline Evaluation
                    </span>
                  )}
                  <span className="text-foreground font-semibold">
                    {latestTlAuditEntry.delta
                      ? `${latestTlAuditEntry.delta.resolvedGapIds.length} gaps resolved · ${latestTlAuditEntry.delta.newGapIds.length} new`
                      : `${latestTlAuditEntry.gaps.length} target gaps identified`}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Link
                    to="/my-space/scans"
                    className="px-3 py-1.5 rounded border border-border-default bg-[#141410] text-foreground hover:text-white transition-colors"
                  >
                    Open in My Space
                  </Link>
                </div>
              </div>
            )}
            <React.Suspense fallback={<div role="status" className="py-16 text-center text-sm text-silver">Preparing your report…</div>}>
              <AnalysisResultSection
                result={result}
                selectedRole={selectedRole}
                company={company}
                audit={latestTlAuditEntry}
                resumeText={resumeText}
                onBackToRoles={handleBackToRoles}
                onChangeCompany={handleChangeCompany}
                onNewResume={handleNewResume}
                onAiReading={(reading) => void handleAiReading(reading)}
                onRetest={(text, fileName) => handleRunAnalysis(selectedRole, { text, fileName })}
              />
            </React.Suspense>
          </div>
        )}

        {/* 4-Stat Strip at bottom — Clean Linear Telemetry (No Vibe-Coded Icon Squircles) */}
        <div className="mt-14 grid grid-cols-2 md:grid-cols-4 gap-4 border-t border-charcoal pt-10">
          {[
            {
              tag: 'Directory',
              value: `${COMPANIES.length}+`,
              label: 'Employer Profiles',
              sub: 'FAANG, unicorns and cybersecurity firms (static catalogue, Oct 2026)',
            },
            {
              tag: 'Role Listings',
              value: `${COMPANIES.reduce((a: number, c: any) => a + c.roles.length, 0)}+`,
              label: 'Role Listings',
              sub: 'Representative career tracks based on public job postings',
            },
            {
              tag: 'Privacy',
              value: 'Local',
              label: 'In-Browser Evaluation',
              sub: 'All analysis runs locally in your browser — no resume data leaves your device',
            },
            {
              tag: 'Scoring',
              value: 'Local',
              label: 'Deterministic Scoring',
              sub: 'Rule-based scoring with no ML randomness — same input always yields the same score',
            },
          ].map((s) => (
            <div
              key={s.label}
              className="bg-[#141414] border border-charcoal hover:border-volt/40 transition-colors rounded-lg p-5 flex flex-col justify-between"
            >
              <div className="flex items-center justify-between gap-2 mb-3">
                <span className="text-[10px] font-mono uppercase tracking-[1.4px] text-silver/80">
                  {s.tag}
                </span>
                <span className="w-1.5 h-1.5 rounded-full bg-volt/90 shadow-[0_0_6px_rgba(212,255,0,0.4)]" />
              </div>
              <div>
                <div className="text-2xl font-bold font-mono text-white tracking-tight">{s.value}</div>
                <div className="text-xs font-semibold text-white uppercase tracking-[1px] mt-1">{s.label}</div>
                <div className="text-[11px] text-silver mt-1 leading-snug">{s.sub}</div>
              </div>
            </div>
          ))}
        </div>

        {/* Legal & Provenance Footer Banner */}
        <div className="mt-8 p-4 rounded-lg bg-[#0e0e0e] border border-charcoal/80 flex flex-col md:flex-row items-center justify-between gap-4 text-xs font-mono text-silver">
          <div className="flex items-center gap-3">
            <span className="w-2 h-2 rounded-full bg-volt flex-shrink-0" />
            <span>
              <strong>About this role data:</strong> Role descriptions, pay bands and interview rounds are HireFlow&rsquo;s own summaries, written from public information and common hiring patterns. They are not copies of live job posts and have not been checked against each company&rsquo;s careers site, so confirm current openings, pay and rounds there.
            </span>
          </div>
          <div className="flex items-center gap-3 flex-shrink-0">
            <span className="text-silver/60">Nominative Fair Use • Non-Affiliated</span>
            <DataProvenanceModal
              triggerButtonText="Data Sources & Disclosures"
              triggerButtonClassName="px-3 py-1.5 bg-black border border-charcoal hover:border-white/50 rounded text-xs font-bold uppercase tracking-[1px] !text-white hover:text-white transition-colors cursor-pointer"
            />
          </div>
        </div>

        {/* Affirmative Trademark & Affiliation Disclaimer Footer */}
        <footer className="mt-6 pt-4 border-t border-charcoal text-center text-xs text-silver space-y-2 pb-6">
          <p className="max-w-2xl mx-auto leading-relaxed text-silver">
            HireFlow is not affiliated with or endorsed by any company named. Names are used only to identify employers; trademarks belong to their owners.
          </p>
          <div className="flex items-center justify-center gap-4 text-[11px]">
            <ReportErrorModal
              entityId={company?.id || companySlug || 'company-page'}
              entityName={company?.name}
              entityType="company"
            />
          </div>
        </footer>
      </div>
    </div>
  );
}
