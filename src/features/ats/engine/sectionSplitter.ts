// ============================================================
// ATS Resume Roaster — Enhanced Section Splitter (Stage 3/4 / Phase 10.2)
// Robust contextual section recognition supporting standard,
// nonstandard, multi-column pipe tables, inline headings,
// duplicate, and unknown resume headings with exact source locators.
// ============================================================

import sectionHeadingsData from '../knowledge/section-headings.json';
import { ParsedSection } from './types';
import { SourceLocator, buildLineOffsets, offsetToLineNumber } from './sourceLocator';

export interface EnhancedParsedSection extends ParsedSection {
  sectionId: string;
  isDuplicate?: boolean;
  duplicateIndex?: number;
  confidence: number;
  locator?: SourceLocator;
}

// Known non-standard and domain headings mapped to semantic types
const EXTENDED_SECTION_MAP: Record<string, string> = {
  // Experience variants
  'selected engineering work': 'experience',
  'representative production systems': 'experience',
  'key contributions': 'experience',
  'selected experience': 'experience',
  'engineering achievements': 'experience',
  'work history': 'experience',
  'employment history': 'experience',
  'career history': 'experience',
  'professional background': 'experience',
  'relevant experience': 'experience',
  'previous roles': 'experience',
  'prior roles': 'experience',
  'prior experience': 'experience',
  'earlier experience': 'experience',
  'additional experience': 'experience',
  'other experience': 'experience',
  'internships': 'experience',
  'internship': 'experience',
  'internship experience & training': 'experience',
  'industrial training': 'experience',
  'internship experience': 'experience',
  'work & internships': 'experience',
  'employment': 'experience',
  'professional employment': 'experience',

  // Skills variants (exact; "core technologies" would otherwise be rejected as a company suffix)
  'core technologies': 'skills',
  'technologies and tools': 'skills',

  // Project variants
  'project': 'projects',
  'technical portfolio': 'projects',
  'open source contributions': 'projects',
  'open source project': 'projects',
  'open source': 'projects',
  'key projects': 'projects',
  'key project': 'projects',
  'selected projects': 'projects',
  'selected project': 'projects',
  'selected work': 'projects',
  'notable projects': 'projects',
  'notable project': 'projects',
  'personal projects': 'projects',
  'personal project': 'projects',
  'academic projects': 'projects',
  'academic project': 'projects',
  'software projects': 'projects',
  'project summary': 'projects',
  'additional projects': 'projects',
  'additional exposure': 'projects',
  'other projects': 'projects',
  'side projects': 'projects',
  'side project': 'projects',

  // Research & Publications
  'research experience': 'experience',
  'research': 'achievements',
  'publications': 'achievements',

  // Friendly headings people write in their own words
  "where i've worked": 'experience',
  "where i have worked": 'experience',
  "what i've done": 'experience',
  "work i've done": 'experience',
  'my work': 'experience',
  'work': 'experience',
  'jobs': 'experience',
  'career': 'experience',
  'studies': 'education',
  'know-how': 'skills',
  'my experience': 'experience',
  'my journey': 'experience',
  'work & experience': 'experience',
  'experience & internships': 'experience',
  'industry experience': 'experience',
  'on the job': 'experience',
  "what i've built": 'projects',
  "things i've built": 'projects',
  "stuff i've built": 'projects',
  "things i've made": 'projects',
  "what i've made": 'projects',
  'my projects': 'projects',
  'toolbox': 'skills',
  'my toolbox': 'skills',
  'toolkit': 'skills',
  'my skills': 'skills',
  'what i know': 'skills',
  'what i use': 'skills',
  'tools i use': 'skills',
  'things i know': 'skills',
  'studied': 'education',
  'where i studied': 'education',
  'what i studied': 'education',
  'my education': 'education',
  'schooling': 'education',
  'qualification': 'education',
  'educational qualification': 'education',
  'educational qualifications': 'education',
  'what i do': 'summary',
  'who i am': 'summary',
  'about': 'summary',

  // Leadership & Activities
  'leadership and activities': 'achievements',
  'leadership': 'achievements',
  'volunteering': 'achievements',
  'awards and honors': 'achievements',
  'honors & awards': 'achievements',
  'hackathons': 'achievements',

  // Summary variants
  'career objective': 'summary',
  'objective': 'summary',
  'professional summary': 'summary',
  'about me': 'summary',
  'executive summary': 'summary',
  'personal profile': 'summary',
  'profile': 'summary',
  'profile / summary': 'summary',
  'summary / profile': 'summary',

  // Skills variants
  'core competencies': 'skills',
  'technical skills': 'skills',
  'technologies': 'skills',
  'tech stack': 'skills',
  'tech': 'skills',
  'stack': 'skills',
  'languages & tools': 'skills',
  'languages and tools': 'skills',
  'skills & tools': 'skills',
  'tools & technologies': 'skills',
  'areas of expertise': 'skills',
  'programming skills': 'skills',
  'core skills': 'skills',
  'technical expertise': 'skills',
  'technical proficiencies': 'skills',
  'technical competencies': 'skills',
  'additional skills': 'skills',
  'other skills': 'skills',
  'skills & expertise': 'skills',

  // Education & Certifications
  'academic background': 'education',
  'academic qualifications': 'education',
  'educational background': 'education',
  'education & credentials': 'education',
  'education & training': 'education',
  'academic credentials': 'education',
  'licenses & certifications': 'certifications',
  'professional certifications': 'certifications',
  'courses & certifications': 'certifications',
  // Headings common on Indian campus and service-company resumes
  'company details': 'experience',
  'skill details': 'skills',
  'technical strengths': 'skills',
  'work exp': 'experience',
  'professional exp': 'experience',
  'job experience': 'experience',
  'working experience': 'experience',
  'employment details': 'experience',
  'work details': 'experience',
  'experience details': 'experience',
  'professional details': 'experience',
  'internship details': 'experience',
  'internships & training': 'experience',
  'internships and training': 'experience',
  'organizational experience': 'experience',
  'organisational experience': 'experience',
  'total experience': 'experience',
  'roles and responsibilities': 'experience',
  'employment record': 'experience',
  'project details': 'projects',
  'projects undertaken': 'projects',
  'projects done': 'projects',
  'major projects': 'projects',
  'major project': 'projects',
  'minor projects': 'projects',
  'minor project': 'projects',
  'final year project': 'projects',
  'college projects': 'projects',
  'academic project work': 'projects',
  'project work': 'projects',
  'project experience': 'projects',
  'technical proficiency': 'skills',
  'computer skills': 'skills',
  'computer proficiency': 'skills',
  'computer knowledge': 'skills',
  'it skills': 'skills',
  'software skills': 'skills',
  'software proficiency': 'skills',
  'software known': 'skills',
  'softwares known': 'skills',
  'tools known': 'skills',
  'technical knowledge': 'skills',
  'technical skill set': 'skills',
  'skill set': 'skills',
  'skillset': 'skills',
  'key skills': 'skills',
  'professional skills': 'skills',
  'technical summary': 'skills',
  'skills summary': 'skills',
  'hard skills': 'skills',
  'core strengths': 'skills',
  'academic details': 'education',
  'academic record': 'education',
  'academic qualification': 'education',
  'academic profile': 'education',
  'educational details': 'education',
  'education details': 'education',
  'education qualification': 'education',
  'scholastic record': 'education',
  'academia': 'education',
  'trainings': 'certifications',
  'training': 'certifications',
  'training & certifications': 'certifications',
  'trainings & certifications': 'certifications',
  'certificates': 'certifications',
  'courses done': 'certifications',
  'online courses': 'certifications',
  'workshops': 'certifications',
  'workshops & trainings': 'certifications',
  'career summary': 'summary',
  'career goal': 'summary',
  'profile summary': 'summary',
  'about myself': 'summary',
  'introduction': 'summary',
  'extra curricular activities': 'achievements',
  'extra-curricular activities': 'achievements',
  'co-curricular activities': 'achievements',
  'positions of responsibility': 'achievements',
  'position of responsibility': 'achievements',
  'hobbies': 'achievements',
  'hobbies & interests': 'achievements',
  'interests': 'achievements',
  'personal details': 'achievements',
  'personal information': 'achievements',
  'declaration': 'achievements',
  'strengths': 'achievements',
  'languages known': 'achievements',
  // One-word and singular headings common on plain student resumes. "unknown" ends the section above
  // without claiming to know what follows; the V6 line reader then judges each line by itself.
  'skill': 'skills',
  'skill list': 'skills',
  'softwares': 'skills',
  'things i can use': 'skills',
  'study': 'education',
  'job': 'experience',
  'present job': 'experience',
  'present work': 'experience',
  'job before': 'experience',
  'freelance': 'experience',
  'freelance work': 'experience',
  'featured work': 'projects',
  'things i built': 'projects',
  'things i have built': 'projects',
  'what i built': 'projects',
  'where i work': 'experience',
  'summer work': 'experience',
  'summer internship': 'experience',
  'summer training': 'experience',
  'implant training': 'experience',
  'inplant training': 'experience',
  'in-plant training': 'experience',
  'vocational training': 'experience',
  'college project': 'projects',
  'course project': 'projects',
  'course projects': 'projects',
  'project in college': 'projects',
  'degree project': 'projects',
  'project for degree': 'projects',
  'thesis': 'projects',
  'm.tech thesis': 'projects',
  'dissertation': 'projects',
  'what i built at college': 'projects',
  'things i made': 'projects',
  'what i made': 'projects',
  'certificate': 'certifications',
  'activities': 'achievements',
  'activity': 'achievements',
  'extra curricular': 'achievements',
  'hobby': 'achievements',
  'language': 'achievements',
  'languages': 'achievements',
  'other': 'unknown',
  'others': 'unknown',
  'additional': 'unknown',
  'extra': 'unknown',
};

const COMPANY_SUFFIX_REGEX =
  /\b(?:technologies|systems|analytics|solutions|labs|corp|corporation|inc|llc|ltd|limited|group|partners|ventures|consulting|services|industries|enterprises|networks|studio|studios|digital|global|infotech|fintech)\b$/i;

const DATE_OR_RANGE_REGEX =
  /\b(?:19|20)\d{2}\b|\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s*(?:19|20)\d{2}\b|\b(?:present|current|ongoing)\b/i;

const LOCATION_REGEX = /,\s*(?:[A-Z]{2}|India|Canada|UK|USA|Germany|Singapore)\b/;

const HORIZONTAL_DIVIDER_REGEX = /^[=\-_~*#]{4,}$/;

const INLINE_SECTION_ALLOWED_LABELS = new Set([
  'summary',
  'professional summary',
  'executive summary',
  'career objective',
  'objective',
  'profile',
  'about me',
  'personal profile',
  'experience',
  'work experience',
  'professional experience',
  'employment history',
  'education',
  'projects',
  'certifications',
  'skills',
  'technical skills',
  'core skills',
  'toolbox',
  'my toolbox',
  'studied',
  'qualification',
]);

const QUALIFIER_PREFIX_REGEX =
  /^(?:my|relevant|professional|technical|work|key|selected|core|additional|other|summary of)\s+/i;

function cleanHeadingLabel(raw: string): string {
  return raw
    .trim()
    .replace(/^[#*\-•▪●\s]+/, '')
    .replace(/^(?:\d+|[IVXLCDMivxlcdm]+)[.:\-)\]]\s*/, '')
    .replace(/^\d+\s+/, '')
    .replace(/[=:|_\-\s]+$/, '')
    .replace(/^[=:|_\-\s]+/, '')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

/** "Mini Projects", "Main Project", "Final Year Group Project": the kinds of project Indian colleges name. */
const PROJECT_HEADING =
  /^(?:(?:my|a|mini|minor|major|main|micro|capstone|self|own|web|app|software|coding|programming|hackathon|freelance|live|real[\s-]?time|real[\s-]?life|recent|latest|group|team|individual|solo|college|university|academic|course|coursework|semester|(?:pre[\s-]?)?final|year|sem|degree|diploma|training|internship|personal|technical|development|full[\s-]?stack|front[\s-]?end|back[\s-]?end|mern|java|python|android|data\s+science|ml|ai|(?:1st|2nd|3rd|4th|first|second|third|fourth))[\s/&-]+){1,4}projects?(?:\s+(?:work|details?|done|undertaken|completed|experience|summary|title))?$/;

const HEADING_KEYWORD_RULES: Array<[RegExp, string]> = [
  [/\b(?:employment|experience|work history|career history)\b/, 'experience'],
  [/\b(?:projects?|lab work|labs?|initiatives?|portfolio|case stud(?:y|ies))\b/, 'projects'],
  [/\b(?:certifications?|certificates?|licen[cs]es?|courses?|learning|training|professional development|additional development)\b/, 'certifications'],
  [/\b(?:skills?|stack|toolkit|tools|technolog(?:y|ies)|capabilities|competenc(?:y|ies)|expertise|methods)\b/, 'skills'],
  [/\b(?:education|academics?)\b/, 'education'],
  [/\b(?:summary|profile|snapshot|objective)\b/, 'summary'],
  [/\b(?:awards?|achievements?|honou?rs|publications|activities|accomplishments)\b/, 'achievements'],
];

function matchHeadingByKeyword(rawText: string, cleaned: string): string | null {
  const label = rawText.trim().replace(/^[#*\-•▪●\s]+/, '').replace(/[:\s]+$/, '');
  if (!/^[A-Z][A-Z\s&/,\-]{2,45}$/.test(label)) return null;
  if (cleaned.split(/\s+/).length > 5) return null;
  for (const [pattern, type] of HEADING_KEYWORD_RULES) {
    if (pattern.test(cleaned)) return type;
  }
  return null;
}

function matchKnownHeadingType(
  rawText: string,
  options?: { allowCompanySuffixExactOnly?: boolean }
): { type: string; confidence: number } | null {
  const cleaned = cleanHeadingLabel(rawText);
  if (!cleaned || cleaned.length < 2) return null;

  // Reject employer names ending in Technologies/Systems/Analytics/Solutions unless exact alias
  const isExactExtended = Boolean(EXTENDED_SECTION_MAP[cleaned]);
  const sectionsConfig = sectionHeadingsData.sections as Record<string, string[]>;

  if (isExactExtended) {
    return { type: EXTENDED_SECTION_MAP[cleaned], confidence: 0.95 };
  }

  for (const [secType, aliases] of Object.entries(sectionsConfig)) {
    if (aliases.some(a => cleaned === a.toLowerCase())) {
      return { type: secType, confidence: 0.92 };
    }
  }

  if (options?.allowCompanySuffixExactOnly !== false && COMPANY_SUFFIX_REGEX.test(cleaned)) {
    return null;
  }

  // Strip a single known qualifier prefix (e.g. "relevant work experience" -> "work experience")
  const strippedQualifier = cleaned.replace(QUALIFIER_PREFIX_REGEX, '').trim();
  if (strippedQualifier && strippedQualifier !== cleaned) {
    if (EXTENDED_SECTION_MAP[strippedQualifier]) {
      return { type: EXTENDED_SECTION_MAP[strippedQualifier], confidence: 0.9 };
    }
    for (const [secType, aliases] of Object.entries(sectionsConfig)) {
      if (aliases.some(a => strippedQualifier === a.toLowerCase())) {
        return { type: secType, confidence: 0.88 };
      }
    }
  }

  // Allow compound headings joined by "&" or "/" or "and" where at least one half is exact and total <= 4 words
  const words = cleaned.split(/\s+/);
  if (words.length <= 4) {
    for (const [secType, aliases] of Object.entries(sectionsConfig)) {
      const hasKnownCompound = aliases.some(alias => {
        const lowerAlias = alias.toLowerCase();
        return (
          cleaned === lowerAlias ||
          cleaned.startsWith(lowerAlias + ' & ') ||
          cleaned.startsWith(lowerAlias + ' and ') ||
          cleaned.startsWith(lowerAlias + ' / ') ||
          cleaned.endsWith(' & ' + lowerAlias) ||
          cleaned.endsWith(' and ' + lowerAlias) ||
          cleaned.endsWith(' / ' + lowerAlias)
        );
      });
      if (hasKnownCompound) {
        return { type: secType, confidence: 0.88 };
      }
    }
  }

  if (PROJECT_HEADING.test(cleaned)) return { type: 'projects', confidence: 0.9 };

  // Keyword fallback for short ALL-CAPS headings ("SECURITY STACK", "TOOLS AND METHODS", "PRACTICAL LAB WORK").
  // Restricted to all-caps labels so project titles or sentences in Title Case are never read as headings.
  const keywordType = matchHeadingByKeyword(rawText, cleaned);
  if (keywordType) {
    return { type: keywordType, confidence: 0.8 };
  }

  // Bilingual or parenthesized headings like "कौशल (Skills):" or "अनुभव और प्रोजेक्ट (Experience & Projects):"
  const parenMatch = /\(([^()]{2,45})\)/.exec(cleaned);
  if (parenMatch && parenMatch[1]) {
    const innerMatch = matchKnownHeadingType(parenMatch[1], options);
    if (innerMatch) {
      return { type: innerMatch.type, confidence: Math.min(innerMatch.confidence, 0.9) };
    }
  }

  return null;
}

function isDisqualifiedStandaloneHeading(rawLine: string, nextLine: string): boolean {
  const trimmed = rawLine.trim();
  if (!trimmed || trimmed.length > 55) return true;
  if (HORIZONTAL_DIVIDER_REGEX.test(trimmed)) return true;
  if (/^[*\-•▪●]\s+/.test(trimmed)) return true;
  if (trimmed.includes('@') || /https?:\/\/|www\./i.test(trimmed)) return true;
  if (DATE_OR_RANGE_REGEX.test(trimmed)) return true;
  if (LOCATION_REGEX.test(trimmed)) return true;
  if (trimmed.endsWith('.')) return true;

  // Reject single-pipe role/contact headers like "Software Engineer | Point72" or "Google | Mountain View"
  const innerPipes = trimmed.replace(/^\|/, '').replace(/\|$/, '');
  if (innerPipes.includes('|')) return true;

  // If next line starts with a date range or has a date range, this line is likely a company/role header
  if (nextLine && DATE_OR_RANGE_REGEX.test(nextLine) && !matchKnownHeadingType(trimmed)) {
    return true;
  }

  return false;
}

interface TwoColumnHeaderMatch {
  leftType: string;
  leftTitle: string;
  rightType: string;
  rightTitle: string;
  colSplitIdx: number;
  leftContentOffsetInLine: number;
  rightContentOffsetInLine: number;
}

function detectTwoColumnHeader(rawLine: string): TwoColumnHeaderMatch | null {
  const trimmed = rawLine.trim();
  if (!trimmed.includes('|')) return null;
  if (trimmed.includes('@') || /https?:\/\/|www\./i.test(trimmed)) return null;
  if (DATE_OR_RANGE_REGEX.test(trimmed)) return null;

  const leadingOffset = rawLine.startsWith('|') ? 1 : 0;
  const trailingIdx = rawLine.trimEnd().endsWith('|') ? rawLine.trimEnd().length - 1 : rawLine.length;

  // Find interior pipe indices
  const interiorPipes: number[] = [];
  for (let idx = leadingOffset; idx < trailingIdx; idx++) {
    if (rawLine[idx] === '|') interiorPipes.push(idx);
  }
  if (interiorPipes.length !== 1) return null;

  const splitIdx = interiorPipes[0];
  const leftRaw = rawLine.slice(leadingOffset, splitIdx).trim();
  const rightRaw = rawLine.slice(splitIdx + 1, trailingIdx).trim();
  if (!leftRaw || !rightRaw) return null;

  const leftMatch = matchKnownHeadingType(leftRaw);
  const rightMatch = matchKnownHeadingType(rightRaw);
  if (!leftMatch || !rightMatch) return null;

  return {
    leftType: leftMatch.type,
    leftTitle: leftRaw,
    rightType: rightMatch.type,
    rightTitle: rightRaw,
    colSplitIdx: splitIdx,
    leftContentOffsetInLine: leadingOffset,
    rightContentOffsetInLine: splitIdx + 1,
  };
}

function splitPipeTableRow(rawLine: string, colSplitIdx: number): { left: string; right: string } | null {
  const trimmed = rawLine.trim();
  if (!trimmed || HORIZONTAL_DIVIDER_REGEX.test(trimmed)) return null;
  if (!trimmed.includes('|')) return null;

  const leadingOffset = rawLine.startsWith('|') ? 1 : 0;
  const trailingIdx = rawLine.trimEnd().endsWith('|') && rawLine.trimEnd().length - 1 > leadingOffset
    ? rawLine.trimEnd().length - 1
    : rawLine.length;

  const interiorPipes: number[] = [];
  for (let idx = leadingOffset; idx < trailingIdx; idx++) {
    if (rawLine[idx] === '|') interiorPipes.push(idx);
  }
  if (interiorPipes.length === 0) return null;

  // Pick the interior pipe closest to colSplitIdx (handles interior pipes inside cells like "Software Engineer | Point72")
  let bestPipe = interiorPipes[0];
  let bestDist = Math.abs(bestPipe - colSplitIdx);
  for (const p of interiorPipes) {
    const dist = Math.abs(p - colSplitIdx);
    if (dist < bestDist) {
      bestDist = dist;
      bestPipe = p;
    }
  }

  const left = rawLine.slice(leadingOffset, bestPipe).trim();
  const right = rawLine.slice(bestPipe + 1, trailingIdx).trim();
  return { left, right };
}

interface SegmentBuilder {
  type: string;
  rawTitle: string;
  charStart: number;
  charEnd: number;
  contentStart?: number;
  confidence: number;
  explicitContent?: string;
}

const JOB_TITLE_REGEX =
  /\b(?:engineer|developer|programmer|analyst|manager|consultant|administrator|architect|designer|scientist|tester|intern|trainee|associate|executive|officer|lead|specialist|technician|accountant|nurse|teacher|clerk|fellow|researcher|coordinator|supervisor)\b/i;
const DATE_RANGE_REGEX =
  /(?:\b(?:19|20)\d{2}|'\d{2})\s*(?:[-\u2013\u2014]|to|till)\s*(?:(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s*)?(?:(?:19|20)\d{2}|'\d{2}|present|current|now|date|today|ongoing)\b/i;
const DEGREE_REGEX = /\b(?:b\.?\s?tech|b\.?\s?e\b|m\.?\s?tech|bachelor|master|b\.?\s?sc|m\.?\s?sc|bca|mca|mba|b\.?\s?com|diploma|degree|university|college|school)\b/i;
const MAX_JOB_LINE_CHARS = 120;

/** "Flutter Developer at Greenbasket [Jun 2023 - Present]": a job title with a start and an end is a job. */
function isJobLine(line: string): boolean {
  return line.length < MAX_JOB_LINE_CHARS && JOB_TITLE_REGEX.test(line) && DATE_RANGE_REGEX.test(line) && !DEGREE_REGEX.test(line);
}

/**
 * Not every resume names its work section in words HireFlow knows, or names it at all. When none was
 * found, jobs are recognised by their shape. A resume with a named work section is never touched.
 */
function recogniseJobsByShape(
  sections: EnhancedParsedSection[],
  resumeText: string,
  lineOffsets: number[],
  documentId?: string
): EnhancedParsedSection[] {
  if (sections.some((s) => s.type === 'experience')) return sections;
  let n = 0;
  return sections.flatMap((s) => {
    // "Project experience" holds client jobs on a consultant's resume and student projects on a fresher's.
    const mixed = s.type === 'projects' && /experience/i.test(s.rawTitle);
    if (s.type !== 'unknown' && s.type !== 'header' && !mixed) return [s];
    const jobLine = s.content.split('\n').find((l) => isJobLine(l.trim()));
    if (!jobLine) return [s];
    const sectionId = `sec_experience_${n}`;
    const extra = { type: 'experience', isDuplicate: n > 0, duplicateIndex: n > 0 ? n : undefined, confidence: 0.7 };
    if (s.type !== 'header') {
      n++;
      return [{ ...s, ...extra, sectionId, locator: s.locator ? { ...s.locator, sectionId } : undefined }];
    }
    // The contact block ran straight into the jobs: split it where the first job starts.
    const start = resumeText.indexOf(jobLine, s.charStart);
    if (start <= s.charStart || start >= s.charEnd) return [s];
    n++;
    const at = s.content.indexOf(jobLine);
    const lineAt = (c: number) => offsetToLineNumber(Math.max(0, c), lineOffsets);
    return [
      { ...s, content: s.content.slice(0, at).trim(), charEnd: start, locator: s.locator ? { ...s.locator, charEnd: start, lineEnd: lineAt(start - 1) } : undefined },
      {
        ...s,
        ...extra,
        sectionId,
        rawTitle: 'Work',
        content: s.content.slice(at).trim(),
        charStart: start,
        locator: { documentId, charStart: start, charEnd: s.charEnd, lineStart: lineAt(start), lineEnd: lineAt(s.charEnd - 1), sectionId },
      },
    ];
  });
}

/**
 * Splits plain text resume into detected sections with exact character ranges,
 * handling standard, non-standard, multi-column pipe tables, inline headings,
 * duplicate, and unknown headings.
 */
export function splitResumeSections(
  resumeText: string,
  options?: { documentId?: string }
): EnhancedParsedSection[] {
  const lineOffsets = buildLineOffsets(resumeText);
  const lines = resumeText.split(/\r?\n/);

  const segments: SegmentBuilder[] = [];
  let i = 0;

  while (i < lines.length) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();
    const lineStartOffset = lineOffsets[i];
    const nextLineStartOffset = i + 1 < lineOffsets.length ? lineOffsets[i + 1] : resumeText.length;

    if (!trimmed || HORIZONTAL_DIVIDER_REGEX.test(trimmed)) {
      i++;
      continue;
    }

    // 1. Check 2-column pipe table header (e.g. "| CORE SKILLS | WORK EXPERIENCE")
    const twoCol = detectTwoColumnHeader(rawLine);
    if (twoCol) {
      const leftLines: string[] = [];
      const rightLines: string[] = [];
      let leftFirstOffset: number | null = null;
      let rightFirstOffset: number | null = null;
      let blockEndOffset = nextLineStartOffset;

      let j = i + 1;
      while (j < lines.length) {
        const rowRaw = lines[j];
        const rowTrimmed = rowRaw.trim();
        const rowStartOffset = lineOffsets[j];
        const rowEndOffset = j + 1 < lineOffsets.length ? lineOffsets[j + 1] : resumeText.length;

        if (!rowTrimmed || HORIZONTAL_DIVIDER_REGEX.test(rowTrimmed)) {
          if (HORIZONTAL_DIVIDER_REGEX.test(rowTrimmed)) {
            blockEndOffset = rowEndOffset;
            j++;
          }
          break;
        }
        if (detectTwoColumnHeader(rowRaw)) {
          break;
        }
        const split = splitPipeTableRow(rowRaw, twoCol.colSplitIdx);
        if (!split) {
          break;
        }

        if (split.left) {
          if (leftFirstOffset === null) {
            const localIdx = rowRaw.indexOf(split.left);
            leftFirstOffset = rowStartOffset + (localIdx >= 0 ? localIdx : 0);
          }
          leftLines.push(split.left);
        }
        if (split.right) {
          if (rightFirstOffset === null) {
            const localIdx = rowRaw.indexOf(split.right, twoCol.colSplitIdx);
            rightFirstOffset = rowStartOffset + (localIdx >= 0 ? localIdx : twoCol.colSplitIdx);
          }
          rightLines.push(split.right);
        }

        blockEndOffset = rowEndOffset;
        j++;
      }

      if (leftLines.length > 0) {
        segments.push({
          type: twoCol.leftType,
          rawTitle: twoCol.leftTitle,
          charStart: leftFirstOffset ?? lineStartOffset,
          charEnd: blockEndOffset,
          confidence: 0.92,
          explicitContent: leftLines.join('\n'),
        });
      }
      if (rightLines.length > 0) {
        segments.push({
          type: twoCol.rightType,
          rawTitle: twoCol.rightTitle,
          charStart: rightFirstOffset ?? (lineStartOffset + twoCol.rightContentOffsetInLine),
          charEnd: blockEndOffset,
          confidence: 0.92,
          explicitContent: rightLines.join('\n'),
        });
      }

      i = j;
      continue;
    }

    // 2. Check inline "|? HEADER: body" prefix (e.g. "| SUMMARY: Software Engineer with 3.5 years...")
    const inlineMatch = trimmed.match(/^(\|?)\s*([A-Za-z][A-Za-z\s&/]{1,35}?)\s*:\s+(.+)$/);
    if (inlineMatch) {
      const hasLeadingPipe = inlineMatch[1] === '|';
      const labelRaw = inlineMatch[2].trim();
      const bodyRaw = inlineMatch[3].trim();
      const lowerLabel = cleanHeadingLabel(labelRaw);
      const insideSkillsSection = segments.length > 0 && segments[segments.length - 1].type === 'skills';

      if (
        (hasLeadingPipe || (!insideSkillsSection && INLINE_SECTION_ALLOWED_LABELS.has(lowerLabel))) &&
        !COMPANY_SUFFIX_REGEX.test(lowerLabel)
      ) {
        const known = matchKnownHeadingType(labelRaw);
        if (known) {
          const bodyLocalOffset = rawLine.indexOf(bodyRaw);
          const contentStart = lineStartOffset + (bodyLocalOffset >= 0 ? bodyLocalOffset : 0);
          segments.push({
            type: known.type,
            rawTitle: labelRaw,
            charStart: lineStartOffset,
            charEnd: nextLineStartOffset,
            contentStart,
            confidence: known.confidence,
          });
          i++;
          continue;
        }
      }
    }

    // 3. Standalone heading detection
    const nextLine = lines[i + 1]?.trim() || '';
    if (!isDisqualifiedStandaloneHeading(rawLine, nextLine)) {
      const known = matchKnownHeadingType(trimmed);
      if (known) {
        segments.push({
          type: known.type,
          rawTitle: trimmed,
          charStart: lineStartOffset,
          charEnd: resumeText.length,
          contentStart: nextLineStartOffset,
          confidence: known.confidence,
        });
        i++;
        continue;
      }

      // 4. Fallback: unknown uppercase section header (e.g. "PATENTS AND INVENTIONS"), guarded against company names
      const words = trimmed.split(/\s+/);
      if (
        /^[A-Z][A-Z\s&/]{2,34}$/.test(trimmed) &&
        words.length <= 4 &&
        i > 0 &&
        nextLine.length > 0 &&
        !COMPANY_SUFFIX_REGEX.test(trimmed) &&
        !DATE_OR_RANGE_REGEX.test(nextLine)
      ) {
        segments.push({
          type: 'unknown',
          rawTitle: trimmed,
          charStart: lineStartOffset,
          charEnd: resumeText.length,
          contentStart: nextLineStartOffset,
          confidence: 0.6,
        });
      }
    }

    i++;
  }

  // Handle case where no recognizable headers exist
  if (segments.length === 0) {
    const singleLoc: SourceLocator = {
      documentId: options?.documentId,
      charStart: 0,
      charEnd: resumeText.length,
      lineStart: 1,
      lineEnd: offsetToLineNumber(Math.max(0, resumeText.length - 1), lineOffsets),
      sectionId: 'sec_unknown_0',
    };
    return [
      {
        sectionId: 'sec_unknown_0',
        type: 'unknown',
        rawTitle: 'Document Body',
        content: resumeText,
        charStart: 0,
        charEnd: resumeText.length,
        confidence: 0.5,
        locator: singleLoc,
      },
    ];
  }

  const sections: EnhancedParsedSection[] = [];
  const headingCounts = new Map<string, number>();

  // Extract preamble (Contact & Header) before first recognized segment
  const firstSegmentStart = segments[0].charStart;
  if (firstSegmentStart > 0) {
    const preambleLines = resumeText
      .slice(0, firstSegmentStart)
      .split(/\r?\n/)
      .filter(l => !HORIZONTAL_DIVIDER_REGEX.test(l.trim()))
      .join('\n')
      .trim();

    if (preambleLines.length > 0) {
      const loc: SourceLocator = {
        documentId: options?.documentId,
        charStart: 0,
        charEnd: firstSegmentStart,
        lineStart: 1,
        lineEnd: offsetToLineNumber(Math.max(0, firstSegmentStart - 1), lineOffsets),
        sectionId: 'sec_contact_header',
      };
      sections.push({
        sectionId: 'sec_contact_header',
        type: 'header',
        rawTitle: 'Contact & Header',
        content: preambleLines,
        charStart: 0,
        charEnd: firstSegmentStart,
        confidence: 0.9,
        locator: loc,
      });
      headingCounts.set('header', 1);
    }
  }

  for (let idx = 0; idx < segments.length; idx++) {
    const curr = segments[idx];
    const next = segments[idx + 1];

    let charEnd = curr.explicitContent !== undefined ? curr.charEnd : (next ? next.charStart : resumeText.length);
    if (curr.explicitContent === undefined && next && curr.charEnd < next.charStart) {
      // Inline section ends at next segment boundary (may span trailing lines before next heading)
      charEnd = next.charStart;
    }

    const rawSlice =
      curr.explicitContent !== undefined
        ? curr.explicitContent
        : resumeText.slice(curr.contentStart ?? curr.charStart, charEnd);

    const content = rawSlice
      .split(/\r?\n/)
      .filter(l => !HORIZONTAL_DIVIDER_REGEX.test(l.trim()))
      .join('\n')
      .trim();

    const seenCount = headingCounts.get(curr.type) || 0;
    const isDuplicate = seenCount > 0;
    headingCounts.set(curr.type, seenCount + 1);

    const sectionId = `sec_${curr.type}_${seenCount}`;
    const loc: SourceLocator = {
      documentId: options?.documentId,
      charStart: curr.charStart,
      charEnd,
      lineStart: offsetToLineNumber(curr.charStart, lineOffsets),
      lineEnd: offsetToLineNumber(Math.max(curr.charStart, charEnd - 1), lineOffsets),
      sectionId,
    };

    sections.push({
      sectionId,
      type: curr.type,
      rawTitle: curr.rawTitle,
      content,
      charStart: curr.charStart,
      charEnd,
      confidence: curr.confidence,
      isDuplicate,
      duplicateIndex: isDuplicate ? seenCount : undefined,
      locator: loc,
    });
  }

  return recogniseJobsByShape(sections, resumeText, lineOffsets, options?.documentId);
}

