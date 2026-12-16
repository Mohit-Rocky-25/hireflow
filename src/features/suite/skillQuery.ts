// Reads a link's query as a skill with the ATS engine's taxonomy (aliases, longest match,
// ambiguous-word rules), so "Golang", "Go" and "Go (Golang)" are one skill. Used by Build Briefs and
// Opportunities to list what builds a skill instead of a substring search, which found nothing for
// most skills ("REST APIs", "Machine Learning") and the wrong items for others ("Go" matched "Google").

import { scanSkillMentions } from '../ats/engine/jdSpecification';
import { NAMED_BY_CHILD } from '../../config/impliedSkills';

export interface SkillQuery {
  /** Taxonomy ids the text names (plus the more specific skills that also count, e.g. PostgreSQL for SQL). */
  ids: string[];
  /** Display name of the first skill found, e.g. "RESTful APIs" for "REST APIs". */
  label: string;
}

export const idsIn = (text: string): string[] =>
  scanSkillMentions(text, undefined, { keepBrandTails: true }).map((m) => m.skill.id);

/**
 * Reads a query as a skill when the text is essentially a skill name ("Kafka", "REST APIs",
 * "Kubernetes (CKA)"). Returns null for free text that only mentions a skill in passing
 * ("Bayesian A/B testing service in Go") so ordinary searches stay ordinary searches.
 */
export function readSkillQuery(text: string | null | undefined): SkillQuery | null {
  const value = (text || '').trim();
  if (!value || value.length > 60) return null;
  const mentions = scanSkillMentions(value, undefined, { keepBrandTails: true });
  if (mentions.length === 0) return null;
  const covered = mentions.reduce((sum, m) => sum + (m.end - m.start), 0);
  const meaningful = value.replace(/[\s()[\]/,&+-]|\b(?:and|or|with|skills?|basics?|fundamentals?)\b/gi, '').length;
  // "REST APIs" is read from "REST" alone, so a skill name may cover a little under half the text.
  if (meaningful > 0 && covered / meaningful < 0.45) return null;
  const ids = new Set<string>();
  for (const m of mentions) {
    ids.add(m.skill.id);
    for (const child of NAMED_BY_CHILD[m.skill.id] ?? []) ids.add(child);
  }
  return { ids: [...ids], label: mentions[0].skill.canonical };
}

export const overlaps = (have: Set<string>, want: string[]) => want.some((id) => have.has(id));
