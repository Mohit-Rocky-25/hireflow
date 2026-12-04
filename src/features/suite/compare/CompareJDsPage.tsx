// ============================================================
// Suite UI — Compare Job Descriptions (/tools/jd-compare)
// Decision Group: "What should I apply to?"
// Head-to-Head Executive Comparison, Shared Gaps, Overlap Matrix
// ============================================================

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import {
  useTailorLaunchStore,
  buildTailorLaunchUrl,
  createDualJdLaunchPair,
} from '../../../lib/tailor/launchContext';
import { useResumeStore } from '../../resumes/useResumeStore';
import { sha256Hex } from '../../../lib/crypto/sha256';
import { cacheSnapshotInMemory, getCachedSnapshotInMemory } from '../../../lib/cloud/cloudRepository';
import {
  Plus,
  Trash2,
  Download,
  AlertCircle,
  CheckCircle2,
  ArrowRight,
  TrendingUp,
  Layers,
  Grid3X3,
  RefreshCw,
  Copy,
  Check,
  Building2,
  Swords,
  Target,
  ShieldAlert,
  Briefcase,
  MapPin,
  IndianRupee,
  Clock,
  ArrowLeftRight,
  FileText,
  UserCheck,
  ChevronRight,
} from 'lucide-react';
import { PublicNavbar } from '../../../components/common/PublicNavbar';
import { useProfile } from '../profile/ProfileContext';
import { ProfileStatusChip } from '../profile/components/ProfileStatusChip';
import { DataProvenanceModal } from '../../../components/common/DataProvenanceModal';
import { CATALOG_COMPANIES as COMPANIES } from '../../../data/companyCatalog';
import {
  compareJDs,
  CompareJDsResult,
  JDInput,
  SingleJDResult,
  HeadToHeadComparison,
} from './compareJDs';
import {
  COMPARISON_PRESETS,
  SAMPLE_CANDIDATES,
  ComparisonPreset,
  CandidatePersona,
} from './comparePresets';
import { sanitizeCsvCell } from '../../../lib/security';
import { HeadToHeadView } from './components/HeadToHeadView';
import { LeaderboardView } from './components/LeaderboardView';
import { SharedGapsView } from './components/SharedGapsView';
import { OverlapMatrixView } from './components/OverlapMatrixView';

export function CompareJDsPage() {
  const navigate = useNavigate();
  const { profile } = useProfile();
  const matrixWorkspaces = useResumeStore((s) => s.workspaces);
  const matrixVersions = useResumeStore((s) => s.versions);
  const activeMatrixWorkspaceId = useResumeStore((s) => s.activeWorkspaceId);

  const primaryMatrixWorkspace = useMemo(() => {
    const active = activeMatrixWorkspaceId ? matrixWorkspaces[activeMatrixWorkspaceId] : null;
    if (active && !active.archivedAt) return active;
    return (
      Object.values(matrixWorkspaces).find((w) => !w.archivedAt && w.isPrimary) ??
      Object.values(matrixWorkspaces).find((w) => !w.archivedAt) ??
      null
    );
  }, [matrixWorkspaces, activeMatrixWorkspaceId]);

  const primaryMatrixText = useMemo(() => {
    if (!primaryMatrixWorkspace?.headVersionId) return '';
    const ver = matrixVersions[primaryMatrixWorkspace.headVersionId];
    if (!ver) return '';
    return getCachedSnapshotInMemory(ver.snapshotHash)?.text ?? '';
  }, [primaryMatrixWorkspace, matrixVersions]);

  const [resumeText, setResumeText] = useState<string>('');
  const [activePersonaId, setActivePersonaId] = useState<string>('profile');
  const [selectedPresetId, setSelectedPresetId] = useState<string>(COMPARISON_PRESETS[0].id);
  const [comparisonSessionId, setComparisonSessionId] = useState<string>(() =>
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `dual-${Date.now()}`
  );
  const location = useLocation();
  const [jds, setJds] = useState<JDInput[]>(() => {
    // JDs sent from the Saved JD Library ("Compare") take precedence over the sample pair
    const prefill = (location.state as { comparePrefill?: Array<{ title: string; text: string }> } | null)?.comparePrefill;
    if (prefill && prefill.length >= 2) {
      return prefill.slice(0, 5).map((p, i) => ({
        id: `jd-${String.fromCharCode(97 + i)}`,
        label: p.title || `Saved JD ${i + 1}`,
        text: p.text,
        company: '',
        roleTitle: p.title || `Role ${i + 1}`,
        experienceLevel: '',
        location: '',
        salaryRange: '',
      }));
    }
    return [COMPARISON_PRESETS[0].jdA, COMPARISON_PRESETS[0].jdB];
  });
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [result, setResult] = useState<CompareJDsResult | null>(null);
  const [activeTab, setActiveTab] = useState<'headtohead' | 'ranking' | 'gaps' | 'matrix'>('headtohead');
  const [copiedSummary, setCopiedSummary] = useState(false);
  const [showResumeDrawer, setShowResumeDrawer] = useState(false);

  const refreshComparisonId = useCallback(() => {
    setComparisonSessionId(
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `dual-${Date.now()}`
    );
  }, []);

  // Initialize resume from active Resume Matrix workspace, profile, or explicit sample candidate
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (primaryMatrixText.trim()) {
      setResumeText(primaryMatrixText);
      setActivePersonaId('matrix');
    } else if (profile?.masterResumeText) {
      setResumeText(profile.masterResumeText);
      setActivePersonaId('profile');
    } else {
      setResumeText(SAMPLE_CANDIDATES[0].resumeText);
      setActivePersonaId(SAMPLE_CANDIDATES[0].id);
    }
  }, [profile, primaryMatrixText]);

  const handleSelectPreset = (preset: ComparisonPreset) => {
    setSelectedPresetId(preset.id);
    setJds([
      { ...preset.jdA, id: 'jd-a' },
      { ...preset.jdB, id: 'jd-b' },
    ]);
    refreshComparisonId();
    if (result) {
      setResult(null);
    }
  };

  const handleSelectPersona = (persona: CandidatePersona | 'profile' | 'matrix') => {
    if (persona === 'matrix') {
      setActivePersonaId('matrix');
      setResumeText(primaryMatrixText || '');
    } else if (persona === 'profile') {
      setActivePersonaId('profile');
      setResumeText(profile?.masterResumeText || '');
    } else {
      setActivePersonaId(persona.id);
      setResumeText(persona.resumeText);
    }
    if (result) {
      setResult(null);
    }
  };

  const handleSwapRoles = () => {
    if (jds.length !== 2) return;
    setJds([jds[1], jds[0]]);
    refreshComparisonId();
    if (result) {
      setResult(null);
    }
  };

  const handleAddJD = () => {
    if (jds.length >= 5) return;
    const newId = `jd-${Date.now()}`;
    setJds([
      ...jds,
      {
        id: newId,
        label: `Target Role ${jds.length + 1}`,
        text: '',
        company: '',
        roleTitle: `Role ${jds.length + 1}`,
        experienceLevel: '',
        location: '',
        salaryRange: '',
      },
    ]);
  };

  const handleRemoveJD = (id: string) => {
    if (jds.length <= 2) return;
    setJds(jds.filter((j) => j.id !== id));
  };

  const handleUpdateJD = (id: string, field: keyof JDInput, val: string) => {
    setJds(jds.map((j) => (j.id === id ? { ...j, [field]: val } : j)));
  };

  const sortedCompanies = useMemo(() => {
    const byId = new Map<string, (typeof COMPANIES)[number]>();
    for (const c of COMPANIES) {
      if (!byId.has(c.id)) byId.set(c.id, c);
    }
    return Array.from(byId.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, []);

  const matchedCompanyForJD = useCallback((companyName?: string) => {
    if (!companyName) return null;
    const norm = companyName.trim().toLowerCase();
    return COMPANIES.find((c) => c.name.toLowerCase() === norm || c.id.toLowerCase() === norm) || null;
  }, []);

  const loadCompanyRoleIntoJD = useCallback(
    (id: string, comp: (typeof COMPANIES)[0], role: (typeof COMPANIES)[0]['roles'][0]) => {
      const jdBody = [
        role.aboutRole || role.desc || '',
        role.responsibilities && role.responsibilities.length > 0
          ? `\nKey Responsibilities:\n${role.responsibilities.map((r: string) => `• ${r}`).join('\n')}`
          : '',
        role.requiredQualifications && role.requiredQualifications.length > 0
          ? `\nRequired Qualifications:\n${role.requiredQualifications.map((q: string) => `• ${q}`).join('\n')}`
          : '',
        role.preferredQualifications && role.preferredQualifications.length > 0
          ? `\nPreferred Qualifications:\n${role.preferredQualifications.map((p: string) => `• ${p}`).join('\n')}`
          : '',
      ]
        .filter(Boolean)
        .join('\n');

      setJds((prev) =>
        prev.map((j) =>
          j.id === id
            ? {
                ...j,
                company: comp.name,
                roleTitle: role.title,
                label: `${comp.name} - ${role.title}`,
                experienceLevel: role.experienceLevel || role.level || '',
                location: role.location || '',
                salaryRange: '',
                text: jdBody,
              }
            : j
        )
      );
      if (result) setResult(null);
    },
    [result]
  );

  const handleRunCompare = async () => {
    const validResume = resumeText.trim() || profile?.masterResumeText || '';
    if (!validResume) return;

    setIsAnalyzing(true);
    setProgress({ done: 0, total: jds.length });

    try {
      const res = await compareJDs(validResume, jds, (done, total) => {
        setProgress({ done, total });
      });
      setResult(res);
      setActiveTab(res.headToHead ? 'headtohead' : 'ranking');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleExportCSV = () => {
    if (!result) return;
    const headers = [
      'Rank',
      'Role',
      'Company',
      'Fit Score',
      'Verdict',
      'Match Confidence',
      'Must-Have Coverage',
      'Readiness',
      'Top Gaps',
    ];
    const rows = result.rankedJDs.map((jd, idx) => [
      sanitizeCsvCell(idx + 1),
      sanitizeCsvCell(jd.label),
      sanitizeCsvCell(jd.company || 'N/A'),
      sanitizeCsvCell(`${jd.score}%`),
      sanitizeCsvCell(jd.verdict),
      sanitizeCsvCell(jd.mustHaveCoverage >= 0.75 ? 'High' : jd.mustHaveCoverage >= 0.45 ? 'Medium' : 'Low'),
      sanitizeCsvCell(`${Math.round(jd.mustHaveCoverage * 100)}% (${jd.mustHaveMet}/${jd.mustHaveTotal})`),
      sanitizeCsvCell(jd.readinessAssessment),
      sanitizeCsvCell(jd.missingMustHaves.concat(jd.missingPreferred).slice(0, 4).join(', ')),
    ]);

    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `hireflow-dual-jd-comparison-${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopySummary = () => {
    if (!result) return;
    let text = '';
    if (result.headToHead) {
      const h2h = result.headToHead;
      text = `=== HIREFLOW JOB COMPARISON REPORT ===\n` +
        `Executive Recommendation: ${h2h.executiveRecommendation}\n` +
        `Strategic Rationale: ${h2h.strategicRationale}\n\n` +
        `ROLE A: ${h2h.jdA.label} — ${h2h.jdA.score}% (Must-Haves: ${Math.round(h2h.jdA.mustHaveCoverage * 100)}%, Match Confidence: ${h2h.jdA.mustHaveCoverage >= 0.75 ? 'High' : 'Medium'})\n` +
        `ROLE B: ${h2h.jdB.label} — ${h2h.jdB.score}% (Must-Haves: ${Math.round(h2h.jdB.mustHaveCoverage * 100)}%, Match Confidence: ${h2h.jdB.mustHaveCoverage >= 0.75 ? 'High' : 'Medium'})\n\n` +
        `Common Core Skills: ${h2h.commonCoreSkills.map((s) => s.name).join(', ')}\n` +
        `Role A Unique: ${h2h.divergence.roleAExclusive.map((s) => s.name).join(', ')}\n` +
        `Role B Unique: ${h2h.divergence.roleBExclusive.map((s) => s.name).join(', ')}\n\n` +
        `Bridge Plan:\n` +
        h2h.bridgePlan.map((s) => `${s.stepNumber}. [${s.targetRole}] ${s.title}: ${s.action}`).join('\n');
    } else {
      text = result.rankedJDs
        .map(
          (jd, i) =>
            `#${i + 1}: ${jd.label} — ${jd.score}% (${jd.verdict})\n  Must-haves: ${Math.round(
              jd.mustHaveCoverage * 100
            )}% (${jd.mustHaveMet}/${jd.mustHaveTotal})`
        )
        .join('\n\n');
    }

    navigator.clipboard.writeText(text);
    setCopiedSummary(true);
    setTimeout(() => setCopiedSummary(false), 2000);
  };

  const activePreset = COMPARISON_PRESETS.find((p) => p.id === selectedPresetId);

  return (
    <div className="min-h-screen bg-black text-white pt-28 pb-20 px-4 sm:px-6 md:px-8 relative">
      <PublicNavbar />

      {/* Top Bar with Profile Chip & Disclosures */}
      <div className="max-w-7xl mx-auto mb-6 flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-neutral-400">
          <Link to="/tools" className="hover:text-volt transition-colors">Tools</Link>
          <ChevronRight className="w-3.5 h-3.5 text-neutral-600" />
          <span className="text-white">Decision Suite</span>
          <ChevronRight className="w-3.5 h-3.5 text-neutral-600" />
          <span className="text-volt font-bold">Compare Job Descriptions</span>
        </div>
        <div className="flex items-center gap-3">
          <DataProvenanceModal triggerButtonText="Data Sources & Disclosures" />
          <ProfileStatusChip />
        </div>
      </div>

      <div className="max-w-7xl mx-auto space-y-8 animate-fade-in">
        {/* Header Hero */}
        <div className="text-center max-w-4xl mx-auto mb-4">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 bg-volt/10 border border-volt/30 text-volt rounded-full text-xs font-mono font-bold uppercase tracking-wider mb-3">
            <Swords className="w-3.5 h-3.5 text-volt" /> Head-to-Head Role Evaluation
          </div>
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-mono font-black tracking-tight mb-3 uppercase text-white">
            Compare Two Job Descriptions
          </h1>
          <p className="text-neutral-400 text-sm sm:text-base leading-relaxed max-w-2xl mx-auto">
            Evaluate two competing job opportunities side-by-side. Uncover which role offers stronger requirement alignment, inspect architectural divergence, and generate a step-by-step bridge plan.
          </p>
        </div>

        {/* Curated Presets Bar */}
        <div className="bg-surface border border-charcoal rounded p-4 sm:p-5 shadow-xs space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-mono font-bold text-white uppercase tracking-wider">
              <span>Illustrative Sample JDs</span>
            </div>
            <span className="text-xs text-neutral-300 font-medium">
              Sample job descriptions written by HireFlow for practice. They are not real postings, and their pay ranges are not verified.
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {COMPARISON_PRESETS.map((preset) => {
              const isSelected = selectedPresetId === preset.id && !result;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleSelectPreset(preset)}
                  className={`text-left p-3.5 rounded border transition-all cursor-pointer relative flex flex-col justify-between ${
                    isSelected
                      ? 'bg-volt/10 border-volt shadow-xs ring-1 ring-volt/40 text-white'
                      : 'bg-surface-elevated hover:bg-neutral-800 border-charcoal hover:border-neutral-500 text-neutral-300 hover:text-white'
                  }`}
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-black border border-charcoal text-volt uppercase">
                        {preset.badge}
                      </span>
                    </div>
                    <div className="font-bold text-sm text-white line-clamp-1">{preset.title}</div>
                    <div className="text-xs text-neutral-300 line-clamp-2 leading-relaxed">
                      {preset.keyDivergenceSummary}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {activePreset && !result && (
            <div className="mt-3 p-3.5 rounded bg-surface-elevated border border-charcoal text-xs text-neutral-200">
              <span className="font-bold text-white font-mono">Strategic Context: </span>
              {activePreset.strategicContext}
            </div>
          )}
        </div>

        {/* Candidate Resume / Persona Selector */}
        <div className="bg-surface border border-charcoal rounded p-4 sm:p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded bg-surface-elevated border border-charcoal text-volt flex items-center justify-center shrink-0">
              <UserCheck className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-white uppercase font-mono">Evaluating Candidate Profile</h3>
                <span className="text-xs font-mono font-semibold px-2.5 py-0.5 rounded bg-surface-elevated border border-charcoal text-neutral-300">
                  {resumeText.trim().split(/\s+/).filter(Boolean).length} words
                </span>
              </div>
              <p className="text-xs text-neutral-300 mt-0.5">
                {activePersonaId === 'matrix' && primaryMatrixWorkspace
                  ? `Using Resume Matrix: ${primaryMatrixWorkspace.name} (matches Tailor launch)`
                  : activePersonaId === 'profile'
                  ? 'Using your active Master Resume from profile'
                  : `Sample Demo Persona (${SAMPLE_CANDIDATES.find((c) => c.id === activePersonaId)?.name || 'Custom'}) — launches identical candidate into Tailor`}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {primaryMatrixText.trim() && primaryMatrixWorkspace && (
              <button
                type="button"
                onClick={() => handleSelectPersona('matrix')}
                className={`px-3 py-1.5 rounded text-xs font-mono font-bold uppercase tracking-wider transition-all cursor-pointer ${
                  activePersonaId === 'matrix'
                    ? 'bg-volt text-black shadow-xs'
                    : 'bg-surface-elevated hover:bg-neutral-800 border border-charcoal text-neutral-300 hover:text-white'
                }`}
              >
                My Resume ({primaryMatrixWorkspace.name})
              </button>
            )}
            {profile?.masterResumeText && (
              <button
                type="button"
                onClick={() => handleSelectPersona('profile')}
                className={`px-3 py-1.5 rounded text-xs font-mono font-bold uppercase tracking-wider transition-all cursor-pointer ${
                  activePersonaId === 'profile'
                    ? 'bg-volt text-black shadow-xs'
                    : 'bg-surface-elevated hover:bg-neutral-800 border border-charcoal text-neutral-300 hover:text-white'
                }`}
              >
                My Master Resume
              </button>
            )}

            {SAMPLE_CANDIDATES.map((cand) => (
              <button
                key={cand.id}
                type="button"
                onClick={() => handleSelectPersona(cand)}
                className={`px-3 py-1.5 rounded text-xs font-mono font-bold uppercase tracking-wider transition-all cursor-pointer ${
                  activePersonaId === cand.id
                    ? 'bg-volt text-black shadow-xs'
                    : 'bg-surface-elevated hover:bg-neutral-800 border border-charcoal text-neutral-300 hover:text-white'
                }`}
              >
                {cand.name} ({cand.experience})
              </button>
            ))}

            <button
              type="button"
              onClick={() => setShowResumeDrawer(!showResumeDrawer)}
              className="px-3 py-1.5 rounded bg-surface-elevated hover:bg-neutral-800 border border-charcoal text-xs font-mono uppercase tracking-wider font-semibold text-neutral-300 hover:text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" />
              {showResumeDrawer ? 'Hide Resume' : 'View / Edit Resume'}
            </button>
          </div>
        </div>

        {/* Resume View/Edit Drawer */}
        {showResumeDrawer && (
          <div className="bg-surface border border-charcoal rounded p-5 space-y-3 animate-fade-in">
            <div className="flex items-center justify-between">
              <label className="text-xs font-mono font-bold text-neutral-300 uppercase tracking-wider">
                Candidate Resume Raw Text
              </label>
              <span className="text-xs font-mono text-neutral-500">
                Edit text to simulate resume revisions
              </span>
            </div>
            <textarea
              value={resumeText}
              onChange={(e) => {
                setResumeText(e.target.value);
                setActivePersonaId('custom');
                if (result) setResult(null);
              }}
              placeholder="Paste plain text resume here..."
              className="w-full h-44 bg-surface-elevated border border-charcoal rounded p-3 text-xs font-mono text-white placeholder:text-neutral-500 focus:outline-none focus:border-volt"
            />
          </div>
        )}

        {/* INPUT PHASE */}
        {!result && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-white font-mono uppercase tracking-tight">
                  Job Descriptions ({jds.length} Loaded)
                </h2>
                <p className="text-xs text-neutral-400 font-mono">
                  Dual-column side-by-side comparison mode
                </p>
              </div>

              <div className="flex items-center gap-2">
                {jds.length === 2 && (
                  <button
                    type="button"
                    onClick={handleSwapRoles}
                    className="px-3 py-1.5 rounded bg-surface hover:bg-surface-elevated border border-charcoal text-xs font-mono font-bold uppercase tracking-wider text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                    title="Swap Role A and Role B"
                  >
                    <ArrowLeftRight className="w-3.5 h-3.5 text-volt" /> Swap A &harr; B
                  </button>
                )}
                {jds.length < 5 && (
                  <button
                    type="button"
                    onClick={handleAddJD}
                    className="px-3 py-1.5 rounded bg-surface hover:bg-surface-elevated border border-charcoal text-xs font-mono font-bold uppercase tracking-wider text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5 text-volt" /> Add 3rd Role
                  </button>
                )}
              </div>
            </div>

            {/* Side-by-Side Dual Column Panels */}
            <div className={`grid grid-cols-1 ${jds.length === 2 ? 'lg:grid-cols-2' : 'md:grid-cols-2 xl:grid-cols-3'} gap-6`}>
              {jds.map((jd, idx) => {
                const words = jd.text.trim().split(/\s+/).filter(Boolean).length;
                const isShort = words > 0 && words < 20;
                const isRoleA = idx === 0;

                const accentColor = isRoleA
                  ? 'border-volt/40'
                  : 'border-charcoal';

                const badgeBg = isRoleA
                  ? 'bg-volt/10 text-volt border-volt/30'
                  : 'bg-surface-elevated text-neutral-300 border-charcoal';

                return (
                  <div
                    key={jd.id}
                    className={`bg-surface border ${accentColor} rounded p-5 sm:p-6 space-y-4 relative flex flex-col justify-between shadow-lg transition-all`}
                  >
                    {/* Role Header */}
                    <div className="space-y-3">
                      <div className="flex items-center justify-between pb-3 border-b border-charcoal">
                        <div className="flex items-center gap-2">
                          <span className={`text-xs font-black px-2.5 py-1 rounded border font-mono uppercase tracking-wider ${badgeBg}`}>
                            {idx === 0 ? 'ROLE A' : idx === 1 ? 'ROLE B' : `ROLE ${idx + 1}`}
                          </span>
                          <span className="text-xs font-bold font-mono text-neutral-300">
                            {jd.company || (idx === 0 ? 'Primary Target' : 'Benchmark Target')}
                          </span>
                        </div>
                        {jds.length > 2 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveJD(jd.id)}
                            className="text-neutral-500 hover:text-rose-400 p-1 rounded transition-colors cursor-pointer"
                            title="Remove Role"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>

                      {/* Quick Load from Catalog Employers */}
                      <div className="bg-surface-elevated/70 border border-charcoal rounded p-3 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-mono font-bold text-volt flex items-center gap-1.5 uppercase tracking-wide">
                            Quick Load Verified Role
                          </span>
                          <span className="text-[10px] text-neutral-400 font-mono">
                            {COMPANIES.length}+ Tech Employers
                          </span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <select
                            onChange={(e) => {
                              const compId = e.target.value;
                              if (!compId) return;
                              const comp = sortedCompanies.find((c) => c.id === compId || c.name === compId);
                              if (comp && comp.roles[0]) {
                                loadCompanyRoleIntoJD(jd.id, comp, comp.roles[0]);
                              }
                            }}
                            className="bg-black border border-charcoal rounded px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-volt font-mono w-full"
                            defaultValue=""
                          >
                            <option value="" disabled>Choose Company ({COMPANIES.length}+)...</option>
                            {sortedCompanies.map((c) => (
                              <option key={c.id} value={c.id} className="bg-black text-white">
                                {c.name} ({c.roles.length} roles)
                              </option>
                            ))}
                          </select>

                          <select
                            onChange={(e) => {
                              const roleTitle = e.target.value;
                              if (!roleTitle) return;
                              const comp = matchedCompanyForJD(jd.company);
                              if (comp) {
                                const role = comp.roles.find((r) => r.title === roleTitle);
                                if (role) loadCompanyRoleIntoJD(jd.id, comp, role);
                              }
                            }}
                            className="bg-black border border-charcoal rounded px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-volt font-mono w-full"
                            value={jd.roleTitle || ''}
                          >
                            <option value="" disabled>Select Role...</option>
                            {(matchedCompanyForJD(jd.company)?.roles || []).map((r, rIdx) => (
                              <option key={rIdx} value={r.title} className="bg-black text-white">
                                {r.title} ({r.experienceLevel || r.level})
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      {/* Aligned Metadata Inputs */}
                      <div className="grid grid-cols-2 gap-3 text-xs">
                        <div>
                          <label className="block text-xs font-bold text-neutral-300 uppercase tracking-wider mb-1.5">
                            Company
                          </label>
                          <div className="flex items-center gap-2 bg-surface-elevated border border-charcoal rounded px-3 py-2">
                            <Building2 className="w-4 h-4 text-volt shrink-0" />
                            <input
                              type="text"
                              list="compare-companies-datalist"
                              value={jd.company || ''}
                              onChange={(e) => handleUpdateJD(jd.id, 'company', e.target.value)}
                              placeholder="e.g. Google"
                              className="bg-transparent text-white font-semibold text-sm focus:outline-none w-full"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-neutral-300 uppercase tracking-wider mb-1.5">
                            Role Title
                          </label>
                          <div className="flex items-center gap-2 bg-surface-elevated border border-charcoal rounded px-3 py-2">
                            <Briefcase className="w-4 h-4 text-volt shrink-0" />
                            <input
                              type="text"
                              value={jd.roleTitle || jd.label}
                              onChange={(e) => {
                                handleUpdateJD(jd.id, 'roleTitle', e.target.value);
                                handleUpdateJD(jd.id, 'label', e.target.value);
                              }}
                              placeholder="e.g. Software Engineer L3"
                              className="bg-transparent text-white font-semibold text-sm focus:outline-none w-full"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-neutral-300 uppercase tracking-wider mb-1.5">
                            Seniority &amp; YOE
                          </label>
                          <div className="flex items-center gap-2 bg-surface-elevated border border-charcoal rounded px-3 py-2">
                            <Clock className="w-4 h-4 text-neutral-400 shrink-0" />
                            <input
                              type="text"
                              value={jd.experienceLevel || ''}
                              onChange={(e) => handleUpdateJD(jd.id, 'experienceLevel', e.target.value)}
                              placeholder="e.g. 2–4 Years"
                              className="bg-transparent text-white text-sm focus:outline-none w-full"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-neutral-300 uppercase tracking-wider mb-1.5">
                            Location / CTC
                          </label>
                          <div className="flex items-center gap-2 bg-surface-elevated border border-charcoal rounded px-3 py-2">
                            <MapPin className="w-4 h-4 text-neutral-400 shrink-0" />
                            <input
                              type="text"
                              value={jd.location || ''}
                              onChange={(e) => handleUpdateJD(jd.id, 'location', e.target.value)}
                              placeholder="e.g. Bangalore / ₹30L+"
                              className="bg-transparent text-white text-sm focus:outline-none w-full"
                            />
                          </div>
                        </div>
                      </div>

                      {/* Job Description Textarea */}
                      <div>
                        <label className="block text-xs font-bold text-neutral-300 uppercase tracking-wider mb-1.5">
                          Production Job Description Text
                        </label>
                        <textarea
                          value={jd.text}
                          onChange={(e) => handleUpdateJD(jd.id, 'text', e.target.value)}
                          placeholder="Paste full job description requirements and responsibilities..."
                          className="w-full h-56 bg-surface-elevated border border-charcoal rounded p-3.5 text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:border-volt leading-relaxed"
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-xs text-neutral-300 pt-3 border-t border-charcoal font-medium">
                      <span>{words} words</span>
                      {isShort && (
                        <span className="text-amber-400 flex items-center gap-1 font-bold">
                          <AlertCircle className="w-3.5 h-3.5" /> Min 20 words required
                        </span>
                      )}
                      {words >= 150 && (
                        <span className="text-volt flex items-center gap-1 font-bold">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Rich JD Context
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Run Button */}
            <div className="flex flex-col items-center justify-center pt-4 space-y-3">
              <button
                type="button"
                onClick={handleRunCompare}
                disabled={isAnalyzing || (!resumeText.trim() && !profile?.masterResumeText)}
                className="px-8 py-3.5 rounded bg-volt hover:bg-volt-hover active:shadow-[inset_0_2px_4px_rgba(0,0,0,0.6)] text-black text-sm font-mono font-black uppercase tracking-wider transition-all shadow-xs inline-flex items-center gap-2.5 cursor-pointer disabled:opacity-50"
              >
                {isAnalyzing ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin text-black" />
                    Evaluating Roles ({progress.done}/{progress.total})...
                  </>
                ) : (
                  <>
                    <Swords className="w-4 h-4 text-black" /> Compare &amp; Evaluate Head-to-Head
                  </>
                )}
              </button>
              <p className="text-xs font-mono text-neutral-500">
                Calculates JD Match evidence scores, match confidence factors, and divergence points
              </p>
            </div>
          </div>
        )}

        {/* RESULTS PHASE */}
        {result && (
          <div className="space-y-8 animate-fade-in">
            {/* Control & Tab Bar */}
            <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded bg-surface border border-charcoal shadow-xs">
              <div className="inline-flex rounded bg-black p-1 border border-charcoal">
                {result.headToHead && (
                  <button
                    type="button"
                    onClick={() => setActiveTab('headtohead')}
                    className={`px-3.5 py-1.5 text-xs font-mono font-bold uppercase tracking-wider rounded transition-all cursor-pointer ${
                      activeTab === 'headtohead'
                        ? 'bg-volt text-black shadow-xs'
                        : 'text-neutral-400 hover:text-white'
                    }`}
                  >
                    <Swords className="w-3.5 h-3.5 inline mr-1.5" /> Head-to-Head
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setActiveTab('ranking')}
                  className={`px-3.5 py-1.5 text-xs font-mono font-bold uppercase tracking-wider rounded transition-all cursor-pointer ${
                    activeTab === 'ranking'
                      ? 'bg-volt text-black shadow-xs'
                      : 'text-neutral-400 hover:text-white'
                  }`}
                >
                  <TrendingUp className="w-3.5 h-3.5 inline mr-1.5" /> Leaderboard ({result.rankedJDs.length})
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('gaps')}
                  className={`px-3.5 py-1.5 text-xs font-mono font-bold uppercase tracking-wider rounded transition-all cursor-pointer ${
                    activeTab === 'gaps'
                      ? 'bg-volt text-black shadow-xs'
                      : 'text-neutral-400 hover:text-white'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5 inline mr-1.5" /> Shared Gaps ({result.sharedGaps.length})
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('matrix')}
                  className={`px-3.5 py-1.5 text-xs font-mono font-bold uppercase tracking-wider rounded transition-all cursor-pointer ${
                    activeTab === 'matrix'
                      ? 'bg-volt text-black shadow-xs'
                      : 'text-neutral-400 hover:text-white'
                  }`}
                >
                  <Grid3X3 className="w-3.5 h-3.5 inline mr-1.5" /> Overlap Matrix
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopySummary}
                  className="px-3 py-1.5 rounded bg-surface-elevated hover:bg-neutral-800 border border-charcoal text-xs font-mono font-semibold uppercase tracking-wider text-neutral-200 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  {copiedSummary ? <Check className="w-3.5 h-3.5 text-volt" /> : <Copy className="w-3.5 h-3.5 text-neutral-400" />}
                  <span>{copiedSummary ? 'Copied' : 'Copy Report'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportCSV}
                  className="px-3 py-1.5 rounded bg-surface-elevated hover:bg-neutral-800 border border-charcoal text-xs font-mono font-semibold uppercase tracking-wider text-neutral-200 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-neutral-400" /> Export CSV
                </button>
                <button
                  type="button"
                  onClick={() => setResult(null)}
                  className="px-3 py-1.5 rounded bg-surface-elevated hover:bg-neutral-800 border border-charcoal text-xs font-mono font-semibold uppercase tracking-wider text-neutral-200 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  Edit Inputs
                </button>
              </div>
            </div>

            {result.rankedJDs.length >= 2 && (
              <div className="p-3.5 rounded-xl border border-charcoal bg-surface-elevated flex flex-wrap items-center justify-between gap-3 text-xs">
                <span className="text-neutral-300">
                  Launch two <strong className="text-white">independent</strong> target-specific Tailor drafts (jobs remain separate):
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  {result.rankedJDs.slice(0, 2).map((jdItem, idx) => (
                    <button
                      key={jdItem.id}
                      type="button"
                      onClick={async () => {
                        const rState = useResumeStore.getState();
                        const usingMatrix = activePersonaId === 'matrix' && primaryMatrixWorkspace;
                        const activeWs = usingMatrix ? primaryMatrixWorkspace : null;
                        const headVer = activeWs?.headVersionId ? rState.versions[activeWs.headVersionId] : null;
                        const evaluatedResumeText = (resumeText.trim() || profile?.masterResumeText || '').trim();
                        let resumeSnapshotHash = headVer?.snapshotHash ?? null;
                        const nowIso = new Date().toISOString();

                        if (!usingMatrix && evaluatedResumeText) {
                          resumeSnapshotHash = await sha256Hex(evaluatedResumeText);
                          cacheSnapshotInMemory({
                            hash: resumeSnapshotHash,
                            text: evaluatedResumeText,
                            charCount: evaluatedResumeText.length,
                            wordCount: evaluatedResumeText.split(/\s+/).filter(Boolean).length,
                            createdAt: nowIso,
                          });
                        }

                        const [first, second] = result.rankedJDs;
                        const jdTextA = jds.find((j) => j.id === first.id)?.text || '';
                        const jdTextB = jds.find((j) => j.id === second.id)?.text || '';
                        const hashA = jdTextA.trim() ? await sha256Hex(jdTextA.trim()) : null;
                        const hashB = jdTextB.trim() ? await sha256Hex(jdTextB.trim()) : null;
                        if (hashA && jdTextA.trim()) {
                          cacheSnapshotInMemory({
                            hash: hashA,
                            text: jdTextA.trim(),
                            charCount: jdTextA.trim().length,
                            wordCount: jdTextA.trim().split(/\s+/).filter(Boolean).length,
                            createdAt: nowIso,
                          });
                        }
                        if (hashB && jdTextB.trim()) {
                          cacheSnapshotInMemory({
                            hash: hashB,
                            text: jdTextB.trim(),
                            charCount: jdTextB.trim().length,
                            wordCount: jdTextB.trim().split(/\s+/).filter(Boolean).length,
                            createdAt: nowIso,
                          });
                        }
                        const pair = createDualJdLaunchPair({
                          comparisonId: comparisonSessionId,
                          workspaceId: activeWs?.id ?? null,
                          versionId: headVer?.id ?? null,
                          snapshotHash: resumeSnapshotHash,
                          jdA: {
                            id: first.id,
                            title: first.roleTitle || first.label,
                            company: first.company || 'Target A',
                            targetKey: `dual:${first.id}`,
                            snapshotHash: hashA,
                            missingSkills: first.missingMustHaves,
                          },
                          jdB: {
                            id: second.id,
                            title: second.roleTitle || second.label,
                            company: second.company || 'Target B',
                            targetKey: `dual:${second.id}`,
                            snapshotHash: hashB,
                            missingSkills: second.missingMustHaves,
                          },
                        });
                        const targetCtx = idx === 0 ? pair.ctxA : pair.ctxB;
                        const candName = usingMatrix
                          ? activeWs?.name
                          : SAMPLE_CANDIDATES.find((c) => c.id === activePersonaId)?.name;
                        if (candName) {
                          targetCtx.resumeLabel = candName;
                        }
                        navigate(buildTailorLaunchUrl(targetCtx));
                      }}
                      className="px-3 py-1.5 rounded border border-volt/40 bg-volt/10 text-volt font-mono font-semibold hover:bg-volt/20 transition-colors cursor-pointer"
                    >
                      Tailor JD #{idx + 1}: {jdItem.company || jdItem.roleTitle || jdItem.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* TAB 1: HEAD-TO-HEAD COMPARISON (Primary View) */}
            {activeTab === 'headtohead' && result.headToHead && (
              <HeadToHeadView h2h={result.headToHead} />
            )}

            {/* TAB 2: RANKING & SCORES */}
            {activeTab === 'ranking' && (
              <LeaderboardView rankedJDs={result.rankedJDs} />
            )}

            {/* TAB 3: SHARED GAPS */}
            {activeTab === 'gaps' && (
              <SharedGapsView sharedGaps={result.sharedGaps} />
            )}

            {/* TAB 4: OVERLAP MATRIX */}
            {activeTab === 'matrix' && (
              <OverlapMatrixView matrix={result.matrix} rankedJDs={result.rankedJDs} />
            )}
          </div>
        )}
      </div>

      {/* Global Datalist for Catalog Companies Autocomplete */}
      <datalist id="compare-companies-datalist">
        {sortedCompanies.map((c) => (
          <option key={c.id} value={c.name} />
        ))}
      </datalist>
    </div>
  );
}
