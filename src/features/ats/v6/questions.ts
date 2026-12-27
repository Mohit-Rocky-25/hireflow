// ============================================================
// ATS Resume Roaster V6 — one plain Yes / No question instead of an "unsure" label (owner decision, 24 Dec 2026).
// Sometimes a line shows a skill without naming it. HireFlow counts it the way it reads, asks the person, and
// their answer settles it: Yes confirms the row, No takes the credit away. Nothing is ever marked "unsure".
// ============================================================

import { clip } from '../../../lib/clip';
import { fixFor } from './requirements';
import type { EvidenceLevel, RequirementRow, UseQuestion } from './types';

/** Asked at once; the rest wait in the skills table. */
export const MAX_QUESTIONS = 3;

export type UseAnswers = Readonly<Record<string, boolean>>;

const short = (t: string) => clip(t, 160);

/** What the row falls back to when the answer is No. */
export interface Fallback { level: EvidenceLevel; quote: string | null; depth?: number }

export function askAbout(rowId: string, skill: string, line: string, fallback: Fallback): UseQuestion {
  return { key: `${rowId}|${line.toLowerCase().replace(/\s+/g, ' ').slice(0, 80)}`, skill, line: short(line), text: `Did you use ${skill} in this work?`, fallback };
}

/** Applies the answers given so far. Rows with no answer keep the likely reading and their question. */
export function settleAnswers(rows: RequirementRow[], answers: UseAnswers = {}): RequirementRow[] {
  return rows.map((r) => {
    const q = r.ask;
    if (!q || !(q.key in answers)) return r;
    const { ask: _asked, ...rest } = r;
    if (answers[q.key]) return { ...rest, unsure: false, confirmed: true };
    const { projectDepth: _depth, otherWords: _other, ...low } = rest;
    return {
      ...low,
      level: q.fallback.level,
      resumeQuote: q.fallback.quote,
      ...(q.fallback.depth !== undefined ? { projectDepth: q.fallback.depth } : {}),
      source: 'rules',
      unsure: false,
      advice: [],
      fix: fixFor(q.fallback.level, r.tag, r.label),
    };
  });
}

const TAG_RANK = { required: 0, preferred: 1, duties: 2 } as const;
/** Open questions, the ones that move the score most first. */
export function openQuestions(rows: readonly RequirementRow[]): UseQuestion[] {
  return rows
    .filter((r) => r.ask && !r.notScored)
    .sort((a, b) => TAG_RANK[a.tag] - TAG_RANK[b.tag])
    .map((r) => r.ask!);
}
