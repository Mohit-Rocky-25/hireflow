// ============================================================
// Unit Tests — Credentials Storage Layer (Stage 12)
// Verifies plan item persistence, status transitions, & clearing
// ============================================================

import { describe, it, expect, beforeEach } from 'vitest';
import { CredentialsStorage } from '../storage';
import { OpportunityPlanItem } from '../types';

describe('Credential & Opportunity Engine — Storage Layer', () => {
  beforeEach(() => {
    CredentialsStorage.clearPlan();
  });

  it('loads empty array when no items are saved', () => {
    const items = CredentialsStorage.loadPlanItems();
    expect(items).toEqual([]);
  });

  it('saves and retrieves an opportunity plan item', () => {
    const mockItem: OpportunityPlanItem = {
      opportunityId: 'opp-aws-ccp',
      status: 'interested',
      targetTimeline: '30_day',
      priority: 'high',
      reasonForRecommendation: 'Foundational cloud literacy',
      evidenceCreated: 'Credly badge',
      resumeImprovementSupported: 'Replaces plain text skills with verified credential',
      estimatedEffort: '40 hours',
      completionCondition: 'Pass exam',
      addedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    CredentialsStorage.savePlanItem(mockItem);
    const loaded = CredentialsStorage.loadPlanItems();

    expect(loaded.length).toBe(1);
    expect(loaded[0].opportunityId).toBe('opp-aws-ccp');
    expect(loaded[0].status).toBe('interested');
  });

  it('updates plan item status through the full lifecycle: interested -> in_progress -> completed -> not_relevant', () => {
    const mockItem: OpportunityPlanItem = {
      opportunityId: 'opp-sih',
      status: 'interested',
      targetTimeline: '30_day',
      priority: 'high',
      reasonForRecommendation: 'National hackathon delivery',
      evidenceCreated: 'Working deployment',
      resumeImprovementSupported: 'Hackathon team bullet',
      estimatedEffort: '36 hours',
      completionCondition: 'Submit prototype',
      addedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    CredentialsStorage.savePlanItem(mockItem);

    CredentialsStorage.updatePlanItemStatus('opp-sih', 'in_progress');
    expect(CredentialsStorage.loadPlanItems()[0].status).toBe('in_progress');

    CredentialsStorage.updatePlanItemStatus('opp-sih', 'completed');
    expect(CredentialsStorage.loadPlanItems()[0].status).toBe('completed');

    CredentialsStorage.updatePlanItemStatus('opp-sih', 'not_relevant');
    expect(CredentialsStorage.loadPlanItems()[0].status).toBe('not_relevant');
  });

  it('removes specific plan items and clears the whole plan cleanly', () => {
    const item1: OpportunityPlanItem = {
      opportunityId: 'opp-gsoc',
      status: 'in_progress',
      targetTimeline: '90_day',
      priority: 'high',
      reasonForRecommendation: 'Open source mentorship',
      evidenceCreated: 'Merged PRs',
      resumeImprovementSupported: 'Global codebase commits',
      estimatedEffort: '12 weeks',
      completionCondition: 'Midterm and final eval',
      addedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const item2: OpportunityPlanItem = {
      opportunityId: 'opp-aws-saa',
      status: 'interested',
      targetTimeline: '90_day',
      priority: 'medium',
      reasonForRecommendation: 'System design depth',
      evidenceCreated: 'Associate cert',
      resumeImprovementSupported: 'Multi-tier architecture proof',
      estimatedEffort: '8 weeks',
      completionCondition: 'Pass exam',
      addedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    CredentialsStorage.savePlanItem(item1);
    CredentialsStorage.savePlanItem(item2);
    expect(CredentialsStorage.loadPlanItems().length).toBe(2);

    CredentialsStorage.removePlanItem('opp-gsoc');
    const remaining = CredentialsStorage.loadPlanItems();
    expect(remaining.length).toBe(1);
    expect(remaining[0].opportunityId).toBe('opp-aws-saa');

    CredentialsStorage.clearPlan();
    expect(CredentialsStorage.loadPlanItems().length).toBe(0);
  });
});

describe('Credential & Opportunity Engine — Storage persistence (CE-07)', () => {
  it('persists plan items to localStorage under the namespaced key when available', () => {
    const store = new Map<string, string>();
    const mock = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
      clear: () => store.clear(),
      key: (i: number) => Array.from(store.keys())[i] ?? null,
      get length() {
        return store.size;
      },
    } as Storage;
    const g = globalThis as { localStorage?: Storage };
    const prev = g.localStorage;
    g.localStorage = mock;
    try {
      CredentialsStorage.clearPlan();
      CredentialsStorage.savePlanItem({
        opportunityId: 'opp-persist',
        status: 'interested',
        targetTimeline: '30_day',
        priority: 'high',
        reasonForRecommendation: 'r',
        evidenceCreated: 'e',
        resumeImprovementSupported: 'x',
        estimatedEffort: '1h',
        completionCondition: 'c',
        addedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
      const raw = store.get('hireflow.suite.v1.opportunity_plan');
      expect(raw).toBeTruthy();
      expect(JSON.parse(raw as string)[0].opportunityId).toBe('opp-persist');
      expect(CredentialsStorage.loadPlanItems()[0].opportunityId).toBe('opp-persist');
    } finally {
      CredentialsStorage.clearAll();
      g.localStorage = prev;
    }
  });

  it('falls back to in-memory storage when localStorage throws', () => {
    const g = globalThis as { localStorage?: Storage };
    const prev = g.localStorage;
    g.localStorage = {
      getItem: () => {
        throw new Error('denied');
      },
      setItem: () => {
        throw new Error('quota');
      },
    } as unknown as Storage;
    try {
      CredentialsStorage.clearPlan();
      CredentialsStorage.savePlanItem({ opportunityId: 'opp-mem', status: 'interested' } as never);
      expect(CredentialsStorage.loadPlanItems().map((i) => i.opportunityId)).toEqual(['opp-mem']);
    } finally {
      g.localStorage = prev;
      CredentialsStorage.clearAll();
    }
  });
});
