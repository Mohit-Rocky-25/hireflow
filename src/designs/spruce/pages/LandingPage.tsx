import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { SpruceShell } from '../layout/SpruceShell';
import {
  HeroBand,
  EditorialBadge,
  Button,
  Card,
  StatBlock,
  StatChip,
  MintPanel,
  Eyebrow,
  StatusChip,
} from '../ui';
import { SpruceIllustrations } from '../illustrations';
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
      {/* ── 1. Marketing Hero Section ── */}
      <HeroBand
        eyebrow={
          <div className="flex items-center gap-2">
            <EditorialBadge>Candidate Career Decision Suite</EditorialBadge>
          </div>
        }
        headline={
          <>
            Take control of your <span className="text-sp-lime-hero">career</span>.
          </>
        }
        lead={
          <>
            Check your resume against any JD with rule-based scoring, map your career trajectory, and compare yourself with{' '}
            <strong className="text-white font-semibold">{TOTAL_COMPANIES}</strong> employer profiles from public sources and{' '}
            <strong className="text-white font-semibold">{TOTAL_ROLES}</strong> calibrated roles across active recruiters — all completely free.
          </>
        }
        actions={
          <>
            <Button variant="primary" onClick={() => navigate('/demo')}>
              Try TalentLens
            </Button>
            <Button variant="onBand" onClick={() => navigate('/tools/resume-checker')}>
              ATS Roaster
            </Button>
            <Button variant="onBand" onClick={() => navigate('/tools')}>
              Decision Suite
            </Button>
          </>
        }
        rightCard={
          <Card className="shadow-sp-4 p-6 bg-sp-surface text-sp-ink border-sp-hairline">
            <div className="flex items-center justify-between pb-3 border-b border-sp-hairline">
              <span className="sp-caption text-sp-muted uppercase font-semibold">Live ATS Preview</span>
              <StatusChip status="partial" label="Scan Complete" />
            </div>
            <div className="my-5">
              <StatBlock figure="42%" label="Example JD Match (estimate)" isScore withArrowMotif />
            </div>
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-sp-body">Webpack / Bundler</span>
                <StatusChip status="missing" label="Missing Gap" />
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-sp-body">Distributed Systems Proof</span>
                <StatusChip status="partial" label="Partial Metric" />
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-sp-body">Core TypeScript</span>
                <StatusChip status="matched" label="Verified" />
              </div>
            </div>
          </Card>
        }
      />

      {/* ── 2. Stats Strip ── */}
      <section className="py-12 bg-sp-canvas">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6">
          <MintPanel>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
              <StatBlock
                figure={`${TOTAL_COMPANIES}`}
                label="Employer Profiles"
                withArrowMotif
              />
              <StatChip
                figure={TOTAL_ROLES}
                label="Calibrated Roles"
              />
              <StatChip
                figure="6-Layer"
                label="Deep ATS Audit"
              />
              <StatChip
                figure={`${TOTAL_CAMPUS_PROGRAMS}`}
                label="Campus Programs"
              />
            </div>
          </MintPanel>
        </div>
      </section>

      {/* ── 3. Calibrated Employers ── */}
      <section className="py-8 bg-sp-canvas border-b border-sp-hairline">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6">
          <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
            <Eyebrow>
              {PLATFORM_DATA_META.companyCounts.fullProfiles} Detailed Company Profiles &amp;{' '}
              {PLATFORM_DATA_META.companyCounts.basicListings} Directory Listings
            </Eyebrow>
            <Link to="/demo" className="sp-caption text-sp-primary-text font-semibold hover:underline">
              View Data Disclosures
            </Link>
          </div>
          <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
            {TOP_COMPANIES.map((company) => (
              <Link
                key={company.id}
                to={`/demo/company/${company.id}`}
                className="inline-flex items-center gap-2 h-9 px-3.5 rounded-sp-lg border border-sp-hairline-strong bg-sp-surface sp-ui-sm text-sp-ink hover:border-sp-primary-text hover:bg-sp-mint-50 transition-colors select-none"
              >
                <span className="w-5 h-5 rounded-full bg-sp-mint-100 text-sp-primary-text flex items-center justify-center font-bold text-[10px]">
                  {company.name.charAt(0)}
                </span>
                <span className="font-medium">{company.name}</span>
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
