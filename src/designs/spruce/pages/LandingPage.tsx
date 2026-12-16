import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { SpruceShell } from '../layout/SpruceShell';
import { Button } from '../ui';
import { EvidenceLedger } from '../../../features/landing/EvidenceLedger';
import { LANDING_TOP_COMPANIES } from '../../../data/landingCompanies';
import { PLATFORM_DATA_META, formatCount } from '../../../data/meta';
import { PATHWAYS_MANIFEST } from '../../../pathways/facts/manifest.generated';
import { LandingStory } from '../../../features/landing/LandingStory';

export function LandingPage() {
  const navigate = useNavigate();

  const TOTAL_COMPANIES = PLATFORM_DATA_META.companyCounts.totalPlatformListings;
  const TOTAL_ROLES = formatCount(PLATFORM_DATA_META.companyCounts.totalRoles);
  const TOTAL_CAMPUS_PROGRAMS = PATHWAYS_MANIFEST.totalPrograms;
  const TOP_COMPANIES = LANDING_TOP_COMPANIES;

  return (
    <SpruceShell>
      {/* ── 1. Hero: what HireFlow does, shown on a sample scan ── */}
      <section className="sp-landing-hero relative overflow-hidden border-b border-sp-hairline">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 pt-8 pb-10 md:pt-16 md:pb-20 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          <div className="lg:col-span-6">
            <h1 className="sp-landing-title text-sp-ink text-balance">
              Your resume, read the way a screener reads it.
            </h1>
            <p className="mt-4 md:mt-5 sp-body-lg text-sp-body max-w-[34rem] text-pretty">
              Paste a job post. HireFlow checks every skill it asks for against what your resume shows: at work, in a
              project, or only in a list. Then it tells you what to fix first.
            </p>
            <div className="mt-6 md:mt-8 flex flex-col sm:flex-row gap-3">
              <Button variant="primary" className="w-full sm:w-auto h-12" onClick={() => navigate('/tools/resume-checker')}>
                Check my resume
              </Button>
              <Button variant="outline" className="w-full sm:w-auto h-12" onClick={() => navigate('/demo')}>
                Explore {TOTAL_COMPANIES} companies
              </Button>
            </div>
            <p className="mt-3 sp-caption text-sp-muted">Free for students. Your first two scans need no sign-up.</p>
          </div>
          <div className="lg:col-span-6">
            <EvidenceLedger />
          </div>
        </div>
      </section>

      {/* ── 2. What is inside, as numbers ── */}
      <section className="py-8 md:py-12 bg-sp-canvas" aria-label="What HireFlow covers">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6">
          <dl className="app-rail grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
            {[
              { figure: `${TOTAL_COMPANIES}`, label: 'Employer profiles from public sources' },
              { figure: TOTAL_ROLES, label: 'Roles you can score against' },
              { figure: `${TOTAL_CAMPUS_PROGRAMS}`, label: 'Campus programs and hiring drives' },
              { figure: '4', label: 'Evidence levels per skill' },
            ].map((stat) => (
              <div
                key={stat.label}
                className="min-w-[11rem] flex flex-col-reverse rounded-sp-xl border border-sp-hairline bg-sp-canvas-soft px-4 py-4"
              >
                <dt className="sp-caption text-sp-muted">{stat.label}</dt>
                <dd className="font-[family-name:var(--font-sp-serif)] text-[30px] md:text-[34px] leading-none font-semibold text-sp-ink tabular-nums mb-2">
                  {stat.figure}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* ── 3. Companies with full profiles ── */}
      <section className="pb-10 md:pb-12 bg-sp-canvas border-b border-sp-hairline">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6">
          <div className="flex items-baseline justify-between mb-3 gap-3">
            <h2 className="sp-ui-label text-sp-ink">Start with a company</h2>
            <Link to="/demo" className="sp-caption text-sp-primary-text font-semibold hover:underline shrink-0">
              See all
            </Link>
          </div>
          <div className="app-rail flex flex-wrap items-center gap-2 sm:gap-2.5">
            {TOP_COMPANIES.map((company) => (
              <Link
                key={company.id}
                to={`/demo/company/${company.id}`}
                className="inline-flex items-center gap-2 h-10 px-3.5 rounded-full border border-sp-hairline-strong bg-sp-surface sp-ui-sm text-sp-ink hover:border-sp-primary-text hover:bg-sp-mint-50 active:bg-sp-mint-100 transition-colors select-none"
              >
                <span className="w-6 h-6 rounded-full bg-sp-mint-100 text-sp-primary-text flex items-center justify-center font-bold text-[11px]">
                  {company.name.charAt(0)}
                </span>
                <span className="font-medium whitespace-nowrap">{company.name}</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ── 4. The story below the employers: problem, how it works, sample report, promises, tools, FAQ ── */}
      <LandingStory variant="spruce" />
    </SpruceShell>
  );
}
