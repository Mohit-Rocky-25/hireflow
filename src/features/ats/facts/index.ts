// The fact sheet of one scan. Every section of the report reads from here instead of searching the raw text for itself.
import type { ExperienceEntry } from '../v6/experience';
import type { ReadLine } from '../v6/lineContext';
import { resumeDegrees } from './degrees';
import { readPost } from './post';
import { degreesWithAi } from './withAi';
import type { AiFacts } from '../../../lib/ai/factContract';
import type { FactSheet, JobFact } from './types';

export * from './types';
export { compareDegree, degreeAsked, familiesIn, resumeDegrees } from './degrees';
export { cutPost, readPost } from './post';

const EDUCATION = /educat|academ|qualif/i;

export function jobFacts(entries: readonly ExperienceEntry[]): JobFact[] {
  return entries.map((e) => ({ type: e.type, title: e.title, span: e.span, text: e.text, quote: e.title, sure: e.span ? 'clear' : 'likely', by: 'rules' }));
}

export function readFacts(input: { postText: string; resumeLines: readonly ReadLine[]; entries: readonly ExperienceEntry[]; ai?: AiFacts }): FactSheet {
  return {
    post: readPost(input.postText),
    resume: {
      jobs: jobFacts(input.entries),
      degrees: degreesWithAi(resumeDegrees(input.resumeLines.map((l) => ({ line: l.line, education: EDUCATION.test(l.section) || EDUCATION.test(l.heading ?? '') }))), input.ai),
    },
  };
}
