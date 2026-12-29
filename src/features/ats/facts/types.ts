// ============================================================
// The fact sheet: what the resume and the job post say, read once and used by every part of the report.
// Each fact keeps the exact line it came from, so nothing in the report rests on a line that is not there.
//   clear   the line says it outright: stated plainly
//   likely  the line points to it: worded as "looks like"
// A fact with no line is no fact.
// ============================================================

import type { ExperienceType } from '../../../config/experienceRules';
import type { Span } from '../v6/experienceDates';

export type Sureness = 'clear' | 'likely';
export type ReadBy = 'rules' | 'ai';

export interface Fact {
  quote: string;
  sure: Sureness;
  by: ReadBy;
}

export type DegreeLevel = 'diploma' | 'bachelor' | 'master' | 'phd';

export interface DegreeFact extends Fact {
  level: DegreeLevel;
  /** "B.Tech/B.E.", "BCA", "MCA": the kind of degree, when the line names it. */
  family: string | null;
}

export interface JobFact extends Fact {
  type: ExperienceType;
  title: string;
  span: Span | null;
  /** Everything written under it. */
  text: string;
}

export interface DegreeAsk extends Fact {
  /** Any degree of this level will do. */
  any: DegreeLevel | null;
  /** The degrees the post names. */
  families: Array<{ family: string; level: DegreeLevel }>;
  preferred: boolean;
}

export interface PostFacts {
  /** The words about the job itself. */
  work: string;
  /** About the company, the job board or how to apply. Never a requirement. */
  aside: string;
  degree: DegreeAsk | null;
}

export interface ResumeFacts {
  jobs: JobFact[];
  degrees: DegreeFact[];
}

export interface FactSheet {
  post: PostFacts;
  resume: ResumeFacts;
}
