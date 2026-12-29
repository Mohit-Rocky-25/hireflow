// ============================================================
// The AI's half of the fact sheet (features/ats/facts). It comes back with the same reading, so it costs no extra call.
// The model only points at lines. Whether the line is really there, what its dates add up to, which degree is higher and
// every score are worked out by our own code.
// ============================================================

import { quoteAppearsIn } from './quotes.js';

export type AiJobKind = 'job' | 'internship' | 'training' | 'freelance';
export interface AiJob { title: string; company: string; kind: AiJobKind; quote: string; dateQuote: string | null }
export interface AiDegree { name: string; quote: string }
export interface AiFacts {
  jobs: AiJob[];
  degrees: AiDegree[];
  /** Lines of the post about the company, its clients or the job board: nothing in them is asked of the candidate. */
  notAsked: string[];
}

const text = { type: 'string' } as const;
const list = (properties: Record<string, unknown>, required: string[]) => ({ type: 'array', items: { type: 'object', properties, required } });
export const AI_FACTS_SCHEMA = {
  type: 'object',
  properties: {
    jobs: list({ title: text, company: text, kind: { type: 'string', enum: ['job', 'internship', 'training', 'freelance'] }, quote: text, dateQuote: { type: 'string', nullable: true } }, ['title', 'company', 'kind', 'quote']),
    degrees: list({ name: text, quote: text }, ['name', 'quote']),
    notAsked: { type: 'array', items: text },
  },
  required: ['jobs', 'degrees', 'notAsked'],
} as const;

export const AI_FACTS_TASK = [
  '4. facts: three lists that only point at lines.',
  '   jobs = every place the candidate worked, one item per employer and role, never one per project. quote = the line that',
  '   names the job; dateQuote = the exact words that give its period ("August 2017 to till date"), wherever they stand, or',
  '   null when none are written. Events, prizes, courses and college projects are not jobs.',
  '   degrees = every degree or diploma the candidate holds or is studying for, with the line that says it.',
  '   notAsked = lines of JOB_DESCRIPTION about the company, its partners or clients, the job board or how to apply.',
].join('\n');

const LIMITS = { jobs: 15, degrees: 6, notAsked: 20 } as const;
const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const arr = (v: unknown, max: number): Array<Record<string, unknown>> => (Array.isArray(v) ? v.slice(0, max).filter((x) => x && typeof x === 'object') : []);

/** Keeps only facts whose words stand in the text they were read from. */
export function verifyFacts(raw: unknown, resume: string, post: string): { facts: AiFacts; dropped: number } | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const o = raw as Record<string, unknown>;
  let dropped = 0;
  const kept = <T>(ok: boolean, value: T): T[] => { if (!ok) dropped += 1; return ok ? [value] : []; };
  const jobs = arr(o.jobs, LIMITS.jobs).flatMap((j) => {
    const quote = str(j.quote, 300);
    const dates = str(j.dateQuote, 120);
    const kind = (['job', 'internship', 'training', 'freelance'] as const).find((k) => k === j.kind) ?? 'job';
    return kept(quoteAppearsIn(quote, resume), { title: str(j.title, 100), company: str(j.company, 100), kind, quote, dateQuote: dates && quoteAppearsIn(dates, resume) ? dates : null });
  });
  const degrees = arr(o.degrees, LIMITS.degrees).flatMap((d) => {
    const quote = str(d.quote, 300);
    return kept(quoteAppearsIn(quote, resume), { name: str(d.name, 100), quote });
  });
  const notAsked = (Array.isArray(o.notAsked) ? o.notAsked.slice(0, LIMITS.notAsked) : []).flatMap((l) => {
    const line = str(l, 600);
    return kept(quoteAppearsIn(line, post), line);
  });
  return { facts: { jobs, degrees, notAsked }, dropped };
}
