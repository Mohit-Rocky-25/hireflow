// ============================================================
// ATS Resume Roaster V6 — is this a computer science post?
// CS posts get the CS rules: only CS skills become rows, and a skill counts only when the resume names it (named.ts).
// ============================================================

import { CS_CATEGORIES, CS_EXTRA_SKILLS, CS_POST, CS_TITLE, NEVER_ON_CS_POST, NOT_CS_TITLE } from '../../../config/computerScience';
import { NOT_A_PACKAGE_JOB, PACKAGE_PART, PACKAGE_TITLE } from '../../../config/businessPackages';
import { SKILL_BY_ID } from '../knowledge/taxonomy';
import { PROFESSIONAL_SKILL_IDS } from '../knowledge/taxonomy/professionalSkills';

export function isCsSkill(id: string): boolean {
  // A name the post asked for (askedNames.ts): those are only looked for on CS posts.
  if (id.startsWith('name:')) return true;
  if (CS_EXTRA_SKILLS.has(id)) return true;
  const category = SKILL_BY_ID.get(id)?.category;
  return category !== undefined && CS_CATEGORIES.has(category);
}

/** "Accountant", "Embedded Engineer": not a CS job. "SAP HR Consultant" is one: HR is the module, not the work. */
export const isOtherTrade = (title: string) => NOT_CS_TITLE.test(title.replace(PACKAGE_PART, ' '));

/** "SAP SD Consultant", "Oracle Apps Functional Finance": the job is the package, and its business words come with it. */
export const isPackageJob = (title: string) => PACKAGE_TITLE.test(title) && !NOT_A_PACKAGE_JOB.test(title.replace(PACKAGE_PART, ' ')) && !isOtherTrade(title);

/** "Billing", "Purchase orders": on a package job, what the package is for and not a skill of its own. */
export const isBusinessWord = (id: string) => !isCsSkill(id) && SKILL_BY_ID.get(id)?.category === 'business_ops';

/** "Python Developer", "Windows Admin": the title alone says it is a software or IT job. */
export const hasTechTitle = (title: string) => !isOtherTrade(title) && (CS_TITLE.test(title) || isPackageJob(title));

/** Every skill the post names, its first line (the job title), and how many more CS names it uses that the skill list does not hold. */
export function isCsPost(skillIds: Iterable<string>, title: string, moreCsNames = 0): boolean {
  const technical = [...new Set(skillIds)].filter((id) => SKILL_BY_ID.has(id) && !NEVER_ON_CS_POST.has(id) && !(PROFESSIONAL_SKILL_IDS.has(id) && !isCsSkill(id)));
  const cs = technical.filter(isCsSkill).length + moreCsNames;
  const all = technical.length + moreCsNames;
  const business = technical.filter(isBusinessWord).length;
  if (isOtherTrade(title)) return false;
  if (isPackageJob(title)) return cs >= CS_POST.minSkillsWithPackage && cs >= (all - business) * CS_POST.shareWithTitle;
  const titled = CS_TITLE.test(title);
  // "Windows Admin" over a recruiter's form: a tech job that names nothing, not a payroll job.
  if (titled && all === 0) return true;
  if (cs === 0 || cs < all * (titled ? CS_POST.shareWithTitle : CS_POST.share)) return false;
  return cs >= (titled ? CS_POST.minSkillsWithTitle : CS_POST.minSkills);
}
