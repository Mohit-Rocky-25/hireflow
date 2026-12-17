// Build Briefs that build a skill: a brief counts when its tech stack, covered skills, domain or
// title names the skill (read with the ATS engine's taxonomy, one entry at a time).

import { idsIn, overlaps, type SkillQuery } from '../skillQuery';
import type { ProjectBrief } from './briefCore';
import { BRIEF_LIST } from './briefIndex';

let briefIndex: Map<string, Set<string>> | null = null;

function briefSkills(brief: ProjectBrief): Set<string> {
  if (!briefIndex) briefIndex = new Map();
  let ids = briefIndex.get(brief.id);
  if (!ids) {
    ids = new Set<string>();
    // List entries are short skill names, not prose, so each is scanned on its own. The domain and
    // title count too: a "Machine Learning" brief builds machine learning even when its stack names
    // only PyTorch, and an "A/B Testing Service" brief builds A/B testing.
    for (const entry of [...(brief.techStack || []), ...(brief.coveredSkills || []), brief.domain, brief.title]) {
      for (const id of idsIn(entry)) ids.add(id);
    }
    briefIndex.set(brief.id, ids);
  }
  return ids;
}

/** Briefs that build the skill, beginner-friendly first, then shortest. */
export function briefsForSkill(query: SkillQuery, briefs: ProjectBrief[] = BRIEF_LIST): ProjectBrief[] {
  const order: Record<string, number> = { beginner: 0, intermediate: 1, advanced: 2 };
  return briefs
    .filter((b) => overlaps(briefSkills(b), query.ids))
    .sort((a, b) => (order[a.difficulty] ?? 3) - (order[b.difficulty] ?? 3) || a.estimatedHours - b.estimatedHours);
}
