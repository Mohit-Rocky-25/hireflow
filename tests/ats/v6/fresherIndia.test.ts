import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { runAtsEngine } from '../../../src/features/ats/engine';
import type { RoasterReportV6, RequirementRow } from '../../../src/features/ats/v6/types';

const DIR = path.resolve(__dirname, '../../../src/features/ats/__tests__/fixtures/fresher-india');
const file = (prefix: string) => {
  const f = fs.readdirSync(DIR).find((n) => n.startsWith(prefix));
  if (!f) throw new Error(`missing fixture ${prefix}`);
  return fs.readFileSync(path.join(DIR, f), 'utf8');
};
const cache = new Map<string, RoasterReportV6>();
function v6(r: string, j: string): RoasterReportV6 {
  const key = `${r}x${j}`;
  if (!cache.has(key)) {
    const out: any = runAtsEngine(file(r), file(j), { skipAi: true });
    cache.set(key, out.result.v6);
  }
  return cache.get(key)!;
}
const rowWith = (rep: RoasterReportV6, id: string): RequirementRow | undefined =>
  rep.requirements.find((r) => r.skillIds.includes(id));
const rowsWith = (rep: RoasterReportV6, id: string) => rep.requirements.filter((r) => r.skillIds.includes(id));

describe('Indian fresher regression suite', () => {
  it('credits Redis caching on the resume as caching work', () => {
    const rep = v6('R1', 'J2');
    for (const id of ['redis', 'caching_strategies']) {
      const r = rowWith(rep, id);
      expect(r, id).toBeDefined();
      expect(r!.level, id).toBe('work');
    }
  });

  it('credits a cache-aside caching strategy line and keeps Redis listed, not dropped', () => {
    const resume = file('R1').replace(
      'Added Redis caching, cutting p95 latency by 40% on the rate lookup endpoint.',
      'Implemented a cache-aside caching strategy, cutting p95 latency by 40% on the rate lookup endpoint.'
    );
    const out: any = runAtsEngine(resume, file('J2'), { skipAi: true });
    const rep: RoasterReportV6 = out.result.v6;
    expect(['work', 'project']).toContain(rowWith(rep, 'caching_strategies')!.level);
    expect(rowWith(rep, 'redis')!.level).toBe('listed');
  });
});
