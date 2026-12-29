// ============================================================
// Joins what the AI pointed at with what the rules read. Rules that read a line clearly stand; the AI fills what they
// missed, and its facts are "likely" until a rule agrees. Dates are always worked out here, from the quoted words.
// ============================================================

import type { AiFacts } from '../../../lib/ai/factContract';
import type { ExperienceType } from '../../../config/experienceRules';
import type { ExperienceEntry } from '../v6/experience';
import { readSpan } from '../v6/experienceDates';
import { familiesIn, LEVEL_RANK } from './degrees';
import type { DegreeFact } from './types';

const TYPE: Record<AiFacts['jobs'][number]['kind'], ExperienceType> = { job: 'job', freelance: 'job', internship: 'internship', training: 'industrial_training' };
const key = (t: string) => t.toLowerCase().replace(/\b(?:pvt|private|ltd|limited|inc|llp|technologies|solutions)\b/g, '').replace(/[^a-z0-9]+/g, '');
const MIN_NAME = 3;

/** Gives undated jobs the dates the AI found for them, and adds jobs no rule read. */
export function jobsWithAi(entries: ExperienceEntry[], ai: AiFacts | undefined, asOf: Date): ExperienceEntry[] {
  if (!ai) return entries;
  const out = entries.map((e) => ({ ...e }));
  for (const job of ai.jobs) {
    const span = job.dateQuote ? readSpan(job.dateQuote, asOf) : null;
    const names = [key(job.company), key(job.quote)].filter((n) => n.length >= MIN_NAME);
    const same = out.filter((e) => names.some((n) => key(e.text).includes(n)));
    if (same.length === 0) {
      if (span) out.push({ type: TYPE[job.kind], title: [job.title, job.company].filter(Boolean).join(' - ') || job.quote, span, text: job.quote });
      continue;
    }
    if (!span || same.some((e) => e.span)) continue;
    same[0].span = span;
    for (const e of same.slice(1)) e.sameJob = true;
  }
  return out;
}

export function degreesWithAi(degrees: readonly DegreeFact[], ai: AiFacts | undefined): DegreeFact[] {
  if (!ai) return [...degrees];
  const out = [...degrees];
  for (const d of ai.degrees) {
    // The kind and level come from the words of the resume, never from the model's name for them.
    for (const f of familiesIn(d.quote)) if (!out.some((x) => x.family === f.family)) out.push({ ...f, quote: d.quote, sure: 'likely', by: 'ai' });
  }
  return out.sort((a, b) => LEVEL_RANK[b.level] - LEVEL_RANK[a.level]);
}
