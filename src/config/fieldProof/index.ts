// Every kind of work HireFlow has a question for, and the one it falls back to.
import { BUILDING } from './building';
import { BUSINESS } from './business';
import { MACHINES } from './machines';
import { PEOPLE } from './people';
import { PROCESS } from './process';
import { SOFTWARE } from './software';
import { general, type FieldProof } from './types';

export type { AskPart, FieldAsk, FieldProof } from './types';

export const FIELD_PROOF: readonly FieldProof[] = [...BUILDING, ...MACHINES, ...PROCESS, ...SOFTWARE, ...BUSINESS, ...PEOPLE];

/** For work no kind describes, or that could be more than one. True of every job, so it can never be the wrong one. */
export const ANY_FIELD: FieldProof = general('any', '',
  'what you did, starting with a verb',
  'What did you do it with?|using|the tool, method or system, by name',
  'How much, how many, or for whom?|for|the place, people or amount',
  'How did you check it was right?|checked with|a known value, a drawing or a senior',
  'What was different after your work?|after which|what changed for the people using it');

/** The same questions for a computer science post, with examples from that work. */
export const ANY_SOFTWARE: FieldProof = general('any', '',
  'what you did, starting with a verb',
  'What did you do it with?|using|the language, library or tool, by name',
  'What was it for, and who used it?|for|the place, people or amount',
  'How did you check it was right?|checked with|a test, a review or a friend trying it',
  'What was different after your work?|after which|what changed for the people using it');
