// ============================================================
// HireFlow — Home / Landing Page (High-Contrast Dark System)
// Complete original copy and sections with pure dark styling
// Clean Linear-style typography & telemetry (No vibe-coded icons)
// ============================================================
import { openPrivacyChoices } from '../features/privacy/privacyChoices';
import { Footer3DWordmark } from '../features/landing/Footer3DWordmark';
import React, { Suspense, useRef } from 'react';
import { Link } from 'react-router-dom';
import { PublicNavbar } from '../components/common/PublicNavbar';
import { HireFlowLogo } from '../components/brand/HireFlowLogo';
import { LANDING_TOP_COMPANIES } from '../data/landingCompanies';
import { PLATFORM_DATA_META, getCompanyCountsSummary, formatCount } from '../data/meta';
// The logo drawings are ~67 KB (gzip) and sit below the hero, so they load after the first screen.
const CompanyLogo = React.lazy(() => import('../components/common/CompanyLogo').then((m) => ({ default: m.CompanyLogo })));
import { PATHWAYS_MANIFEST } from '../pathways/facts/manifest.generated';
import { CAMPUS_FACTS_VERIFIED } from '../pathways/dataStatus';
import { DataProvenanceModal } from '../components/common/DataProvenanceModal';
import { LandingStory } from '../features/landing/LandingStory';
import { HeroScan } from '../features/landing/HeroScan';
import { MotionConfig, motion } from 'motion/react';
import { prefetchMainTools } from '../lib/perf/prefetchTools';
import { CountUp, CursorGlow, EASE, RiseWords, ScrollProgress, Stagger, StaggerItem, trackCursor, useIntroDone } from '../features/landing/landingMotion';

const TOTAL_COMPANIES = PLATFORM_DATA_META.companyCounts.totalPlatformListings;
const TOTAL_ROLES = formatCount(PLATFORM_DATA_META.companyCounts.totalRoles);
const TOTAL_CAMPUS_PROGRAMS = PATHWAYS_MANIFEST.totalPrograms;
// Says "verified" only once the campus facts are rebuilt from fetched official pages (see src/pathways/dataStatus.ts).
const CAMPUS_PROGRAMS_LINE = CAMPUS_FACTS_VERIFIED
  ? `${TOTAL_CAMPUS_PROGRAMS} verified campus programs with estimated CTC ranges & eligibility criteria.`
  : `${TOTAL_CAMPUS_PROGRAMS} campus programs with estimated CTC ranges & eligibility criteria. Not yet verified against official pages: confirm on each company's careers site.`;
const TOP_COMPANIES = LANDING_TOP_COMPANIES;

export function LandingPage() {
  const heroRef = useRef<HTMLElement>(null);
  const play = useIntroDone();
  // Once the opening animation is done, fetch the main tools' code in the background.
  React.useEffect(() => {
    if (play) prefetchMainTools();
  }, [play]);
  return (
    <MotionConfig reducedMotion="user">
    <div className="min-h-screen bg-black text-white font-sans overflow-x-hidden selection:bg-volt selection:text-black">
      <ScrollProgress />
      <PublicNavbar />

      {/* ── 1. Marketing Hero Section ── */}
      <section ref={heroRef} className="relative overflow-hidden pt-[112px] pb-[72px] sm:pt-[136px] sm:pb-[96px] bg-black">
        {/* Fine grid fading out from the headline, and two slow glows */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-40"
          style={{
            backgroundImage: 'linear-gradient(#282824 1px, transparent 1px), linear-gradient(90deg, #282824 1px, transparent 1px)', // design-exception: faint grid pattern behind the hero
            backgroundSize: '64px 64px',
            maskImage: 'radial-gradient(ellipse 70% 55% at 30% 30%, black 10%, transparent 75%)',
            WebkitMaskImage: 'radial-gradient(ellipse 70% 55% at 30% 30%, black 10%, transparent 75%)',
          }}
        />
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute left-[-10%] top-[40px] h-[520px] w-[760px] rounded-full bg-volt/[0.06] blur-[120px] will-change-transform"
          animate={{ scale: [1, 1.12, 1], opacity: [0.7, 1, 0.7] }}
          transition={{ duration: 9, repeat: Infinity, ease: 'easeInOut' }}
        />
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute right-[-6%] top-[120px] h-[460px] w-[560px] rounded-full bg-sky/[0.09] blur-[120px] will-change-transform"
          animate={{ x: [0, -40, 0], y: [0, 30, 0] }}
          transition={{ duration: 14, repeat: Infinity, ease: 'easeInOut' }}
        />
        <div className="relative max-w-[1440px] mx-auto px-5 sm:px-6 lg:px-8">
          <div className="max-w-[1280px] mx-auto grid grid-cols-1 lg:grid-cols-[1.08fr_1fr] gap-14 lg:gap-12 xl:gap-20 items-center">
            {/* Left: the pitch */}
            <div className="flex flex-col items-start text-left">
              <motion.p
                initial={{ opacity: 0, x: -12 }}
                animate={play ? { opacity: 1, x: 0 } : undefined}
                transition={{ duration: 0.5, ease: EASE }}
                className="inline-flex items-center gap-2 rounded-full border border-charcoal bg-near-black/70 pl-2 pr-3.5 py-1.5 text-[13.5px] sm:text-[14px] font-medium text-sky mb-7 select-none"
              >
                <span className="relative flex h-2 w-2" aria-hidden="true">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-sky opacity-60" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-sky" />
                </span>
                Candidate Career Decision Suite
              </motion.p>

              <h1 className="text-[44px] sm:text-[62px] lg:text-[68px] xl:text-[80px] font-semibold text-white leading-[1.02] tracking-[-0.02em] mb-7">
                <RiseWords text="Take control of" delay={0.05} play={play} />
                <br />
                <RiseWords text="your" delay={0.23} play={play} />
                <RiseWords text="career." delay={0.29} className="hf-hero-shine" play={play} />
              </h1>

              <motion.p
                initial={{ opacity: 0, y: 14 }}
                animate={play ? { opacity: 1, y: 0 } : undefined}
                transition={{ duration: 0.6, delay: 0.35, ease: EASE }}
                className="text-[16px] sm:text-[18px] text-silver leading-relaxed mb-9 max-w-[560px] font-normal"
              >
                Check your resume against any JD with rule-based scoring, map your career trajectory, and compare yourself with{' '}
                <strong className="text-white font-bold">{TOTAL_COMPANIES}</strong> employer profiles from public sources and{' '}
                <strong className="text-white font-bold">{TOTAL_ROLES}</strong> entry-level roles across active recruiters, completely free.
              </motion.p>

              <motion.div
                initial={{ opacity: 0, y: 14 }}
                animate={play ? { opacity: 1, y: 0 } : undefined}
                transition={{ duration: 0.6, delay: 0.45, ease: EASE }}
                className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3 w-full sm:w-auto"
              >
                <Link
                  to="/tools/resume-checker"
                  /* design-exception: hero call to action stays white: the one bright button on the page */ className="group relative overflow-hidden w-full sm:w-auto inline-flex items-center justify-center h-[50px] px-8 rounded-xl text-[15px] font-semibold !text-black bg-white hover:bg-white/90 border border-white transition-[transform,background-color] duration-200 hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-sky select-none"
                >
                  <span aria-hidden="true" /* design-exception: shine sweep across the hero button */ className="pointer-events-none absolute inset-y-0 -left-1/2 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-black/10 to-transparent translate-x-0 group-hover:translate-x-[320%] transition-transform duration-700 ease-out" />
                  Check my resume
                </Link>
                <Link to="/demo" className="w-full sm:w-auto inline-flex items-center justify-center h-[50px] px-7 rounded-xl text-[15px] font-semibold text-white border border-charcoal hover:bg-near-black hover:border-sky/60 hover:text-sky transition-colors focus-visible:outline-2 focus-visible:outline-sky select-none">
                  Browse companies
                </Link>
                <Link to="/tools" className="w-full sm:w-auto inline-flex items-center justify-center h-[50px] px-7 rounded-xl text-[15px] font-semibold text-white border border-charcoal hover:bg-near-black hover:border-sky/60 hover:text-sky transition-colors focus-visible:outline-2 focus-visible:outline-sky select-none">
                  All tools
                </Link>
              </motion.div>
            </div>

            {/* Right: the example scan, reading live */}
            <motion.div
              initial={{ opacity: 0, y: 30, rotateX: 12, scale: 0.96 }}
              animate={play ? { opacity: 1, y: 0, rotateX: 0, scale: 1 } : undefined}
              transition={{ duration: 0.8, delay: 0.2, ease: EASE }}
              className="w-full max-w-[580px] mx-auto lg:mx-0 lg:justify-self-end pb-20"
            >
              <HeroScan trackRef={heroRef} play={play} />
            </motion.div>
          </div>

          {/* ── 2. Stats Bento Grid (High-Density Telemetry) ── */}
          <div className="mt-16 sm:mt-24 max-w-[1280px] mx-auto">
            <Stagger className="grid grid-cols-1 md:grid-cols-3 gap-5 text-left" gap={0.1}>
              
              {/* Card 1: Employers (Wide 2-col) */}
              <StaggerItem className="shiny-edge-card md:col-span-2 relative rounded-2xl bg-near-black border border-charcoal p-8 sm:p-10 overflow-hidden group hover:border-sky/40 transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_30px_80px_-40px_rgba(250,255,105,0.35)]" onMouseMove={trackCursor}>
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
                    <div className="text-[52px] sm:text-[64px] font-black text-white tracking-tight leading-none mb-3">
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
              <StaggerItem className="shiny-edge-card relative rounded-2xl bg-near-black border border-charcoal p-8 sm:p-10 overflow-hidden group hover:border-sky/40 transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_30px_80px_-40px_rgba(250,255,105,0.35)]" onMouseMove={trackCursor}>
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
                    <div className="text-[52px] sm:text-[64px] font-black text-white tracking-tight leading-none mb-3">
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
              <StaggerItem className="shiny-edge-card relative rounded-2xl bg-near-black border border-charcoal p-8 sm:p-10 overflow-hidden group hover:border-sky/40 transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_30px_80px_-40px_rgba(250,255,105,0.35)]" onMouseMove={trackCursor}>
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
                    <div className="text-[52px] sm:text-[64px] font-black text-white tracking-tight leading-none mb-3">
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
              <StaggerItem className="shiny-edge-card md:col-span-2 relative rounded-2xl bg-near-black border border-charcoal p-8 sm:p-10 overflow-hidden group hover:border-sky/40 transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_30px_80px_-40px_rgba(250,255,105,0.35)]" onMouseMove={trackCursor}>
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
                    <div className="text-[52px] sm:text-[64px] font-black text-white tracking-tight leading-none mb-3">
                      &apos;26-27
                    </div>
                    <p className="text-[19px] sm:text-[21px] font-semibold text-white mb-2 font-serif">
                      Campus Intelligence
                    </p>
                    <p className="text-[14px] sm:text-[15px] text-silver leading-relaxed">
                      {CAMPUS_PROGRAMS_LINE}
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
                  <Suspense fallback={<span aria-hidden className="w-5 h-5 rounded bg-hover-gray" />}>
                    <CompanyLogo company={company} size="xs" showBorder={false} interactive={false} />
                  </Suspense>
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
      <footer className="border-t border-charcoal bg-black pb-24 md:pb-12">
        <Footer3DWordmark />
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row items-center justify-between gap-6">
            <HireFlowLogo size={28} />

            <div className="flex flex-wrap items-center gap-6 text-[14px] font-medium text-silver">
              <Link to="/tools" className="text-silver hover:text-volt transition-colors">Tools Hub</Link>
              <Link to="/methodology" className="text-silver hover:text-volt transition-colors">Methodology</Link>
              <Link to="/data" className="text-silver hover:text-volt transition-colors">Your Data</Link>
              <Link to="/demo" className="text-silver hover:text-volt transition-colors">TalentLens</Link>
              <Link to="/privacy" className="text-silver hover:text-volt transition-colors">Privacy</Link>
              <button type="button" onClick={openPrivacyChoices} className="text-silver hover:text-white transition-colors cursor-pointer">Privacy choices</button>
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
