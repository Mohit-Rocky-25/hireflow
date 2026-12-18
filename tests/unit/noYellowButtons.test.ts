// Owner rule (17 Dec 2026): no yellow buttons anywhere. Buttons are black with bold
// white text. This scans every component for a class string that fills an element with
// the yellow accent and puts dark text on it (the yellow-button pattern), or that turns
// text yellow on hover inside a black button.

import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const SRC = path.resolve(__dirname, '../../src');
const Y = String.raw`(?:primary|volt|accent|\[var\(--app-accent\)\]|\[var\(--ms-accent\)\]|\[#faff69\]|\[#FAFF69\])`;
const SOLID = new RegExp(String.raw`(?<![\w:/-])(?:hover:)?bg-${Y}(?![\w/\-\]])`);
const DARK = /(?<![\w-])(!?text-black|!?text-\[#151515\]|!?text-\[#090907\]|text-text-on-accent|text-primary-foreground|text-\[var\(--app-on-accent\)\]|!?text-\[var\(--ms-on-accent\)\])(?![\w-])/;
const LIT = /'[^'\n]*'|"[^"\n]*"|`[^`]*`/g;

function files(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return e.name === '__tests__' ? [] : files(p);
    return /\.(tsx|ts)$/.test(e.name) && !/\.test\./.test(e.name) ? [p] : [];
  });
}

describe('no yellow buttons', () => {
  it('no class string puts dark text on a yellow fill', () => {
    const offenders: string[] = [];
    for (const f of files(SRC)) {
      const src = fs.readFileSync(f, 'utf8');
      for (const m of src.matchAll(LIT)) {
        if (SOLID.test(m[0]) && DARK.test(m[0])) offenders.push(`${path.relative(SRC, f)}: ${m[0].slice(0, 120)}`);
      }
    }
    expect(offenders).toEqual([]);
  });

  it('black buttons never turn their text yellow on hover', () => {
    const offenders: string[] = [];
    for (const f of files(SRC)) {
      for (const m of fs.readFileSync(f, 'utf8').matchAll(LIT)) {
        if (m[0].includes('!text-white') && m[0].includes('border-white/25') && new RegExp(String.raw`hover:!?text-${Y}(?![\w-])`).test(m[0])) {
          offenders.push(`${path.relative(SRC, f)}: ${m[0].slice(0, 120)}`);
        }
      }
    }
    expect(offenders).toEqual([]);
  });

  it('no green fill buttons with white text either: buttons are black', () => {
    const offenders: string[] = [];
    for (const f of files(SRC)) {
      for (const m of fs.readFileSync(f, 'utf8').matchAll(LIT)) {
        if (/(?<![\w:-])bg-forest(?![\w-])/.test(m[0]) && /(?<![\w-])!?text-white(?![\w/-])/.test(m[0])) {
          offenders.push(`${path.relative(SRC, f)}: ${m[0].slice(0, 120)}`);
        }
      }
    }
    expect(offenders).toEqual([]);
  });
});
