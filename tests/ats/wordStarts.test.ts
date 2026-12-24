import fs from 'node:fs';
import zlib from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { canStart, patternStarts, wordStarts } from '../../src/config/wordStarts';
import * as practice from '../../src/config/practicePhrases';
import * as engineering from '../../src/config/engineeringPhrases';
import * as software from '../../src/config/softwarePhrases';

describe('skipping a pattern that cannot start in a line', () => {
  it.each<[RegExp, string, boolean]>([
    [/\bcolou?r\b/i, 'Colour matching', true],
    [/\b(?:check|record)\w*\s+vitals\b/i, 'Recorded vitals', true],
    [/\b(?:pre)?heat\b/i, 'heat treatment', true],
    [/\bheat\b/i, 'Drew plans', false],
    [/heat/i, 'preheated', true],
    [/\b\d+ farmers\b/i, 'met 40 farmers', true],
  ])('%s in "%s": %s', (re, text, may) => expect(canStart(patternStarts(re), wordStarts(text))).toBe(may));

  it('never skips a phrase that is there, in real resumes and posts', () => {
    const phrases = [...Object.values(practice), ...Object.values(engineering), ...Object.values(software)].flat().filter((p): p is { re: RegExp } => (p as { re?: unknown })?.re instanceof RegExp);
    expect(phrases.length).toBeGreaterThan(30);
    const keys = phrases.map((p) => patternStarts(p.re));
    const pack = zlib.gunzipSync(fs.readFileSync('tests/fixtures/engine-pack/pairs.tune.jsonl.gz')).toString().split('\n').filter(Boolean).slice(0, 120).map((l) => JSON.parse(l));
    const lines = new Set<string>(pack.flatMap((p) => `${p.resume}\n${p.job}`.split('\n')));
    for (const line of lines) {
      const starts = wordStarts(line);
      phrases.forEach((p, i) => {
        if (!canStart(keys[i], starts)) expect([...line.matchAll(p.re)].length, `${p.re} in ${line}`).toBe(0);
      });
    }
  }, 60_000);
});
