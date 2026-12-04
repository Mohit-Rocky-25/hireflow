// ============================================================
// Credential & Opportunity Engine — Local Storage Layer
// Safe namespaced wrapper for Opportunity Plan items.
// Persists to this browser's localStorage ("Saved on this device"). If
// localStorage is unavailable (private mode, quota, SSR/tests) it falls back to
// an in-memory Map for the current session only.
// ============================================================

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

export const CredentialsStorage = {
  loadPlanItems(): OpportunityPlanItem[] {
    const raw = safeGet();
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  },

  savePlanItem(item: OpportunityPlanItem): void {
    const existing = this.loadPlanItems();
    const idx = existing.findIndex((i) => i.opportunityId === item.opportunityId);
    if (idx >= 0) {
      existing[idx] = { ...item, updatedAt: new Date().toISOString() };
    } else {
      existing.push({ ...item, addedAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
    }
    safeSet(JSON.stringify(existing));
  },

  updatePlanItemStatus(opportunityId: string, status: OpportunityPlanStatus): void {
    const existing = this.loadPlanItems();
    const item = existing.find((i) => i.opportunityId === opportunityId);
    if (item) {
      item.status = status;
      item.updatedAt = new Date().toISOString();
      safeSet(JSON.stringify(existing));
    }
  },

  updatePlanItemTimeline(opportunityId: string, timeline: '30_day' | '90_day' | 'later'): void {
    const existing = this.loadPlanItems();
    const item = existing.find((i) => i.opportunityId === opportunityId);
    if (item) {
      item.targetTimeline = timeline;
      item.updatedAt = new Date().toISOString();
      safeSet(JSON.stringify(existing));
    }
  },

  updatePlanItemNotes(opportunityId: string, notes: string): void {
    const existing = this.loadPlanItems();
    const item = existing.find((i) => i.opportunityId === opportunityId);
    if (item) {
      item.notes = notes;
      item.updatedAt = new Date().toISOString();
      safeSet(JSON.stringify(existing));
    }
  },

  removePlanItem(opportunityId: string): void {
    const existing = this.loadPlanItems();
    const filtered = existing.filter((i) => i.opportunityId !== opportunityId);
    safeSet(JSON.stringify(filtered));
  },

  clearPlan(): void {
    safeSet(JSON.stringify([]));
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
