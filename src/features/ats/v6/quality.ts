// ============================================================
// ATS Resume Roaster V6 — Resume quality score.
// The weighted average of the applicable checks, each scored 0 to 1 (weights: V6_QUALITY_WEIGHTS). What the lines
// say weighs most, the format less, and no check asks for a number. Descriptive: not calibrated against hiring.
// ============================================================

import type { BulletAnalysis, ContactInfo } from '../engine/types';
import { readBullet, showsOutcome } from './bulletProof';
import { ENOUGH_RESULTS, V6_LENGTH_WORDS, V6_QUALITY_WEIGHTS } from './params';
import { readSubstance, type SubstancePart } from './substance';
import type { QualityCheck, RequirementRow, ScoreWithRange } from './types';
import { RESUME_SLIPS } from '../../../config/resumeSpelling';
import { clip } from '../../../lib/clip';

export interface QualityInput {
  contactInfo: ContactInfo;
  missingStandardSections: string[];
  bullets: BulletAnalysis[];
  wordCount: number;
  parseQuality: 'High' | 'Medium' | 'Poor';
  isFresher: boolean;
  /** Lines of work and projects, wherever they stand on the page; the parsed bullets when absent. */
  workLines?: string[];
  /** Each project with all its lines, for how much real work it shows. */
  projects?: string[];
  rows: RequirementRow[];
  /** Full resume text, for blocks that are not skills (Career Objective, Declaration). */
  resumeText?: string;
}

const MIN_PROJECT_WORDS = 6;
const MAX_PROJECTS = 12;
const MAX_PROJECT_CHARS = 4000;
/** Substance level of a real problem solved and checked. */
const FULL_PROJECT_LEVEL = 3;
/** What a project is worth by how many of the five parts its lines show together (bulletProof.ts). */
const PARTS_WORTH = [0, 0.15, 0.4, 0.7, 0.85, 1];
const REAL_PROJECT = 0.7;
const ASK: Record<SubstancePart, string> = {
  checking: 'the resume does not show how it was checked. Say what you compared it with, or how many times you tested it.',
  result: 'the resume does not show what came out. Give the before and after, or what works and what does not.',
  purpose: 'the resume does not say why it was made. Name the problem and who had it.',
  own_work: 'the resume does not say which part was yours.',
  depth: 'the resume does not show a decision you took. Say what went wrong and what you changed.',
};

const pick = (xs: string[], n = 2) => xs.slice(0, n).map((x) => clip(x, 140));

const OBJECTIVE_HEADING = /^\s*(?:career\s+objective|objective|career\s+goal)\s*:?\s*$/i;
const DECLARATION = /^\s*declaration\s*:?\s*$|\bi\s+hereby\s+declare\b|\btrue\s+(?:and\s+correct\s+)?to\s+the\s+best\s+of\s+my\s+knowledge\b/i;

/** The one thing an objective may hold that a screener looks for and no other line says. */
const SAYS_A_TERM = /\b(?:open|willing|ready|available|able)\s+(?:to|for)\s+(?:(?!\blearn)[\w,/&-]+\s+){0,5}?(?:shifts?|relocat\w+|travel|nights?|join\w*|on[\s-]?call|weekends?)(?:\s+(?:and\s+\w+\s+)?shifts?)?\b|\b(?:immediate\s+joiner|notice\s+period[^.;]{0,24})/i;
const OBJECTIVE_LINES = 4;

/** Career Objective and Declaration blocks a fresher resume can cut to make room for evidence. */
export function boilerplateBlocks(resumeText: string): Array<{ name: 'Career Objective' | 'Declaration'; line: string; keep?: string }> {
  const out: Array<{ name: 'Career Objective' | 'Declaration'; line: string; keep?: string }> = [];
  const all = resumeText.split(/\r?\n/);
  for (const [i, raw] of all.entries()) {
    const line = raw.trim();
    if (!line) continue;
    if (OBJECTIVE_HEADING.test(line) && !out.some((b) => b.name === 'Career Objective')) {
      const keep = SAYS_A_TERM.exec(all.slice(i + 1, i + 1 + OBJECTIVE_LINES).join(' '))?.[0].replace(/\s+/g, ' ').trim();
      out.push({ name: 'Career Objective', line, ...(keep ? { keep } : {}) });
    }
    else if (DECLARATION.test(line) && !out.some((b) => b.name === 'Declaration')) out.push({ name: 'Declaration', line });
  }
  return out;
}

/** Ranked after a failed check and before a nearly clear one in "Fix first"; its weight in the score is zero. */
const SLIP_SCORE = 0.5;
const MAX_SLIPS = 5;
/** Common words written wrongly, each once, as the resume writes them. */
export function spellingSlips(resumeText: string): Array<{ wrote: string; right: string }> {
  const found = new Map<string, string>();
  // Part of a link, an address or a code name is left alone.
  for (const m of resumeText.matchAll(/(?<![\w@./-])[A-Za-z]{3,}(?![\w@/]|\.\w)/g)) {
    const right = RESUME_SLIPS.get(m[0].toLowerCase());
    if (right && !found.has(m[0].toLowerCase())) found.set(m[0].toLowerCase(), right);
  }
  return [...found].map(([wrote, right]) => ({ wrote, right }));
}

export function qualityChecks(q: QualityInput): QualityCheck[] {
  const checks: QualityCheck[] = [];
  const hasContact = Boolean(q.contactInfo.email || q.contactInfo.phone || q.contactInfo.linkedin);
  checks.push({
    id: 'contact',
    label: 'Contact details',
    kind: 'pass_fail',
    score: hasContact ? 1 : 0,
    detail: hasContact ? 'Email, phone or LinkedIn found.' : 'No email, phone or LinkedIn found.',
    examples: [],
  });
  checks.push({
    id: 'sections',
    label: 'Standard section headings',
    kind: 'pass_fail',
    score: q.missingStandardSections.length === 0 ? 1 : Math.max(0, 1 - q.missingStandardSections.length * 0.34),
    detail:
      q.missingStandardSections.length === 0
        ? 'Every section a screener expects was found.'
        : `Not found: ${q.missingStandardSections.join(', ')}.`,
    examples: [],
  });
  const readable = Math.max(q.bullets.length, q.workLines?.length ?? 0);
  checks.push({
    id: 'extractable',
    label: 'Readable bullet points',
    kind: 'pass_fail',
    score: readable > 0 ? 1 : 0,
    detail: readable > 0 ? `${readable} lines of work read.` : 'No lines about work or projects could be read.',
    examples: [],
  });
  checks.push({
    id: 'layout',
    label: 'Parse-safe layout',
    kind: 'pass_fail',
    score: q.parseQuality === 'Poor' ? 0 : 1,
    detail: q.parseQuality === 'Poor' ? 'The layout made the text hard to read in order.' : `Parse quality: ${q.parseQuality}.`,
    examples: [],
  });
  const max = q.isFresher ? V6_LENGTH_WORDS.fresherMax : V6_LENGTH_WORDS.experiencedMax;
  const lengthOk = q.wordCount >= V6_LENGTH_WORDS.min && q.wordCount <= max;
  checks.push({
    id: 'length',
    label: 'Length suits your experience',
    kind: 'pass_fail',
    score: lengthOk ? 1 : q.wordCount >= V6_LENGTH_WORDS.min * 0.6 && q.wordCount <= max * 1.3 ? 0.5 : 0,
    detail: `${q.wordCount} words${lengthOk ? '' : q.wordCount < V6_LENGTH_WORDS.min ? ', too short' : ', too long'}; ${V6_LENGTH_WORDS.min} to ${max} suits ${q.isFresher ? 'a fresher (one page)' : 'your experience (two pages)'}.`,
    examples: [],
  });

  const lines = (q.workLines ?? q.bullets.map((b) => b.rawText)).map((text) => ({ text, ...readBullet(text) }));
  if (lines.length > 0) {
    const weak = lines.filter((l) => !l.shown.includes('did'));
    checks.push({
      id: 'action_verbs',
      label: 'Lines that say what you did',
      kind: 'ratio',
      score: 1 - weak.length / lines.length,
      detail: `${lines.length - weak.length} of ${lines.length} lines.`,
      examples: pick(weak.map((l) => l.text)),
    });
    const unclear = lines.filter((l) => !l.clear).sort((x, y) => x.score - y.score);
    const bare = lines.filter((l) => l.bareNumber);
    checks.push({
      id: 'clear_bullets',
      label: 'Lines a recruiter can picture',
      kind: 'ratio',
      score: lines.reduce((n, l) => n + l.score, 0) / lines.length,
      detail:
        `${lines.length - unclear.length} of ${lines.length} lines show at least three of: what you did, how, its size or place, a check or standard, and what came of it. No number is needed.` +
        (bare.length > 0 ? ` ${bare.length} ${bare.length === 1 ? 'line gives a number' : 'lines give numbers'} without saying what was measured or how.` : ''),
      examples: pick(unclear.map((l) => l.text)),
    });
    const results = lines.filter((l) => !l.bareNumber && showsOutcome(l)).length;
    const enough = Math.min(ENOUGH_RESULTS, lines.length);
    checks.push({
      id: 'measured_results',
      label: 'Lines that show a result or a check',
      kind: 'ratio',
      score: Math.min(1, results / enough),
      detail: `${results} ${results === 1 ? 'line does' : 'lines do'}; ${enough} ${enough === 1 ? 'is' : 'are'} enough for a whole resume. A result can be a check you did, something handed over, or a number you measured.`,
      examples: results >= enough ? [] : pick(lines.filter((l) => !showsOutcome(l)).map((l) => l.text)),
    });
  }

  const projects = (q.projects ?? []).slice(0, MAX_PROJECTS).map((t) => t.slice(0, MAX_PROJECT_CHARS)).filter((t) => t.split(/\s+/).length >= MIN_PROJECT_WORDS);
  if (projects.length > 0) {
    // A real problem solved and checked is the best project; a small honest one that says what was done, how and
    // what came of it is still a good one.
    const read = projects.map((text) => {
      const deep = readSubstance(text);
      const parts = new Set(text.split('\n').flatMap((l) => readBullet(l).shown)).size;
      return { text, ...deep, worth: deep.claimOnly ? 0 : Math.max(Math.min(1, deep.level / FULL_PROJECT_LEVEL), PARTS_WORTH[parts]) };
    });
    const weakest = [...read].sort((a, b) => a.worth - b.worth || a.level - b.level)[0];
    const real = read.filter((r) => r.worth >= REAL_PROJECT).length;
    checks.push({
      id: 'project_substance',
      label: 'Projects that show real work',
      kind: 'ratio',
      score: read.reduce((s, r) => s + r.worth, 0) / read.length,
      detail:
        `${real} of ${read.length} ${read.length === 1 ? 'project shows' : 'projects show'} real work: what you did, how, and what came of it or how you checked it.` +
        (weakest.worth < REAL_PROJECT && weakest.notShown.length > 0 ? ` Weakest one: ${ASK[weakest.notShown[0]]}` : ''),
      examples: weakest.worth < REAL_PROJECT ? pick([weakest.text.split('\n')[0]]) : [],
    });
  }

  const shown = q.rows.filter((r) => r.level !== 'missing' && r.level !== 'learning' && r.level !== 'contradicted');
  if (shown.length > 0) {
    const listedOnly = shown.filter((r) => r.level === 'listed');
    checks.push({
      id: 'skills_used',
      label: 'Skills for this job that appear in a bullet',
      kind: 'ratio',
      score: 1 - listedOnly.length / shown.length,
      detail: `${shown.length - listedOnly.length} of ${shown.length} are used in a work or project bullet.`,
      examples: [...new Set(listedOnly.map((r) => r.label))].slice(0, 8),
    });
  }
  const blocks = boilerplateBlocks(q.resumeText ?? '');
  const kept = blocks.find((b) => b.keep)?.keep;
  checks.push({
    id: 'boilerplate',
    label: 'No objective or declaration block',
    kind: 'pass_fail',
    score: blocks.length === 0 ? 1 : 0,
    detail:
      blocks.length === 0
        ? 'No Career Objective or Declaration block.'
        : `${kept ? `Move "${kept}" to the line with your contact details, because the job may ask for it. Then cut` : 'Cut'} the ${blocks.map((b) => b.name).join(' and ')} ${blocks.length > 1 ? 'blocks' : 'block'}${kept ? '' : ' first'}; use the space for one more project bullet with a result.`,
    examples: blocks.map((b) => b.line),
  });
  const slips = spellingSlips(q.resumeText ?? '');
  if (slips.length > 0) {
    checks.push({
      id: 'spelling',
      label: 'Spelling',
      kind: 'pass_fail',
      score: SLIP_SCORE,
      detail: `Correct ${slips.slice(0, MAX_SLIPS).map((x) => `"${x.wrote}" to "${x.right}"`).join(', ')}.`,
      examples: [],
    });
  }
  return checks;
}

export function qualityScore(checks: QualityCheck[]): ScoreWithRange {
  const total = checks.reduce((s, c) => s + V6_QUALITY_WEIGHTS[c.id], 0);
  const value = total === 0 ? 0 : Math.round((100 * checks.reduce((s, c) => s + c.score * V6_QUALITY_WEIGHTS[c.id], 0)) / total);
  return { value, low: value, high: value };
}
