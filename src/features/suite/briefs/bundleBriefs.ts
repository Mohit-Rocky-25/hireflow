// ============================================================
// HireFlow Suite — Project Briefs catalogue (full) and the set-cover bundler with it as the default.
// The logic lives in briefCore.ts; pages that only list briefs use briefIndex.ts instead of this file.
// ============================================================

import briefsData from '../../../data/suite/project-briefs.json';
import {
  bundleBriefsForGaps as bundleWith,
  evaluateCustomBriefSelection as evaluateWith,
  type ProjectBrief,
  type BundleBriefsResult,
} from './briefCore';

export * from './briefCore';

export const ALL_PROJECT_BRIEFS: ProjectBrief[] = briefsData as ProjectBrief[];

export function bundleBriefsForGaps(
  targetGaps: string[],
  availableBriefs: ProjectBrief[] = ALL_PROJECT_BRIEFS,
  maxBriefs: number = 4
): BundleBriefsResult {
  return bundleWith(targetGaps, availableBriefs, maxBriefs);
}

export function evaluateCustomBriefSelection(
  selectedBriefIds: string[],
  targetGaps: string[],
  availableBriefs: ProjectBrief[] = ALL_PROJECT_BRIEFS
): BundleBriefsResult {
  return evaluateWith(selectedBriefIds, targetGaps, availableBriefs);
}
