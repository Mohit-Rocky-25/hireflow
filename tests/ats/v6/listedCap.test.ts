import { describe, it, expect } from 'vitest';
import { scanSkillMentions } from '../../../src/features/ats/engine/jdSpecification';
import { isBareSkillList } from '../../../src/features/ats/v6/levels';
import { countedListedRows, fitFromLevels, listedAllowanceFor } from '../../../src/features/ats/v6/score';
import { V6_PARAMS } from '../../../src/features/ats/v6/params';
import type { EvidenceLevel, ScoredTag } from '../../../src/features/ats/v6/types';

// Owner decision, 16 Dec 2026 ("cap it"): a long skills list with little evidence earns limited listed credit.

const bare = (line: string) => isBareSkillList(line, scanSkillMentions(line, undefined, { keepBrandTails: true }));

describe('V6 listed-only cap', () => {
  it('treats a line that only names tools as a list, wherever it sits', () => {
    expect(bare('Project 1: Used Java, Python, Go, React, and Docker.')).toBe(true);
    expect(bare('Project 2: Used Kubernetes, AWS, PostgreSQL, Redis, and Spring Boot for projects.')).toBe(true);
  });

  it('treats a sentence that is only a verb and seven or more tools as a list', () => {
    expect(bare('Built application using Java, Python, SQL, Docker, React, PostgreSQL, Spring Boot.')).toBe(true);
    // Fewer tools, or any word about what was built, keeps it as evidence.
    expect(bare('Developed application using Python, Flask, MySQL, HTML, CSS')).toBe(false);
    expect(bare('Built a hostel booking application using Java, Python, SQL, Docker, React, PostgreSQL, Spring Boot.')).toBe(false);
  });

  it('keeps a project title with its stack, a stack label, and real bullets as evidence', () => {
    expect(bare('Campus Marketplace Web Application | React, Node.js, Express, MongoDB')).toBe(false);
    expect(bare('Tech Stack: React, Node.js, MongoDB')).toBe(false);
    expect(bare('Designed REST API endpoints with Express and modeled schema collections in MongoDB with Mongoose.')).toBe(false);
    expect(bare('Used React and Docker.')).toBe(false); // fewer than 3 skills
  });

  it('allows the base plus a fixed number per evidenced skill', () => {
    expect(listedAllowanceFor(0)).toBe(V6_PARAMS.listedAllowanceBase);
    expect(listedAllowanceFor(3)).toBe(V6_PARAMS.listedAllowanceBase + 3 * V6_PARAMS.listedAllowancePerEvidenced);
  });

  // Owner decision, 23 Dec 2026.
  it('counts one listed skill, not two, for a resume that lists 30 or more skills and shows none', () => {
    expect(listedAllowanceFor(0, V6_PARAMS, 30)).toBe(1);
    expect(listedAllowanceFor(0, V6_PARAMS, 29)).toBe(V6_PARAMS.listedAllowanceBase);
    // One skill shown in a project is enough to leave this rule, however long the list.
    expect(listedAllowanceFor(1, V6_PARAMS, 60)).toBe(V6_PARAMS.listedAllowanceBase + V6_PARAMS.listedAllowancePerEvidenced);
  });

  it('counts the listed rows worth most to the Fit score first', () => {
    // One preferred row used to outweigh a Required row among 10. It weighs the same at most now (owner decision, 27 Dec
    // 2026), and of two equal rows the Required one counts first.
    const rows = [
      ...Array.from({ length: 10 }, () => ({ tag: 'required' as ScoredTag, level: 'listed' as EvidenceLevel })),
      { tag: 'preferred' as ScoredTag, level: 'listed' as EvidenceLevel },
    ];
    const counted = countedListedRows(rows, 2);
    expect([...counted]).toEqual([0, 1]);
    // A Duties row weighs less than either.
    expect([...countedListedRows([{ tag: 'duties', level: 'listed' }, ...rows.slice(0, 3), ...rows.slice(10)], 4)].sort()).toEqual([1, 2, 3, 4]);
  });

  it('matches the uncapped score when the list is within the allowance', () => {
    const rows = [
      { tag: 'required' as ScoredTag, level: 'listed' as EvidenceLevel },
      { tag: 'required' as ScoredTag, level: 'work' as EvidenceLevel },
      { tag: 'preferred' as ScoredTag, level: 'listed' as EvidenceLevel },
    ];
    expect(fitFromLevels(rows, V6_PARAMS, 2)).toBe(fitFromLevels(rows));
    expect(fitFromLevels(rows, V6_PARAMS, 1)!).toBeLessThan(fitFromLevels(rows)!);
  });

  it('never raises the score when a listed skill is removed (monotonic, 2,000 seeded cases)', () => {
    let seed = 7;
    const rand = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
    const tags: ScoredTag[] = ['required', 'preferred', 'duties'];
    const levels: EvidenceLevel[] = ['work', 'project', 'listed', 'missing'];
    for (let c = 0; c < 2000; c++) {
      const rows = Array.from({ length: 1 + Math.floor(rand() * 12) }, () => ({
        tag: tags[Math.floor(rand() * 3)],
        level: levels[Math.floor(rand() * 4)],
      }));
      const allowance = Math.floor(rand() * 6);
      const before = fitFromLevels(rows, V6_PARAMS, allowance)!;
      rows.forEach((r, i) => {
        if (r.level !== 'listed') return;
        const after = fitFromLevels(rows.map((x, j) => (j === i ? { ...x, level: 'missing' as EvidenceLevel } : x)), V6_PARAMS, allowance)!;
        expect(after).toBeLessThanOrEqual(before);
      });
    }
  });
});
