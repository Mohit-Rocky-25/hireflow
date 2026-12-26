// ============================================================
// ATS Resume Roaster V6 — which kind of work one line describes (owner decision, 24 Dec 2026: never a wrong question).
// 1. The line itself must hold a clue. The job it sits under can only decide between clues, never replace them.
// 2. A word other work uses too ("class", "model") counts only when that job is known from the resume.
// 3. Who a thing is for is not the work: "an app for teachers" is software.
// 4. Two kinds that fit equally give the sector's question, or the one that is true of every job.
// ============================================================

import { ANY_FIELD, ANY_SOFTWARE, FIELD_PROOF, type FieldProof } from '../../../config/fieldProof';
import type { Cue } from '../../../config/fieldProof/cue';
import { wordStarts } from '../../../config/wordStarts';
import { HIDES_ACTION } from './joinAnswer';

export interface AroundLine {
  /** The job or project heading the line sits under. */
  heading?: string;
  /** All of the resume: the words it uses. */
  resume?: string;
  /** Its headline, headings and degrees only. A job title inside a bullet ("the driver called") is somebody else's. */
  about?: string;
  /** The first lines of the job post: where the person is going, so it says least. */
  role?: string;
  /** A computer science post: examples come from that work, never from a building site or a village visit. */
  software?: boolean;
}

const STRONG = 3;
const WEAK = 1;
/** How much each place says about the person's own job. */
const TITLE_IN_HEADING = 4;
const TITLE_IN_RESUME = 2;
const TITLE_IN_POST = 2;
const KNOWN = 2;
const CLOSE = 0.75;
/** In a long line one word can be a passing mention ("a cow broke the wire"), so work outside the person's own job needs a second clue. */
const SHORT_LINE = 8;
const TWO_CLUES = STRONG + WEAK;
/** "An insurance company" says where, not what. */
const EMPLOYER = /\b[\w&-]+\s+(?:company|companies|firm|start[\s-]?up|maker|agency|contractor|supplier|consultancy|nursing\s+home)\b|\bnursing\s+home\b/gi;
const MAX_CONTEXT = 4000;
const MAX_ABOUT = 1500;
const MAX_HEADING = 300;

/** What follows is who or what it was made for. */
const FOR_WHOM = /\b(?:for|used\s+by|helps?|helping|to\s+help)\s+(?:(?:the|a|an|our|my|their|his|her|all|local|small|new|old|two|three|\d+)\s+)*(?:[\w-]+\s+){0,2}[\w-]+/gi;
/** Something was programmed or modelled, whatever it is about. */
const MADE_IN_SOFTWARE = /\b(?:apps?|application\s+(?:in|using|with)|web\s?sites?|web\s+(?:app\w*|page|portal)|portal|software|algorithm|classifier|(?:detection|prediction|recommendation|recognition|management|booking|billing|monitoring)\s+(?:system|model|app|website|software|tool)|(?:predict|detect|classif|forecast)\w*\s+(?:\w+\s+){0,4}(?:using|with|model|from\s+(?:images?|photos?|data))|chat\s?bot|dashboard|dataset|neural|deep\s+learning|machine\s+learning|robot|api|github|source\s+code|python\s+script)\b/i;
const SOFTWARE_SECTORS = new Set(['software', 'infrastructure', 'security', 'data', 'electronics', 'automation']);

const byId = new Map(FIELD_PROOF.map((f) => [f.id, f]));
const bySector = new Map<string, FieldProof[]>();
for (const f of FIELD_PROOF) bySector.set(f.sector, [...(bySector.get(f.sector) ?? []), f]);
const generalOf = (sector: string): FieldProof | undefined => {
  const f = byId.get(sector);
  return f?.general ? f : undefined;
};

interface Found { field: FieldProof; word: string; at: number; end: number }
let startsOf = { text: '', starts: new Set<string>() };
const starts = (text: string): ReadonlySet<string> => (startsOf.text === text ? startsOf : (startsOf = { text, starts: wordStarts(text) })).starts;
const finds = (field: FieldProof, cue: Cue | null, text: string): Found[] =>
  cue && text && cue.mayMatch(starts(text)) ? [...text.matchAll(cue.re())].map((m) => ({ field, word: m[0].toLowerCase(), at: m.index!, end: m.index! + m[0].length })) : [];
/** "Vehicle test engineer" is not a "test engineer", and an "API test" is not an "API": the longer name wins. */
const isInside = (x: Found, all: readonly Found[]) => all.some((y) => y.field !== x.field && y.at <= x.at && y.end >= x.end && y.end - y.at > x.end - x.at);
const titlesIn = (text: string): Set<string> => {
  const all = FIELD_PROOF.flatMap((f) => finds(f, f.titles, text));
  return new Set(all.filter((x) => !isInside(x, all)).map((x) => x.field.id));
};
const NO_TITLES: ReadonlySet<string> = new Set();

/** What the line itself says, for every kind of work it touches. */
function lineSays(line: string): { field: FieldProof; own: number }[] {
  const forWhom = [...line.matchAll(FOR_WHOM)].map((m) => ({ at: m.index!, end: m.index! + m[0].length }));
  const inForWhom = (x: Found) => forWhom.some((r) => x.at > r.at && x.at < r.end);
  const programmed = MADE_IN_SOFTWARE.test(line);
  const strong = FIELD_PROOF.flatMap((f) => finds(f, f.strong, line));
  const out: { field: FieldProof; own: number }[] = [];
  for (const field of FIELD_PROOF) {
    if (field.general) continue;
    const mine = strong.filter((s) => s.field === field);
    const about = programmed && !SOFTWARE_SECTORS.has(field.sector) && field.sector !== 'design_media';
    const once = new Map<string, number>();
    for (const s of mine) once.set(s.word, Math.max(once.get(s.word) ?? 0, about || inForWhom(s) || isInside(s, strong) ? WEAK : STRONG));
    for (const w of finds(field, field.weak, line)) {
      if (once.has(w.word) || mine.some((s) => w.at >= s.at && w.at < s.end)) continue;
      once.set(w.word, inForWhom(w) || about ? WEAK / 2 : WEAK);
    }
    const all = [...once.values()];
    // A program about X-rays is a program: what it is about never adds up to doing that work.
    const own = all.filter((v) => v === STRONG).length * STRONG + Math.min(about ? WEAK : STRONG - 0.5, all.filter((v) => v < STRONG).reduce((x, y) => x + y, 0));
    if (own > 0) out.push({ field, own });
  }
  return out;
}

/** Reads the fields of many lines of one resume; what the resume says is worked out once per field. */
export function fieldReader(around: Omit<AroundLine, 'heading'> = {}): (line: string, heading?: string) => FieldProof {
  const read = readerFor(around);
  if (!around.software) return read;
  return (line, heading) => {
    const field = read(line, heading);
    return SOFTWARE_SECTORS.has(field.sector) || field.sector === 'design_media' ? field : ANY_SOFTWARE;
  };
}

function readerFor({ resume = '', about = '', role = '' }: Omit<AroundLine, 'heading'>): (line: string, heading?: string) => FieldProof {
  const text = resume.slice(0, MAX_CONTEXT);
  // Worked out only when a line needs it: most resumes have few weak lines.
  let resumeTitles = NO_TITLES;
  let roleTitles = NO_TITLES;
  let started = false;
  const known = new Map<string, number>();
  const fromResume = (field: FieldProof): number => {
    let n = known.get(field.id);
    if (n === undefined) {
      const words = new Set(finds(field, field.strong, text).map((m) => m.word)).size;
      n = (resumeTitles.has(field.id) ? TITLE_IN_RESUME : 0) + (roleTitles.has(field.id) ? TITLE_IN_POST : 0) + Math.min(2, words * 0.5);
      known.set(field.id, n);
    }
    return n;
  };
  const headings = new Map<string, ReadonlySet<string>>();
  return (raw, heading = '') => {
    // "Responsible for slab casting": the casting is the work, not who it was for.
    const said = lineSays(raw.slice(0, 400).replace(HIDES_ACTION, ' ').replace(EMPLOYER, ' '));
    if (said.length === 0) return ANY_FIELD;
    if (!started) {
      started = true;
      if (about) resumeTitles = titlesIn(about.slice(0, MAX_ABOUT));
      if (role) roleTitles = titlesIn(role.slice(0, MAX_HEADING));
    }
    if (heading && !headings.has(heading)) headings.set(heading, titlesIn(heading.slice(0, MAX_HEADING)));
    const headingTitles = headings.get(heading) ?? NO_TITLES;
    const personOf = (field: FieldProof) =>
      (headingTitles.has(field.id) ? TITLE_IN_HEADING : 0) + Math.min(2, new Set(finds(field, field.strong, heading).map((m) => m.word)).size) + fromResume(field);
    const sectors = new Map<string, number>();
    const sectorOf = (sector: string) => {
      if (!sectors.has(sector)) sectors.set(sector, Math.max(...(bySector.get(sector) ?? []).map(personOf)));
      return sectors.get(sector)!;
    };
    // The job it sits under decides; without one, what the resume says the person is.
    const jobs = new Set((headingTitles.size > 0 ? [...headingTitles] : [...resumeTitles, ...roleTitles]).map((id) => byId.get(id)!.sector));
    const short = raw.trim().split(/\s+/).length <= SHORT_LINE;
    const [top, next] = said
      .map((x) => {
        const person = personOf(x.field);
        const sector = sectorOf(x.field.sector);
        return { ...x, person, sector, total: x.own + Math.min(3, person) + Math.min(3, sector) / 2 };
      })
      .filter((x) => (x.own >= STRONG && (jobs.has(x.field.sector) || short || x.own >= TWO_CLUES)) || (x.own < STRONG && jobs.has(x.field.sector) && (short || x.own >= 2 * WEAK)))
      .sort((a, b) => b.total - a.total);
    if (!top) return ANY_FIELD;
    if (next && top.total - next.total < CLOSE) {
      // Two kinds of work fit equally well: ask what is true of both.
      return (top.field.sector === next.field.sector && generalOf(top.field.sector)) || ANY_FIELD;
    }
    // Only shared words, and the resume shows the sector but not this part of it.
    if (top.own < STRONG && top.person < KNOWN) return generalOf(top.field.sector) ?? ANY_FIELD;
    return top.field;
  };
}

/** One line on its own. */
export const fieldOfLine = (line: string, around: AroundLine = {}): FieldProof => fieldReader(around)(line, around.heading);
