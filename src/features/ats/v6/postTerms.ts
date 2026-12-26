// ============================================================
// ATS Resume Roaster V6 — what else the job post states (owner request, 24 Dec 2026).
// Beyond skills and eligibility, posts state terms: notice period, shifts, travel, relocation, a service bond,
// languages. These are read word for word from the post and shown, never scored. The resume is only checked for
// whether it says anything about them, and the advice is to state it if it is true.
// ============================================================

export type PostTermKind = 'notice' | 'shift' | 'travel' | 'relocation' | 'bond' | 'language' | 'licence';

export interface PostTerm {
  kind: PostTermKind;
  /** The post's own words. */
  jdQuote: string;
  /** The resume's own words, when it says something about it. */
  resumeQuote?: string;
  advice: string;
}

interface Rule {
  kind: PostTermKind;
  post: RegExp;
  resume: RegExp;
  advice: string;
}

const RULES: readonly Rule[] = [
  {
    kind: 'notice',
    post: /\b(?:immediate(?:ly)?\s+joiners?|join(?:ing)?\s+(?:immediately|within\s+\d+\s+(?:days?|weeks?))|notice\s+period\s+(?:of\s+)?(?:up\s+to\s+|max(?:imum)?\s+|less\s+than\s+|<\s*)?\d+\s*(?:days?|weeks?|months?)|serving\s+notice)\b/i,
    resume: /\b(?:notice\s+period|available\s+(?:to\s+join|from|immediately)|immediate\s+joiner|can\s+join)\b/i,
    advice: 'If it is true, say when you can join, for example "Available to join from 1 March".',
  },
  {
    kind: 'shift',
    post: /\b(?:night|rotational|rotating|us|uk)\s+(?:(?:mon|tues|wednes|thurs|fri|satur|sun)day\s+|week(?:end|ly)\s+)?shifts?\b|\bshift\s+(?:work|basis)\b|\b24\s?[x×*]\s?7\b/i,
    resume: /\b(?:night|rotational|rotating|general|day|morning|evening|us|uk)\s+shifts?\b|\bshift\s+(?:work|duty)\b|\b24\s?[x×*]\s?7\b/i,
    advice: 'If you have worked shifts or can, say so once, for example in your summary.',
  },
  {
    kind: 'travel',
    post: /\b(?:willing(?:ness)?\s+to\s+travel|travel\s+(?:required|up\s+to\s+\d+%?|to\s+(?:client|customer|site)s?)|(?:frequent|extensive)\s+travel|field\s+(?:work|visits?))\b/i,
    resume: /\btravel\w*\b|\bfield\s+(?:work|visits?)\b/i,
    advice: 'If you can travel, say so; a line about field or site visits you made shows it best.',
  },
  {
    kind: 'relocation',
    post: /\b(?:willing(?:ness)?\s+to\s+relocate|relocation\s+(?:required|is\s+mandatory)|open\s+to\s+relocat\w+|must\s+relocate)\b/i,
    resume: /\brelocat\w+\b/i,
    advice: 'If you can relocate, state it in one line near your contact details.',
  },
  {
    kind: 'bond',
    post: /\b(?:service\s+(?:agreement|bond)|bond\s+(?:of|for)\s+\d+|\d+\s*(?:years?|months?)\s+bond)\b/i,
    resume: /\bbond\b|\bservice\s+agreement\b/i,
    advice: 'Read the bond terms before you apply; nothing on the resume changes them.',
  },
  {
    kind: 'language',
    post: /\b(?:fluen\w+|proficien\w+|good\s+command)\s+(?:in\s+)?(?:english|hindi|tamil|telugu|kannada|malayalam|marathi|bengali|gujarati|punjabi|german|french|japanese)\b|\b(?:english|hindi|tamil|telugu|kannada|malayalam|marathi|bengali|gujarati|german|french|japanese)\s+(?:speaking|is\s+(?:a\s+)?must|mandatory|required)\b/i,
    resume: /\b(?:english|hindi|tamil|telugu|kannada|malayalam|marathi|bengali|gujarati|punjabi|german|french|japanese)\b/i,
    advice: 'List the languages you speak, and how well, in one line.',
  },
  {
    kind: 'licence',
    post: /\b(?:valid\s+)?(?:driving|two[\s-]wheeler|four[\s-]wheeler)\s+licen[cs]e\b|\bown\s+(?:vehicle|bike|two[\s-]wheeler)\b/i,
    resume: /\blicen[cs]e\b|\btwo[\s-]wheeler\b|\bown\s+(?:vehicle|bike)\b/i,
    advice: 'If you hold the licence, say so in one line.',
  },
];

export const POST_TERM_LABEL: Record<PostTermKind, string> = {
  notice: 'Joining',
  shift: 'Shifts',
  travel: 'Travel',
  relocation: 'Relocation',
  bond: 'Service bond',
  language: 'Language',
  licence: 'Licence or vehicle',
};

const MAX_QUOTE = 160;
/** The sentence or line of `text` around the match. */
function around(text: string, at: number, len: number): string {
  const start = Math.max(text.lastIndexOf('\n', at), text.lastIndexOf('. ', at) + 1, 0);
  const endLine = text.indexOf('\n', at + len);
  const endDot = text.indexOf('. ', at + len);
  const end = Math.min(...[endLine, endDot, text.length].filter((x) => x >= 0));
  return text.slice(start, end).replace(/^[\s\-*•·]+/, '').trim().slice(0, MAX_QUOTE);
}

export function readPostTerms(jdText: string, resumeText: string): PostTerm[] {
  const out: PostTerm[] = [];
  for (const r of RULES) {
    const m = r.post.exec(jdText);
    if (!m) continue;
    const rm = r.resume.exec(resumeText);
    out.push({
      kind: r.kind,
      jdQuote: around(jdText, m.index, m[0].length),
      ...(rm ? { resumeQuote: around(resumeText, rm.index, rm[0].length) } : {}),
      advice: rm ? 'Your resume mentions it; check that it says what the post asks.' : r.advice,
    });
  }
  return out;
}
