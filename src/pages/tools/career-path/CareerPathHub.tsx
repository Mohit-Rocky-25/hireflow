// ============================================================
// Career Trajectory Hub — India Market Landing Page
// Large headline, IntersectionObserver scroll animations, tool showcases
// ============================================================

import React, { useEffect, useRef, useState } from 'react';
import { TOOLS_HELD } from '../../../config/heldTools';
import { useSearchParams, Navigate } from 'react-router-dom';
import { OpenLink as Link } from '../../../features/held/OpenLink';
import {
  Compass,
  Building2,
  TrendingUp,
  ArrowRight,
  GraduationCap,
  Briefcase,
  ChevronDown,
  ShieldCheck,
  Zap,
  Layers,
  Award,
  Sparkles,
  Target,
} from 'lucide-react';
import { PublicNavbar } from '../../../components/common/PublicNavbar';
import { CareerPathBackButton } from '../../../components/career-path/CareerPathBackButton';
import { useProfile } from '../../../features/suite/profile/ProfileContext';
import { resolveCandidateTierStatus } from '../../../features/suite/integration/trajectory';
import { useIsPhone } from '../../../features/mobile/useIsPhone';
import { CareerScreen } from '../../../features/mobile/screens/CareerScreen';
import { CompanyLogo } from '../../../components/common/CompanyLogo';
import { DataProvenanceModal } from '../../../components/common/DataProvenanceModal';

const TRAJECTORY_CARDS = [
  { to: '/tools/career-path/role-ladders', title: 'Role ladders', body: 'Entry to staff in each kind of role: skills, years and pay at every step.' },
  { to: '/tools/career-path/company-ladders', title: 'Company ladders', body: 'Compare level names and pay across up to four companies.' },
  { to: '/tools/career-path/my-trajectory', title: 'My trajectory', body: TOOLS_HELD ? 'Pick your role and see your next step and what to build.' : 'Your next step, what your resume already shows, and what to build.' },
  { to: '/tools/career-path/switch-paths', title: 'Switch paths', body: 'Moving roles? See what carries over and what you would need to add.' },
];

export function CareerPathHub() {
  const phone = useIsPhone();
  const { profile, hasProfile } = useProfile();
  const tierStatus = resolveCandidateTierStatus(profile);
  const [searchParams] = useSearchParams();
  const tabParam = searchParams.get('tab');

  if (tabParam === 'explorer' || tabParam === 'company-levels' || tabParam === 'company-ladder') {
    return <Navigate to="/tools/career-path/company-levels" replace />;
  }
  if (tabParam === 'simulator' || tabParam === 'dream-job-roadmap' || tabParam === 'promotion-simulator') {
    return <Navigate to="/tools/career-path/dream-job-roadmap" replace />;
  }

  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const section1Ref = useRef<HTMLDivElement>(null);
  const section2Ref = useRef<HTMLDivElement>(null);
  const [section1Visible, setSection1Visible] = useState(false);
  const [section2Visible, setSection2Visible] = useState(false);

  useEffect(() => {
    // Check reduced motion preference
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefersReducedMotion(mediaQuery.matches);
    const listener = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
    mediaQuery.addEventListener('change', listener);
    return () => mediaQuery.removeEventListener('change', listener);
  }, []);

  useEffect(() => {
    if (prefersReducedMotion) {
      setSection1Visible(true);
      setSection2Visible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.target === section1Ref.current && entry.isIntersecting) {
            setSection1Visible(true);
          }
          if (entry.target === section2Ref.current && entry.isIntersecting) {
            setSection2Visible(true);
          }
        });
      },
      { threshold: 0.15 }
    );

    if (section1Ref.current) observer.observe(section1Ref.current);
    if (section2Ref.current) observer.observe(section2Ref.current);

    return () => observer.disconnect();
  }, [prefersReducedMotion]);

  const scrollToSection = () => {
    section1Ref.current?.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth' });
  };

  if (phone) {
    return (
      <CareerScreen
        position={tierStatus ? { tier: tierStatus.currentTier, next: tierStatus.nextTierDisplayName, ready: tierStatus.readinessScore } : null}
      />
    );
  }

  return (
    <div className="min-h-screen bg-black text-white flex flex-col selection:bg-volt selection:text-black">
      {/* Global Navigation */}
      <PublicNavbar />

      {/* Hero Section */}
      <section className="relative px-4 sm:px-6 lg:px-8 pt-32 pb-16 lg:pt-36 lg:pb-20 overflow-hidden">
        <div aria-hidden="true" className="pointer-events-none absolute -top-10 right-0 h-[340px] w-[460px] rounded-full bg-sky/[0.07] blur-[120px]" />
        <div className="relative max-w-6xl mx-auto">
          <p className="text-[14px] font-medium text-sky">Career Path · India, salaries in INR</p>
          <h1 className="mt-3 text-white leading-[1.05] max-w-4xl text-[40px] sm:text-[56px] lg:text-[64px]">
            From campus to the company you want.
          </h1>
          <p className="mt-5 text-[17px] sm:text-[18px] text-silver max-w-2xl leading-relaxed">
            Real eligibility rules, fresher salary bands in INR, and the steps that get you from where you are to the role you want.
          </p>
          <div className="mt-9 flex flex-wrap items-center gap-3">
            <Link
              to="/tools/career-path/dream-job-roadmap"
              className="group inline-flex items-center gap-2 px-6 h-12 rounded-xl bg-black !text-white border border-white/25 shadow-[0_10px_30px_-14px_rgba(0,0,0,0.95)] hover:border-white/50 hover:bg-hover-gray font-bold text-[15px] transition-colors"
            >
              <span className="!text-white">Build my roadmap</span>
              <ArrowRight className="w-4 h-4 !text-white transition-transform group-hover:translate-x-1" />
            </Link>
            <Link
              to="/tools/career-path/company-levels"
              className="inline-flex items-center gap-2 px-6 h-12 rounded-xl bg-transparent text-white font-semibold text-[15px] border border-charcoal hover:border-sky/60 hover:text-sky transition-colors"
            >
              Company levels and pay
            </Link>
            <button
              type="button"
              onClick={scrollToSection}
              className="inline-flex items-center gap-1.5 px-3 h-12 text-[15px] font-medium text-silver hover:text-white transition-colors"
              aria-label="Scroll down to tool showcases"
            >
              See all career tools
              <ChevronDown className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>

      {/* Career trajectory views */}
      <section aria-labelledby="trajectory-heading" className="max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 mb-14">
        <h2 id="trajectory-heading" className="text-[26px] sm:text-[30px] text-white">Career trajectory</h2>
        <p className="mt-2 max-w-2xl text-[15.5px] text-silver">Four ways to see where a career goes. Every pay figure shows its sources and date.</p>
        <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {TRAJECTORY_CARDS.map((c, i) => (
            <Link
              key={c.to}
              to={c.to}
              className="group relative overflow-hidden rounded-2xl border border-charcoal bg-near-black p-6 transition-colors hover:border-sky/50"
            >
              <span className={`font-mono text-[13px] ${i % 2 === 0 ? 'text-volt' : 'text-sky'}`}>0{i + 1}</span>
              <h3 className="mt-3 text-[21px] text-white">{c.title}</h3>
              <p className="mt-2 text-[14px] leading-relaxed text-silver">{c.body}</p>
              <span className="mt-5 inline-flex items-center gap-1.5 text-[14px] font-semibold text-sky">
                Open <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* Candidate Market Tier Positioning Card */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 -mt-6 mb-12">
        {!tierStatus ? !TOOLS_HELD && (
          <div className="rounded-lg bg-near-black border border-charcoal p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded bg-black border border-charcoal flex items-center justify-center text-silver shrink-0">
                <Target className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white">Add your resume to see positioning</h3>
                <p className="text-xs text-silver mt-0.5">
                  We only show a market tier once we have skills parsed from your resume. Nothing is estimated without it.
                </p>
              </div>
            </div>
            <Link
              to="/tools/resume-checker"
              className="px-3.5 py-1.5 rounded bg-black hover:bg-hover-gray text-white hover:text-volt text-xs font-bold border border-charcoal transition-colors self-start md:self-auto"
            >
              Add Resume
            </Link>
          </div>
        ) : (
          <div className="rounded-lg bg-near-black border border-charcoal p-6 space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-3 border-b border-charcoal">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded bg-black border border-charcoal flex items-center justify-center text-volt shrink-0">
                  <Target className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-bold text-white">Your Market Tier Positioning</h3>
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-black text-volt border border-charcoal">
                      {tierStatus.currentTier}
                    </span>
                  </div>
                  <p className="text-xs text-silver mt-0.5">
                    {tierStatus.summaryStatement}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0 self-start md:self-auto">
                <Link
                  to="/tools/build-briefs"
                  className="px-3.5 py-1.5 rounded bg-black hover:bg-hover-gray text-white hover:text-volt text-xs font-bold border border-charcoal transition-colors flex items-center gap-1.5"
                >
                  Bridge Gaps
                </Link>
                <Link
                  to="/tools/resume-checker"
                  className="px-3.5 py-1.5 rounded bg-black hover:bg-hover-gray text-silver hover:text-white text-xs font-bold border border-charcoal transition-colors"
                >
                  Check Resume
                </Link>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-1">
              <div className="space-y-1">
                <span className="text-[11px] font-medium text-silver">Target Promotion Bar:</span>
                <p className="text-xs font-bold text-white">{tierStatus.nextTierDisplayName}</p>
                <div className="w-full h-1 bg-black rounded-full overflow-hidden border border-charcoal mt-1.5">
                  <div
                    className="h-full bg-volt rounded-full"
                    style={{ width: `${tierStatus.readinessScore}%` }}
                  />
                </div>
                <p className="text-[10px] text-silver text-right">{tierStatus.readinessScore}% ready (heuristic, from skills parsed from your resume)</p>
              </div>

              <div className="md:col-span-2 space-y-1.5">
                <span className="text-[11px] font-medium text-silver">Critical Tier Bridge Gaps:</span>
                <div className="flex flex-wrap gap-1.5">
                  {tierStatus.tierGaps.map((gap, idx) => (
                    <span
                      key={idx}
                      className="px-2 py-0.5 rounded bg-black border border-olive-border text-pale-yellow text-[11px] font-medium flex items-center gap-1"
                    >
                      • {gap}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Tool Showcase Sections */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pb-28 space-y-20">
        {/* Tool 1 Showcase: Dream Job Roadmap */}
        <section
          ref={section1Ref}
          className={`transition-all duration-300 ease-out ${
            section1Visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
          }`}
          aria-labelledby="roadmap-heading"
        >
          <div className="rounded-lg bg-near-black border border-charcoal p-8 sm:p-12 lg:p-16 hover:border-silver transition-colors">
            <div className="max-w-3xl">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded bg-black text-volt font-bold text-xs mb-5 border border-charcoal">
                <Compass className="w-4 h-4 text-volt" />
                <span>Tool 1 • For students &amp; freshers</span>
              </div>

              <h2
                id="roadmap-heading"
                className="text-3xl sm:text-4xl lg:text-5xl font-black text-white tracking-tight"
              >
                Dream Job Roadmap
              </h2>

              <p className="mt-4 text-base sm:text-lg text-silver font-normal leading-relaxed">
                Step-by-step career path planning with dual modes: built for college students targeting dream fresher jobs and working engineers planning career growth.
              </p>

              {/* Preview Chips */}
              <div className="mt-8 flex flex-wrap gap-2.5">
                {[
                  'Fresher CTC in INR (LPA)',
                  'Tier 1/2/3 Campus Eligibility',
                  'Post-Graduation Calendar Timeline',
                  'Cross-Company Lateral Jumps',
                  'Ranked Entry Routes (PPO, NQT, GRiD)',
                ].map((chip) => (
                  <span
                    key={chip}
                    className="inline-flex items-center px-3.5 py-1.5 rounded text-xs font-bold bg-black text-silver border border-charcoal"
                  >
                    {chip}
                  </span>
                ))}
              </div>

              {/* Modes highlight */}
              <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 gap-4 pt-6 border-t border-charcoal">
                <div className="flex items-start gap-3">
                  <div className="p-2 rounded bg-black border border-charcoal text-volt mt-0.5">
                    <GraduationCap className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-white">Student Mode</h4>
                    <p className="text-xs text-silver mt-0.5">
                      Degree, branch family, college tier, CGPA cutoffs &amp; stepping stone offers.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="p-2 rounded bg-black border border-charcoal text-white mt-0.5">
                    <Briefcase className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-white">Professional Mode</h4>
                    <p className="text-xs text-silver mt-0.5">
                      Current tenure, rating calibration, expected growth windows &amp; CTC jumps.
                    </p>
                  </div>
                </div>
              </div>

              {/* CTA */}
              <div className="mt-10">
                <Link
                  to="/tools/career-path/dream-job-roadmap"
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded bg-black hover:border-white/50 !text-white hover:text-pale-yellow font-bold text-sm border border-white/25 transition-colors min-h-[44px]"
                >
                  <span>Build my roadmap</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* Tool 2 Showcase: Company Levels & Pay */}
        <section
          ref={section2Ref}
          className={`transition-all duration-300 ease-out ${
            section2Visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
          }`}
          aria-labelledby="ladder-heading"
        >
          <div className="rounded-lg bg-near-black border border-charcoal p-8 sm:p-12 lg:p-16 hover:border-silver transition-colors">
            <div className="max-w-3xl">
              <div className="flex items-center justify-between flex-wrap gap-3 mb-5">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded bg-black text-silver font-bold text-xs border border-charcoal">
                  <Building2 className="w-4 h-4 text-silver" />
                  <span>Tool 2 • Company levels &amp; pay</span>
                </div>
                <DataProvenanceModal triggerButtonText="Data Sources & Disclosures" />
              </div>

              <h2
                id="ladder-heading"
                className="text-3xl sm:text-4xl lg:text-5xl font-black text-white tracking-tight"
              >
                Company Levels &amp; Pay
              </h2>

              <p className="mt-4 text-base sm:text-lg text-silver font-normal leading-relaxed">
                Explore India-office leveling frameworks, crowdsourced INR CTC estimates, and promotion expectations for the employers in the HireFlow catalogue.
              </p>

              {/* Preview Chips */}
              <div className="mt-8 flex flex-wrap gap-2.5">
                {[
                  'India Tech Companies',
                  'Median, P25 & P75 INR CTC',
                  'Fixed Base + Variable + Equity Splits',
                  '6+ Structured Criteria per Level',
                  'Source Links & Last-Checked Dates',
                ].map((chip) => (
                  <span
                    key={chip}
                    className="inline-flex items-center px-3.5 py-1.5 rounded text-xs font-bold bg-black text-silver border border-charcoal"
                  >
                    {chip}
                  </span>
                ))}
              </div>

              {/* Segments highlight */}
              <div className="mt-8 grid grid-cols-2 sm:grid-cols-4 gap-3 pt-6 border-t border-charcoal text-xs">
                <div className="p-3 rounded bg-black border border-charcoal space-y-2">
                  <span className="font-bold text-white block">Big Tech India</span>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <CompanyLogo company="google" size="xs" showBorder={false} interactive={false} />
                    <CompanyLogo company="microsoft" size="xs" showBorder={false} interactive={false} />
                    <CompanyLogo company="amazon" size="xs" showBorder={false} interactive={false} />
                    <CompanyLogo company="meta" size="xs" showBorder={false} interactive={false} />
                  </div>
                  <span className="text-silver text-[11px] block">Google, MS, Amazon, Meta</span>
                </div>

                <div className="p-3 rounded bg-black border border-charcoal space-y-2">
                  <span className="font-bold text-white block">Product Unicorns</span>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <CompanyLogo company="flipkart" size="xs" showBorder={false} interactive={false} />
                    <CompanyLogo company="swiggy" size="xs" showBorder={false} interactive={false} />
                    <CompanyLogo company="zomato" size="xs" showBorder={false} interactive={false} />
                    <CompanyLogo company="cred" size="xs" showBorder={false} interactive={false} />
                  </div>
                  <span className="text-silver text-[11px] block">Flipkart, Swiggy, Zomato, CRED</span>
                </div>

                <div className="p-3 rounded bg-black border border-charcoal space-y-2">
                  <span className="font-bold text-white block">GCC / Finance</span>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <CompanyLogo company="goldman" size="xs" showBorder={false} interactive={false} />
                    <CompanyLogo company="walmart" size="xs" showBorder={false} interactive={false} />
                    <CompanyLogo company="jpmorgan" size="xs" showBorder={false} interactive={false} />
                    <CompanyLogo company="barclays" size="xs" showBorder={false} interactive={false} />
                  </div>
                  <span className="text-silver text-[11px] block">Goldman, Walmart, JPMC, Barclays</span>
                </div>

                <div className="p-3 rounded bg-black border border-charcoal space-y-2">
                  <span className="font-bold text-white block">IT Services</span>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <CompanyLogo company="tcs" size="xs" showBorder={false} interactive={false} />
                    <CompanyLogo company="infosys" size="xs" showBorder={false} interactive={false} />
                    <CompanyLogo company="wipro" size="xs" showBorder={false} interactive={false} />
                    <CompanyLogo company="hcl" size="xs" showBorder={false} interactive={false} />
                  </div>
                  <span className="text-silver text-[11px] block">TCS, Infosys, Wipro, HCLTech</span>
                </div>
              </div>

              {/* CTA */}
              <div className="mt-10">
                <Link
                  to="/tools/career-path/company-levels"
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded bg-black hover:bg-hover-gray text-white hover:text-volt font-bold text-sm border border-charcoal transition-colors min-h-[44px]"
                >
                  <span>Explore Company Levels &amp; Pay</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
          </div>
        </section>

        <section aria-labelledby="calculators-heading" className="mt-16">
          <h2 id="calculators-heading" className="text-3xl text-white">Calculators</h2>
          <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2">
            {[
              { to: '/tools/cgpa-calculator', name: 'CGPA calculator', text: 'What you need to average in the semesters left to reach a cut-off.' },
              { to: '/tools/offer-calculator', name: 'Offer calculator', text: 'An estimated monthly take-home from any CTC, and two offers side by side.' },
            ].map((c) => (
              <Link key={c.to} to={c.to} className="group flex items-center justify-between gap-6 rounded-lg border border-charcoal bg-near-black p-7 transition-colors hover:border-silver">
                <span>
                  <span className="block text-lg font-bold text-white">{c.name}</span>
                  <span className="mt-1 block text-[15px] leading-relaxed text-silver">{c.text}</span>
                </span>
                <ArrowRight className="h-5 w-5 shrink-0 text-silver transition-transform group-hover:translate-x-1" aria-hidden="true" />
              </Link>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
