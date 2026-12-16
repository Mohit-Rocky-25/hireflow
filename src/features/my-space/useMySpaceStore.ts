import { create } from 'zustand';
import { requireSignIn } from '../auth/signInGate';
import type {
  WatchlistTarget,
  PlanItem,
  Uuid,
  PlanStatus,
} from '@/domain/types';
import { useAuthStore } from '@/features/auth/useAuthStore';
import { getCloudGateway } from '@/sync/supabaseGateway';
import { cloudRepository } from '@/lib/cloud/cloudRepository';
import { useCloudSyncStore } from '@/lib/cloud/useCloudSyncStore';

function makeId(): Uuid {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function addCalendarDaysIso(isoDate: string, days: number): string {
  const parsed = new Date(isoDate);
  const base = Number.isNaN(parsed.getTime()) ? new Date() : parsed;
  const target = new Date(
    Date.UTC(
      base.getUTCFullYear(),
      base.getUTCMonth(),
      base.getUTCDate() + days,
      base.getUTCHours(),
      base.getUTCMinutes(),
      base.getUTCSeconds(),
      base.getUTCMilliseconds()
    )
  );
  return target.toISOString();
}

function shouldPersistToCloud(): { enabled: boolean; userId: string | null } {
  const auth = useAuthStore.getState();
  if (
    auth.status === 'authenticated' &&
    !auth.isDemo &&
    auth.userId &&
    getCloudGateway().isConfigured()
  ) {
    return { enabled: true, userId: auth.userId };
  }
  return { enabled: false, userId: null };
}

export interface MySpaceStoreState {
  watchlist: Record<Uuid, WatchlistTarget>;
  planItems: Record<Uuid, PlanItem>;

  addWatchlistTarget: (t: Omit<WatchlistTarget, 'id' | 'addedAt' | 'archivedAt'>) => WatchlistTarget;
  removeWatchlistTarget: (id: Uuid) => void;
  restoreWatchlistTarget: (target: WatchlistTarget) => void;

  addPlanItem: (p: Omit<PlanItem, 'id' | 'createdAt' | 'updatedAt' | 'completedAt'>) => PlanItem;
  updatePlanItemStatus: (id: Uuid, status: PlanStatus) => void;
  removePlanItem: (id: Uuid) => void;
  restorePlanItem: (item: PlanItem) => void;

  resetAll: () => void;
}

export const useMySpaceStore = create<MySpaceStoreState>()((set, get) => ({
  watchlist: {},
  planItems: {},

  addWatchlistTarget: (t) => {
    const id = makeId();
    const now = new Date().toISOString();
    const target: WatchlistTarget = {
      ...t,
      id,
      addedAt: now,
      archivedAt: null,
    };

    set((state) => ({
      watchlist: { ...state.watchlist, [id]: target },
    }));

    const cloud = shouldPersistToCloud();
    if (cloud.enabled && cloud.userId) {
      void cloudRepository.saveWatchlistTarget(cloud.userId, target).catch((err) => {
        set((state) => {
          const next = { ...state.watchlist };
          delete next[id];
          return { watchlist: next };
        });
        useCloudSyncStore.getState().setError(
          `save watchlist target "${target.companyName}"`,
          err instanceof Error ? err.message : 'Cloud write failed.',
          async () => {
            await cloudRepository.saveWatchlistTarget(cloud.userId!, target);
            set((state) => ({ watchlist: { ...state.watchlist, [id]: target } }));
          }
        );
      });
    }

    return target;
  },

  removeWatchlistTarget: (id) => {
    const prev = get().watchlist[id];
    set((state) => {
      const next = { ...state.watchlist };
      delete next[id];
      return { watchlist: next };
    });

    const cloud = shouldPersistToCloud();
    if (cloud.enabled && cloud.userId) {
      void cloudRepository.deleteWatchlistTarget(cloud.userId, id).catch((err) => {
        if (prev) {
          set((state) => ({ watchlist: { ...state.watchlist, [id]: prev } }));
        }
        useCloudSyncStore.getState().setError(
          'remove watchlist target',
          err instanceof Error ? err.message : 'Cloud delete failed.',
          async () => {
            get().removeWatchlistTarget(id);
          }
        );
      });
    }
  },

  restoreWatchlistTarget: (target) => {
    set((state) => ({
      watchlist: { ...state.watchlist, [target.id]: target },
    }));

    const cloud = shouldPersistToCloud();
    if (cloud.enabled && cloud.userId) {
      void cloudRepository.saveWatchlistTarget(cloud.userId, target).catch((err) => {
        set((state) => {
          const next = { ...state.watchlist };
          delete next[target.id];
          return { watchlist: next };
        });
        useCloudSyncStore.getState().setError(
          'restore watchlist target',
          err instanceof Error ? err.message : 'Cloud write failed.',
          async () => {
            get().restoreWatchlistTarget(target);
          }
        );
      });
    }
  },

  addPlanItem: (p) => {
    const id = makeId();
    const now = new Date().toISOString();
    const item: PlanItem = {
      ...p,
      id,
      createdAt: now,
      updatedAt: now,
      completedAt: p.status === 'done' ? now : null,
    };

    set((state) => ({
      planItems: { ...state.planItems, [id]: item },
    }));

    const cloud = shouldPersistToCloud();
    if (cloud.enabled && cloud.userId) {
      void cloudRepository.savePlanItem(cloud.userId, item).catch((err) => {
        set((state) => {
          const next = { ...state.planItems };
          delete next[id];
          return { planItems: next };
        });
        useCloudSyncStore.getState().setError(
          `save plan item "${item.title}"`,
          err instanceof Error ? err.message : 'Cloud write failed.',
          async () => {
            await cloudRepository.savePlanItem(cloud.userId!, item);
            set((state) => ({ planItems: { ...state.planItems, [id]: item } }));
          }
        );
      });
    }

    return item;
  },

  updatePlanItemStatus: (id, status) => {
    const item = get().planItems[id];
    if (!item) return;

    const now = new Date().toISOString();
    const updated: PlanItem = {
      ...item,
      status,
      updatedAt: now,
      completedAt: status === 'done' ? (item.completedAt || now) : null,
    };

    set((state) => ({
      planItems: { ...state.planItems, [id]: updated },
    }));

    const cloud = shouldPersistToCloud();
    if (cloud.enabled && cloud.userId) {
      void cloudRepository.savePlanItem(cloud.userId, updated).catch((err) => {
        set((state) => ({
          planItems: { ...state.planItems, [id]: item },
        }));
        useCloudSyncStore.getState().setError(
          `update plan item "${item.title}"`,
          err instanceof Error ? err.message : 'Cloud update failed.',
          async () => {
            get().updatePlanItemStatus(id, status);
          }
        );
      });
    }
  },

  removePlanItem: (id) => {
    const prev = get().planItems[id];
    set((state) => {
      const next = { ...state.planItems };
      delete next[id];
      return { planItems: next };
    });

    const cloud = shouldPersistToCloud();
    if (cloud.enabled && cloud.userId) {
      void cloudRepository.deletePlanItem(cloud.userId, id).catch((err) => {
        if (prev) {
          set((state) => ({ planItems: { ...state.planItems, [id]: prev } }));
        }
        useCloudSyncStore.getState().setError(
          'remove plan item',
          err instanceof Error ? err.message : 'Cloud delete failed.',
          async () => {
            get().removePlanItem(id);
          }
        );
      });
    }
  },

  restorePlanItem: (item) => {
    set((state) => ({
      planItems: { ...state.planItems, [item.id]: item },
    }));

    const cloud = shouldPersistToCloud();
    if (cloud.enabled && cloud.userId) {
      void cloudRepository.savePlanItem(cloud.userId, item).catch((err) => {
        set((state) => {
          const next = { ...state.planItems };
          delete next[item.id];
          return { planItems: next };
        });
        useCloudSyncStore.getState().setError(
          'restore plan item',
          err instanceof Error ? err.message : 'Cloud write failed.',
          async () => {
            get().restorePlanItem(item);
          }
        );
      });
    }
  },

  resetAll: () => {
    set({ watchlist: {}, planItems: {} });
  },
}));

// ------------------------------------------------------------
// The plan belongs to a signed-in account: it lives in the cloud (cloudHydrator fills the store on
// sign-in). Guests cannot add to it (owner decision, 17 Dec 2026), so nothing is kept in the browser.
// A plan saved by a guest before that change is still moved into the account on sign-in
// (lib/cloud/legacyMigration.ts reads the old browser key once).
// Plan items hold tool names and titles only, never resume text or contact details.
// ------------------------------------------------------------

/** Plan helpers shared by every "Add to plan" button. */
export function findPlanItem(kind: PlanItem['kind'], refId: string): PlanItem | undefined {
  return Object.values(useMySpaceStore.getState().planItems).find((p) => p.kind === kind && p.refId === refId);
}

/** Adds to the plan, or opens the sign-in sheet for a guest and returns null. */
export function addToPlan(kind: PlanItem['kind'], refId: string, title: string, status: PlanStatus = 'planned'): PlanItem | null {
  if (!requireSignIn('save')) return null;
  const existing = findPlanItem(kind, refId);
  if (existing) {
    if (existing.status !== status && status !== 'planned') useMySpaceStore.getState().updatePlanItemStatus(existing.id, status);
    return existing;
  }
  return useMySpaceStore.getState().addPlanItem({
    kind,
    refId,
    title,
    status,
    linkedGapIds: [],
    addedFromAuditId: null,
  });
}

export function removeFromPlan(kind: PlanItem['kind'], refId: string): void {
  const existing = findPlanItem(kind, refId);
  if (existing) useMySpaceStore.getState().removePlanItem(existing.id);
}

/** React hook: which items of one kind are in the plan, and a toggle. */
export function usePlanToggle(kind: PlanItem['kind']) {
  const planItems = useMySpaceStore((s) => s.planItems);
  const ids = new Set(Object.values(planItems).filter((p) => p.kind === kind).map((p) => p.refId));
  return {
    isInPlan: (refId: string) => ids.has(refId),
    toggle: (refId: string, title: string) => (ids.has(refId) ? removeFromPlan(kind, refId) : addToPlan(kind, refId, title)),
    count: ids.size,
  };
}
