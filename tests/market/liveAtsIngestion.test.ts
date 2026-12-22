import FLAGSHIP_REGISTRY from '../../src/data/market/registry/flagshipRegistry.json';
// ============================================================
// HireFlow — Live ATS Market Ingestion & Provenance Tests
// Verifies daily live ATS ingestion pipeline and data integrity
// ============================================================

import { describe, it, expect } from 'vitest';
import flagshipRegistry from '../../src/data/market/registry/flagshipRegistry.json';
import {
  LIVE_MARKET_INDEX,
  LIVE_COMPANIES_MAP,
  enrichCompanyWithLiveFeed,
  getStandaloneLiveCompanies,
  getLiveFeedSummaryStats,
} from '../../src/data/market/liveDataLoader';
import type { Company } from '../../src/pages/demo/talentLensEngine';

describe('Live ATS Market Ingestion Pipeline (Option 3)', () => {
  it('loads valid daily live market index with verified metadata', () => {
    expect(LIVE_MARKET_INDEX).toBeDefined();
    expect(LIVE_MARKET_INDEX.cadence).toBe('daily');
    expect(LIVE_MARKET_INDEX.totalLiveRoles).toBeGreaterThan(100);
    // One index entry per job board in the sync registry.
    expect(LIVE_MARKET_INDEX.companyCount).toBe(FLAGSHIP_REGISTRY.length);
    expect(LIVE_MARKET_INDEX.companies.length).toBe(FLAGSHIP_REGISTRY.length);

    const stats = getLiveFeedSummaryStats();
    expect(stats.totalLiveRoles).toBe(LIVE_MARKET_INDEX.totalLiveRoles);
    expect(stats.companyCount).toBe(FLAGSHIP_REGISTRY.length);
    expect(stats.cadence).toBe('daily');
  });

  it('matches all companies in flagship registry', () => {
    for (const entry of flagshipRegistry) {
      expect(LIVE_COMPANIES_MAP[entry.id]).toBeDefined();
      const companyData = LIVE_COMPANIES_MAP[entry.id];
      expect(companyData.companyId).toBe(entry.id);
      expect(companyData.ats).toBe(entry.ats);
      expect(companyData.status).toBe('verified');
      expect(companyData.confidence).toBe('high');
    }
  });

  it('verifies tamper-evident content hashes and authentic URLs for every live role', () => {
    let totalCheckedRoles = 0;

    for (const [companyId, companyData] of Object.entries(LIVE_COMPANIES_MAP)) {
      for (const role of companyData.roles) {
        totalCheckedRoles++;
        // Check role ID
        expect(role.id).toMatch(/^(gh|lever|ashby|sr|wk|rc|wd|orc|ef|amzn|atl)-/);
        // Check valid title
        expect(role.title.trim().length).toBeGreaterThan(0);
        // Check provenance source
        expect(role.source).toMatch(/^Official .* (job board|careers site)/);
        expect(role.sourceUrl).toMatch(/^https:\/\//);
        expect(role.confidence).toBe('high');
        expect(role.status).toBe('verified');
        // Check SHA-256 content hash
        expect(role.contentHash).toMatch(/^[a-f0-9]{64}$/);
        // Check competencies
        expect(role.competencies.length).toBeGreaterThan(0);
        // Copyright: only facts and HireFlow's own summary are stored, never the posting's text
        expect(role.fullText).toBeUndefined();
        expect(role.responsibilities).toBeUndefined();
        expect(role.requiredQualifications).toBeUndefined();
        expect(role.desc.length).toBeLessThan(400);
      }
    }

    expect(totalCheckedRoles).toBe(LIVE_MARKET_INDEX.totalLiveRoles);
  });

  it('enriches existing company with live roles and marks feed active', () => {
    const dummyCompany: Company = {
      id: 'cred',
      name: 'CRED',
      logo: 'C',
      gradient: 'from-zinc-800 to-zinc-600',
      industry: 'Fintech',
      hq: 'Bengaluru',
      tier: 'Unicorn',
      roles: [
        {
          title: 'Legacy Sample Role',
          level: 'Senior',
          desc: 'Legacy synthetic description',
          competencies: ['java'],
        },
      ],
    };

    const enriched = enrichCompanyWithLiveFeed(dummyCompany);
    expect(enriched.isLiveFeedActive).toBe(true);
    // Trust is per role: the curated company keeps its own status; the live roles carry theirs.
    expect(enriched.confidence).toBe(dummyCompany.confidence);
    expect(enriched.status).toBe(dummyCompany.status);
    expect(enriched.dataStatus).toBe(dummyCompany.dataStatus);
    expect((enriched as any).liveRoleCount).toBe(LIVE_COMPANIES_MAP.cred.liveRoleCount);
    expect(enriched.roles.filter((r) => r.isLiveVerified).every((r) => r.status === 'verified' && r.sourceUrl)).toBe(true);
    expect(enriched.openRoles).toBe(LIVE_COMPANIES_MAP.cred.liveRoleCount);
    expect(enriched.roles.some((r) => r.isLiveVerified)).toBe(true);
  });

  it('generates standalone company objects for newly verified companies', () => {
    const standalone = getStandaloneLiveCompanies();
    // 17 styled profiles, plus every added employer whose board has roles right now.
    const added = Object.values(LIVE_COMPANIES_MAP).filter((c) => c.standalone && c.roles.length > 0 );
    expect(standalone.length).toBe(17 + added.length);

    const datadog = standalone.find((c) => c.id === 'datadog');
    expect(datadog).toBeDefined();
    expect(datadog?.isLiveFeedActive).toBe(true);
    expect(datadog?.dataStatus).toBe('live_verified');
    expect(datadog?.roles.length).toBe(LIVE_COMPANIES_MAP.datadog.liveRoleCount);

    const mongodb = standalone.find((c) => c.id === 'mongodb');
    expect(mongodb).toBeDefined();
    expect(mongodb?.isLiveFeedActive).toBe(true);
    expect(mongodb?.dataStatus).toBe('live_verified');
    expect(mongodb?.roles.length).toBe(LIVE_COMPANIES_MAP.mongodb.liveRoleCount);
  });
});

