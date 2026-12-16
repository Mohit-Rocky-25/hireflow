import React, { useState, useMemo } from 'react';
import { useScrollToResult } from '../../../../lib/useScrollToResult';
import { requireSignIn } from '../../../../features/auth/signInGate';
import { useParams, useNavigate } from 'react-router-dom';
import { SpruceShell } from '../../layout/SpruceShell';
import { PageHeader } from '../../layout/PageHeader';
import {
  Card,
  Button,
  Tabs,
  StatusChip,
  ComparisonTable,
  CompareBadge,
  Accordion,
  AccordionItem,
  Progress,
  MintPanel,
} from '../../ui';
import { findCompanyBySlug, type Role } from '../../../../pages/demo/talentLensData';
import { analyzeRoleMatch, AnalysisResult, requiredYearsForRole, detectProgressionSignals, roleJdText } from '../../../../pages/demo/talentLensEngine';
import { TalentLensAiPanel } from '../../../../pages/demo/components/TalentLensAiPanel';
import { useTalentLensStore, DEMO_TALENTLENS_RESUME } from '../../../../pages/demo/useTalentLensStore';
import { ArrowLeft, Play, Sparkles, CheckCircle2, ShieldCheck, ChevronRight } from 'lucide-react';
import { sortRolesForStudent } from '../../../../pages/demo/engine/roleOrder';
import { V6FitHeader, V6FixFirst, V6RequirementTable } from '../../../../features/ats/components/v6/V6Report';

export function SpruceCompanyRolesPage() {
  const { companySlug = '' } = useParams<{ companySlug: string }>();
  const navigate = useNavigate();
  const { resumeText } = useTalentLensStore();

  const activeResumeText = resumeText?.trim() ? resumeText : DEMO_TALENTLENS_RESUME.text;
  const found = useMemo(() => findCompanyBySlug(companySlug), [companySlug]);
  // Campus, intern and entry roles first; live job-board roles before representative ones.
  const company = useMemo(() => (found ? { ...found, roles: sortRolesForStudent(found.roles || []) } : found), [found]);

  const [selectedRoleTitle, setSelectedRoleTitle] = useState<string>(
    () => company?.roles?.[0]?.title || ''
  );
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [analysisResult, setAnalysisResult] = useState<AnalysisResult | null>(null);
  const [activeAnalysisTab, setActiveAnalysisTab] = useState<string>('skills');

  const selectedRole = useMemo(() => {
    if (!company) return null;
    return company.roles.find((r) => r.title === selectedRoleTitle) || company.roles[0];
  }, [company, selectedRoleTitle]);

  if (!company) {
    return (
      <SpruceShell>
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-16 text-center">
          <Card className="p-8 max-w-md mx-auto space-y-4">
            <h2 className="sp-h2 text-sp-ink">Company Not Found</h2>
            <p className="sp-body-sm text-sp-muted">
              The company profile you requested could not be located in our catalog.
            </p>
            <Button variant="primary" onClick={() => navigate('/demo')}>
              Back to TalentLens
            </Button>
          </Card>
        </div>
      </SpruceShell>
    );
  }

  const handleRunAnalysis = () => {
    if (!requireSignIn('talentlens_score')) return;
    if (!selectedRole) return;
    setIsAnalyzing(true);
    // Yield one frame so the button shows its busy state; the analysis itself is synchronous.
    setTimeout(() => {
      const res = analyzeRoleMatch(activeResumeText, company, selectedRole);
      setAnalysisResult(res);
      setIsAnalyzing(false);
    }, 0);
  };

  const resultTopRef = useScrollToResult<HTMLDivElement>(analysisResult);

  const roleTableData = company.roles.map((role) => ({
    title: role.title,
    level: role.level,
    compensation: role.compensation || 'Not available for this role',
    competencies: role.competencies?.join(', ') || 'Core Engineering',
  }));

  return (
    <SpruceShell>
      <PageHeader
        breadcrumbs={[
          { label: 'Home', href: '/' },
          { label: 'TalentLens', href: '/demo' },
          { label: company.name },
        ]}
        title={`${company.name} Career Paths`}
        subtitle={`Calibrate candidate placement readiness across ${company.roles?.length || 1} enterprise engineering tracks.`}
      />

      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 space-y-8">
        {/* Company Overview & Analysis Trigger Bar */}
        <Card className="p-4 sm:p-6 bg-sp-surface space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-6 border-b border-sp-hairline">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-full bg-sp-mint-100 text-sp-primary-text font-bold text-xl flex items-center justify-center shrink-0 border border-sp-mint-200">
                {company.logo || company.name.charAt(0).toUpperCase()}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="sp-h2 text-sp-ink font-bold">{company.name}</h2>
                  <CompareBadge>{company.tier || 'MNC'}</CompareBadge>
                </div>
                <p className="sp-caption text-sp-muted mt-1">
                  {company.industry} • {company.hq}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <span className="hidden md:contents">
                <Button variant="outline" size="sm" onClick={() => navigate('/demo')}>
                  All Companies
                </Button>
              </span>
              <Button
                variant="primary"
                size="md"
                className="w-full md:w-auto"
                onClick={handleRunAnalysis}
                disabled={isAnalyzing || !selectedRole}
              >
                <Play className="w-4 h-4 fill-current" />
                {isAnalyzing ? 'Scoring...' : 'Score my fit for this role'}
              </Button>
            </div>
          </div>

          {/* Roles in ComparisonTable per Appendix 5.10 */}
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
              <div>
                <h3 className="sp-h3 text-sp-ink">Pick a role</h3>
              </div>
              <span className="sp-caption text-sp-muted">
                Selected: <strong className="text-sp-ink">{selectedRole?.title}</strong>
              </span>
            </div>

            <ComparisonTable
              columns={[
                {
                  key: 'title',
                  header: 'Role Title',
                  render: (row) => (
                    <span className="font-bold text-sp-ink">{row.title}</span>
                  ),
                },
                { key: 'level', header: 'Career Level' },
                {
                  key: 'compensation',
                  header: 'Estimated Package',
                  render: (row) => (
                    <span className="font-semibold text-sp-primary-text tabular-nums">
                      {row.compensation}
                    </span>
                  ),
                },
                { key: 'competencies', header: 'Core Competencies' },
                {
                  key: 'action',
                  header: 'Action',
                  render: (row) => {
                    const isSelected = row.title === selectedRoleTitle;
                    return (
                      <Button
                        variant={isSelected ? 'primary' : 'outline'}
                        size="sm"
                        onClick={() => setSelectedRoleTitle(row.title)}
                      >
                        {isSelected ? 'Selected' : 'Select'}
                      </Button>
                    );
                  },
                },
              ]}
              data={roleTableData}
              keyExtractor={(r) => r.title}
            />
            {company.roles.length === 0 && (company as any).noRolesNote && (
              <p className="sp-body-sm text-sp-muted pt-4" data-testid="no-live-roles">{(company as any).noRolesNote}</p>
            )}
          </div>
        </Card>

        {/* 6-Dimension Deep Analysis Result View per Appendix 5.10 */}
        {analysisResult && (
          <div ref={resultTopRef}>
          <Card className="p-8 bg-sp-surface space-y-8 animate-fade-in border-2 border-sp-primary/40">
            {/* The Roaster's V6 report for this role (D2): same Fit, grade and fixes as the Roaster. */}
            {analysisResult.v6 && (
              <div className="space-y-4" data-testid="tl-v6">
                <V6FitHeader report={analysisResult.v6} variant="spruce" targetRole={selectedRole?.title ?? null} />
                <V6FixFirst report={analysisResult.v6} variant="spruce" />
              </div>
            )}
            {/* Old-engine verdict: only for results without V6; V6 shows its own header above. */}
            {!analysisResult.v6 && (
            <>
            {/* Short Summary First */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-6 border-b border-sp-hairline">
              <div>
                <span className="sp-eyebrow text-sp-primary-text font-bold">Placement Calibration Verdict</span>
                <h2 className="sp-h2 text-sp-ink mt-0.5">
                  {analysisResult.readinessLabel === 'Within reach' ? 'Strong Placement Candidate' : 'Developing Match with Evidence Gaps'}
                </h2>
                <p className="sp-body-sm text-sp-muted mt-1 leading-relaxed max-w-2xl">
                  Candidate match evaluated at {analysisResult.readinessLabel} ({analysisResult.band?.label} sensitivity) against {company.name} engineering rubrics.
                </p>
              </div>

              <div className="px-6 py-4 rounded-sp-lg bg-sp-mint-50 border border-sp-mint-200 text-center shrink-0">
                <span className="sp-h1 text-sp-primary-text font-black tabular-nums">
                  {analysisResult.score}%
                </span>
                <p className="sp-caption text-sp-muted font-bold mt-0.5">Overall Fit Score</p>
              </div>
            </div>

            </>
            )}

            {!resumeText?.trim() && (
              <div className="p-3 rounded-sp-xs border border-sp-hairline bg-sp-info-bg text-sp-info-text sp-body-sm" role="status">
                These results use HireFlow&rsquo;s built-in sample resume because you have not added yours yet.
                Go back to TalentLens and paste or upload your resume to see your own fit.
              </div>
            )}

            {resumeText?.trim() && selectedRole && (
              <TalentLensAiPanel variant="spruce" resumeText={resumeText} jdText={selectedRole.fullText || roleJdText(selectedRole, company.name)} roleTitle={selectedRole.title} />
            )}

            {/* Six evaluation views, all computed from the analysis result */}
            <div className="space-y-6">
              <Tabs
                items={[
                  { id: 'skills', label: '1. Hard Skills Alignment' },
                  { id: 'experience', label: '2. Experience & Title' },
                  { id: 'domain', label: '3. Gaps to Close' },
                  { id: 'education', label: '4. Education & Certs' },
                  { id: 'redflags', label: '5. Red Flags & Gaps' },
                  { id: 'decision', label: '6. Readiness Summary' },
                ]}
                activeId={activeAnalysisTab}
                onChange={(id) => setActiveAnalysisTab(id)}
              />

              {/* Tab 1: Hard Skills */}
              {activeAnalysisTab === 'skills' && analysisResult.v6 && (
                <V6RequirementTable report={analysisResult.v6} variant="spruce" />
              )}
              {activeAnalysisTab === 'skills' && !analysisResult.v6 && (
                <div className="space-y-4">
                  <h4 className="sp-h3 text-sp-ink">Core Technical Competency Breakdown</h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {analysisResult.breakdown.map((item, idx) => {
                      const rawConf = item.analysis.confidence;
                      const compScore = Math.round(Math.min(100, Math.max(0, rawConf <= 1 ? rawConf * 100 : rawConf)));
                      const compSummary =
                        item.analysis.gaps.length > 0
                          ? item.analysis.gaps[0]
                          : item.analysis.evidence[0] || 'Meets target requirements';

                      return (
                        <div key={idx} className="p-4 rounded-sp-xs bg-sp-canvas-soft border border-sp-hairline space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="sp-ui-label text-sp-ink font-bold">{item.competency}</span>
                            <StatusChip
                              status={item.analysis.status === 'expert' || item.analysis.status === 'strong' ? 'matched' : 'partial'}
                              label={item.analysis.status}
                            />
                          </div>
                          <Progress value={compScore} className="h-2" />
                          <p className="sp-caption text-sp-muted leading-relaxed">
                            {compSummary}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Tab 2: Experience & Title (from the scoring trace, never canned text) */}
              {activeAnalysisTab === 'experience' && (() => {
                const expPillar = analysisResult.trace?.pillars?.find((p) => p.id === 'experience_fit');
                const requiredYears = requiredYearsForRole(selectedRole);
                const datedYears = detectProgressionSignals(activeResumeText, new Date()).yearsOfExperience;
                const meets = datedYears >= requiredYears;
                return (
                  <div className="p-6 rounded-sp-lg bg-sp-canvas-soft border border-sp-hairline space-y-3">
                    <h4 className="sp-h3 text-sp-ink">Experience &amp; Seniority Level Match</h4>
                    <p className="sp-body text-sp-body leading-relaxed">
                      This role ({selectedRole?.level}{selectedRole?.experienceLevel ? `, ${selectedRole.experienceLevel}` : ''}) asks for
                      about {requiredYears} year{requiredYears === 1 ? '' : 's'} of experience. Your dated roles add up to {datedYears} year{datedYears === 1 ? '' : 's'}.
                    </p>
                    <div className="flex items-center gap-3 pt-2 flex-wrap">
                      <StatusChip status={meets ? 'matched' : 'partial'} label={meets ? 'Experience meets the role' : 'Below the role\u2019s experience ask'} />
                      {expPillar && expPillar.applicable && (
                        <span className="sp-caption text-sp-muted">Experience fit score: {Math.round(expPillar.rawScore)}/100</span>
                      )}
                    </div>
                  </div>
                );
              })()}

              {/* Tab 3: Gaps to close (from the competency breakdown) */}
              {activeAnalysisTab === 'domain' && (() => {
                // V6 results list gaps from the same rows that make the Fit score, so the two never disagree.
                const gaps = analysisResult.v6
                  ? analysisResult.v6.requirements
                      .filter((r) => !r.notScored && (r.level === 'missing' || r.level === 'listed' || r.level === 'contradicted'))
                      .map((r) => ({
                        competency: r.label,
                        analysis: {
                          status: r.level === 'missing' || r.level === 'contradicted' ? 'absent' : 'working',
                          gaps: [r.level === 'listed' ? 'Listed only, with no project or work line showing it.' : 'No line in your resume shows this yet.'],
                        },
                      }))
                  : analysisResult.breakdown.filter((b) => b.analysis.status === 'absent' || b.analysis.status === 'working');
                return (
                  <div className="p-6 rounded-sp-lg bg-sp-canvas-soft border border-sp-hairline space-y-3">
                    <h4 className="sp-h3 text-sp-ink">Gaps to Close for This Role</h4>
                    {gaps.length === 0 ? (
                      <p className="sp-body text-sp-body leading-relaxed">
                        Every competency this role lists has at least strong evidence in your resume.
                      </p>
                    ) : (
                      <ul className="space-y-2">
                        {gaps.map((g) => (
                          <li key={g.competency} className="sp-body-sm text-sp-body">
                            <span className="font-bold text-sp-ink">{g.competency}</span>{' '}
                            <span className="text-sp-muted">({g.analysis.status === 'absent' ? 'no evidence found' : 'only working-level evidence'})</span>
                            {g.analysis.gaps[0] ? <span className="block sp-caption text-sp-muted">{g.analysis.gaps[0]}</span> : null}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                );
              })()}

              {/* Tab 4: Education & Certs (only what was actually evaluated) */}
              {activeAnalysisTab === 'education' && (
                <div className="p-6 rounded-sp-lg bg-sp-canvas-soft border border-sp-hairline space-y-3">
                  <h4 className="sp-h3 text-sp-ink">Education &amp; Eligibility</h4>
                  {analysisResult.eligibilityStatus ? (
                    <>
                      <p className="sp-body text-sp-body leading-relaxed">{analysisResult.eligibilityStatus.reason}</p>
                      <div className="flex items-center gap-3 pt-2 flex-wrap">
                        <StatusChip
                          status={analysisResult.eligibilityStatus.status === 'pass' ? 'matched' : 'partial'}
                          label={analysisResult.eligibilityStatus.label}
                        />
                        <span className="sp-caption text-sp-muted">
                          Source: {analysisResult.eligibilityStatus.sourceName}
                          {analysisResult.eligibilityStatus.lastReviewed ? ` (reviewed ${analysisResult.eligibilityStatus.lastReviewed})` : ''}
                        </span>
                      </div>
                    </>
                  ) : (
                    <p className="sp-body text-sp-body leading-relaxed">
                      Not evaluated. TalentLens only checks education cut-offs when you enter your degree, CGPA and batch year.
                    </p>
                  )}
                </div>
              )}

              {/* Tab 5: Red Flags & Gaps (real anti-gaming signals) */}
              {activeAnalysisTab === 'redflags' && (() => {
                const flagged = analysisResult.breakdown.filter((b) => b.analysis.antiGamingFlag);
                return (
                  <div className="p-6 rounded-sp-lg bg-sp-canvas-soft border border-sp-hairline space-y-3">
                    <h4 className="sp-h3 text-sp-ink">Red Flags &amp; Keyword Stuffing Scan</h4>
                    <p className="sp-body text-sp-body leading-relaxed">
                      {flagged.length === 0
                        ? 'No competency was flagged for keyword stuffing: every keyword found also appears in a working sentence.'
                        : `Keyword stuffing suspected for: ${flagged.map((f) => f.competency).join(', ')}. These skills appear in lists without a sentence showing the work.`}
                    </p>
                    <div className="flex items-center gap-3 pt-2">
                      <StatusChip status={flagged.length === 0 ? 'matched' : 'partial'} label={flagged.length === 0 ? 'No stuffing detected' : `${flagged.length} flagged`} />
                    </div>
                  </div>
                );
              })()}

              {/* Tab 6: Readiness summary (HireFlow's estimate, not a recruiter decision) */}
              {activeAnalysisTab === 'decision' && (
                <MintPanel className="p-6 space-y-3">
                  <span className="sp-eyebrow text-sp-primary-text font-bold">HireFlow Readiness Estimate</span>
                  <h4 className="sp-h2 text-sp-ink">{analysisResult.readinessLabel}</h4>
                  <p className="sp-body text-sp-body leading-relaxed">
                    {analysisResult.score}/100 against {company.name}&rsquo;s {selectedRole?.title} competency list. This is HireFlow&rsquo;s
                    own estimate from your resume text; it does not predict what {company.name}&rsquo;s recruiters or systems will decide.
                  </p>
                </MintPanel>
              )}
            </div>

            {/* Career Acceleration Plan Collapsed in Accordion per Appendix 5.10 */}
            <div className="pt-6 border-t border-sp-hairline">
              <Accordion>
                <AccordionItem
                  id="plan"
                  title="Career Acceleration Plan & Next Steps (Click to Expand)"
                >
                  <div className="space-y-4 pt-2">
                    <p className="sp-body-sm text-sp-body leading-relaxed">
                      Follow these tailored steps to improve your placement readiness for {company.name}:
                    </p>
                    <ol className="list-decimal list-inside space-y-2 sp-body-sm text-sp-body">
                      <li>
                        <strong>Add Quantified Scale:</strong> Edit your resume, then re-run the ATS Resume Roaster, to highlight latency reduction and throughput metrics.
                      </li>
                      <li>
                        <strong>Close Skill Gaps:</strong> Review Project Build Briefs to implement missing architectural patterns (Kafka, Go, or Distributed Caching).
                      </li>
                    </ol>
                  </div>
                </AccordionItem>
              </Accordion>
            </div>
          </Card>
          </div>
        )}
      </div>
    </SpruceShell>
  );
}
