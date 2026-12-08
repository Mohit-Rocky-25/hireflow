import { describe, it, expect, beforeEach } from 'vitest';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { OverviewSection } from '@/features/my-space/OverviewSection';
import { TargetsSection } from '@/features/my-space/TargetsSection';
import { PlanSection } from '@/features/my-space/PlanSection';
import { ScansSection } from '@/features/my-space/ScansSection';
import { MySpaceSheet, mySpacePathForLegacyParam } from '@/features/my-space/MySpaceSheet';
import { useAuthStore } from '@/features/auth/useAuthStore';
import { useAuditStore } from '@/features/journal/useAuditStore';
import { useMySpaceStore } from '@/features/my-space/useMySpaceStore';
import { buildDemoDataset } from '@/features/demo/demoDataset';
import { importDataset } from '@/features/demo/demoImporter';

describe('My Space UI Components', () => {
  let dataset: Awaited<ReturnType<typeof buildDemoDataset>>;
  let auditsMap: Record<string, any>;
  let targetsMap: Record<string, any>;
  let planItemsMap: Record<string, any>;

  beforeEach(async () => {
    dataset = await buildDemoDataset();
    auditsMap = {};
    for (const a of dataset.audits) auditsMap[a.id] = a;
    targetsMap = {};
    for (const t of dataset.targets) targetsMap[t.id] = t;
    planItemsMap = {};
    for (const p of dataset.planItems) planItemsMap[p.id] = p;

    useAuthStore.setState({
      status: 'authenticated',
      userId: '11111111-1111-4111-8111-111111111111',
      displayName: 'Alex Morgan',
      email: 'alex@example.com',
    });

    await importDataset(dataset, false);
  });

  describe('OverviewSection', () => {
    it('renders first name, lede sentence, next best action, and previews', () => {
      const html = renderToString(
        <MemoryRouter>
          <OverviewSection
            audits={auditsMap}
            targets={targetsMap}
            planItems={planItemsMap}
            gapOverlay={dataset.gapOverlay}
          />
        </MemoryRouter>
      );

      expect(useAuthStore.getState().displayName).toBe('Alex Morgan');
      expect(html).toContain('Candidate');
      expect(html).not.toContain('Mohit');
      expect(html).toContain('Your best fit is Razorpay');
      expect(html).toContain('Recent scans');
      expect(html).toContain('In your plan');
      expect(html).toContain('71');
    });
  });

  describe('TargetsSection', () => {
    it('renders tracked watchlist targets with score and gaps', () => {
      const html = renderToString(
        <MemoryRouter>
          <TargetsSection watchlist={targetsMap} entries={auditsMap} />
        </MemoryRouter>
      );

      expect(html).toContain('Targets');
      expect(html).toContain('Razorpay');
      expect(html).toContain('Google');
      expect(html).toContain('Scan again');
      expect(html).toContain('Open latest scan');
    });
  });

  describe('PlanSection', () => {
    it('renders items grouped by status with labeled controls', () => {
      const html = renderToString(
        <MemoryRouter>
          <PlanSection planItems={planItemsMap} />
        </MemoryRouter>
      );

      expect(html).toContain('Plan');
      expect(html).toContain('Build a transactional outbox in Go with CDC');
      expect(html).toContain('AWS Certified Solutions Architect Associate');
      expect(html).toContain('Done');
      expect(html).toContain('In Progress');
    });
  });


  describe('ScansSection', () => {
    it('renders distinct subsections for ATS scans and TalentLens scans', () => {
      useAuditStore.setState({ entries: auditsMap });

      const html = renderToString(
        <MemoryRouter>
          <ScansSection selectedAuditId={null} onSelectAudit={() => {}} entries={auditsMap} />
        </MemoryRouter>
      );

      // Verify page titles and navigation filters
      expect(html).toContain('Scans &amp; Audits');
      expect(html).toContain('All Scans');
      expect(html).toContain('ATS Scans');
      expect(html).toContain('TalentLens');

      // Verify ATS subsection
      expect(html).toContain('ATS Roaster scans');
      expect(html).toContain('Your resume scored against a job description');
      expect(html).toContain('New scan');

      // Verify TalentLens subsection
      expect(html).toContain('TalentLens scans');
      expect(html).toContain('matched against roles at specific companies');
      expect(html).toContain('New TalentLens scan');
    });
  });

  describe('MySpaceSheet (legacy ?my= links)', () => {
    it('sends every old overlay link to the one My Space page', () => {
      expect(mySpacePathForLegacyParam(null, null)).toBeNull();
      expect(mySpacePathForLegacyParam('overview', null)).toBe('/my-space');
      expect(mySpacePathForLegacyParam('plan', null)).toBe('/my-space/plan');
      expect(mySpacePathForLegacyParam('resumes', null)).toBe('/my-space/library?tab=resumes');
      expect(mySpacePathForLegacyParam('targets', null)).toBe('/my-space/library?tab=targets');
      expect(mySpacePathForLegacyParam('profile', null)).toBe('/my-space/account');
      expect(mySpacePathForLegacyParam('scans', 'a-1')).toBe('/my-space/scans?audit=a-1');
      const html = renderToString(
        <MemoryRouter initialEntries={['/?my=overview']}>
          <MySpaceSheet />
        </MemoryRouter>
      );
      expect(html).not.toContain('role="dialog"');
    });
  });
});
