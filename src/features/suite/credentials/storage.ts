// ============================================================
// Credential & Opportunity Engine — Local Storage Layer
// Safe namespaced wrapper for Opportunity Plan items.
// Persists to this browser's localStorage ("Saved on this device"). If
// localStorage is unavailable (private mode, quota, SSR/tests) it falls back to
// an in-memory Map for the current session only.
// ============================================================

import type { PlanStatus } from '@/domain/types';
import { addToPlan, findPlanItem, removeFromPlan, useMySpaceStore } from '@/features/my-space/useMySpaceStore';
import { OpportunityPlanItem, OpportunityPlanStatus } from './types';

const STORAGE_KEY = 'hireflow.suite.v1.opportunity_plan';

const TRUTH_PREFIX = 'hireflow.suite.v1.truth.';

const memStore = new Map<string, string>();

function getLocalStorage(): Storage | null {
  try {
    const ls = (globalThis as { localStorage?: Storage }).localStorage;
    return ls && typeof ls.getItem === 'function' ? ls : null;
  } catch {
    return null;
  }
}

function readKey(key: string): string | null {
  const ls = getLocalStorage();
  if (ls) {
    try {
      const v = ls.getItem(key);
      if (v !== null) return v;
    } catch {
      // fall through to memory fallback
    }
  }
  return memStore.get(key) ?? null;
}

function writeKey(key: string, val: string): boolean {
  const ls = getLocalStorage();
  if (ls) {
    try {
      ls.setItem(key, val);
      memStore.delete(key);
      return true;
    } catch {
      // quota / disabled storage — fall back to memory for this session
    }
  }
  memStore.set(key, val);
  return false;
}

function safeGet(): string | null {
  return readKey(STORAGE_KEY);
}

/** Returns true when the value was persisted to localStorage, false when only held in memory. */
function safeSet(val: string): boolean {
  return writeKey(STORAGE_KEY, val);
}

/** True when plan items can be persisted on this device (localStorage usable). */
export function isDevicePersistenceAvailable(): boolean {
  const ls = getLocalStorage();
  if (!ls) return false;
  try {
    const probe = `${STORAGE_KEY}.__probe`;
    ls.setItem(probe, '1');
    ls.removeItem(probe);
    return true;
  } catch {
    return false;
  }
}

// ---- shared-plan bridge ------------------------------------------------------------
const MIGRATED_KEY = `${STORAGE_KEY}.in_my_space`;

function readMeta(): OpportunityPlanItem[] {
  const raw = safeGet();
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeMeta(items: OpportunityPlanItem[]): void {
  safeSet(JSON.stringify(items));
}

function toPlanStatus(s: OpportunityPlanStatus): PlanStatus {
  return s === 'completed' ? 'done' : s === 'in_progress' ? 'in_progress' : 'planned';
}

function fromPlanStatus(s: PlanStatus): OpportunityPlanStatus {
  return s === 'done' ? 'completed' : s === 'in_progress' ? 'in_progress' : 'interested';
}

const titleCache = new Map<string, string>();
/** Remember a readable name for an opportunity id (set by the tabs that show the catalog). */
export function rememberOpportunityTitle(id: string, title: string): void {
  titleCache.set(id, title);
}
function findTitle(id: string): string {
  return titleCache.get(id) ?? id.replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

function defaultMeta(opportunityId: string, addedAt: string): OpportunityPlanItem {
  return {
    opportunityId,
    status: 'interested',
    targetTimeline: '90_day',
    priority: 'medium',
    reasonForRecommendation: '',
    evidenceCreated: '',
    resumeImprovementSupported: '',
    estimatedEffort: '',
    completionCondition: '',
    addedAt,
    updatedAt: addedAt,
  };
}

/** Plans saved before the shared plan existed are moved into My Space once. */
function migrateLegacyPlanOnce(): void {
  if (readKey(MIGRATED_KEY)) return;
  for (const m of readMeta()) {
    if (m.status !== 'not_relevant' && !findPlanItem('credential', m.opportunityId)) {
      addToPlan('credential', m.opportunityId, findTitle(m.opportunityId), toPlanStatus(m.status));
    }
  }
  writeKey(MIGRATED_KEY, '1');
}

export const CredentialsStorage = {
  // The plan itself lives in My Space (one plan for briefs, courses and programs). This storage
  // keeps only the extra planning details an opportunity has (timeline, priority, notes), and
  // reads membership and status from the My Space plan so the two can never disagree.
  loadPlanItems(): OpportunityPlanItem[] {
    migrateLegacyPlanOnce();
    const meta = readMeta();
    const inPlan = Object.values(useMySpaceStore.getState().planItems).filter((p) => p.kind === 'credential');
    const out: OpportunityPlanItem[] = inPlan.map((p) => {
      const m = meta.find((x) => x.opportunityId === p.refId);
      return {
        ...(m ?? defaultMeta(p.refId, p.createdAt)),
        opportunityId: p.refId,
        status: fromPlanStatus(p.status),
        updatedAt: p.updatedAt,
      };
    });
    // Items the user marked "not relevant" are kept for this list only; they are not in the plan.
    for (const m of meta) {
      if (m.status === 'not_relevant' && !out.some((o) => o.opportunityId === m.opportunityId)) out.push(m);
    }
    return out;
  },

  savePlanItem(item: OpportunityPlanItem, title?: string): void {
    const meta = readMeta();
    const idx = meta.findIndex((i) => i.opportunityId === item.opportunityId);
    const now = new Date().toISOString();
    if (idx >= 0) meta[idx] = { ...item, updatedAt: now };
    else meta.push({ ...item, addedAt: now, updatedAt: now });
    writeMeta(meta);
    if (item.status === 'not_relevant') removeFromPlan('credential', item.opportunityId);
    else addToPlan('credential', item.opportunityId, title || findTitle(item.opportunityId), toPlanStatus(item.status));
  },

  updatePlanItemStatus(opportunityId: string, status: OpportunityPlanStatus): void {
    const meta = readMeta();
    const item = meta.find((i) => i.opportunityId === opportunityId);
    if (item) {
      item.status = status;
      item.updatedAt = new Date().toISOString();
      writeMeta(meta);
    }
    const planItem = findPlanItem('credential', opportunityId);
    if (status === 'not_relevant') {
      removeFromPlan('credential', opportunityId);
    } else if (planItem) {
      useMySpaceStore.getState().updatePlanItemStatus(planItem.id, toPlanStatus(status));
    } else {
      addToPlan('credential', opportunityId, findTitle(opportunityId), toPlanStatus(status));
    }
  },

  updatePlanItemTimeline(opportunityId: string, timeline: '30_day' | '90_day' | 'later'): void {
    const meta = readMeta();
    const item = meta.find((i) => i.opportunityId === opportunityId);
    if (item) {
      item.targetTimeline = timeline;
      item.updatedAt = new Date().toISOString();
      writeMeta(meta);
    }
  },

  updatePlanItemNotes(opportunityId: string, notes: string): void {
    const meta = readMeta();
    const item = meta.find((i) => i.opportunityId === opportunityId);
    if (item) {
      item.notes = notes;
      item.updatedAt = new Date().toISOString();
      writeMeta(meta);
    }
  },

  removePlanItem(opportunityId: string): void {
    writeMeta(readMeta().filter((i) => i.opportunityId !== opportunityId));
    removeFromPlan('credential', opportunityId);
  },

  clearPlan(): void {
    writeMeta([]);
    for (const p of Object.values(useMySpaceStore.getState().planItems)) {
      if (p.kind === 'credential') useMySpaceStore.getState().removePlanItem(p.id);
    }
  },

  getCredentialTruthDetails(opportunityId: string): {
    truthState: 'Planned' | 'In progress' | 'Earned';
    credentialId?: string;
    dateEarned?: string;
    score?: string;
    expectedDate?: string;
  } {
    try {
      const raw = readKey(`${TRUTH_PREFIX}${opportunityId}`);
      if (raw) {
        return JSON.parse(raw);
      }
    } catch {
      // fallback
    }
    return { truthState: 'Planned' };
  },

  saveCredentialTruthDetails(
    opportunityId: string,
    details: {
      truthState: 'Planned' | 'In progress' | 'Earned';
      credentialId?: string;
      dateEarned?: string;
      score?: string;
      expectedDate?: string;
    }
  ): void {
    try {
      const str = JSON.stringify(details);
      writeKey(`${TRUTH_PREFIX}${opportunityId}`, str);
    } catch (err) {
      console.warn('[CredentialsStorage] Failed to save truth details:', err);
    }
  },

  clearAll(): void {
    memStore.clear();
    const ls = getLocalStorage();
    if (!ls) return;
    try {
      const toDelete: string[] = [];
      for (let i = 0; i < ls.length; i++) {
        const k = ls.key(i);
        if (k && (k === STORAGE_KEY || k.startsWith(TRUTH_PREFIX))) toDelete.push(k);
      }
      toDelete.forEach((k) => ls.removeItem(k));
    } catch {
      // ignore
    }
  },
};
