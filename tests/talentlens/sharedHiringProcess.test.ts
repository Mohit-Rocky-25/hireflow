import { describe, it, expect } from 'vitest';
import { COMPANIES } from '../../src/pages/demo/talentLensData';

// D3: a hiring process copied onto hundreds of roles is not a fact about any of them.
describe('TalentLens hiring process text', () => {
  it('appears on no more than 5 roles each', () => {
    const counts = new Map<string, number>();
    for (const c of COMPANIES) {
      for (const r of c.roles || []) {
        for (const key of ['hiringProcess', 'selectionProcess']) {
          const v = (r as any)[key];
          if (!v || (Array.isArray(v) && v.length === 0)) continue;
          const k = `${key}:${JSON.stringify(v)}`;
          counts.set(k, (counts.get(k) || 0) + 1);
        }
      }
    }
    const shared = [...counts].filter(([, n]) => n > 5).map(([k, n]) => `${n}x ${k.slice(0, 80)}`);
    expect(shared).toEqual([]);
  });
});
