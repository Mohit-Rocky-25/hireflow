// Drafts for weak lines (owner report, 24 Dec 2026): a "new line" must say something the old one did not, the
// questions must be about the line itself, and nothing may be filled in that the person did not write.
import fs from 'node:fs';
import zlib from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { runAtsEngine } from '@/features/ats/engine';
import type { WeakBulletRewrite } from '@/features/ats/engine/types';
import { fillDraft } from '@/features/ats/v6/joinAnswer';
import { rewriteWeakLines } from '@/features/ats/v6/rewrites';

const words = (t: string) => new Set(t.toLowerCase().match(/[a-z0-9]+(?:\.\d+)?%?/g) ?? []);
const norm = (t: string) => t.toLowerCase().replace(/[^a-z0-9%]+/g, ' ').trim();
const JOINING = new Set(['with', 'and', 'the']);

const pairs = zlib
  .gunzipSync(fs.readFileSync('tests/fixtures/engine-pack/pairs.tune.jsonl.gz'))
  .toString()
  .trim()
  .split('\n')
  .map((l) => JSON.parse(l) as { resume: string; job: string });
const all: WeakBulletRewrite[] = [];
for (const p of pairs) {
  const r = runAtsEngine(p.resume, p.job, { today: new Date('2026-12-24T00:00:00Z') });
  if (r.success && r.result.v6) all.push(...r.result.v6.learning.rewrites);
}

describe('line drafts across the practice resumes', () => {
  it('has enough lines to judge', () => expect(all.length).toBeGreaterThan(40));

  it('never offers a "new line" that is the old one', () => {
    for (const rw of all) {
      expect(rw.draft, rw.originalBullet).toBeDefined();
      expect(rw.draft!.slots.length > 0 || norm(fillDraft(rw.draft!)) !== norm(rw.originalBullet), rw.originalBullet).toBe(true);
    }
  });

  it('adds no word the person did not write when no box is filled', () => {
    for (const rw of all) {
      const own = words(rw.originalBullet);
      // "Set" from their "setting" is their own word.
      const stem = (w: string) => w.slice(0, Math.min(3, w.length));
      for (const w of words(fillDraft(rw.draft!))) if (!JOINING.has(w)) expect(own.has(w) || [...own].some((o) => o.startsWith(stem(w)) && /^[a-z]+$/.test(w)), `${w} in ${rw.originalBullet}`).toBe(true);
    }
  });

  it('asks at most three questions per line, each once', () => {
    for (const rw of all) {
      const asks = rw.draft!.slots.map((s) => s.ask);
      expect(asks.length).toBeLessThanOrEqual(3);
      expect(new Set(asks).size).toBe(asks.length);
    }
  });

  it('does not ask everyone the same question', () => {
    const count = new Map<string, number>();
    for (const rw of all) for (const s of rw.draft!.slots) count.set(s.ask, (count.get(s.ask) ?? 0) + 1);
    const asked = [...count.values()].reduce((a, b) => a + b, 0);
    expect(Math.max(...count.values()) / asked).toBeLessThan(0.25);
    expect(count.size).toBeGreaterThan(all.length / 2);
  });
});

describe('the drafts a reader would expect', () => {
  const one = (line: string, jdText = 'Backend Developer') => rewriteWeakLines([line], { jdText, skillResults: [], about: () => 'B.Tech Computer Science\nBackend Developer Intern' })[0];
  it('follows X-Y-Z for a bare number in software work', () => {
    const r = one('Improved performance by 40%');
    expect(fillDraft(r.draft!, [], 'show')).toBe('Improved performance of [which page, API or query] by 40%, measured by [what you measured, before and after], by [what you changed]');
    expect(fillDraft(r.draft!, ['the orders API', 'average response time over a week', 'adding an index'])).toBe('Improved performance of the orders API by 40%, measured by average response time over a week, by adding an index');
    // A box left empty drops out with its joining words.
    expect(fillDraft(r.draft!, ['the orders API', '', 'adding an index'])).toBe('Improved performance of the orders API by 40%, by adding an index');
  });
  it('asks about the line\'s own thing', () => {
    const r = one('Worked on various APIs using Node.js');
    expect(r.draft!.slots.map((s) => s.ask)).toEqual(['What did you do yourself in the APIs using Node.js?', 'How did you test the APIs?']);
    expect(fillDraft(r.draft!, ['Built the login and order'])).toBe('Built the login and order APIs using Node.js');
    expect(fillDraft(r.draft!)).toBe('Worked on APIs using Node.js');
  });
  it('takes out filler and keeps every fact', () => {
    const r = one('Successfully completed the project with great team work');
    expect(fillDraft(r.draft!)).toBe('Completed the project');
  });
  it('leaves a story and a numbered project title alone', () => {
    expect(one('Rejection was highest after lunch. We covered the heap with a sheet.')).toBeUndefined();
    expect(one('2. SPI master for the lab\'s old flash chips')).toBeUndefined();
  });
});
