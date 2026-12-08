import type { DemoDataset } from './demoDataset';
import { buildDemoDataset } from './demoDataset';
import { cacheSnapshotInMemory } from '@/lib/cloud/cloudRepository';
import { useResumeStore } from '@/features/resumes/useResumeStore';
import { useAuditStore } from '@/features/journal/useAuditStore';
import { useMySpaceStore } from '@/features/my-space/useMySpaceStore';
import { useProfileStore } from '@/features/profile/useProfileStore';
import { useScanHistoryStore } from '@/store/scanHistoryStore';
import { useAtsToolStore } from '@/store/tools/atsStore';
import { projectAuditsToScanRecords, projectAuditsToAtsHistory } from '@/lib/cloud/cloudHydrator';

/**
 * Imports a sample dataset purely into in-memory session stores for unit tests & guest previews.
 * Never persists to browser localStorage or offline outboxes.
 */
/** Existing (user-created) records first, then sample records whose id is not already present. */
function mergeById<T extends { id: string }>(existing: readonly T[] | undefined, sample: readonly T[]): T[] {
  const prior = existing ?? [];
  const seen = new Set(prior.map((r) => r.id));
  return [...prior, ...sample.filter((r) => !seen.has(r.id))];
}

export async function importDataset(ds: DemoDataset, _unusedSyncFlag = false): Promise<void> {
  for (const snap of ds.snapshots) {
    cacheSnapshotInMemory(snap);
  }

  const workspacesMap: Record<string, typeof ds.workspaces[0]> = {};
  for (const w of ds.workspaces) workspacesMap[w.id] = w;
  const versionsMap: Record<string, typeof ds.versions[0]> = {};
  for (const v of ds.versions) versionsMap[v.id] = v;

  useResumeStore.setState({
    workspaces: workspacesMap,
    versions: versionsMap,
    activeWorkspaceId: ds.workspaces[0]?.id ?? null,
  });

  const auditsMap: Record<string, typeof ds.audits[0]> = {};
  for (const a of ds.audits) auditsMap[a.id] = a;
  const eventsMap: Record<string, typeof ds.events[0]> = {};
  for (const e of ds.events) eventsMap[e.id] = e;

  // Keep anything the user already ran in this tab (e.g. a guest scan before registering a demo session):
  // sample records are added alongside it, never in place of it.
  const priorAudit = useAuditStore.getState();
  useAuditStore.setState({
    entries: { ...auditsMap, ...priorAudit.entries },
    events: { ...eventsMap, ...priorAudit.events },
    gapStatus: { ...ds.gapOverlay, ...priorAudit.gapStatus },
  });

  const targetsMap: Record<string, typeof ds.targets[0]> = {};
  for (const t of ds.targets) targetsMap[t.id] = t;
  const planItemsMap: Record<string, typeof ds.planItems[0]> = {};
  for (const p of ds.planItems) planItemsMap[p.id] = p;

  useMySpaceStore.setState({
    watchlist: targetsMap,
    planItems: planItemsMap,
  });

  useProfileStore.setState({
    profile: ds.profile,
  });

  useScanHistoryStore.setState({
    scans: mergeById(useScanHistoryStore.getState().scans, projectAuditsToScanRecords(ds.audits)),
  });

  useAtsToolStore.setState({
    scanHistory: mergeById(useAtsToolStore.getState().scanHistory, projectAuditsToAtsHistory(ds.audits)),
  });
}

export async function loadDemoIntoStores(overrideDisplayName?: string): Promise<void> {
  const ds = await buildDemoDataset();
  const profile = overrideDisplayName
    ? { ...ds.profile, displayName: overrideDisplayName }
    : ds.profile;
  await importDataset({ ...ds, profile });
}
