// Counts of Build Briefs and courses for a skill, for buttons that link to them. Loads both
// libraries, so pages that only need the counts import this module lazily.

import { readSkillQuery } from './skillQuery';
import { briefsForSkill } from './briefs/briefSkillMatch';
import { credentialsForSkill } from './credentials/credentialSkillMatch';
import { ALL_PROJECT_BRIEFS } from './briefs/bundleBriefs';
import { ALL_OPPORTUNITIES } from './credentials/data/opportunitiesData';

export interface SkillResourceCounts {
  briefs: number;
  credentials: number;
  label: string;
}

/**
 * Counts for the buttons; zero means the library has nothing for it yet. A skill the taxonomy knows
 * is matched by skill; anything else ("Distributed locking") by the same text search the Build Briefs
 * and Opportunities pages run for it, so the count always matches the list the button opens.
 */
export function resourceCountsForSkill(skill: string): SkillResourceCounts | null {
  const text = skill.trim();
  if (!text) return null;
  const query = readSkillQuery(text);
  if (query) {
    return { briefs: briefsForSkill(query).length, credentials: credentialsForSkill(query).length, label: query.label };
  }
  const q = text.toLowerCase();
  const briefs = ALL_PROJECT_BRIEFS.filter(
    (b) =>
      b.title.toLowerCase().includes(q) ||
      b.coveredSkills.some((s) => s.toLowerCase().includes(q)) ||
      b.domain.toLowerCase().includes(q) ||
      b.techStack.some((s) => s.toLowerCase().includes(q)) ||
      Boolean(b.problemStatement?.toLowerCase().includes(q)),
  ).length;
  const credentials = ALL_OPPORTUNITIES.filter(
    (c) =>
      c.kind === 'certification' &&
      (c.name.toLowerCase().includes(q) ||
        (c.issuer || c.organizer).toLowerCase().includes(q) ||
        c.relatedSkills.some((s) => s.toLowerCase().includes(q)) ||
        c.targetRoles.some((r) => r.toLowerCase().includes(q))),
  ).length;
  return { briefs, credentials, label: text };
}
