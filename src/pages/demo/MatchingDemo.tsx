// ============================================================
// HireFlow — TalentLens™ Candidate Intelligence Platform v7
// Step 1: Resume Upload | Step 2: Company Selection (Grid)
// Clicking a company navigates to /demo/company/:companySlug
// Token-driven, flat, high-contrast dark system
// ============================================================
import React, { useRef, useCallback, useEffect } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Check, RefreshCw, Trash2 } from "lucide-react";
import { PublicNavbar } from "../../components/common/PublicNavbar";
import {
  INDUSTRIES,
  TIERS,
  TREND_COLOR,
  getCompanySlug,
  formatCompetencyName,
} from "./talentLensUi";
import { useTalentLensStore, setCompaniesResolver } from "./useTalentLensStore";
import { useProfileStore } from "../../store/profileStore";
import { toast } from "../../components/ui/Toast";
import { readResumeFile, RESUME_FILE_TYPES } from "./engine/readResumeFile";
import { fresherCompanyRoles } from "./engine/roleOrder";
import { resumeNames } from "./engine/resumeNames";
import { searchCompanies, deduplicateCompanies, isLiveAtsCompany, hasFresherRoles } from "../../lib/companySearchEngine";
import { getMarketSummary } from "../../data/market";
import { CompanyLogo, hasCompanyLogo } from "../../components/common/CompanyLogo";
import { orderByProminence } from "../../lib/companyProminence";
import { DataProvenanceModal } from "../../components/common/DataProvenanceModal";
import { ResumePreviewModal } from "../../components/common/ResumePreviewModal";
import { validateResumeAuthenticity } from "../../lib/resumeValidator";
import { useRevealOnChange } from '../../lib/useRevealOnChange';
import { useIsPhone } from '../../features/mobile/useIsPhone';
import { CompaniesScreen } from '../../features/mobile/screens/CompaniesScreen';

// The company list (~530 KB gzip) is only needed from step 2, so it loads in the background after
// step 1 is on screen instead of holding up the first paint.
type CompanyList = (typeof import("./talentLensData"))["COMPANIES"];
let companiesCache: CompanyList | null = null;
let companiesPromise: Promise<CompanyList> | null = null;
function loadCompanies(): Promise<CompanyList> {
  companiesPromise ??= import("./talentLensData").then((m) => {
    companiesCache = m.COMPANIES;
    setCompaniesResolver(() => m.COMPANIES);
    return m.COMPANIES;
  });
  return companiesPromise;
}
function useCompanies(): CompanyList | null {
  const [list, setList] = React.useState<CompanyList | null>(companiesCache);
  useEffect(() => {
    if (list) return;
    let active = true;
    void loadCompanies().then((c) => {
      if (active) setList(c);
    });
    return () => {
      active = false;
    };
  }, [list]);
  return list;
}

export function MatchingDemo() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const phone = useIsPhone();
  const { activeResume } = useProfileStore();

  const {
    resumeText,
    resumeFileName,
    uploadMode,
    companySearch,
    industryFilter,
    tierFilter,
    depthFilter,
    step,
    setResume,
    setUploadMode,
    setCompanySearch,
    setIndustryFilter,
    setTierFilter,
    setDepthFilter,
    setStep,
  } = useTalentLensStore();
  const sectionSwitcherRef = useRevealOnChange(step);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragActive, setDragActive] = React.useState(false);
  const [fileError, setFileError] = React.useState("");

  // Auto-populate active profile resume if talentLens store is currently empty
  useEffect(() => {
    if (!resumeText.trim() && activeResume?.ledger?.rawText) {
      setResume(activeResume.ledger.rawText, activeResume.label);
    }
  }, [activeResume, resumeText, setResume]);

  // The address always names the step (?step=1 or ?step=2), so the browser's Back and Forward move
  // between the steps instead of leaving the page. A step that is not open yet is corrected in place.
  const qStep = searchParams.get("step");
  useEffect(() => {
    if (qStep === "1" || qStep === "2") setStep(parseInt(qStep, 10) as 1 | 2);
    const open = String(Math.min(useTalentLensStore.getState().step, 2));
    if (qStep === open) return;
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set("step", open);
      return next;
    }, { replace: true });
  }, [qStep, setStep, setSearchParams]);

  const goStep = (n: 1 | 2 | 3) => {
    // Step 3 is the report on the chosen company's own page.
    if (n === 3) {
      const company = useTalentLensStore.getState().getSelectedCompany();
      if (company) navigate(`/demo/company/${getCompanySlug(company.name)}?view=analysis`);
      return;
    }
    if (String(n) === qStep) return;
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set("step", String(n));
      return next;
    });
  };

  const handleFileUpload = useCallback(async (file: File) => {
    setFileError("");
    const res = await readResumeFile(file);
    if (res.ok) setResume(res.text, res.fileName);
    else setFileError(`${file.name}: ${res.message}`);
  }, [setResume]);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFileUpload(file);
  }, [handleFileUpload]);

  // Clean and deduplicate company catalog to merge multi-entry companies and eliminate React key collisions
  const companies = useCompanies();
  const cleanCompanies = React.useMemo(() => (companies ? orderByProminence(deduplicateCompanies(companies), hasCompanyLogo) : []), [companies]);
  const liveCount = React.useMemo(() => cleanCompanies.filter(isLiveAtsCompany).length, [cleanCompanies]);
  const fresherCount = React.useMemo(() => cleanCompanies.filter(hasFresherRoles).length, [cleanCompanies]);
  const fullProfilesCount = React.useMemo(() => cleanCompanies.filter(c => c.depth !== 'basic' && !c.isBasicListing).length, [cleanCompanies]);
  const basicCount = cleanCompanies.length - fullProfilesCount;

  // Intelligent typo-tolerant, case-insensitive multi-field search engine
  const searchResult = React.useMemo(() => {
    return searchCompanies(cleanCompanies, companySearch, {
      industryFilter,
      tierFilter,
      depthFilter,
    });
  }, [cleanCompanies, companySearch, industryFilter, tierFilter, depthFilter]);

  // On the fresher filter, employers with an opening live today come first.
  const filteredCompanies = React.useMemo(() => {
    if (depthFilter !== 'fresher' || companySearch.trim()) return searchResult.results;
    const live = (c: (typeof searchResult.results)[number]) =>
      fresherCompanyRoles(c.roles || []).some(r => r.isLiveVerified) ? 0 : 1;
    return [...searchResult.results].sort((a, b) => live(a) - live(b));
  }, [searchResult, depthFilter, companySearch]);
  const scoredResults = searchResult.scoredResults;

  if (phone) {
    return (
      <CompaniesScreen
        step={step}
        goStep={goStep}
        resumeText={resumeText}
        resumeFileName={resumeFileName}
        setResume={setResume}
        onFile={(f) => void handleFileUpload(f)}
        fileError={fileError}
        loading={!companies}
        total={cleanCompanies.length}
        roleCount={cleanCompanies.reduce((n, c) => n + c.roles.length, 0)}
        results={filteredCompanies}
        didYouMean={searchResult.didYouMean && searchResult.isFuzzyMatch ? searchResult.didYouMean : null}
        search={companySearch}
        setSearch={setCompanySearch}
        depth={depthFilter}
        setDepth={setDepthFilter}
        counts={{ fresher: fresherCount, live: liveCount, full: fullProfilesCount }}
        industry={industryFilter}
        setIndustry={setIndustryFilter}
        tier={tierFilter}
        setTier={setTierFilter}
      />
    );
  }

  return (
    <div className="min-h-screen bg-black text-white">
      <PublicNavbar />
      <div className="max-w-[1400px] mx-auto px-6 py-24 page-enter">

        {/* Hero */}
        <div className="mb-12 max-w-3xl">
          <p className="text-[14px] font-medium text-sky mb-3">TalentLens</p>
          <h1 className="text-[34px] sm:text-[48px] text-white mb-4 leading-[1.08]">
            Where do I fit, <span className="text-volt">and what should I prepare for?</span>
          </h1>
          <p className="text-[16px] sm:text-[17px] text-silver leading-relaxed">
            Add your resume, pick a company and role, and see which skills you already show, which ones are missing, and what to prepare first.
          </p>
          <div className="mt-4 text-[13.5px]">
            <DataProvenanceModal
              triggerButtonText="Where the data comes from"
              triggerButtonClassName="text-sky hover:text-white text-[13.5px] font-medium transition-colors cursor-pointer"
            />
          </div>
        </div>

        {/* Step Progress */}
        <div ref={sectionSwitcherRef} className="grid grid-cols-3 gap-2 sm:flex sm:items-center mb-10 scroll-mt-28">
          {[
            { n: 1, label: "Your Resume" },
            { n: 2, label: "Company & Role" },
            { n: 3, label: "Readiness Calibration" }
          ].map((s, i) => (
            <div key={s.n} className="flex items-center min-w-0">
              <button
                type="button"
                // A step opens only after the one before it: resume, then company and role, then the report.
                disabled={(s.n === 2 && !resumeText.trim()) || (s.n === 3 && step < 3)}
                title={s.n === 2 && !resumeText.trim() ? 'Add your resume first' : s.n === 3 && step < 3 ? 'Choose a company and role, then run the evaluation' : undefined}
                onClick={() => goStep(s.n as 1 | 2 | 3)}
                className={`w-full sm:w-auto min-h-[44px] flex items-center justify-center sm:justify-start gap-2 px-2 sm:px-4 py-2 rounded text-[11px] sm:text-xs leading-tight text-left font-semibold sm:uppercase sm:tracking-[1px] transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 ${
                  step === s.n
                    ? "bg-near-black !text-white border border-white/25 shadow-level-4 font-bold"
                    : step > s.n || (s.n === 1 && resumeText.trim())
                    ? "bg-black text-white border border-charcoal hover:border-white/50"
                    : "bg-black text-silver border border-charcoal"
                }`}
              >
                <span
                  className={`w-5 h-5 rounded flex items-center justify-center text-[10px] font-mono font-black ${
 step === s.n
 ? "bg-black !text-white border border-white/25 shadow-[0_10px_30px_-14px_rgba(0,0,0,0.95)] hover:border-white/50 "
 : "bg-near-black text-silver"
 }`}
                >
                  {s.n === 1 && resumeText.trim() && step !== 1 ? (
                    <Check className="w-2.5 h-2.5" aria-hidden="true" />
                  ) : (
                    s.n
                  )}
                </span>
                {s.label}
              </button>
              {i < 2 && (
                <div
                  className={`hidden sm:block w-8 h-[1px] mx-2 ${
                    step > s.n || (s.n === 1 && resumeText.trim()) ? "bg-volt" : "bg-charcoal"
                  }`}
                />
              )}
            </div>
          ))}
        </div>

        {/* ── STEP 1: RESUME INPUT ── */}
        {step === 1 && (
          <div className="max-w-[800px] mx-auto animate-fade-in">
            <div className="bg-near-black border border-charcoal rounded-lg p-8 shadow-level-1">
              <div className="flex items-center gap-3 mb-6 pb-4 border-b border-charcoal">
                <div className="w-10 h-10 rounded bg-black border border-charcoal flex items-center justify-center text-volt font-mono text-sm font-bold">
                  TXT
                </div>
                <div>
                  <h2 className="text-[20px] font-bold text-white uppercase tracking-tight">Upload Your Resume</h2>
                  <p className="text-xs text-silver">More detail = deeper, more accurate AI analysis</p>
                </div>
              </div>

              {/* Active Profile Banner if resume exists in profileStore */}
              {activeResume && activeResume.ledger?.rawText && (
                <div className="mb-5 p-4 rounded bg-black border border-charcoal flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded bg-near-black border border-charcoal flex items-center justify-center text-volt flex-shrink-0 text-xs font-mono font-bold">
                      CV
                    </div>
                    <div>
                      <div className="text-[13px] font-bold text-white flex items-center gap-2 uppercase tracking-[1px]">
                        Active Profile: <span className="text-volt">{activeResume.label}</span>
                        <span className="text-[10px] px-2 py-0.5 rounded bg-near-black text-volt font-mono font-semibold border border-volt/60">
                          {activeResume.ledger.rawText.split(/\s+/).filter(Boolean).length} words
                        </span>
                      </div>
                      <div className="text-[11px] text-silver mt-0.5">
                        Your saved resume from candidate profile is connected and ready for placement matching.
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setResume(activeResume.ledger.rawText, activeResume.label);
                      toast('success', `Loaded "${activeResume.label}" from your profile.`);
                    }}
                    className="px-3 py-1.5 rounded bg-black !text-white text-xs font-bold uppercase tracking-[1px] hover:border-white/50 border border-white/25 transition-colors flex items-center gap-1.5 cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    {resumeText === activeResume.ledger.rawText ? 'Profile Active' : 'Load Profile'}
                  </button>
                </div>
              )}

              <div className="flex gap-1 p-1 bg-black rounded border border-charcoal mb-5 w-fit">
                {(["paste", "upload"] as const).map(mode => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setUploadMode(mode)}
                    className={`px-4 py-1.5 rounded text-xs font-semibold uppercase tracking-[1px] transition-colors cursor-pointer ${
                      uploadMode === mode ? "bg-near-black !text-white border border-white/25 shadow-level-4 font-bold" : "text-silver hover:text-white"
                    }`}
                  >
                    {mode === "paste" ? "Paste Text" : "Upload File"}
                  </button>
                ))}
              </div>

              {uploadMode === "paste" ? (
                <textarea
                  value={resumeText}
                  onChange={e => setResume(e.target.value)}
                  placeholder={`Paste your complete resume here for the most accurate analysis.

Include:
• Work experience with specific technologies used and scale (million users, requests/day, etc.)
• Project descriptions with tech stack and measurable impact
• Skills section with proficiency levels
• Education (college name matters for bonus scoring)
• Open source contributions or GitHub links`}
                  className="w-full h-[300px] p-4 bg-black border border-charcoal rounded text-[13.5px] text-white placeholder:text-silver font-mono resize-none focus:outline-none focus:border-volt transition-colors leading-relaxed selection:bg-volt selection:text-black"
                />
              ) : (
                <div
                  onDragOver={e => { e.preventDefault(); setDragActive(true); }}
                  onDragLeave={() => setDragActive(false)}
                  onDrop={handleDrop}
                  onClick={() => fileInputRef.current?.click()}
                  className={`h-[180px] border border-dashed rounded flex flex-col items-center justify-center gap-2.5 cursor-pointer transition-colors ${
                    dragActive
                      ? "border-volt bg-black"
                      : "border-charcoal bg-black hover:border-volt"
                  }`}
                >
                  <span className={`text-2xl font-bold font-mono ${dragActive ? "text-volt" : "text-silver"}`}>↑</span>
                  <div className="text-center">
                    <p className="font-bold text-white uppercase tracking-tight">{resumeFileName || "Drop your resume (.txt, .pdf, .docx)"}</p>
                    <p className="text-xs text-silver mt-0.5">Click to browse from your computer</p>
                  </div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept={RESUME_FILE_TYPES}
                    className="hidden"
                    onChange={e => { const f = e.target.files?.[0]; if (f) handleFileUpload(f); }}
                  />
                </div>
              )}

              {uploadMode === "upload" && fileError && (
                <p role="alert" className="mt-3 rounded border border-danger/60 bg-black p-3 text-sm text-danger">{fileError}</p>
              )}

              {uploadMode === "upload" && resumeFileName && (
                <div className="mt-3 flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-xs text-silver font-mono truncate min-w-0">
                    Selected: <span className="text-white">{resumeFileName}</span>
                  </span>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="px-3 py-1.5 rounded bg-black !text-white text-xs font-bold uppercase tracking-[1px] border border-white/25 hover:border-white/50 transition-colors flex items-center gap-1.5 cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      Change file
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setResume("", "");
                        if (fileInputRef.current) fileInputRef.current.value = "";
                      }}
                      className="px-3 py-1.5 rounded bg-black !text-white text-xs font-bold uppercase tracking-[1px] border border-white/25 hover:border-white/50 transition-colors flex items-center gap-1.5 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      Remove
                    </button>
                  </div>
                </div>
              )}

              {uploadMode === "upload" && resumeText.trim() && (
                <div className="mt-4 rounded-lg border border-charcoal bg-near-black overflow-hidden">
                  <div className="px-3.5 py-2 bg-black border-b border-charcoal flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-[11px] font-mono uppercase tracking-[1px] text-silver">
                      Extracted Resume Paper Preview ({resumeFileName || "Uploaded Document"})
                    </span>
                    <ResumePreviewModal
                      resumeText={resumeText}
                      fileName={resumeFileName}
                      documentType="resume"
                      triggerButtonText="Inspect Full Paper"
                      triggerClassName="px-2.5 py-1 rounded bg-near-black hover:bg-hover-gray border border-charcoal hover:border-white/50 text-[11px] font-mono font-bold !text-white inline-flex items-center gap-1 cursor-pointer transition-colors"
                    />
                  </div>
                  <div /* design-exception: resume text shown on paper, as it prints */ className="p-4 max-h-[220px] overflow-y-auto bg-white text-text-on-accent font-mono text-xs leading-relaxed whitespace-pre-wrap selection:bg-volt selection:text-black">
                    {resumeText}
                  </div>
                </div>
              )}

              {(() => {
                if (!resumeText.trim()) return null;
                const validity = validateResumeAuthenticity(resumeText);
                if (validity.isValid) {
                  return (
                    <div className="mt-4 p-3 bg-black border border-volt/60 rounded flex items-center justify-between gap-2.5 flex-wrap">
                      <div className="flex items-center gap-2">
                        <Check className="w-3.5 h-3.5 text-volt shrink-0" aria-hidden="true" />
                        <span className="text-xs text-volt font-semibold uppercase tracking-[1px]">
                          {validity.wordCount} words loaded · Structure verified ({validity.sectionsFound.slice(0, 3).join(', ')})
                        </span>
                      </div>
                      <span className="text-[10px] text-silver font-mono">
                        Ready for placement calibration
                      </span>
                    </div>
                  );
                }
                return (
                  <div className="mt-4 p-4 bg-black border border-danger/80 rounded text-left space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 text-danger font-bold text-xs uppercase tracking-wider">
                        <span className="text-danger font-mono font-bold text-xs">[!]</span>
                        <span>Input Warning: Document Not Recognized as a Resume</span>
                      </div>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-near-black text-danger border border-danger/40">
                        {validity.wordCount} words
                      </span>
                    </div>
                    <p className="text-xs text-silver leading-relaxed font-mono">
                      {validity.reason || 'Missing standard sections (Experience, Skills, Education) or sufficient technical vocabulary. TalentLens will mark this document as unscoreable (0%).'}
                    </p>
                    <p className="pt-2 text-[11px] text-silver/70">
                      Upload your full resume (PDF or DOCX) or paste the whole text, including experience, skills and education.
                    </p>
                  </div>
                );
              })()}

              <div className="mt-6 flex justify-end">
                <button
                  type="button"
                  disabled={!resumeText.trim()}
                  title={!resumeText.trim() ? 'Upload or paste your resume first' : undefined}
                  onClick={() => goStep(2)}
                  className="disabled:cursor-not-allowed disabled:opacity-50 group px-6 py-2.5 text-xs font-bold uppercase tracking-[1.4px] rounded bg-black !text-white border border-white/25 shadow-[0_10px_30px_-14px_rgba(0,0,0,0.95)] hover:border-white/50 hover:bg-hover-gray transition-colors flex items-center gap-2 cursor-pointer shadow-level-1"
                >
                  <span className="!text-white font-black">Select Company &amp; Role</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ── STEP 2: COMPANY SELECTION GRID ── */}
        {step >= 2 && resumeText.trim() && (
          <div className="animate-fade-in">
            {/* Filter Bar with Intelligent Search */}
            <div className="bg-near-black border border-charcoal rounded-lg p-4 mb-6 shadow-level-1">
              <div className="flex flex-wrap gap-2.5 items-center">
                <div className="relative flex-1 min-w-[240px]">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-silver font-mono text-xs pointer-events-none">/</span>
                  <input
                    value={companySearch}
                    onChange={e => setCompanySearch(e.target.value)}
                    placeholder="Search company (case & typo-tolerant: barclays, googl, TCS...)"
                    className="w-full pl-9 pr-9 h-10 bg-black border border-charcoal rounded text-xs text-white placeholder:text-silver focus:outline-none focus:border-volt transition-colors"
                  />
                  {companySearch && (
                    <button
                      type="button"
                      onClick={() => setCompanySearch("")}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-silver hover:text-white transition-colors"
                      title="Clear search"
                    >
                      <span className="font-mono text-xs font-bold">×</span>
                    </button>
                  )}
                </div>
                <select
                  value={industryFilter}
                  onChange={e => setIndustryFilter(e.target.value)}
                  className="h-10 px-3 bg-black border border-charcoal rounded text-xs text-white focus:outline-none focus:border-volt cursor-pointer uppercase font-semibold"
                >
                  {INDUSTRIES.map(i => <option key={i} value={i}>{i}</option>)}
                </select>
                <select
                  value={tierFilter}
                  onChange={e => setTierFilter(e.target.value)}
                  className="h-10 px-3 bg-black border border-charcoal rounded text-xs text-white focus:outline-none focus:border-volt cursor-pointer uppercase font-semibold"
                >
                  {TIERS.map(t => <option key={t} value={t}>{t}</option>)}
                </select>
                <select
                  value={depthFilter}
                  onChange={e => setDepthFilter(e.target.value)}
                  className="h-10 px-3 bg-black border border-charcoal rounded text-xs text-white focus:outline-none focus:border-volt cursor-pointer uppercase font-semibold"
                  aria-label="Filter by audit depth or employer ATS catalog"
                >
                  <option value="All">All Employers ({cleanCompanies.length})</option>
                  <option value="full_only">Full Profiles Only ({fullProfilesCount})</option>
                  <option value="basic_only">Basic Directory Listings ({basicCount})</option>
                  <option value="fresher">Fresher and intern roles ({fresherCount})</option>
                  <option value="live_ats">ATS Catalog ({liveCount})</option>
                  <option value="benchmarks">Reference profiles ({cleanCompanies.length - liveCount})</option>
                </select>
                <span className="text-xs text-silver ml-auto font-mono uppercase tracking-[1px] whitespace-nowrap">
                  {filteredCompanies.length} of {cleanCompanies.length} employer profiles
                </span>
              </div>

              {/* Full Profiles vs Basic Directory & Catalog Filter Pills */}
              <div className="flex items-center gap-2 mt-3 pt-3 border-t border-charcoal/80 flex-wrap text-xs font-mono">
                <span className="text-silver uppercase tracking-wider text-[11px] font-bold">Catalog Tier:</span>
                <button
                  type="button"
                  onClick={() => setDepthFilter('full_only')}
                  className={`px-3 py-1 rounded text-[11px] font-bold uppercase transition-all cursor-pointer ${
 depthFilter === 'full_only'
 ? 'bg-black !text-white border border-white/25 shadow-[0_10px_30px_-14px_rgba(0,0,0,0.95)] hover:border-white/50 shadow-[0_0_10px_rgba(245,255,0,0.2)]'
 : 'bg-black text-silver border-charcoal hover:border-border-strong'
 }`}
                >
                  Full Profiles Only ({fullProfilesCount})
                </button>
                <button
                  type="button"
                  onClick={() => setDepthFilter('All')}
                  className={`px-3 py-1 rounded text-[11px] font-bold uppercase transition-all cursor-pointer ${
 depthFilter === 'All'
 ? 'bg-black !text-white border border-white/25 shadow-[0_10px_30px_-14px_rgba(0,0,0,0.95)] hover:border-white/50 shadow-[0_0_10px_rgba(245,255,0,0.2)]'
 : 'bg-black text-silver border-charcoal hover:border-border-strong'
 }`}
                >
                  All Employers ({cleanCompanies.length})
                </button>
                <button
                  type="button"
                  onClick={() => setDepthFilter('basic_only')}
                  className={`px-3 py-1 rounded text-[11px] font-bold uppercase transition-all cursor-pointer border ${
                    depthFilter === 'basic_only'
                      ? 'bg-warning-text/20 text-warning-text border-warning-text'
                      : 'bg-black text-silver border-charcoal hover:text-white'
                  }`}
                >
                  Basic Directory ({basicCount})
                </button>
                <button
                  type="button"
                  aria-pressed={depthFilter === 'fresher'}
                  onClick={() => setDepthFilter(depthFilter === 'fresher' ? 'All' : 'fresher')}
                  className={`px-3 py-1 rounded text-[11px] font-bold uppercase transition-all cursor-pointer border ${
                    depthFilter === 'fresher'
                      ? 'bg-sky/15 text-sky border-sky'
                      : 'bg-black text-sky/90 border-sky/40 hover:border-sky'
                  }`}
                >
                  Fresher &amp; intern ({fresherCount})
                </button>
                <button
                  type="button"
                  onClick={() => setDepthFilter('live_ats')}
                  className={`px-3 py-1 rounded text-[11px] font-bold uppercase flex items-center gap-1.5 transition-all cursor-pointer border ${
                    depthFilter === 'live_ats'
                      ? 'bg-success-text/20 text-success-text border-success-text shadow-[0_0_12px_rgba(52,211,153,0.3)]'
                      : 'bg-black text-success-text/80 border-success-text/40 hover:text-success-text hover:border-success-text'
                  }`}
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-success-text" />
                  <span>ATS Catalog ({liveCount})</span>
                </button>
              </div>

              {/* Typo Correction Banner ("Did you mean?") */}
              {searchResult.didYouMean && searchResult.isFuzzyMatch && (
                <div className="mt-3 pt-3 border-t border-charcoal flex items-center justify-between flex-wrap gap-2 bg-black -mx-4 -mb-4 p-3 px-4 rounded-b-lg">
                  <div className="flex items-center gap-2 text-xs text-white">
                    <Check className="w-3.5 h-3.5 text-volt shrink-0" aria-hidden="true" />
                    <span>
                      Showing results for <strong className="text-volt font-bold">{searchResult.didYouMean}</strong> (auto-corrected from &lsquo;{companySearch}&rsquo;)
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setCompanySearch(searchResult.didYouMean!)}
                    className="text-xs font-bold !text-white hover:underline px-2.5 py-1 rounded bg-near-black border border-white/25 transition-colors uppercase tracking-[1px]"
                  >
                    Exact match &lsquo;{searchResult.didYouMean}&rsquo;
                  </button>
                </div>
              )}

              {/* Similar Company Word Searches */}
              {companySearch.trim() && searchResult.suggestedCompanies.length > 0 && (
                <div className="mt-3 pt-2.5 border-t border-charcoal flex items-center gap-2 flex-wrap text-xs">
                  <span className="text-silver font-semibold uppercase tracking-[1px] flex items-center gap-1.5 text-[11px]">
                    Similar companies:
                  </span>
                  {searchResult.suggestedCompanies.map(name => (
                    <button
                      key={name}
                      type="button"
                      onClick={() => setCompanySearch(name)}
                      className="px-2.5 py-1 rounded bg-black hover:bg-hover-gray text-white text-[11px] font-semibold border border-charcoal hover:border-volt transition-colors uppercase tracking-[1px]"
                    >
                      {name}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Responsive Companies Grid: 3 cols desktop, 2 cols tablet, 1 col mobile */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-16">
              {filteredCompanies.map((company, idx) => {
                const matchInfo = scoredResults.find(m => m.company.id === company.id);

                const skillCounts: Record<string, number> = {};
                (company.roles || []).forEach(r => {
                  (r.competencies || []).forEach((c: string) => {
                    skillCounts[c] = (skillCounts[c] || 0) + 1;
                  });
                });
                const topSkills = Object.keys(skillCounts)
                  .sort((a, b) => skillCounts[b] - skillCounts[a])
                  .slice(0, 3);

                const missingSkills = topSkills.filter(sk => !resumeNames(resumeText, sk, formatCompetencyName(sk)));
                const shownCount = topSkills.length - missingSkills.length;
                const fresherRoles = depthFilter === 'fresher' ? fresherCompanyRoles(company.roles || []) : [];
                const liveFresher = fresherRoles.filter(r => r.isLiveVerified).length;

                return (
                  <Link
                    key={`${company.id}-${company.name}-${idx}`}
                    to={`/demo/company/${getCompanySlug(company.name)}`}
                    className="group bg-near-black border border-charcoal rounded-lg p-5 transition-colors hover:border-volt/60 hover:shadow-level-3 focus:outline-none focus-visible:ring-2 focus-visible:ring-volt flex flex-col justify-between cursor-pointer"
                  >
                    <div>
                      {/* Header */}
                      <div className="flex items-start justify-between mb-3">
                        <div className="flex items-center gap-3">
                          <CompanyLogo company={company} size="md" />
                          <div>
                            <div className="font-bold text-white text-[15px] group-hover:text-volt transition-colors uppercase tracking-tight">
                              {company.name}
                            </div>
                            <div className="text-[11px] text-silver font-mono">{company.hq}</div>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5">
                          {isLiveAtsCompany(company) ? (
                            <span className="text-[10px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-success-bg/80 text-success-text border border-success-text/50 flex items-center gap-1 shadow-[0_0_8px_rgba(52,211,153,0.18)]">
                              <span>ATS Catalog (Oct 2026)</span>
                            </span>
                          ) : (
                            <span className="text-[10px] font-mono font-semibold uppercase tracking-wider px-2 py-0.5 rounded bg-black text-silver border border-charcoal">
                              Benchmark
                            </span>
                          )}
                          <span className="text-[10px] font-semibold uppercase tracking-[1px] px-2 py-0.5 rounded bg-black text-silver border border-charcoal">
                            {company.tier}
                          </span>
                        </div>
                      </div>

                      {/* Mini-Stats */}
                      <div className="grid grid-cols-3 gap-1.5 mb-3">
                        <div className="bg-black rounded p-2 text-center border border-charcoal">
                          <div className="text-xs font-bold text-white font-mono">
                            {company.hiring2024 != null ? company.hiring2024.toLocaleString() : '—'}
                          </div>
                          <div className="text-[10px] text-silver uppercase tracking-[0.5px]">Hires 2024</div>
                          <div className="text-[10px] font-bold text-volt uppercase">
                            {company.trend}
                          </div>
                        </div>
                        <div className="bg-black rounded p-2 text-center border border-charcoal">
                          <div className="text-xs font-bold text-white font-mono">{company.openRoles}+</div>
                          <div className="text-[10px] text-silver uppercase tracking-[0.5px]">Open Roles</div>
                        </div>
                        <div className="bg-black rounded p-2 text-center border border-charcoal">
                          <div className="text-xs font-bold text-white font-mono flex items-center justify-center gap-1">
                            <span>{company.glassdoor || '—'}</span>
                          </div>
                          <div className="text-[10px] text-silver uppercase tracking-[0.5px]">Rating</div>
                        </div>
                      </div>

                      <div className="text-[11px] text-silver mb-3 font-mono">
                        {company.avgPackage} | {company.industry}
                      </div>

                      {/* Quick Summary per Result */}
                      <div className="mb-3 p-2.5 bg-black border border-charcoal rounded text-[11px] space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="text-silver font-bold uppercase tracking-[1px] text-[10px]">Top Skills:</span>
                          <span className="font-semibold text-white uppercase truncate max-w-[170px]">
                            {topSkills.map(formatCompetencyName).join(', ') || 'General Engineering'}
                          </span>
                        </div>
                        {topSkills.length > 0 && (
                          <div className="flex items-center justify-between">
                            <span className="text-silver font-bold uppercase tracking-[1px] text-[10px]">Named in your resume:</span>
                            <span className="font-bold text-white text-[11px]">{shownCount} of {topSkills.length}</span>
                          </div>
                        )}
                        {missingSkills.length > 0 && (
                          <div className="flex items-center justify-between gap-3 pt-1 border-t border-charcoal">
                            <span className="text-silver font-bold uppercase tracking-[1px] text-[10px] shrink-0">Not named:</span>
                            <span className="text-silver text-[11px] truncate">{missingSkills.map(formatCompetencyName).join(', ')}</span>
                          </div>
                        )}
                      </div>

                      {/* Match Context Badge */}
                      {matchInfo && matchInfo.matchedField === 'role' && (
                        <div className="mb-3 text-[11px] text-volt bg-black px-2 py-0.5 rounded inline-flex items-center gap-1 border border-charcoal">
                          <span className="text-silver uppercase tracking-[1px] text-[10px]">Matched Role:</span> <span className="font-semibold">{matchInfo.matchedTerm}</span>
                        </div>
                      )}
                      {matchInfo && matchInfo.matchedField === 'skill' && (
                        <div className="mb-3 text-[11px] text-volt bg-black px-2 py-0.5 rounded inline-flex items-center gap-1 border border-charcoal">
                          <span className="text-silver uppercase tracking-[1px] text-[10px]">Skill:</span> <span className="font-semibold uppercase">{matchInfo.matchedTerm}</span>
                        </div>
                      )}
                    </div>

                    {/* View Roles Affordance */}
                    <div className="pt-3 border-t border-charcoal flex items-center justify-between text-xs font-semibold text-white group-hover:text-volt transition-colors">
                      <span className="text-silver text-[11px] font-mono">
                        {depthFilter === 'fresher'
                          ? `${fresherRoles.length + (company.roles || []).filter(r => r.isCampusProgram).length} fresher or intern${liveFresher ? ` · ${liveFresher} live now` : ''}`
                          : `${company.roles.length} Roles available`}
                      </span>
                      <span className="inline-flex items-center gap-1 uppercase tracking-[1px] font-bold text-[11px]">
                        View Roles
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>

            {!companies && (
              <div role="status" className="text-center py-16 text-sm text-silver">
                Loading employer profiles…
              </div>
            )}

            {companies && filteredCompanies.length === 0 && (
              <div className="text-center py-16 bg-near-black border border-charcoal rounded-lg p-8 mb-16">
                <div className="inline-block px-3 py-1 rounded bg-black text-silver border border-charcoal font-mono text-[11px] uppercase tracking-wider mb-3">
                  Company Directory
                </div>
                <h3 className="text-[18px] font-bold text-white mb-2 uppercase tracking-tight">
                  No companies found for &ldquo;{companySearch}&rdquo;
                </h3>
                <p className="text-xs text-silver mb-5 max-w-md mx-auto">
                  We couldn&rsquo;t find an exact or close match. Try searching for top tech employers below:
                </p>
                <div className="flex flex-wrap justify-center gap-2 max-w-xl mx-auto mb-6">
                  {['Barclays', 'Google', 'Microsoft', 'Amazon', 'TCS', 'Infosys', 'Uber', 'Atlassian', 'Adobe', 'Freshworks', 'Flipkart', 'Goldman Sachs'].map(topCompany => (
                    <button
                      key={topCompany}
                      type="button"
                      onClick={() => {
                        setCompanySearch(topCompany);
                        setIndustryFilter('All');
                        setTierFilter('All');
                      }}
                      className="px-3 py-1 rounded bg-black hover:bg-hover-gray text-white text-xs font-semibold uppercase tracking-[1px] border border-charcoal hover:border-volt transition-colors cursor-pointer"
                    >
                      {topCompany}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setCompanySearch("");
                    setIndustryFilter("All");
                    setTierFilter("All");
                  }}
                  className="px-5 py-2 rounded bg-black hover:bg-hover-gray border border-charcoal text-white font-bold text-xs uppercase tracking-[1.4px] transition-colors cursor-pointer"
                >
                  Reset All Filters
                </button>
              </div>
            )}
          </div>
        )}

        {/* 4-Stat Strip — Clean Linear Telemetry (No Vibe-Coded Icon Squircles) */}
        <div className="mt-14 grid grid-cols-2 md:grid-cols-4 gap-3.5 border-t border-charcoal pt-10">
          {[
            {
              tag: "Directory",
              value: companies ? `${companies.length}+` : '…',
              label: "Employer Profiles",
              sub: "FAANG, unicorns and cybersecurity firms (static catalogue, Oct 2026)",
            },
            {
              tag: "Role Listings",
              value: companies ? `${companies.reduce((a: number, c: any) => a + c.roles.length, 0)}+` : '…',
              label: "Role Listings",
              sub: "Representative career tracks based on public job postings",
            },
            {
              tag: "Privacy",
              value: "Local",
              label: "In-Browser Evaluation",
              sub: "All analysis runs locally in your browser — no resume data leaves your device",
            },
            {
              tag: "Scoring",
              value: "Local",
              label: "Deterministic Scoring",
              sub: "Rule-based scoring with no ML randomness — same input always yields the same score",
            },
          ].map(s => (
            <div
              key={s.label}
              className="bg-near-black border border-charcoal hover:border-volt/40 transition-colors rounded-lg p-5 flex flex-col justify-between"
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
            <span>
              <strong>About this role data:</strong> Role descriptions, pay bands and interview rounds are HireFlow&rsquo;s own summaries, written from public information and common hiring patterns. They are not copies of live job posts and have not been checked against each company&rsquo;s careers site, so confirm current openings, pay and rounds there.
            </span>
          </div>
          <div className="flex items-center gap-3 flex-shrink-0">
            <span className="text-silver/60">Nominative Fair Use | Non-Affiliated</span>
            <DataProvenanceModal
              triggerButtonText="Data Sources & Disclosures"
              triggerButtonClassName="px-3 py-1.5 bg-black border border-charcoal hover:border-white/50 rounded text-xs font-bold uppercase tracking-[1px] !text-white hover:text-white transition-colors cursor-pointer"
            />
          </div>
        </div>
      </div>
    </div>
  );
}