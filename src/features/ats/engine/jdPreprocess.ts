// ============================================================
// ATS Resume Roaster — JD text clean-up before requirement extraction
// Generic, layout-only repairs for text copied or extracted from PDFs and job boards:
//  0. give each part of a one-paragraph post its own line ("Required: Java. Preferred: Docker.")
//  1. drop page furniture repeated on every page (running headers/footers, "Page 2 of 3")
//  1b. drop the job board's own form: pay, industry codes, "Current CTC:" (jobBoardForm.ts)
//  1c. drop what the company says about itself, the recruiter's sign-off and the resume's file type (postChatter.ts)
//  2. drop LinkedIn recruiter tags ("#LI-Hybrid", "LI-DR2")
//  3. re-join sentences that the PDF wrapped onto the next line, so a sentence's
//     negation ("... are handled by other teams") stays with the skills it negates.
// Never rewrites words; only removes layout lines or joins line breaks with a space.
// ============================================================

import { classifyJdHeader } from './jdSpecification';
import { withoutJobBoardForm } from './jobBoardForm';
import { cutPost } from '../facts/post';
import { withoutChatter } from './postChatter';

const BULLET_START = /^(?:[-*•▪●◦‣·]|\d+[.)])\s+/;
const LINKEDIN_TAG_LINE = /^(?:#?LI-[A-Za-z0-9]+[\s,]*)+$/i;
const PAGE_NUMBER_LINE = /^(?:page\s+)?\d+\s*(?:of|\/)\s*\d+$|^page\s+\d+$/i;
/** Words that cannot end a finished sentence: the line must continue on the next one. */
const DANGLING_END = /(?:,|\b(?:and|or|of|to|the|a|an|with|for|in|on|as|by|from|using|such\s+as|including|e\.g\.|via|at|into|than|that|which|who|are|is|be|were|was))$/i;

/** A label that opens a new part of the post, in the middle of a line: "... SQL. Preferred: Docker, AWS." */
const INLINE_LABEL =
  /(?<=[.;!?)])[ \t]+(?=(?:(?:required|mandatory|must[\s-]*have|preferred|desired|desirable|good[\s-]*to[\s-]*have|nice[\s-]*to[\s-]*have|added\s+advantages?|bonus|optional|key|minimum|technical)(?:\s+(?:skills?|qualifications?|requirements?|experience))?|requirements?|responsibilities|qualifications?|eligibility|skills\s+(?:required|needed)|what\s+you(?:['’]ll|\s+will)\s+do|roles?\s+and\s+responsibilities)\s*:\s*\S)/gi;

function isHeadingLike(line: string): boolean {
  const words = line.replace(/:$/, '').split(/\s+/);
  if (/:$/.test(line)) return true;
  if (words.length > 8 || /[.!?;,]$/.test(line)) return false;
  const capitalised = words.filter((w) => /^[A-Z&(]/.test(w)).length;
  return capitalised >= Math.ceil(words.length / 2);
}

export function preprocessJdText(jdText: string): string {
  const raw = withoutChatter(withoutJobBoardForm(cutPost(jdText).work)).replace(INLINE_LABEL, '\n').split('\n');
  const trimmed = raw.map((l) => l.trim());

  // 1. Repeated non-bullet lines (≥ 12 chars, seen 2+ times, page number ignored) are page
  //    headers/footers. A real section heading that repeats ("Responsibilities") is kept.
  const pageKey = (l: string) => l.replace(/\s*(?:page\s*)?\d+(?:\s*(?:of|\/)\s*\d+)?\s*$/i, '').replace(/\s+/g, ' ').trim();
  const counts = new Map<string, number>();
  for (const l of trimmed) {
    const k = pageKey(l);
    if (k.length >= 12 && !BULLET_START.test(l)) counts.set(k, (counts.get(k) || 0) + 1);
  }
  const kept: string[] = [];
  for (const l of trimmed) {
    if (!l) { kept.push(''); continue; }
    if ((counts.get(pageKey(l)) || 0) >= 2 && !classifyJdHeader(l)) continue;
    if (LINKEDIN_TAG_LINE.test(l) || PAGE_NUMBER_LINE.test(l)) continue;
    kept.push(l);
  }

  // 2. Re-join wrapped lines: the next line continues this one when it starts in lower case, or
  //    when this line ends mid-phrase ("... Defender for Endpoint or" + "CrowdStrike.").
  // Some posts are typed or exported entirely in lower case, one item per line: there a small first letter
  // says nothing about wrapping.
  const starts = kept.filter((l) => /^[A-Za-z]/.test(l));
  const allLower = starts.length >= 6 && starts.filter((l) => /^[a-z]/.test(l)).length / starts.length > 0.6;
  const out: string[] = [];
  for (const l of kept) {
    const prev = out.length > 0 ? out[out.length - 1] : '';
    const continues =
      !!prev && !!l &&
      !BULLET_START.test(l) &&
      !/[.!?:]$/.test(prev) &&
      !isHeadingLike(prev) &&
      ((!allLower && /^[a-z(]/.test(l)) || DANGLING_END.test(prev));
    if (continues && !isHeadingLike(l)) out[out.length - 1] = `${prev} ${l}`;
    else out.push(l);
  }
  return out.join('\n').replace(/\n{3,}/g, '\n\n');
}
