// Certifications and courses that teach a skill: a credential counts when its skill list or its
// name names the skill (read with the ATS engine's taxonomy).

import { scanSkillMentions } from '../../ats/engine/jdSpecification';
import { idsIn, overlaps, type SkillQuery } from '../skillQuery';
import { ALL_OPPORTUNITIES } from './data/opportunitiesData';
import type { OpportunityRecord } from './types';

let credentialIndex: Map<string, Set<string>> | null = null;

function credentialSkills(opp: OpportunityRecord): Set<string> {
  if (!credentialIndex) credentialIndex = new Map();
  let ids = credentialIndex.get(opp.id);
  if (!ids) {
    ids = new Set<string>();
    for (const entry of opp.relatedSkills || []) {
      for (const id of idsIn(entry)) ids.add(id);
    }
    // The name adds skills its list leaves out ("Certified Kubernetes Administrator"), except
    // "Architectural Design", which the taxonomy reads as software system design (Revit is building design).
    for (const m of scanSkillMentions(opp.name, undefined, { keepBrandTails: true })) {
      if (/architectural design/i.test(opp.name.slice(m.start, m.end))) continue;
      ids.add(m.skill.id);
    }
    credentialIndex.set(opp.id, ids);
  }
  return ids;
}

/** Certifications and courses that teach the skill. */
export function credentialsForSkill(query: SkillQuery, records: OpportunityRecord[] = ALL_OPPORTUNITIES): OpportunityRecord[] {
  return records.filter((o) => o.kind === 'certification' && overlaps(credentialSkills(o), query.ids));
}
