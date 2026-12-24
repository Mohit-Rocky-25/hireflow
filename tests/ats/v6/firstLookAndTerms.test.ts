// The first look and the post's other terms (owner request, 24 Dec 2026): shown, never scored.
import { describe, expect, it } from 'vitest';
import { runAtsEngine } from '@/features/ats/engine';
import { readPostTerms } from '@/features/ats/v6/postTerms';

const resume = `Asha Rao
asha.rao@gmail.com | 9876543210 | Pune

EXPERIENCE
Press shop trainee, sheet metal parts supplier, Hosur, June to July 2026
- Worked with the die maintenance team on a deep drawn cup that was cracking at one corner
- Helped fill the hourly production board
- Measured the cup wall on 30 parts with a micrometer and found the thinning was at the punch radius, which the tool room then polished
- Counted scrap per shift for two weeks

EDUCATION
B.Tech Mechanical, 2026`;
const post = `Graduate Engineer Trainee - Press Shop
Requirements:
- Sheet metal press operations
- Rotational shifts. Two wheeler licence is required.
- Immediate joiners preferred`;

describe('first look', () => {
  const out = runAtsEngine(resume, post, { today: new Date('2026-12-24T00:00:00Z') });
  if (!out.success || !out.result.v6) throw new Error('engine failed');
  const v6 = out.result.v6;
  it('finds the entry, its first line, and the clearer line to move up', () => {
    const e = v6.firstLook!.find((x) => x.title.startsWith('Press shop trainee'))!;
    expect(e.first).toMatch(/^Worked with the die maintenance team/);
    expect(e.firstClear).toBe(false);
    expect(e.moveUp).toMatch(/^Measured the cup wall/);
  });
  it('reads the post terms word for word and does not score them', () => {
    expect(v6.postTerms!.map((t) => t.kind).sort()).toEqual(['licence', 'notice', 'shift']);
    for (const t of v6.postTerms!) expect(post).toContain(t.jdQuote);
  });
});

describe('post terms', () => {
  it('does not read "per shift" in a resume as shift work', () => {
    const [t] = readPostTerms('Night shift one week a month.', 'Counted scrap per shift for two weeks');
    expect(t.kind).toBe('shift');
    expect(t.resumeQuote).toBeUndefined();
  });
  it('finds nothing in a post that states no terms', () => expect(readPostTerms('Backend Developer. Requirements: Java, SQL.', '')).toEqual([]));
});
