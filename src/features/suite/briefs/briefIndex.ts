// The Build Briefs list: only the fields the cards, search and bundle logic read (see
// scripts/briefs/build-index.mjs). The full brief loads when one is opened or downloaded.
import briefList from '../../../data/suite/project-briefs.index.json';
import type { ProjectBrief } from './briefCore';

/**
 * Typed as ProjectBrief for the list code, but each entry holds only the list fields. Anything that
 * shows or exports a whole brief must use loadFullBrief().
 */
export const BRIEF_LIST: ProjectBrief[] = briefList as unknown as ProjectBrief[];

export async function loadFullBrief(id: string): Promise<ProjectBrief | undefined> {
  const { ALL_PROJECT_BRIEFS } = await import('./bundleBriefs');
  return ALL_PROJECT_BRIEFS.find((b) => b.id === id);
}
