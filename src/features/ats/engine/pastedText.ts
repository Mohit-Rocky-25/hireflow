// ============================================================
// Repairs text that lost its layout on the way in: a job post pasted as one long line
// ("...this role.What you'll be doing:Engage..."), headings glued to the line before them
// ("21 monthsCompany Details"), HTML entities and broken bullet symbols.
// It adds line breaks, restores characters and rejoins a title cut inside its bracket. It never changes, adds or removes a word, and
// running it twice gives the same text. Text that already has its layout comes back unchanged.
// ============================================================

import { ALL_TAXONOMY_SKILLS } from '../knowledge/taxonomy';
import { repairGlyphs } from './glyphRepair';

const LONG_LINE = 320;

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: "'", lsquo: "'", ldquo: '"', rdquo: '"', ndash: '-', mdash: '-', bull: '•', middot: '·', hellip: '...' };

function decodeEntities(text: string): string {
  if (!text.includes('&')) return text;
  const once = (t: string) =>
    t.replace(/&(?:#x([0-9a-f]{2,5})|#(\d{2,6})|([a-z]{2,6}));/gi, (m, hex, dec, name) => {
      if (hex) return String.fromCodePoint(parseInt(hex, 16));
      if (dec) return Number(dec) < 0x110000 ? String.fromCodePoint(Number(dec)) : m;
      return ENTITIES[String(name).toLowerCase()] ?? m;
    });
  // "&amp;amp;" is escaped twice on some boards.
  let out = text;
  for (let i = 0; i < 3; i++) {
    const next = once(out);
    if (next === out) break;
    out = next;
  }
  return out;
}

/** "â€¢", "â\x9e¢": UTF-8 bytes read as Latin-1. Decoded back only when the bytes are valid UTF-8. */
function decodeMojibake(text: string): string {
  if (!/[\u00c2-\u00f4][\u0080-\u00bf]/.test(text)) return text;
  const decoder = new TextDecoder('utf-8', { fatal: true });
  return text.replace(/(?:[\u00c2-\u00df][\u0080-\u00bf]|[\u00e0-\u00ef][\u0080-\u00bf]{2}|[\u00f0-\u00f4][\u0080-\u00bf]{3})+/g, (run) => {
    try {
      return decoder.decode(Uint8Array.from(run, (c) => c.charCodeAt(0)));
    } catch {
      return run;
    }
  });
}

const BULLET_GLYPHS = '•▪●◦‣➢➤►✓✔❖■□➔→∙·✶';
const MIDLINE_BULLET = new RegExp(`[^\\S\\n]+([${BULLET_GLYPHS.replace('·', '').replace('→', '')}])[^\\S\\n]*(?=\\S)`, 'g');
/** Bullet symbols the section parsers do not know. */
const ODD_BULLET_START = /^[^\S\n]*(?:[➢➤►✓✔❖■□➔‣∙✶]|·(?=\s))[^\S\n]*/gm;
/** Job-portal exports put the first line of a job after "description - ". */
const DESCRIPTION_LABEL = /^([^\S\n]*description[^\S\n]*-)[^\S\n]*(?=\S)/gim;

// Names such as JavaScript, GitHub and PySpark have a capital inside and must never be cut in two.
const CAMEL_WORDS: ReadonlySet<string> = (() => {
  const out = new Set(['linkedin', 'youtube', 'github', 'gitlab', 'javascript', 'typescript', 'whatsapp', 'mcdonald', 'mckinsey', 'devops', 'fintech', 'ebay', 'paypal', 'iphone', 'macbook']);
  for (const s of ALL_TAXONOMY_SKILLS) {
    for (const a of [s.canonical, ...(s.aliases || [])]) for (const w of a.split(/[\s/()&,-]+/)) if (/[a-z][A-Z]/.test(w)) out.add(w.toLowerCase());
  }
  return out;
})();

/** Cuts "TerraformProficiency in" and "computersStrong experience", never "JavaScript". */
function splitGluedWords(line: string): string {
  return line.replace(/[A-Za-z]*[a-z][A-Z][a-z]+[A-Za-z]*/g, (word, at: number) => {
    if (CAMEL_WORDS.has(word.toLowerCase())) return word;
    const before = line.slice(Math.max(0, at - 1), at);
    if (/[/@.]/.test(before)) return word; // part of a link or an address
    let out = '';
    let rest = word;
    for (;;) {
      const m = /^([A-Za-z]*?[a-z]{2})([A-Z][a-z].*)$/.exec(rest);
      if (!m) break;
      // Keep a known name whole on either side of the cut ("usingJavaScript and").
      const known = [...CAMEL_WORDS].find((w) => rest.toLowerCase().startsWith(w) && rest.length > w.length && /[A-Z]/.test(rest[w.length]));
      if (known) {
        out += rest.slice(0, known.length) + '\n';
        rest = rest.slice(known.length);
        continue;
      }
      if (CAMEL_WORDS.has(rest.toLowerCase())) break;
      out += m[1] + '\n';
      rest = m[2];
    }
    return out + rest;
  });
}

// Headings as they appear inside a pasted job post. Longest first, so "Preferred Qualifications"
// is not cut after "Preferred".
const JOB_HEADINGS = [
  "what you(?:'|’)?ll be doing", "what you(?:'|’)?ll do", 'what you will do', 'what you will be doing', "what you(?:'|’)?ll need", "what you(?:'|’)?ll bring", 'what you bring(?: to the (?:table|role|team))?', 'what you need', 'in this role,? you(?:\'|’)?(?:ll| will)', 'bonus points if you have',
  'what we need to see', "what we(?:'|’)?re looking for", 'what we are looking for', 'what we look for', 'what we offer', 'ways to stand out(?: from the crowd)?',
  'basic qualifications?', 'minimum qualifications?', 'required qualifications?', 'preferred qualifications?', 'additional qualifications?', 'desired qualifications?', 'qualifications? (?:and|&) (?:skills?|experience)', 'required qualifications?,? capabilities,? and skills', 'preferred qualifications?,? capabilities,? and skills',
  'basic requirements?', 'minimum requirements?', 'job requirements?', 'education (?:and|&) experience', 'required skills?(?: (?:and|&) experience)?', 'preferred skills?(?: (?:and|&) experience)?', 'desired skills?', 'skills? (?:and|&) (?:experience|qualifications?|abilities)', 'knowledge,? skills,? (?:and|&) abilities', 'technical skills?', 'key skills?',
  'key responsibilities', 'job responsibilities', 'primary responsibilities', 'essential (?:job )?(?:functions|duties)(?: and responsibilities)?', 'roles? (?:and|&) responsibilities', 'duties (?:and|&) responsibilities', 'job summary', 'job description', 'position summary', 'job duties',
  'nice[ -]to[ -]haves?', 'good[ -]to[ -]haves?', 'must[ -]haves?', 'bonus points?', 'about (?:the|this) (?:role|job|position|opportunity)', 'about (?:us|the company|the team)', 'who (?:we|you) are', 'equal opportunity employer', 'benefits(?: (?:and|&) perks)?', 'perks (?:and|&) benefits', 'physical (?:requirements|demands)', 'work(?:ing)? conditions',
  'responsibilities', 'requirements', 'qualifications', 'compensation',
];
const HEADING_BODY = JOB_HEADINGS.join('|');
/** A heading followed by a colon, or glued to the text around it. */
const HEADING_WITH_COLON = new RegExp(`(?<![A-Za-z])((?:${HEADING_BODY})\\s*(?:\\([^)\\n]{2,40}\\))?\\s*:)[^\\S\\n]*`, 'gi');
const HEADING_GLUED = new RegExp(`(?<=[.!?)a-z])((?:${HEADING_BODY}))(?=[A-Z:\\s])`, 'g');
const HEADING_TITLECASE = new RegExp(`(?<=[.!?)]\\s{1,3}|\\s{2,})((?:${HEADING_BODY}))(?=\\s{1,3}[A-Z])`, 'gi');
/** "Job responsibilities  Supports review of": the wide gap is where the line break was. */
const HEADING_WIDE_GAP = new RegExp(`(?<![A-Za-z])((?:${HEADING_BODY}))[^\\S\\n]{2,}(?=[A-Z])`, 'gi');

/** How a requirement usually starts. In a long unbroken line, each one was a bullet of its own. */
const REQUIREMENT_OPENER =
  /(?<=[a-z0-9)\]])[^\S\n]+(?=(?:(?:Strong|Solid|Proven|Good|Excellent|Extensive|Deep|Demonstrated|Advanced|Working|Sound|Prior|Basic|Thorough|Hands-on)[^\S\n]+[a-z]|(?:Experience|Experienced|Proficiency|Proficient|Familiarity|Familiar|Knowledge|Understanding|Expertise|Fluency|Exposure|Ability)[^\S\n]+(?:in|with|of|to|on|using|working|designing|building|developing|across)\b|At least[^\S\n]+\d|\d{1,2}\+[^\S\n]*(?:years?|yrs?)[^\S\n]|Bachelor(?:['’]s)?[^\S\n]|At this time,))/g;

function breakLongJobLine(line: string): string {
  let t = line;
  t = t.replace(/\u00a0[^\S\n]*\u00a0|[^\S\n]{3,}/g, '\n');
  t = t.replace(HEADING_WITH_COLON, (_m, h) => `\n${h}\n`);
  // Case-sensitive on purpose: only a heading written as one ("Preferred Qualifications") is cut.
  t = t.replace(HEADING_TITLECASE, (m, h) => (/^[A-Z]/.test(h) && (/\s[A-Z]/.test(h) || !/\s/.test(h)) ? `\n${h}\n` : m));
  t = t.replace(HEADING_WIDE_GAP, (m, h) => (/^[A-Z]/.test(h) ? `\n${h}\n` : m));
  t = t.replace(HEADING_GLUED, '\n$1\n');
  t = splitGluedWords(t);
  t = t.replace(REQUIREMENT_OPENER, '\n');
  // Two spaces between items, and "requirements.- Data center designs": bullets that lost their line.
  t = t.replace(/(?<=[a-z0-9).,;])[^\S\n]{2,}(?=[A-Z0-9])/g, '\n');
  t = t.replace(/(?<=[.;)])[^\S\n]*-[^\S\n]+(?=[A-Z])/g, '\n- ');
  t = t.replace(/(?<=[A-Za-z.])\)(?=[A-Z][a-z]+[^\S\n])/g, ')\n');
  t = t.replace(MIDLINE_BULLET, '\n$1 ');
  // "infrastructure.Strong experience" and "…services. Strong experience": one sentence per line.
  t = t.replace(/(?<=[a-z0-9)\]%"'’][.!?;:])(?=[A-Z][A-Za-z'’]*[\s,/-])/g, '\n');
  // "strong experience in SQL.Comfortable working": a sentence that ends in capitals. "ASP.Net Core" is a name.
  t = t.replace(/(?<=\b[A-Z]{2,}[.])(?=(?!Net\b|Js\b)[A-Z][a-z]{2,}[^\S\n])/g, '\n');
  t = t.replace(/(?<=[a-z0-9)\]%][.!?;])[^\S\n]+(?=[A-Z0-9])/g, '\n');
  t = t.replace(/(?<=[a-z0-9)])(?=\d{1,2}\+?\s*(?:-\s*\d+\s*)?years?\b)(?<=[a-z)])/gi, '\n');
  return t;
}

function shared(raw: string): string {
  return repairGlyphs(decodeEntities(decodeMojibake(raw)).replace(/\r\n?/g, '\n'));
}

/** "QualificationsNow let's talk", "...decisions Benefits": a heading stuck to the start or end of a line. */
const HEADING_LINE_START = new RegExp(`^((?:${HEADING_BODY}))(?=[A-Z][a-z])`, 'gim');
const HEADING_LINE_END = new RegExp(`(?<=[a-z0-9.)])[^\\S\\n]+((?:${HEADING_BODY}))[^\\S\\n]*$`, 'gim');
const titleCase = (h: string) => /^[A-Z]/.test(h) && (!/\s/.test(h) || /\s[A-Z]/.test(h));

/** A pasted job post, with its lines back. */
export function repairJobText(raw: string): string {
  let t = raw;
  for (let i = 0; i < 4; i++) {
    const next = repairJobTextOnce(t);
    if (next === t) break;
    t = next;
  }
  return t;
}

function repairJobTextOnce(raw: string): string {
  const text = shared(raw).replace(ODD_BULLET_START, '• ');
  if (!text.split('\n').some((l) => l.length > LONG_LINE)) return text;
  return text
    .split('\n')
    .map((l) => (l.length > LONG_LINE ? breakLongJobLine(l) : l))
    .join('\n')
    .split('\n')
    .map((l) => l.trim())
    .join('\n')
    .replace(HEADING_LINE_START, (m, h) => (titleCase(h) ? `${h}\n` : m))
    .replace(HEADING_LINE_END, (m, h) => (titleCase(h) ? `\n${h}` : m))
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

const RESUME_HEADINGS = [
  'education details', 'skill details', 'company details', 'experience details', 'project details', 'personal details', 'professional details', 'employment details', 'training details', 'certification details',
  'professional experience', 'work experience', 'employment history', 'work history', 'career history', 'internship experience', 'technical skills', 'technical expertise', 'technical strengths', 'technical summary', 'technical proficiency', 'key skills', 'core competencies', 'areas of expertise', 'soft skills', 'computer skills', 'it skills',
  'professional summary', 'career objective', 'career summary', 'profile summary', 'executive summary', 'academic projects', 'personal projects', 'key projects', 'academic details', 'academic qualifications?', 'educational qualifications?', 'education qualifications?',
  'extra curricular activities', 'positions? of responsibility', 'achievements', 'certifications?', 'declaration',
];
const RESUME_BODY = RESUME_HEADINGS.join('|');
const RESUME_GLUED = new RegExp(`(?<=[a-z0-9.)])(${RESUME_BODY})(?=\\s*(?:\\n|:|$))`, 'gi');
const RESUME_LINE_END = new RegExp(`[^\\S\\n]+((?:${RESUME_BODY}))[^\\S\\n]*:?[^\\S\\n]*(?=\\n)`, 'gi');
const RESUME_CAPS_INLINE = new RegExp(`[^\\S\\n]+(${RESUME_BODY})(?=[^\\S\\n]*:)`, 'gi');

function breakLongResumeLine(line: string): string {
  return line
    .replace(RESUME_CAPS_INLINE, (m, h) => (/^[A-Z]/.test(h) ? `\n${h}` : m))
    .replace(/(?<=[a-z0-9)%][.;])[^\S\n]+(?=[A-Z][a-z])/g, '\n');
}

const MONTH = String.raw`(?:(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]{0,6}\.?[^\S\n]+)?(?:19|20)\d{2}`;
const DATES = String.raw`(?:${MONTH}(?:[^\S\n]*(?:-|\u2013|\u2014|to)[^\S\n]*(?:${MONTH}|present|now|ongoing|current))?)`;
/** "Land records reader (Hugging Face   2025 - 2026" with "Transformers, PyTorch)" under it: one title in two lines, its dates on the right. */
const OPEN_TITLE = new RegExp(String.raw`^(?![\s\-*•])([A-Z][^()\n]{3,90}\([^()\n]{2,60}?)(?:[^\S\n]+(${DATES}))?[^\S\n]*\n(?:[^\S\n]*(${DATES})[^\S\n]*\n)?[^\S\n]*(?![\-*•])([^()\n]{1,60}\))(?:[^\S\n]+(${DATES}))?[^\S\n]*$`, 'gmi');
const joinTitles = (t: string) => t.replace(OPEN_TITLE, (m, open: string, a?: string, b?: string, close?: string, c?: string) => (/^[A-Z]/.test(open) ? `${open.trimEnd()} ${close}${a ?? b ?? c ? ` ${a ?? b ?? c}` : ''}` : m));

/** A pasted resume, with its lines back. */
export function repairResumeText(raw: string): string {
  let t = shared(raw);
  t = t.replace(DESCRIPTION_LABEL, '$1\n').replace(MIDLINE_BULLET, '\n$1 ').replace(ODD_BULLET_START, '• ');
  t = t.replace(RESUME_GLUED, (_m, h) => `\n${h}`);
  // "...Win 10, Mac Education Details": a heading left at the end of the line before it.
  t = t.replace(RESUME_LINE_END, (m, h) => (/^[A-Z]/.test(h) && /details$/i.test(h) ? `\n${h}` : m));
  t = joinTitles(t);
  if (!t.split('\n').some((l) => l.length > LONG_LINE)) return t;
  return t.split('\n').map((l) => (l.length > LONG_LINE ? breakLongResumeLine(l) : l)).join('\n');
}
