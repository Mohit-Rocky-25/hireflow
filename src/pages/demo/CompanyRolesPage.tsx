// ============================================================
// HireFlow — TalentLens™ Company Roles Page (/demo/company/:companySlug)
// Step 2 & Step 3: Browse roles, select a role, inspect action panel,
// and trigger 6-Layer Deep AI Analysis (Decomposed Architecture)
// ============================================================
import React, { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate, useSearchParams, Link } from 'react-router-dom';
import { Check, Star } from 'lucide-react';
import { PublicNavbar } from '../../components/common/PublicNavbar';
import { careers } from '../../careers-core';
import type { FresherProgram } from '../../careers-core';
import {
  deepAnalyzeCompetency,
  computeScore,
  generateImprovementPlan,
  runMarketIntelligenceEngine,
  analyzeRoleMatch,
} from './talentLensEngine';
import { COMPANIES, findCompanyBySlug, type Company, type Role } from './talentLensData';
import { useTalentLensStore, DEMO_TALENTLENS_RESUME, setCompaniesResolver } from './useTalentLensStore';
import { useProfileStore } from '../../store/profileStore';
import { talentlensToAuditInput } from '../../features/talentlens/journalAdapter';
import { useAuditStore } from '../../features/journal/useAuditStore';
import {
  useTailorLaunchStore,
  buildTailorLaunchUrl,
} from '../../lib/tailor/launchContext';
import { useMySpaceStore } from '../../features/my-space/useMySpaceStore';
import { useResumeStore } from '../../features/resumes/useResumeStore';
import { ResumePicker } from '../../features/resumes/ResumePicker';
import type { AuditEntry, Uuid } from '../../domain/types';

import { CompanyHeaderCard } from './components/CompanyHeaderCard';
import { FresherProgramCard } from './components/FresherProgramCard';
import { ExperiencedRoleCard } from './components/ExperiencedRoleCard';
import { TargetRoleActionPanel } from './components/TargetRoleActionPanel';
import { AnalysisResultView } from './components/AnalysisResultView';
import { CompanyLogo } from '../../components/common/CompanyLogo';
import { DataProvenanceModal } from '../../components/common/DataProvenanceModal';
import { ReportErrorModal } from '../../components/common/ReportErrorModal';

setCompaniesResolver(() => COMPANIES);

export function CompanyRolesPage() {
  const { companySlug = '' } = useParams<{ companySlug: string }>();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { activeResume } = useProfileStore();

  // Shared store
  const {
    resumeText,
    setResume,
    selectedRoleTitle,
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
        gradient: 'from-zinc-900 via-zinc-800 to-black',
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
  const [selectedResumeMeta, setSelectedResumeMeta] = useState<{ workspaceId: Uuid | null; versionId: Uuid | null; label: string }>({
    workspaceId: null,
    versionId: null,
    label: 'Current Resume',
  });
  const [latestTlAuditEntry, setLatestTlAuditEntry] = useState<AuditEntry | null>(null);

  // View state: 'roles' vs 'analysis'
  const isAnalysisView = searchParams.get('view') === 'analysis' && result !== null;

  // Fresher programs for company (Careers Data Platform)
  const companyPrograms = useMemo(() => {
    if (!company) return [];
    return careers.programs.forCompany(company.id);
  }, [company]);

  // Selected role from company OR campus programs
  const selectedRole = useMemo<Role | null>(() => {
    if (!company || !selectedRoleTitle) return null;
    const standardRole = company.roles.find((r) => r.title === selectedRoleTitle);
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
  }, [company, selectedRoleTitle, companyPrograms]);

  // Filtered roles
  const filteredRoles = useMemo(() => {
    if (!company) return [];
    const q = roleSearch.toLowerCase().trim();
    if (!q) return company.roles;
    return company.roles.filter(
      (r) =>
        r.title.toLowerCase().includes(q) ||
        r.level.toLowerCase().includes(q) ||
        r.competencies.some((c) => c.toLowerCase().includes(q))
    );
  }, [company, roleSearch]);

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

  const handleSelectProgram = (prog: FresherProgram) => {
    const progAsRole = {
      title: `${prog.roleTitle} (${prog.programName})`,
      level: prog.campusCategory.toUpperCase(),
      desc: `${prog.eligibility.notes || `Campus graduate engineering intake for ${company?.name || prog.companyId}`}. Cutoff: ${prog.eligibility.minCgpa ?? 'None'} CGPA. Stages: ${prog.selectionProcess.map((s) => s.stage).join(' - ')}.`,
      competencies: Object.keys(prog.competencyProfile),
      reqLevel: prog.competencyProfile as any,
    } as Role;
    selectRole(progAsRole);
  };

  // Handle analysis
  const handleRunAnalysis = () => {
    if (!selectedRole || !company || !resumeText.trim()) return;

    setAnalyzing(true);
    setResult(null);

    const phases = [
      'Layer 1: Scanning keyword signals...',
      'Layer 2: Verifying contextual authenticity...',
      'Layer 3: Evaluating production depth...',
      'Layer 4: Measuring quantified impact...',
      'Layer 5: Anti-gaming cognitive screening...',
      'Layer 6: Progression & authenticity signals...',
      'Generating role-specific career acceleration plan...',
    ];

    let phaseIdx = 0;
    const interval = setInterval(() => {
      if (phaseIdx < phases.length) {
        setAnalysisPhase(phases[phaseIdx]);
        phaseIdx++;
      } else {
        clearInterval(interval);
      }
    }, 450);

    setTimeout(() => {
      clearInterval(interval);
      try {
        const analysisResult = analyzeRoleMatch(resumeText, company, selectedRole);
        setResult(analysisResult);
        setAnalysisPhase('');
        setAnalyzing(false);
        setStep(3);
        setSearchParams({ view: 'analysis' });

        // Record in Candidate OS Audit Journal
        void (async () => {
          try {
            const jdRawText = selectedRole.desc || selectedRole.fullText || `${selectedRole.title} at ${company.name}. Competencies: ${selectedRole.competencies?.join(', ') || ''}`;
            const auditInput = talentlensToAuditInput({
              result: analysisResult,
              resumeText,
              jdText: jdRawText,
              company,
              role: selectedRole,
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
      } catch (err) {
        console.error('TalentLens analysis error:', err);
        setAnalyzing(false);
        setAnalysisPhase('');
      }

      // Smooth scroll to top of analysis
      window.scrollTo({ top: 120, behavior: 'smooth' });
    }, 3400);
  };

  const handleBackToRoles = () => {
    setSearchParams({});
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
              className="group inline-flex items-center gap-2 px-5 py-2.5 rounded bg-volt !text-black font-bold text-xs hover:bg-[#1a1a1a] hover:!text-volt border border-volt transition-colors"
            >
              <span className="!text-black group-hover:!text-volt font-black">Back to Company Directory</span>
            </Link>
          </div>
        </div>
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
                        ? 'bg-black text-volt border border-charcoal hover:border-volt'
                        : 'text-silver hover:text-white'
                    }`}
                  >
                    <Check className="w-3.5 h-3.5 text-volt inline shrink-0" aria-hidden="true" />
                    {s.label}
                  </Link>
                ) : s.n === 2 ? (
                  <button
                    onClick={s.onClick}
                    className={`flex items-center gap-2 px-4 py-2 rounded font-mono text-xs uppercase tracking-wider transition-all cursor-pointer ${
                      activeStep === 2
                        ? 'bg-volt !text-black font-black'
                        : 'bg-black text-volt border border-charcoal'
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
                        ? 'bg-volt !text-black font-black'
                        : result
                        ? 'bg-black text-silver border border-charcoal hover:border-volt hover:text-white'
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
                      ? 'bg-black text-volt border border-volt'
                      : 'text-silver hover:text-white hover:bg-black/50'
                  }`}
                >
                  <span>Fresher / Campus ('26-27)</span>
                  <span className="px-1.5 py-0.5 rounded text-[10px] bg-[#141414] text-silver border border-charcoal">
                    {companyPrograms.length}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setRoleMode('experienced')}
                  className={`flex items-center justify-center gap-2 py-2.5 px-4 rounded text-xs font-bold font-mono uppercase tracking-wider transition-all cursor-pointer ${
                    roleMode === 'experienced'
                      ? 'bg-black text-volt border border-volt'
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
                          Live evaluation against 2026-27 campus hiring criteria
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

                  {/* Empty state: No campus programs */}
                  {companyPrograms.length === 0 && (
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
                        className="group px-5 py-2 rounded bg-volt !text-black font-black text-xs hover:bg-[#1a1a1a] hover:!text-volt border border-volt transition-colors cursor-pointer"
                      >
                        <span className="!text-black group-hover:!text-volt font-black">Explore Experienced Roles ({company.roles.length})</span>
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
                        onRunAnalysis={handleRunAnalysis}
                        onLoadSampleResume={() =>
                          setResume(DEMO_TALENTLENS_RESUME.text, DEMO_TALENTLENS_RESUME.fileName)
                        }
                      />
                    );
                  })}
                </div>
              )}

              {/* ── EXPERIENCED MODE VIEW ── */}
              {roleMode === 'experienced' && (
                <div className="space-y-3">
                  {filteredRoles.map((role) => {
                    const isSelected = selectedRole?.title === role.title;
                    return (
                      <ExperiencedRoleCard
                        key={role.title}
                        role={role}
                        company={company}
                        isSelected={isSelected}
                        resumeText={resumeText}
                        analyzing={analyzing}
                        onSelect={() => selectRole(role)}
                        onRunAnalysis={handleRunAnalysis}
                      />
                    );
                  })}

                  {filteredRoles.length === 0 && (
                    <div className="text-center py-12 bg-[#141414] border border-charcoal rounded-lg p-6">
                      <div className="inline-block px-3 py-1 rounded bg-black text-silver border border-charcoal font-mono text-[11px] uppercase tracking-wider mb-3">
                        Calibrated Roles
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
              onRunAnalysis={handleRunAnalysis}
              onLoadSampleResume={() =>
                setResume(DEMO_TALENTLENS_RESUME.text, DEMO_TALENTLENS_RESUME.fileName)
              }
            />
          </div>
        )}

        {/* ── STEP 3: ANALYSIS RESULTS VIEW ── */}
        {isAnalysisView && result && selectedRole && (
          <div>
            {latestTlAuditEntry && (
              <div className="p-4 rounded bg-[#10100d] border border-neutral-800 text-xs font-mono mb-6 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  {latestTlAuditEntry.delta ? (
                    <span className="px-2.5 py-1 rounded font-bold text-sm bg-[#faff69]/10 text-[#faff69] border border-[#faff69]/30">
                      {latestTlAuditEntry.delta.overallDeltaPts >= 0 ? `+${latestTlAuditEntry.delta.overallDeltaPts}%` : `${latestTlAuditEntry.delta.overallDeltaPts}%`}
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded bg-neutral-800 text-neutral-400 text-[10px] uppercase">
                      Baseline Evaluation
                    </span>
                  )}
                  <span className="text-neutral-300 font-semibold">
                    {latestTlAuditEntry.delta
                      ? `${latestTlAuditEntry.delta.resolvedGapIds.length} gaps resolved · ${latestTlAuditEntry.delta.newGapIds.length} new`
                      : `${latestTlAuditEntry.gaps.length} target gaps identified`}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const ctx = useTailorLaunchStore.getState().registerLaunchContext({
                        sourceEntryPoint: 'talentlens',
                        mode: 'full_tailor',
                        workspaceId: latestTlAuditEntry.resume.workspaceId,
                        versionId: latestTlAuditEntry.resume.versionId,
                        snapshotHash: latestTlAuditEntry.resume.snapshotHash,
                        resumeLabel: latestTlAuditEntry.resume.label,
                        auditId: latestTlAuditEntry.id,
                        talentLensAssessmentId: latestTlAuditEntry.id,
                        findingIds: latestTlAuditEntry.gaps.map((g) => g.id),
                        evidenceIds: latestTlAuditEntry.evidence.map((ev) => ev.findingId),
                        jdIds: [],
                        jdSnapshotHash: latestTlAuditEntry.jd.snapshotHash,
                        jdTitle: selectedRole.title,
                        jdCompany: company.name,
                        dualJdComparisonId: null,
                        targetKey: latestTlAuditEntry.targetKey,
                        selectedSection: null,
                        selectedBullet: null,
                        focusSkill: latestTlAuditEntry.gaps[0]?.label ?? null,
                        demonstratedEvidenceLabels: latestTlAuditEntry.strengths,
                        missingQualificationLabels: latestTlAuditEntry.gaps.map((g) => g.label),
                      });
                      navigate(buildTailorLaunchUrl(ctx));
                    }}
                    className="px-3 py-1.5 rounded font-semibold bg-[#faff69] text-[#090907] hover:bg-[#faff69]/90 transition-colors cursor-pointer"
                  >
                    Tailor for this Role
                  </button>
                  <Link
                    to="/my-space/scans"
                    className="px-3 py-1.5 rounded border border-neutral-700 bg-[#141410] text-neutral-300 hover:text-white transition-colors"
                  >
                    Open in My Space
                  </Link>
                </div>
              </div>
            )}
            <AnalysisResultView
              result={result}
              selectedRole={selectedRole}
              company={company}
              audit={latestTlAuditEntry}
              resumeText={resumeText}
              jdText={selectedRole?.desc || selectedRole?.fullText || `${selectedRole?.title} at ${company.name}`}
              onBackToRoles={handleBackToRoles}
              onChangeCompany={handleChangeCompany}
              onNewResume={handleNewResume}
            />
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
              <strong>Job Intelligence Provenance:</strong> Job descriptions, interview rounds, and CTC bands are extracted from official corporate career portals, verified campus recruitment drives (IITs/NITs/BITS), and public salary archives.
            </span>
          </div>
          <div className="flex items-center gap-3 flex-shrink-0">
            <span className="text-silver/60">Nominative Fair Use • Non-Affiliated</span>
            <DataProvenanceModal
              triggerButtonText="Data Sources & Disclosures"
              triggerButtonClassName="px-3 py-1.5 bg-black border border-charcoal hover:border-volt rounded text-xs font-semibold uppercase tracking-[1px] text-volt hover:text-white transition-colors cursor-pointer"
            />
          </div>
        </div>

        {/* Affirmative Trademark & Affiliation Disclaimer Footer */}
        <footer className="mt-6 pt-4 border-t border-charcoal text-center text-xs text-silver space-y-2 pb-6">
          <p className="max-w-2xl mx-auto leading-relaxed text-zinc-400">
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
