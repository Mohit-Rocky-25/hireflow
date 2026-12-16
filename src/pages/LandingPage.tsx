// ============================================================
// HireFlow — Home / Landing Page (High-Contrast Dark System)
// Complete original copy and sections with pure dark styling
// Clean Linear-style typography & telemetry (No vibe-coded icons)
// ============================================================
import React from 'react';
import { Link } from 'react-router-dom';
import { PublicNavbar } from '../components/common/PublicNavbar';
import { HireFlowLogo } from '../components/brand/HireFlowLogo';
import { LANDING_TOP_COMPANIES } from '../data/landingCompanies';
import { PLATFORM_DATA_META, getCompanyCountsSummary, formatCount } from '../data/meta';
import { CompanyLogo } from '../components/common/CompanyLogo';
import { PATHWAYS_MANIFEST } from '../pathways/facts/manifest.generated';
import { DataProvenanceModal } from '../components/common/DataProvenanceModal';
import { LandingStory } from '../features/landing/LandingStory';
import { EvidenceLedger } from '../features/landing/EvidenceLedger';
import { MotionConfig, motion, useScroll, useTransform } from 'motion/react';
import { CountUp, CursorGlow, EASE, Magnetic, RiseWords, ScrollProgress, Stagger, StaggerItem, Tilt, trackCursor, useLenis } from '../features/landing/landingMotion';
import '../features/landing/landingTheme.css';

const TOTAL_COMPANIES = PLATFORM_DATA_META.companyCounts.totalPlatformListings;
const TOTAL_ROLES = formatCount(PLATFORM_DATA_META.companyCounts.totalRoles);
const TOTAL_CAMPUS_PROGRAMS = PATHWAYS_MANIFEST.totalPrograms;
const TOP_COMPANIES = LANDING_TOP_COMPANIES;

const GRID_STYLE: React.CSSProperties = {
  backgroundImage: 'linear-gradient(#1c1c24 1px, transparent 1px), linear-gradient(90deg, #1c1c24 1px, transparent 1px)',
  backgroundSize: '64px 64px',
  maskImage: 'radial-gradient(ellipse 60% 45% at 50% 22%, black 15%, transparent 75%)',
  WebkitMaskImage: 'radial-gradient(ellipse 60% 45% at 50% 22%, black 15%, transparent 75%)',
};

export function LandingPage() {
  useLenis();
  // Hero depth: the glows drift slower than the page and the headline block eases away as you scroll.
  const { scrollY } = useScroll();
  const glowY = useTransform(scrollY, [0, 900], [0, 220]);
  const gridY = useTransform(scrollY, [0, 900], [0, 120]);
  const heroFade = useTransform(scrollY, [0, 700], [1, 0.35]);
  const heroLift = useTransform(scrollY, [0, 700], [0, -40]);
  return (
    <MotionConfig reducedMotion="user">
    <div className="lp-theme min-h-screen text-white font-sans overflow-x-clip">
      <ScrollProgress />
      <PublicNavbar />

      {/* ── 1. Marketing Hero Section ── */}
      <section className="relative overflow-hidden pt-[120px] pb-[72px] sm:pt-[140px] sm:pb-[96px] bg-black">
        {/* Fine grid that fades out, and a slow volt glow drifting behind the headline */}
        <motion.div
          aria-hidden="true"
          style={{ y: gridY, ...GRID_STYLE }}
          className="pointer-events-none absolute inset-0 opacity-40"
        />
        <motion.div
          aria-hidden="true"
          style={{ y: glowY }}
          className="pointer-events-none absolute left-1/2 top-[60px] h-[520px] w-[820px] -translate-x-1/2 rounded-full bg-volt/[0.10] blur-[130px]"
          animate={{ scale: [1, 1.12, 1], opacity: [0.7, 1, 0.7] }}
          transition={{ duration: 9, repeat: Infinity, ease: 'easeInOut' }}
        />
        <motion.div
          aria-hidden="true"
          style={{ y: glowY }}
          className="pointer-events-none absolute right-[-8%] top-[240px] h-[420px] w-[520px] rounded-full bg-sky/[0.10] blur-[130px]"
          animate={{ x: [0, -40, 0], y: [0, 30, 0] }}
          transition={{ duration: 14, repeat: Infinity, ease: 'easeInOut' }}
        />
        <div className="relative max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <motion.div style={{ opacity: heroFade, y: heroLift }} className="max-w-[960px] mx-auto flex flex-col items-center">
            
            {/* Uppercase Section Overline */}
            <motion.p
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.9, ease: EASE }}
              className="text-[14px] sm:text-[15px] font-medium text-sky mb-6 select-none"
            >
              Candidate Career Decision Suite
            </motion.p>

            {/* Display Mega Headline */}
            <h1 className="lp-h1 text-[44px] font-semibold text-white leading-[1.02] mb-8">
              <RiseWords text="Take control of your" delay={0.1} />
              <RiseWords text="career." delay={0.5} className="lp-gradient-text" />
            </h1>

            {/* Subtitle */}
            <motion.p
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.75, ease: EASE }}
              className="text-[16px] sm:text-[18px] md:text-[20px] text-silver leading-relaxed mb-10 max-w-[680px] mx-auto font-normal"
            >
              Check your resume against any JD with rule-based scoring, map your career trajectory, and compare yourself with{' '}
              <strong className="text-white font-bold">{TOTAL_COMPANIES}</strong> employer profiles from public sources and{' '}
              <strong className="text-white font-bold">{TOTAL_ROLES}</strong> entry-level roles across active recruiters, completely free.
            </motion.p>

            {/* Hero CTAs */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.9, ease: EASE }}
              className="flex flex-col sm:flex-row items-center justify-center gap-4 w-full sm:w-auto"
            >
              <Magnetic className="w-full sm:w-auto">
              <Link
                to="/tools/resume-checker"
                className="w-full sm:w-auto inline-flex items-center justify-center h-[50px] px-8 rounded-xl text-[15px] font-semibold !text-black bg-white hover:bg-white/90 border border-white transition-colors focus-visible:outline-2 focus-visible:outline-sky select-none"
              >
                Check my resume
              </Link>
              </Magnetic>
              <Magnetic className="w-full sm:w-auto">
              <Link to="/demo" className="w-full sm:w-auto inline-flex items-center justify-center h-[50px] px-8 rounded-xl text-[15px] font-semibold text-white border border-charcoal hover:bg-near-black hover:border-sky/60 hover:text-sky transition-colors focus-visible:outline-2 focus-visible:outline-sky select-none">
                Browse companies
              </Link>
              </Magnetic>
              <Magnetic className="w-full sm:w-auto">
              <Link to="/tools" className="w-full sm:w-auto inline-flex items-center justify-center h-[50px] px-8 rounded-xl text-[15px] font-semibold text-white border border-charcoal hover:bg-near-black hover:border-sky/60 hover:text-sky transition-colors focus-visible:outline-2 focus-visible:outline-sky select-none">
                All tools
              </Link>
              </Magnetic>
            </motion.div>

            {/* Example scan: the hero's live piece, in Neon Volt colours */}
            <motion.div
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 1.05, ease: EASE }}
              className="mt-12 sm:mt-16 w-full max-w-[580px] mx-auto text-left"
            >
              <Tilt max={5}>
                <div className="rounded-2xl shadow-[0_40px_120px_-40px_rgba(124,200,255,0.35)]">
                  <EvidenceLedger startDelayMs={1500} />
                </div>
              </Tilt>
            </motion.div>
          </motion.div>

          {/* ── 2. Stats Bento Grid (High-Density Telemetry) ── */}
          <div className="mt-16 sm:mt-24 max-w-[1280px] mx-auto">
            <Stagger className="grid grid-cols-1 md:grid-cols-3 gap-5 text-left" gap={0.1}>
              
              {/* Card 1: Employers (Wide 2-col) */}
              <StaggerItem className="shiny-edge-card md:col-span-2 relative rounded-2xl bg-near-black border border-charcoal p-8 sm:p-10 overflow-hidden group hover:border-sky/40 transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_30px_80px_-40px_rgba(169,155,255,0.45)]" onMouseMove={trackCursor} tilt={4}>
                <CursorGlow />
                <div className="relative z-10 flex flex-col h-full justify-between">
                  <div className="flex items-center justify-between mb-6">
                    <span className="text-[12.5px] font-semibold text-volt bg-black px-2.5 py-1 rounded-md border border-charcoal">
                      Company Directory
                    </span>
                    <span className="text-[12px] text-sky font-semibold">
                      Public sources
                    </span>
                  </div>
                  <div>
                    <div className="lp-stat text-[52px] font-black text-white tracking-tight leading-none mb-3">
                      <CountUp value={TOTAL_COMPANIES} />
                    </div>
                    <p className="text-[19px] sm:text-[21px] font-semibold text-white mb-2 font-serif">
                      Top Employers &amp; Recruiters
                    </p>
                    <p className="text-[14px] sm:text-[15px] text-silver leading-relaxed">
                      FAANG, unicorns, cybersecurity, GCCs and Indian tech companies, compiled from public sources.
                    </p>
                  </div>
                </div>
              </StaggerItem>

              {/* Card 2: Roles */}
              <StaggerItem className="shiny-edge-card relative rounded-2xl bg-near-black border border-charcoal p-8 sm:p-10 overflow-hidden group hover:border-sky/40 transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_30px_80px_-40px_rgba(169,155,255,0.45)]" onMouseMove={trackCursor} tilt={4}>
                <CursorGlow />
                <div className="relative z-10 flex flex-col h-full justify-between">
                  <div className="flex items-center justify-between mb-6">
                    <span className="text-[12.5px] font-semibold text-volt bg-black px-2.5 py-1 rounded-md border border-charcoal">
                      Roles mapped
                    </span>
                    <span className="text-[12px] text-sky font-semibold">
                      Role by role
                    </span>
                  </div>
                  <div>
                    <div className="lp-stat text-[52px] font-black text-white tracking-tight leading-none mb-3">
                      <CountUp value={TOTAL_ROLES} />
                    </div>
                    <p className="text-[19px] sm:text-[21px] font-semibold text-white mb-2 font-serif">
                      Roles mapped
                    </p>
                    <p className="text-[14px] sm:text-[15px] text-silver leading-relaxed">
                      Each role lists its required and preferred skills, so your fit is scored role by role.
                    </p>
                  </div>
                </div>
              </StaggerItem>

              {/* Card 3: Proof-based ATS check */}
              <StaggerItem className="shiny-edge-card relative rounded-2xl bg-near-black border border-charcoal p-8 sm:p-10 overflow-hidden group hover:border-sky/40 transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_30px_80px_-40px_rgba(169,155,255,0.45)]" onMouseMove={trackCursor} tilt={4}>
                <CursorGlow />
                <div className="relative z-10 flex flex-col h-full justify-between">
                  <div className="flex items-center justify-between mb-6">
                    <span className="text-[12.5px] font-semibold text-volt bg-black px-2.5 py-1 rounded-md border border-charcoal">
                      Resume check
                    </span>
                    <span className="text-[12px] text-sky font-semibold">
                      Quoted proof
                    </span>
                  </div>
                  <div>
                    <div className="lp-stat text-[52px] font-black text-white tracking-tight leading-none mb-3">
                      Fit + grade
                    </div>
                    <p className="text-[19px] sm:text-[21px] font-semibold text-white mb-2 font-serif">
                      Proof-based ATS check
                    </p>
                    <p className="text-[14px] sm:text-[15px] text-silver leading-relaxed">
                      Every verdict quotes your own line, with a clear fix for each gap.
                    </p>
                  </div>
                </div>
              </StaggerItem>

              {/* Card 4: Campus Intelligence (Wide 2-col) */}
              <StaggerItem className="shiny-edge-card md:col-span-2 relative rounded-2xl bg-near-black border border-charcoal p-8 sm:p-10 overflow-hidden group hover:border-sky/40 transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_30px_80px_-40px_rgba(169,155,255,0.45)]" onMouseMove={trackCursor} tilt={4}>
                <CursorGlow />
                <div className="relative z-10 flex flex-col h-full justify-between">
                  <div className="flex items-center justify-between mb-6">
                    <span className="text-[12.5px] font-semibold text-volt bg-black px-2.5 py-1 rounded-md border border-charcoal">
                      Campus Programs
                    </span>
                    <span className="text-[12px] text-sky font-semibold">
                      2026–27
                    </span>
                  </div>
                  <div>
                    <div className="lp-stat text-[52px] font-black text-white tracking-tight leading-none mb-3">
                      &apos;26-27
                    </div>
                    <p className="text-[19px] sm:text-[21px] font-semibold text-white mb-2 font-serif">
                      Campus Intelligence
                    </p>
                    <p className="text-[14px] sm:text-[15px] text-silver leading-relaxed">
                      {TOTAL_CAMPUS_PROGRAMS} verified campus programs with estimated CTC ranges & eligibility criteria.
                    </p>
                  </div>
                </div>
              </StaggerItem>
            </Stagger>
          </div>

          {/* Calibrated Employers Strip with Authentic Vector Logos & Disclosures */}
          <div className="mt-14 max-w-[1280px] mx-auto text-left">
            <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
              <p className="text-[14px] font-medium text-silver">
                {PLATFORM_DATA_META.companyCounts.fullProfiles} Detailed Company Profiles &amp; {PLATFORM_DATA_META.companyCounts.basicListings} Directory Listings
              </p>
              <DataProvenanceModal triggerButtonText="Data Sources & Disclosures" />
            </div>
            <Stagger className="flex flex-wrap items-center gap-2 sm:gap-2.5" gap={0.025}>
              {TOP_COMPANIES.map((company) => (
                <StaggerItem key={company.id}>
                <Link
                  key={company.id}
                  to={`/demo/company/${company.id}`}
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-near-black border border-charcoal text-[13px] font-medium text-white hover:text-sky hover:border-sky/50 hover:-translate-y-0.5 transition-all group"
                >
                  <CompanyLogo company={company} size="xs" showBorder={false} interactive={false} />
                  <span>{company.name}</span>
                </Link>
                </StaggerItem>
              ))}
            </Stagger>
          </div>
        </div>
      </section>

      {/* ── 3. The story below the employers: problem, how it works, sample report, promises, tools, FAQ ── */}
      <LandingStory variant="classic" />

      {/* ── 7. Minimal Footer ── */}
      <footer className="py-12 border-t border-charcoal bg-black">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row items-center justify-between gap-6">
            <HireFlowLogo size={28} />

            <div className="flex flex-wrap items-center gap-6 text-[14px] font-medium text-silver">
              <Link to="/tools" className="text-silver hover:text-volt transition-colors">Tools Hub</Link>
              <Link to="/methodology" className="text-silver hover:text-volt transition-colors">Methodology</Link>
              <Link to="/data" className="text-silver hover:text-volt transition-colors">Your Data</Link>
              <Link to="/demo" className="text-silver hover:text-volt transition-colors">TalentLens</Link>
              <Link to="/privacy" className="text-silver hover:text-volt transition-colors">Privacy</Link>
              <Link to="/terms" className="text-silver hover:text-volt transition-colors">Terms</Link>
              <DataProvenanceModal triggerButtonText="Disclosures" />
            </div>

            <p className="text-[13px] text-silver/60">
              © 2026 HireFlow. Free career tools for candidates.
            </p>
          </div>
        </div>
      </footer>
    </div>
    </MotionConfig>
  );
}
