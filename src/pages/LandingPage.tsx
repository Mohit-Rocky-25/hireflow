// ============================================================
// HireFlow — Home / Landing Page (High-Contrast Dark System)
// Complete original copy and sections with pure dark styling
// Clean Linear-style typography & telemetry (No vibe-coded icons)
// ============================================================
import React from 'react';
import { Link } from 'react-router-dom';
import { PublicNavbar } from '../components/common/PublicNavbar';
import { LANDING_TOP_COMPANIES } from '../data/landingCompanies';
import { PLATFORM_DATA_META, getCompanyCountsSummary, formatCount } from '../data/meta';
import { CompanyLogo } from '../components/common/CompanyLogo';
import { PATHWAYS_MANIFEST } from '../pathways/facts/manifest.generated';
import { DataProvenanceModal } from '../components/common/DataProvenanceModal';
import { LandingStory } from '../features/landing/LandingStory';

const TOTAL_COMPANIES = PLATFORM_DATA_META.companyCounts.totalPlatformListings;
const TOTAL_ROLES = formatCount(PLATFORM_DATA_META.companyCounts.totalRoles);
const TOTAL_CAMPUS_PROGRAMS = PATHWAYS_MANIFEST.totalPrograms;
const TOP_COMPANIES = LANDING_TOP_COMPANIES;

export function LandingPage() {
  return (
    <div className="min-h-screen bg-black text-white font-sans overflow-x-hidden selection:bg-volt selection:text-black">
      <PublicNavbar />

      {/* ── 1. Marketing Hero Section ── */}
      <section className="relative pt-[120px] pb-[72px] sm:pt-[140px] sm:pb-[96px] bg-black">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <div className="max-w-[960px] mx-auto flex flex-col items-center">
            
            {/* Uppercase Section Overline */}
            <p className="text-[13px] sm:text-[14px] font-semibold text-silver uppercase tracking-[1.4px] mb-6 select-none">
              Candidate Career Decision Suite
            </p>

            {/* Display Mega Headline */}
            <h1 className="text-[40px] sm:text-[64px] md:text-[80px] lg:text-[96px] font-black text-white leading-[1.0] tracking-tight mb-8">
              TAKE CONTROL OF YOUR <span className="text-volt">CAREER.</span>
            </h1>

            {/* Subtitle */}
            <p className="text-[16px] sm:text-[18px] md:text-[20px] text-silver leading-relaxed mb-10 max-w-[680px] mx-auto font-normal">
              Check your resume against any JD with rule-based scoring, map your career trajectory, and compare yourself with{' '}
              <strong className="text-white font-bold">{TOTAL_COMPANIES}</strong> employer profiles from public sources and{' '}
              <strong className="text-white font-bold">{TOTAL_ROLES}</strong> calibrated roles across active recruiters, completely free.
            </p>

            {/* Hero CTAs */}
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4 w-full sm:w-auto">
              <Link to="/demo" className="w-full sm:w-auto">
                <button
                  type="button"
                  className="group w-full sm:w-auto inline-flex items-center justify-center gap-2 h-[48px] px-8 rounded text-[14px] font-bold uppercase tracking-[1.2px] !text-black bg-volt hover:bg-[#1d1d1d] hover:!text-white border border-volt transition-colors active:shadow-inset focus-visible:outline-2 focus-visible:outline-volt cursor-pointer select-none"
                >
                  <span className="!text-black group-hover:!text-white font-black">TRY TALENTLENS</span>
                </button>
              </Link>
              <Link to="/tools/resume-checker" className="w-full sm:w-auto">
                <button
                  type="button"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 h-[48px] px-8 rounded text-[14px] font-semibold uppercase tracking-[1.2px] text-white bg-transparent hover:bg-near-black border border-charcoal hover:border-volt/60 transition-colors active:shadow-inset focus-visible:outline-2 focus-visible:outline-volt cursor-pointer select-none"
                >
                  <span>ATS ROASTER</span>
                </button>
              </Link>
              <Link to="/tools" className="w-full sm:w-auto">
                <button
                  type="button"
                  className="group w-full sm:w-auto inline-flex items-center justify-center gap-2 h-[48px] px-8 rounded text-[14px] font-semibold uppercase tracking-[1.2px] text-white bg-transparent hover:bg-near-black border border-charcoal hover:border-volt/60 transition-colors active:shadow-inset focus-visible:outline-2 focus-visible:outline-volt cursor-pointer select-none"
                >
                  <span>DECISION SUITE</span>
                </button>
              </Link>
            </div>
          </div>

          {/* ── 2. Stats Bento Grid (High-Density Telemetry) ── */}
          <div className="mt-16 sm:mt-24 max-w-[1280px] mx-auto">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5 text-left">
              
              {/* Card 1: Employers (Wide 2-col) */}
              <div className="shiny-edge-card md:col-span-2 relative rounded-2xl bg-near-black border border-charcoal p-8 sm:p-10 overflow-hidden group hover:border-volt/40 transition-all duration-300">
                <div className="relative z-10 flex flex-col h-full justify-between">
                  <div className="flex items-center justify-between mb-6">
                    <span className="font-mono text-[11px] font-bold text-volt tracking-widest uppercase bg-black px-2.5 py-1 rounded border border-charcoal">
                      Company Directory
                    </span>
                    <span className="font-mono text-[10px] text-emerald-400 font-semibold uppercase">
                      ENTERPRISE READY
                    </span>
                  </div>
                  <div>
                    <div className="text-[52px] sm:text-[64px] font-black text-white tracking-tight leading-none mb-3">
                      {TOTAL_COMPANIES}
                    </div>
                    <p className="text-[18px] sm:text-[20px] font-bold text-white mb-2 tracking-tight">
                      Top Employers &amp; Recruiters
                    </p>
                    <p className="text-[14px] sm:text-[15px] text-silver leading-relaxed">
                      FAANG, unicorns, cybersecurity, GCCs and Indian tech companies, compiled from public sources.
                    </p>
                  </div>
                </div>
              </div>

              {/* Card 2: Roles */}
              <div className="shiny-edge-card relative rounded-2xl bg-near-black border border-charcoal p-8 sm:p-10 overflow-hidden group hover:border-volt/40 transition-all duration-300">
                <div className="relative z-10 flex flex-col h-full justify-between">
                  <div className="flex items-center justify-between mb-6">
                    <span className="font-mono text-[11px] font-bold text-volt tracking-widest uppercase bg-black px-2.5 py-1 rounded border border-charcoal">
                      Calibrated Roles
                    </span>
                    <span className="font-mono text-[10px] text-emerald-400 font-semibold uppercase">
                      CALIBRATED
                    </span>
                  </div>
                  <div>
                    <div className="text-[52px] sm:text-[64px] font-black text-white tracking-tight leading-none mb-3">
                      {TOTAL_ROLES}
                    </div>
                    <p className="text-[18px] sm:text-[20px] font-bold text-white mb-2 tracking-tight">
                      Calibrated Roles
                    </p>
                    <p className="text-[14px] sm:text-[15px] text-silver leading-relaxed">
                      Deep 6-layer competency mapping across all companies.
                    </p>
                  </div>
                </div>
              </div>

              {/* Card 3: Deep ATS Audit */}
              <div className="shiny-edge-card relative rounded-2xl bg-near-black border border-charcoal p-8 sm:p-10 overflow-hidden group hover:border-volt/40 transition-all duration-300">
                <div className="relative z-10 flex flex-col h-full justify-between">
                  <div className="flex items-center justify-between mb-6">
                    <span className="font-mono text-[11px] font-bold text-volt tracking-widest uppercase bg-black px-2.5 py-1 rounded border border-charcoal">
                      Zero-Egress Security
                    </span>
                    <span className="font-mono text-[10px] text-volt font-semibold uppercase">
                      INVARIANT
                    </span>
                  </div>
                  <div>
                    <div className="text-[52px] sm:text-[64px] font-black text-white tracking-tight leading-none mb-3">
                      6-Layer
                    </div>
                    <p className="text-[18px] sm:text-[20px] font-bold text-white mb-2 tracking-tight">
                      Deep ATS Audit
                    </p>
                    <p className="text-[14px] sm:text-[15px] text-silver leading-relaxed">
                      Harsh citations, invariant scoring &amp; exact gap fixes.
                    </p>
                  </div>
                </div>
              </div>

              {/* Card 4: Campus Intelligence (Wide 2-col) */}
              <div className="shiny-edge-card md:col-span-2 relative rounded-2xl bg-near-black border border-charcoal p-8 sm:p-10 overflow-hidden group hover:border-volt/40 transition-all duration-300">
                <div className="relative z-10 flex flex-col h-full justify-between">
                  <div className="flex items-center justify-between mb-6">
                    <span className="font-mono text-[11px] font-bold text-volt tracking-widest uppercase bg-black px-2.5 py-1 rounded border border-charcoal">
                      Campus Programs
                    </span>
                    <span className="font-mono text-[10px] text-emerald-400 font-semibold uppercase">
                      LIVE INTAKE
                    </span>
                  </div>
                  <div>
                    <div className="text-[52px] sm:text-[64px] font-black text-white tracking-tight leading-none mb-3">
                      &apos;26-27
                    </div>
                    <p className="text-[18px] sm:text-[20px] font-bold text-white mb-2 tracking-tight">
                      Campus Intelligence
                    </p>
                    <p className="text-[14px] sm:text-[15px] text-silver leading-relaxed">
                      {TOTAL_CAMPUS_PROGRAMS} verified campus programs with estimated CTC ranges & eligibility criteria.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Calibrated Employers Strip with Authentic Vector Logos & Disclosures */}
          <div className="mt-14 max-w-[1280px] mx-auto text-left">
            <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
              <p className="text-[12px] font-semibold text-silver uppercase tracking-[1.4px]">
                {PLATFORM_DATA_META.companyCounts.fullProfiles} Detailed Company Profiles &amp; {PLATFORM_DATA_META.companyCounts.basicListings} Directory Listings
              </p>
              <DataProvenanceModal triggerButtonText="Data Sources & Disclosures" />
            </div>
            <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
              {TOP_COMPANIES.map((company) => (
                <Link
                  key={company.id}
                  to={`/demo/company/${company.id}`}
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-near-black border border-charcoal text-[12px] font-semibold uppercase tracking-[1px] text-white hover:text-volt hover:border-volt/60 transition-colors group"
                >
                  <CompanyLogo company={company} size="xs" showBorder={false} interactive={false} />
                  <span>{company.name}</span>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ── 3. The story below the employers: problem, how it works, sample report, promises, tools, FAQ ── */}
      <LandingStory variant="classic" />

      {/* ── 7. Minimal Footer ── */}
      <footer className="py-12 border-t border-charcoal bg-black">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="flex items-center gap-3 select-none">
              <div className="w-7 h-7 rounded bg-near-black border border-charcoal flex items-center justify-center text-volt font-black text-xs">
                H
              </div>
              <span className="text-[18px] font-black text-white tracking-tight font-sans">
                HIRE<span className="text-volt">FLOW</span>
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-6 text-[13px] font-semibold uppercase tracking-[1.2px] text-silver">
              <Link to="/tools" className="text-silver hover:text-volt transition-colors">Tools Hub</Link>
              <Link to="/methodology" className="text-silver hover:text-volt transition-colors">Methodology</Link>
              <Link to="/data" className="text-silver hover:text-volt transition-colors">Your Data</Link>
              <Link to="/demo" className="text-silver hover:text-volt transition-colors">TalentLens</Link>
              <DataProvenanceModal triggerButtonText="Disclosures" />
            </div>

            <p className="text-[13px] text-silver/60">
              © 2026 HireFlow. Free career tools for candidates.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
