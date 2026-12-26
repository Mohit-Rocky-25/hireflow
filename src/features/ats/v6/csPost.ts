// ============================================================
// ATS Resume Roaster V6 — is this a computer science post?
// CS posts get the CS rules: only CS skills become rows, and a skill counts only when the resume names it (named.ts).
// ============================================================

import { CS_CATEGORIES, CS_EXTRA_SKILLS, CS_POST, CS_TITLE, NOT_CS_TITLE } from '../../../config/computerScience';
import { SKILL_BY_ID } from '../knowledge/taxonomy';
import { PROFESSIONAL_SKILL_IDS } from '../knowledge/taxonomy/professionalSkills';

export function isCsSkill(id: string): boolean {
  // A name the post asked for (askedNames.ts): those are only looked for on CS posts.
  if (id.startsWith('name:')) return true;
  if (CS_EXTRA_SKILLS.has(id)) return true;
  const category = SKILL_BY_ID.get(id)?.category;
  return category !== undefined && CS_CATEGORIES.has(category);
}

/** Every skill the post names, its first line (the job title), and how many more CS names it uses that the skill list does not hold. */
export function isCsPost(skillIds: Iterable<string>, title: string, moreCsNames = 0): boolean {
  const technical = [...new Set(skillIds)].filter((id) => SKILL_BY_ID.has(id) && !(PROFESSIONAL_SKILL_IDS.has(id) && !isCsSkill(id)));
  const cs = technical.filter(isCsSkill).length + moreCsNames;
  const all = technical.length + moreCsNames;
  if (NOT_CS_TITLE.test(title)) return false;
  const titled = CS_TITLE.test(title);
  if (cs === 0 || cs < all * (titled ? CS_POST.shareWithTitle : CS_POST.share)) return false;
  return cs >= (titled ? CS_POST.minSkillsWithTitle : CS_POST.minSkills);
}
