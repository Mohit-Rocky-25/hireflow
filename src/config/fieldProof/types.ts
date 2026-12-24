// The question that helps most, by kind of work (owner decision, 24 Dec 2026). A line is never told to "add a
// percentage": each kind of work has its own proof. `lead` joins the person's own answer to their own line; `hint` is
// only shown as an example in the empty box, never written into the resume.
//
// How a kind of work is recognised (`src/features/ats/v6/fieldOfLine.ts`):
//   titles  job titles and degrees that name it
//   strong  words that belong to this work and to no other
//   weak    words other work uses too ("model", "class", "report"). Alone they never decide anything.
// Words are matched whole, with a plural "s" allowed, so "engineer" is not "engine". `\w*` allows other endings.

import { cue, type Cue } from './cue';

export type AskPart = 'how' | 'scope' | 'check' | 'outcome';
export interface FieldAsk { ask: string; lead: string; hint: string }
/** `did` is an example answer to "what did you do yourself?". */
export interface FieldProof {
  id: string;
  sector: string;
  /** The sector's own question, used when the job is known but the line does not say which part of it. */
  general: boolean;
  titles: Cue | null;
  strong: Cue | null;
  weak: Cue | null;
  did: string;
  parts: Record<AskPart, FieldAsk>;
}

/** Each part is written "question|lead|example answer". */
type Parts = [how: string, scope: string, check: string, outcome: string];

const part = (text: string): FieldAsk => {
  const [ask, lead, hint] = text.split('|');
  return { ask, lead, hint };
};
const make = (id: string, sector: string, isGeneral: boolean, titles: string, strong: string, weak: string, did: string, p: Parts): FieldProof => ({
  id,
  sector,
  general: isGeneral,
  titles: cue(titles),
  strong: cue(strong),
  weak: cue(weak),
  did,
  parts: { how: part(p[0]), scope: part(p[1]), check: part(p[2]), outcome: part(p[3]) },
});

export const kind = (id: string, sector: string, titles: string, strong: string, weak: string, did: string, ...p: Parts): FieldProof => make(id, sector, false, titles, strong, weak, did, p);
export const general = (sector: string, titles: string, did: string, ...p: Parts): FieldProof => make(sector, sector, true, titles, '', '', did, p);
