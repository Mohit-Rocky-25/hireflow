// Software names from the O*NET database "Software Skills" file (O*NET 31.1), by the U.S. Department of Labor,
// Employment and Training Administration, used under CC BY 4.0 and filtered by scripts/open-skills/import.py.
// See THIRD_PARTY_NOTICES.md.
import type { TaxonomyCategory, TaxonomySkill } from './types';
import rows from './openSkills.json';

export const OPEN_SKILLS: TaxonomySkill[] = (rows as Array<{ id: string; canonical: string; category: string; aliases: string[] }>).map((r) => ({
  ...r,
  category: r.category as TaxonomyCategory,
  weight: 3,
}));
