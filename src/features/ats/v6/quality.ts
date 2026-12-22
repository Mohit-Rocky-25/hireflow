// ============================================================
// ATS Resume Roaster V6 — Resume quality score.
// The average of the applicable checks, each scored 0 to 1 and weighted equally. Pass/fail checks
// score 0 or 1; ratio checks score the ratio itself. Descriptive: not calibrated against hiring.
// ============================================================

import type { BulletAnalysis, ContactInfo } from '../engine/types';
import { V6_LENGTH_WORDS } from './params';
import { startsWithActionVerb } from '../engine/learningPath';
import type { QualityCheck, RequirementRow, ScoreWithRange } from './types';

export interface QualityInput {
  contactInfo: ContactInfo;
  missingStandardSections: string[];
  bullets: BulletAnalysis[];
  wordCount: number;
  parseQuality: 'High' | 'Medium' | 'Poor';
  isFresher: boolean;
  /** Share of bullets with a credited measured result (V5 metric extractor, negation-aware). */
  measuredRatio: number;
  rows: RequirementRow[];
  /** Full resume text, for blocks that are not skills (Career Objective, Declaration). */
  resumeText?: string;
}

const pick = (xs: string[], n = 2) => xs.slice(0, n).map((x) => (x.length > 140 ? `${x.slice(0, 137)}...` : x));

const OBJECTIVE_HEADING = /^\s*(?:career\s+objective|objective|career\s+goal)\s*:?\s*$/i;
const DECLARATION = /^\s*declaration\s*:?\s*$|\bi\s+hereby\s+declare\b|\btrue\s+(?:and\s+correct\s+)?to\s+the\s+best\s+of\s+my\s+knowledge\b/i;

/** Career Objective and Declaration blocks a fresher resume can cut to make room for evidence. */
export function boilerplateBlocks(resumeText: string): Array<{ name: 'Career Objective' | 'Declaration'; line: string }> {
  const out: Array<{ name: 'Career Objective' | 'Declaration'; line: string }> = [];
  for (const raw of resumeText.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    if (OBJECTIVE_HEADING.test(line) && !out.some((b) => b.name === 'Career Objective')) out.push({ name: 'Career Objective', line });
    else if (DECLARATION.test(line) && !out.some((b) => b.name === 'Declaration')) out.push({ name: 'Declaration', line });
  }
  return out;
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
    score: q.missingStandardSections.length === 0 ? 1 : 0,
    detail:
      q.missingStandardSections.length === 0
        ? 'Every section a screener expects was found.'
        : `Not found: ${q.missingStandardSections.join(', ')}.`,
    examples: [],
  });
  checks.push({
    id: 'extractable',
    label: 'Readable bullet points',
    kind: 'pass_fail',
    score: q.bullets.length > 0 ? 1 : 0,
    detail: q.bullets.length > 0 ? `${q.bullets.length} bullets read.` : 'No bullet points could be read.',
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
    label: lengthOk
      ? 'Length suits your experience'
      : q.wordCount < V6_LENGTH_WORDS.min
        ? 'Resume is shorter than suggested'
        : 'Resume is longer than suggested',
    kind: 'pass_fail',
    score: lengthOk ? 1 : 0,
    detail: `${q.wordCount} words; ${V6_LENGTH_WORDS.min} to ${max} suits ${q.isFresher ? 'a fresher (one page)' : 'your experience (two pages)'}.`,
    examples: [],
  });

  if (q.bullets.length > 0) {
    // Any opening verb counts (Built, Reworked, Designed...), not only the short strong-verb list.
    const weak = q.bullets.filter((b) => !b.hasStrongVerb && !startsWithActionVerb(b.rawText));
    checks.push({
      id: 'action_verbs',
      label: 'Bullets that start with an action verb',
      kind: 'ratio',
      score: 1 - weak.length / q.bullets.length,
      detail: `${q.bullets.length - weak.length} of ${q.bullets.length} bullets.`,
      examples: pick(weak.map((b) => b.rawText)),
    });
    const ratio = Math.max(0, Math.min(1, q.measuredRatio));
    const noMetric = q.bullets.filter((b) => !b.hasMetric);
    checks.push({
      id: 'measured_results',
      label: 'Bullets with a measured result',
      kind: 'ratio',
      score: ratio,
      detail: `${Math.round(ratio * q.bullets.length)} of ${q.bullets.length} bullets.`,
      examples: pick(noMetric.map((b) => b.rawText)),
    });
  }

  const shown = q.rows.filter((r) => r.level !== 'missing' && r.level !== 'contradicted');
  if (shown.length > 0) {
    const listedOnly = shown.filter((r) => r.level === 'listed');
    checks.push({
      id: 'skills_used',
      label: 'Skills for this job that appear in a bullet',
      kind: 'ratio',
      score: 1 - listedOnly.length / shown.length,
      detail: `${shown.length - listedOnly.length} of ${shown.length} are used in a work or project bullet.`,
      examples: listedOnly.map((r) => r.label).slice(0, 8),
    });
  }
  const blocks = boilerplateBlocks(q.resumeText ?? '');
  checks.push({
    id: 'boilerplate',
    label: 'No objective or declaration block',
    kind: 'pass_fail',
    score: blocks.length === 0 ? 1 : 0,
    detail:
      blocks.length === 0
        ? 'No Career Objective or Declaration block.'
        : `Cut the ${blocks.map((b) => b.name).join(' and ')} ${blocks.length > 1 ? 'blocks' : 'block'} first; use the space for one more project bullet with a result.`,
    examples: blocks.map((b) => b.line),
  });
  return checks;
}

export function qualityScore(checks: QualityCheck[]): ScoreWithRange {
  const value = checks.length === 0 ? 0 : Math.round((100 * checks.reduce((s, c) => s + c.score, 0)) / checks.length);
  return { value, low: value, high: value };
}
