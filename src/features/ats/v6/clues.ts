// ============================================================
// ATS Resume Roaster V6 — work told without the skill's name.
// Several different clues of a skill in one work or project line (src/config/skillClues.ts). The quote is the
// person's own line; that it shows this skill is our reading, so the person is asked to confirm it.
// ============================================================

import { SKILL_CLUES } from '../../../config/skillClues';
import type { DirectMention } from './levels';

interface Compiled { strong: RegExp | null; clues: RegExp; not: RegExp | null }
const COMPILED = new Map<string, Compiled | null>();
const starts = (list: string, flags = 'i') => new RegExp(`(?<![a-z0-9])(?:${list})`, flags);

function compiled(id: string): Compiled | null {
  if (!COMPILED.has(id)) {
    const c = SKILL_CLUES[id];
    COMPILED.set(id, c ? { strong: c.strong ? new RegExp(`(?<![a-z0-9])(?:${c.strong})(?![a-z])`, 'i') : null, clues: starts(c.clues, 'gi'), not: c.not ? starts(c.not) : null } : null);
  }
  return COMPILED.get(id)!;
}

const MIN_WORDS = 6;
/** A word that belongs to one skill alone counts as two clues. */
const STRONG_CLUE = 2;
/** The resume lists the skill, and the line looks like it: two clues. It never names the skill at all: three. */
export const CLUES_WHEN_LISTED = 2;
export const CLUES_WHEN_UNNAMED = 3;

/** How many different clues of the skill the line holds; a strong one counts as enough. */
export function cluesIn(id: string, line: string): number {
  const c = compiled(id);
  if (!c || line.split(/\s+/).length < MIN_WORDS || c.not?.test(line)) return 0;
  const seen = new Set([...line.matchAll(c.clues)].map((m) => m[0].toLowerCase().replace(/s$/, '')));
  return seen.size + (c.strong?.test(line) ? STRONG_CLUE : 0);
}

export function bestClueLine(ids: readonly string[], lines: readonly DirectMention[], needed: number): DirectMention | null {
  let best: { m: DirectMention; score: number } | null = null;
  for (const m of lines) {
    const n = Math.max(...ids.map((id) => cluesIn(id, m.line)));
    if (n < needed) continue;
    const score = n + (m.section === 'experience' ? 0.5 : 0);
    if (!best || score > best.score) best = { m, score };
  }
  return best?.m ?? null;
}
