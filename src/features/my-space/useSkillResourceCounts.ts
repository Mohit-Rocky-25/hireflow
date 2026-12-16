import { useEffect, useState } from 'react';
import type { SkillResourceCounts } from '../suite/skillResources';

/**
 * How many Build Briefs and courses build each skill, so a gap's buttons can say "4 projects" or
 * fall back to browsing when there are none. The libraries load lazily, after the page shows.
 */
export function useSkillResourceCounts(skills: string[]): Record<string, SkillResourceCounts | null> {
  const [counts, setCounts] = useState<Record<string, SkillResourceCounts | null>>({});
  const key = [...new Set(skills)].sort().join('\u0000');

  useEffect(() => {
    if (!key) return;
    let cancelled = false;
    import('../suite/skillResources')
      .then(({ resourceCountsForSkill }) => {
        if (cancelled) return;
        const next: Record<string, SkillResourceCounts | null> = {};
        for (const s of key.split('\u0000')) next[s] = resourceCountsForSkill(s);
        setCounts(next);
      })
      .catch(() => {
        /* Counts are a nicety; the plain links still work. */
      });
    return () => {
      cancelled = true;
    };
  }, [key]);

  return counts;
}
