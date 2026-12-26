// A skill card written out as the learning plan the report shows (engine/learningPath.ts).
import type { CatalogEntry, LearningResource } from '../learningCatalog';
import { SKILL_CARDS, type SkillCard } from './index';

export const GO_FURTHER = 'Go further';

const project = (p: SkillCard['easy']): string => `${p.title}. ${p.make} Done when: ${p.done}`;

export interface CardPlan extends CatalogEntry {
  /** The harder project, whether a certificate is worth it, and where to contribute. */
  goFurther: string;
  proof: string;
  learnFirst: string[];
  resources: LearningResource[];
}

export function cardPlan(skillId: string): CardPlan | undefined {
  const c = SKILL_CARDS.get(skillId);
  if (!c) return undefined;
  const reads = c.steps.flatMap((s) => (s.read ? [s.read] : []));
  const resources = [...new Map(reads.map((r) => [r.url, r])).values()];
  const cert = 'id' in c.certificate ? c.certificate : null;
  return {
    whyItMatters: c.why,
    topics: c.steps.map((s) => s.learn),
    concepts: `Learn in this order: ${c.steps.map((s) => s.learn).join('; ')}.`,
    proofProject: project(c.easy),
    resumeAction: c.line,
    evidence: c.evidence,
    effort: 'Medium',
    proof: c.proof,
    learnFirst: c.learnFirst,
    goFurther: `${project(c.harder)} Certificate: ${cert ? `${cert.name}. ${cert.when}` : (c.certificate as { none: string }).none} Open source: ${c.openSource.name}. ${c.openSource.start}`,
    resources: [
      ...resources,
      ...(cert ? [{ title: `Certificate: ${cert.name}`, url: cert.url }] : []),
      { title: `Open source: ${c.openSource.name}`, url: c.openSource.url },
    ],
  };
}
