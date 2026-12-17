// @vitest-environment node
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CAMPUS_FACTS_VERIFIED } from '../../src/pathways/dataStatus';

// P-1: the home page may call the campus programs "verified" only while CAMPUS_FACTS_VERIFIED is true.
describe('home page campus wording', () => {
  const src = readFileSync('src/pages/LandingPage.tsx', 'utf8');

  it('ties the word "verified" to the CAMPUS_FACTS_VERIFIED flag', () => {
    const lines = src.split('\n').filter((l) => /verified campus program/i.test(l));
    expect(lines).toHaveLength(1);
    const i = src.indexOf(lines[0]);
    expect(src.slice(Math.max(0, i - 200), i)).toContain('CAMPUS_FACTS_VERIFIED');
  });

  it('says plainly that the programs are not yet verified while the flag is off', () => {
    if (!CAMPUS_FACTS_VERIFIED) expect(src).toContain('Not yet verified against official pages');
  });
});
