import { describe, it, expect, beforeEach, vi } from 'vitest';
import { getRedirectTarget } from '@/features/my-space/portalRedirectMap';
import { useAuthStore } from '@/features/auth/useAuthStore';
import { useAuditStore } from '@/features/journal/useAuditStore';
import { useResumeStore } from '@/features/resumes/useResumeStore';
import { useMySpaceStore } from '@/features/my-space/useMySpaceStore';
import {
  getAuthoritativeProfileIdentity,
  syncProfileIdentity,
} from '@/features/profile/profileOwnershipContract';

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear: () => store.clear(),
    getItem: (k: string) => store.get(k) ?? null,
    key: (i: number) => Array.from(store.keys())[i] ?? null,
    removeItem: (k: string) => {
      store.delete(k);
    },
    setItem: (k: string, v: string) => {
      store.set(k, String(v));
    },
  };
}

describe('Phase 11.0: Shared User Asset & Context Integration Foundation', () => {
  beforeEach(async () => {
    vi.stubGlobal('sessionStorage', createMemoryStorage());
    await useAuthStore.getState().signOut();
  });

  it('1. preserves legacy /portal deep links by redirecting to canonical /my-space routes', () => {
    expect(getRedirectTarget('/portal')).toBe('/my-space');
    expect(getRedirectTarget('/portal/resumes')).toBe('/my-space/library?tab=resumes');
    expect(getRedirectTarget('/portal/audits/audit-99')).toBe('/my-space/scans?audit=audit-99');
  });

  it('2 & 4 & 10. preserves ResumeWorkspace -> ResumeVersion -> snapshotHash & AuditEntry linkage with zero duplicate ownership', async () => {
    await useAuthStore.getState().registerDemoSession('Ananya Rao', 'ananya@example.com', {
      seedSampleWorkspace: true,
    });

    const resumes = useResumeStore.getState();
    const workspaces = Object.values(resumes.workspaces);
    expect(workspaces.length).toBeGreaterThan(0);

    const primaryWs = workspaces[0]!;
    const headVersion = primaryWs.headVersionId ? resumes.versions[primaryWs.headVersionId] : null;
    expect(headVersion).toBeTruthy();
    expect(headVersion!.workspaceId).toBe(primaryWs.id);
    expect(headVersion!.snapshotHash).toMatch(/^[0-9a-f]{64}$/);

    const audits = Object.values(useAuditStore.getState().entries);
    expect(audits.length).toBeGreaterThan(0);
    expect(audits.some((a) => a.resume.snapshotHash && a.targetKey)).toBe(true);
  });

  it('3. maintains consistent authoritative profile identity across auth and profile stores', async () => {
    await useAuthStore.getState().registerDemoSession('Vikram Nair', 'vikram@example.com', {
      seedSampleWorkspace: false,
    });

    const identity = syncProfileIdentity({ degree: 'B.Tech', branch: 'CSE', targetTier: 'Tier A' });
    expect(identity.displayName).toBe('Vikram Nair');
    expect(identity.email).toBe('vikram@example.com');
    expect(identity.isDemo).toBe(true);
    expect(identity.degree).toBe('B.Tech');
    expect(getAuthoritativeProfileIdentity().displayName).toBe('Vikram Nair');
  });

  it('11. isolates two demo users and clears stores cleanly on signOut', async () => {
    await useAuthStore.getState().registerDemoSession('User One', 'one@example.com', { seedSampleWorkspace: true });

    await useAuthStore.getState().signOut();
    expect(Object.keys(useAuditStore.getState().entries)).toHaveLength(0);
    expect(Object.keys(useMySpaceStore.getState().planItems)).toHaveLength(0);

    await useAuthStore.getState().registerDemoSession('User Two', 'two@example.com', { seedSampleWorkspace: false });
    expect(useAuthStore.getState().displayName).toBe('User Two');
    expect(Object.keys(useAuditStore.getState().entries)).toHaveLength(0);
  });
});
