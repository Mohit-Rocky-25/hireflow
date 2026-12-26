// ============================================================
// ATS Resume Roaster V6 — the first look (owner request, 24 Dec 2026).
// A recruiter's first pass reads job titles and the first one or two bullets under each. This finds, for each job
// and project, the line read first, whether a clearer line sits lower down, and whether the entry has too many
// lines. Shown, never scored: the Fit score and the Resume quality score do not change.
// ============================================================

import { headingsOf, readBullet, workBullets } from './bulletProof';
import type { ReadLine } from './lineContext';

export const FIRST_LOOK_TITLE = 'What a recruiter reads first';
export const FIRST_LOOK_NOTE = 'A first pass reads job titles and the first one or two lines under each. Put your clearest line first.';

/** Past this many lines under one entry, the last ones are rarely read. */
export const MANY_LINES = 6;
/** A clearer line at this position or lower is worth moving up. */
const BURIED_FROM = 2;

export interface FirstLookEntry {
  /** The job or project title, as the resume writes it. */
  title: string;
  /** The line a recruiter reads first. */
  first: string;
  firstClear: boolean;
  /** A clearer line further down that should open the entry instead. */
  moveUp?: string;
  lines: number;
  tooMany: boolean;
}

const CONTACT = /@|\bhttps?:|linkedin|github\.com|\+?\d[\d\s-]{8,}\d/i;
const MAX_TITLE = 110;
/** "Aug 2024 - Present", "Page 2": a date or a page, not a title. */
const ONLY_DATES = (l: string) => /^page\s+\d+$/i.test(l) || l.replace(/\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\b|\b(?:present|now|current|till|to|from|onwards)\b|[\d\s\-–—/.,()]+/gi, '').length < 3;
/** The heading line nearest the work that reads like a job or project title: not contact details, a sentence or a list. */
function titleOf(heading: string): string {
  const lines = heading.split('\n').map((l) => l.trim()).filter((l) => l.length > 2 && l.length <= MAX_TITLE && !CONTACT.test(l) && !ONLY_DATES(l) && !/[.!?]$/.test(l) && !(l === l.toUpperCase() && /,/.test(l)));
  return lines[lines.length - 1] ?? '';
}

export function firstLook(resumeLines: readonly ReadLine[]): FirstLookEntry[] {
  const work = workBullets(resumeLines).filter((l) => l.section !== 'certifications' && (l.section === 'experience' || l.section === 'projects' || l.kind === 'work' || l.kind === 'project'));
  if (!work.length) return [];
  const headings = headingsOf(resumeLines);
  const groups = new Map<string, string[]>();
  for (const l of work) {
    const title = titleOf(headings.get(l.line) ?? '');
    if (!title) continue;
    const g = groups.get(title) ?? [];
    if (!g.includes(l.line)) g.push(l.line);
    groups.set(title, g);
  }
  const out: FirstLookEntry[] = [];
  for (const [title, lines] of groups) {
    const proofs = lines.map((l) => readBullet(l));
    const firstClear = proofs[0].clear;
    // The clearest line below the first two, if the first one is not clear itself.
    let best = -1;
    proofs.forEach((p, i) => {
      if (i >= BURIED_FROM && p.clear && (best < 0 || p.shown.length > proofs[best].shown.length)) best = i;
    });
    out.push({
      title,
      first: lines[0],
      firstClear,
      ...(!firstClear && best >= 0 ? { moveUp: lines[best] } : {}),
      lines: lines.length,
      tooMany: lines.length > MANY_LINES,
    });
  }
  return out;
}

/** Only the entries where the person can do something. */
export const firstLookFixes = (entries: readonly FirstLookEntry[]): FirstLookEntry[] => entries.filter((e) => e.moveUp || e.tooMany);
