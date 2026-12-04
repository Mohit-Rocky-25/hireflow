// ============================================================
// ATS Resume Roaster — Enhanced Experience Parser (Stage 3/4 / Phase 10.2)
// Parses experience sections into structured date-range entries with
// employment types, promotion handling, multi-section support, and exact document-relative locators.
// ============================================================

import { ParsedSection, ExperienceEntry } from './types';
import { analyzeBullet } from './bulletAnalyzer';
import {
  EmploymentType,
  StructuredEmploymentEntry,
} from './evidenceModel';
import { SourceLocator, buildLineOffsets, offsetToLineNumber } from './sourceLocator';
import { isApprenticeshipTitle, isTraineeTitle, isTrainingRole } from './trainingRoleUtils';
import { inferStatementEnvironmentMaturity } from './statementExtractor';

const MONTH_NAMES = [
  'january', 'february', 'march', 'april', 'may', 'june',
  'july', 'august', 'september', 'october', 'november', 'december',
  'jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'sept', 'oct', 'nov', 'dec',
];

// Date tokens seen on Indian and international resumes:
//   "Jul 2022", "July 2022", "Jul'22", "Jul 22", "07/2022", "07/22", "2022-07", "2022"
// End tokens add: Present, Current, Now, Ongoing, Till Date, Till Now, To Date, Today, Date
const MONTH_TOKEN = String.raw`(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\.?`;
const DATE_TOKEN = String.raw`(?:${MONTH_TOKEN}\s*['’]?\s*(?:\d{4}|\d{2})(?!\d)|\b(?:19|20)\d{2}[-/.](?:0?[1-9]|1[0-2])(?!\d)|\b\d{1,2}[/.](?:\d{4}|\d{2})(?!\d)|\b(?:19|20)\d{2}(?!\d))`;
const END_TOKEN = String.raw`(?:${DATE_TOKEN}|Present|Current|Now|Ongoing|Till\s+(?:Date|Now)|To\s+Date|Today|Date)`;
const RANGE_SEPARATOR = String.raw`\s*(?:[-–—]+|\bto\b|\btill\b|\buntil\b)\s*`;
const DATE_RANGE_REGEX = new RegExp(
  String.raw`${DATE_TOKEN}${RANGE_SEPARATOR}${END_TOKEN}|${DATE_TOKEN}\s+(?:onwards|onward|till\s+date)\b`,
  'i'
);

const MONTH_INDEX: Record<string, string> = {
  jan: 'Jan', feb: 'Feb', mar: 'Mar', apr: 'Apr', may: 'May', jun: 'Jun',
  jul: 'Jul', aug: 'Aug', sep: 'Sep', oct: 'Oct', nov: 'Nov', dec: 'Dec',
};
const MONTH_BY_NUMBER = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function expandTwoDigitYear(yy: string): string {
  const n = parseInt(yy, 10);
  return String(n <= 69 ? 2000 + n : 1900 + n);
}

/**
 * Normalizes a raw date range into "Mon YYYY - Mon YYYY" / "Mon YYYY - Present" / "YYYY - YYYY".
 * Handles apostrophe and two-digit years, numeric months, ISO year-month, "Till Date" and "onwards".
 */
export function normalizeDateRangeText(raw: string): string {
  let t = raw.trim();
  // End words -> Present
  t = t.replace(/\b(?:till\s+(?:date|now)|to\s+date|current(?:ly)?|now|ongoing|today|onwards?|continuing)\b/gi, 'Present');
  t = t.replace(/\b(\d{4})\s+Present\b/i, '$1 - Present').replace(/([A-Za-z]{3,}\.?\s*['’]?\s*\d{2,4})\s+Present\b/i, '$1 - Present');
  // "date" alone as an end token ("Jul 2022 - Date")
  t = t.replace(/([-–—]|\bto\b|\btill\b|\buntil\b)\s*date\b/gi, '$1 Present');
  // ISO year-month "2022-07" -> "Jul 2022"
  t = t.replace(/\b((?:19|20)\d{2})[-/.](0?[1-9]|1[0-2])(?!\d)/g, (_m, y, mo) => `${MONTH_BY_NUMBER[parseInt(mo, 10) - 1]} ${y}`);
  // Numeric month "07/2022" or "07/22" -> "Jul 2022"
  t = t.replace(/\b(0?[1-9]|1[0-2])[/.]((?:19|20)\d{2}|\d{2})(?!\d)/g, (_m, mo, y) => `${MONTH_BY_NUMBER[parseInt(mo, 10) - 1]} ${y.length === 2 ? expandTwoDigitYear(y) : y}`);
  // "Jul'22" / "Jul 22" -> "Jul 2022"
  t = t.replace(new RegExp(String.raw`(${MONTH_TOKEN})\s*['’]?\s*(\d{2})(?!\d)`, 'gi'), (_m, mon, yy) => `${mon} ${expandTwoDigitYear(yy)}`);
  // Separators -> " - "
  t = t.replace(/\s*(?:[-–—]+|\bto\b|\btill\b|\buntil\b)\s*/gi, ' - ');
  return t.replace(/\s+/g, ' ').trim();
}

const YEAR_REGEX = /\b(20\d{2}|19\d{2})\b/g;
const MONTH_REGEX = new RegExp(`\\b(${MONTH_NAMES.join('|')})\\b`, 'i');

export interface ParsedRoleEntry extends ExperienceEntry, StructuredEmploymentEntry {}

interface IndexedLine {
  text: string;
  docStart: number;
  docEnd: number;
}

/**
 * Detects employment type from role title and line text.
 */
export function detectEmploymentType(title: string, contextLine: string = ''): EmploymentType {
  const combined = `${title} ${contextLine}`.toLowerCase();

  if (/\b(?:intern|internship|co-op|coop|summer associate)\b/.test(combined)) {
    return 'INTERNSHIP';
  }
  if (isApprenticeshipTitle(combined)) {
    return 'APPRENTICESHIP';
  }
  if (isTraineeTitle(combined)) {
    return 'UNKNOWN';
  }
  if (/\b(?:contract|contractor|consultant)\b/.test(combined)) {
    return 'CONTRACT';
  }
  if (/\b(?:freelance|independent contractor)\b/.test(combined)) {
    return 'FREELANCE';
  }
  if (/\b(?:part-time|part time)\b/.test(combined)) {
    return 'PART_TIME';
  }
  if (/\b(?:volunteer|volunteering)\b/.test(combined)) {
    return 'VOLUNTEER';
  }
  if (/\b(?:temporary|temp)\b/.test(combined)) {
    return 'TEMPORARY';
  }
  if (/\b(?:full-time|full time|lead|senior|staff|principal|director|manager|engineer|developer|analyst)\b/.test(combined)) {
    return 'FULL_TIME';
  }

  return 'UNKNOWN';
}

/**
 * Parses date range text to extract start and end years/months.
 */
export function parseDateDetails(dateStr: string, asOf?: Date): {
  startYear?: number;
  startMonth?: string;
  endYear?: number;
  endMonth?: string;
  isCurrent: boolean;
} {
  const normalized = normalizeDateRangeText(dateStr);
  const isCurrent = /\bpresent\b/i.test(normalized);
  const years = Array.from(normalized.matchAll(YEAR_REGEX)).map(m => parseInt(m[1], 10));
  const startYear = years[0];
  const endYear = years.length > 1 ? years[1] : (isCurrent && asOf ? asOf.getFullYear() : undefined);

  const parts = normalized.split(/\s+-\s+/);
  let startMonth: string | undefined;
  let endMonth: string | undefined;

  if (parts[0]) {
    const m = parts[0].match(MONTH_REGEX);
    if (m) startMonth = MONTH_INDEX[m[1].slice(0, 3).toLowerCase()] || m[1];
  }
  if (parts[1] && !isCurrent) {
    const m = parts[1].match(MONTH_REGEX);
    if (m) endMonth = MONTH_INDEX[m[1].slice(0, 3).toLowerCase()] || m[1];
  }

  return { startYear, startMonth, endYear, endMonth, isCurrent };
}

const TITLE_WORD_REGEX =
  /\b(?:engineer|developer|intern|internship|analyst|manager|consultant|lead|architect|scientist|designer|associate|trainee|sde|programmer|administrator|specialist|tester|qa|officer|executive|founder|co-founder|head|director|researcher|fellow|apprentice|technician|coordinator|member\s+of\s+technical\s+staff|mts)\b/i;

/**
 * Splits a "Title, Company" / "Title at Company" / "Company, Title" header into parts.
 * Returns null when the text has no recognisable separator.
 */
export function splitTitleCompany(text: string): { title: string; company: string; location?: string } | null {
  const atMatch = text.match(/^(.+?)\s+(?:at|@)\s+(.+)$/i);
  if (atMatch && TITLE_WORD_REGEX.test(atMatch[1])) {
    const [company, location] = atMatch[2].split(/\s*,\s*/);
    return { title: atMatch[1].trim(), company: company.trim(), location: location?.trim() };
  }
  const pieces = text.split(/\s*,\s*/).map((p) => p.trim()).filter(Boolean);
  if (pieces.length < 2) return null;
  const leftIsTitle = TITLE_WORD_REGEX.test(pieces[0]);
  const rightIsTitle = TITLE_WORD_REGEX.test(pieces[1]);
  if (leftIsTitle && !rightIsTitle) {
    return { title: pieces[0], company: pieces[1], location: pieces[2] };
  }
  if (rightIsTitle && !leftIsTitle) {
    return { title: pieces[1], company: pieces[0], location: pieces[2] };
  }
  return null;
}

function stripDateFromLine(line: string, matchedDate: string): string {
  return line
    .replace(matchedDate, '')
    .replace(/\(\s*\)|\[\s*\]/g, '')
    .replace(/[|•–—,\s-]+$/, '')
    .replace(/^[|•–—,\s-]+/, '')
    .trim();
}

function buildIndexedLines(section: ParsedSection, resumeText?: string): IndexedLine[] {
  const rawLines = section.content.split(/\r?\n/);
  const result: IndexedLine[] = [];
  let searchCursor = Math.max(0, section.charStart);
  let localOffset = 0;

  for (const rawLine of rawLines) {
    const trimmed = rawLine.trim();
    const step = rawLine.length + 1;
    if (!trimmed) {
      localOffset += step;
      continue;
    }

    let docStart = -1;
    let docEnd = -1;

    if (resumeText) {
      const idx = resumeText.indexOf(trimmed, Math.max(0, searchCursor - 16));
      if (idx !== -1 && idx <= Math.max(section.charEnd, searchCursor + trimmed.length + 250)) {
        docStart = idx;
        docEnd = idx + trimmed.length;
        searchCursor = docEnd;
      }
    }

    if (docStart === -1) {
      // Fallback relative to section when resumeText isn't supplied
      const titleOffset = section.rawTitle ? section.rawTitle.length + 1 : 0;
      const base = section.charStart + (resumeText ? 0 : titleOffset);
      docStart = base + localOffset;
      docEnd = docStart + trimmed.length;
    }

    result.push({ text: trimmed, docStart, docEnd });
    localOffset += step;
  }

  return result;
}

/**
 * Enhanced experience parser with structured employment types and true document-relative locators.
 * Accepts either a single ParsedSection or an array of duplicate/split experience sections.
 */
export function parseExperienceSection(
  experienceSection?: ParsedSection | ParsedSection[],
  options?: { documentId?: string; resumeText?: string; asOfDate?: Date }
): ParsedRoleEntry[] {
  if (!experienceSection) return [];
  const sectionList = Array.isArray(experienceSection) ? experienceSection : [experienceSection];
  const entries: ParsedRoleEntry[] = [];
  const docLineOffsets = options?.resumeText ? buildLineOffsets(options.resumeText) : null;
  let entryCount = 0;

  for (const section of sectionList) {
    if (!section || !section.content.trim()) continue;

    const indexedLines = buildIndexedLines(section, options?.resumeText);
    if (indexedLines.length === 0) continue;

    const lineOffsets = docLineOffsets || buildLineOffsets(section.content);
    const sectionId = (section as { sectionId?: string }).sectionId || 'experience';

    let currentCompany = '';
    let currentTitle = '';
    let currentLocation = '';
    let currentDateRange = '';
    let currentBullets: string[] = [];
    let pendingCompanyLineStart: number | null = null;
    let entryStart = indexedLines[0].docStart;
    let entryEnd = indexedLines[0].docEnd;

    const commitEntry = () => {
      if (currentTitle || currentBullets.length > 0) {
        entryCount++;
        const entryId = `exp_entry_${entryCount}`;
        const dateDetails = parseDateDetails(currentDateRange, options?.asOfDate);
        const employmentType = detectEmploymentType(currentTitle, `${currentCompany} ${currentDateRange}`);
        const isInternship = employmentType === 'INTERNSHIP';
        const isTraining = isTrainingRole({
          employmentType,
          title: currentTitle,
          company: currentCompany,
        });
        const analyzedBullets = currentBullets.map((b) =>
          analyzeBullet(b, {
            sourceType: isInternship ? 'INTERNSHIP' : isTraining ? 'UNKNOWN' : 'PROFESSIONAL_EXPERIENCE',
            environmentMaturity: isInternship
              ? 'DEVELOPMENT'
              : isTraining
                ? inferStatementEnvironmentMaturity(b, {
                    sectionType: 'experience',
                    employmentType,
                    isTrainingRole: true,
                    sourceType: 'UNKNOWN',
                    roleOrProject: currentTitle || currentCompany,
                  })
                : 'PRODUCTION',
            roleOrProject: currentCompany || currentTitle || 'Professional Role',
            entryId,
            sectionType: 'experience',
            resumeText: options?.resumeText,
            searchHintStart: entryStart,
          })
        );

        const safeEnd = Math.max(entryStart, entryEnd);
        const locatorStartLine = docLineOffsets
          ? offsetToLineNumber(entryStart, lineOffsets)
          : offsetToLineNumber(Math.max(0, entryStart - section.charStart), lineOffsets);
        const locatorEndLine = docLineOffsets
          ? offsetToLineNumber(Math.max(entryStart, safeEnd - 1), lineOffsets)
          : offsetToLineNumber(Math.max(0, safeEnd - 1 - section.charStart), lineOffsets);

        const locator: SourceLocator = {
          documentId: options?.documentId,
          charStart: entryStart,
          charEnd: safeEnd,
          lineStart: locatorStartLine,
          lineEnd: locatorEndLine,
          sectionId,
          entryId,
        };

        const entry: ParsedRoleEntry = {
          company: currentCompany || '',
          title: currentTitle || 'Software Engineer',
          dateRangeStr: currentDateRange || 'Date Range Not Specified',
          startYear: dateDetails.startYear,
          endYear: dateDetails.endYear,
          isCurrent: dateDetails.isCurrent,
          bullets: analyzedBullets,
          charStart: entryStart,
          charEnd: safeEnd,

          id: entryId,
          employerName: currentCompany || '',
          jobTitle: currentTitle || 'Software Engineer',
          location: currentLocation || undefined,
          startMonth: dateDetails.startMonth,
          endMonth: dateDetails.endMonth,
          employmentType,
          originalDateText: currentDateRange || 'Unspecified',
          responsibilities: analyzedBullets.filter((b) => !b.hasMetric).map((b) => b.rawText),
          achievements: analyzedBullets.filter((b) => b.hasMetric).map((b) => b.rawText),
          technologies: [],
          competencies: [],
          evidenceRecords: [],
          parsingConfidence: currentTitle && currentDateRange ? 0.95 : 0.75,
          locator,
        };

        entries.push(entry);
      }

      currentTitle = '';
      currentLocation = '';
      currentDateRange = '';
      currentBullets = [];
    };

    for (let i = 0; i < indexedLines.length; i++) {
      const { text: line, docStart, docEnd } = indexedLines[i];
      const isBullet = /^[*\-•▪●]+\s+/.test(line) || /^\d+[.)]\s+/.test(line);
      const dateMatch = line.match(DATE_RANGE_REGEX);

      if (dateMatch && !isBullet) {
        const prevCompany = currentCompany;
        const hadPendingCompany = pendingCompanyLineStart !== null;
        if (!hadPendingCompany) {
          commitEntry();
        }

        currentDateRange = dateMatch[0];
        const withoutDate = stripDateFromLine(line, dateMatch[0]);
        const parts = withoutDate.split(/\s*(?:\||@|[-–—]{1,2}\s|\s[-–—]{1,2})\s*/).map(p => p.trim()).filter(Boolean);

        // Determine if entryStart starts at a preceding Company/Title header line
        if (hadPendingCompany && pendingCompanyLineStart !== null) {
          entryStart = pendingCompanyLineStart;
        } else {
          entryStart = docStart;
        }
        pendingCompanyLineStart = null;
        entryEnd = docEnd;

        if (parts.length >= 3) {
          currentTitle = parts[0];
          currentCompany = parts[1];
          currentLocation = parts[2];
        } else if (parts.length === 2) {
          const leftSplit = splitTitleCompany(parts[0]);
          if (leftSplit && !TITLE_WORD_REGEX.test(parts[1])) {
            // "Title, Company | Location"
            currentTitle = leftSplit.title;
            currentCompany = leftSplit.company;
            currentLocation = parts[1];
          } else if (!TITLE_WORD_REGEX.test(parts[0]) && TITLE_WORD_REGEX.test(parts[1])) {
            // "Company | Title"
            currentTitle = parts[1];
            currentCompany = parts[0];
          } else {
            currentTitle = parts[0];
            currentCompany = parts[1];
          }
        } else if (parts.length === 1) {
          const split = splitTitleCompany(parts[0]);
          if (hadPendingCompany && currentTitle && currentCompany) {
            // Line above already provided Title | Company; this line has Date | Location
            currentLocation = parts[0];
          } else if (split) {
            currentTitle = split.title;
            currentCompany = split.company;
            if (split.location) currentLocation = split.location;
          } else if (hadPendingCompany && currentCompany) {
            // "Company" line above, "Title  Date" on this line
            currentTitle = parts[0];
          } else {
            currentTitle = parts[0];
            currentCompany = prevCompany;
          }
        }
      } else if (isBullet) {
        if (!currentTitle && currentBullets.length === 0) {
          entryStart = docStart;
        }
        currentBullets.push(line);
        entryEnd = docEnd;
      } else if (
        line.length < 90 &&
        i + 1 < indexedLines.length &&
        DATE_RANGE_REGEX.test(indexedLines[i + 1].text)
      ) {
        // Header line immediately preceding a date line:
        // Could be "Company | Location" (followed by "Title | 2023 - Present")
        // OR "Title | Company" (followed by "Aug 2023 - Present | Toronto, Canada")
        commitEntry();
        const nextLine = indexedLines[i + 1].text;
        const nextDateMatch = nextLine.match(DATE_RANGE_REGEX)!;
        const nextWithoutDate = stripDateFromLine(nextLine, nextDateMatch[0]);
        const parts = line.split(/\s*[|@]\s*|\s+[-–—]\s+/).map(p => p.trim()).filter(Boolean);

        const nextLooksLikeLocationOnly =
          !nextWithoutDate ||
          /^[A-Za-z\s]+,\s*[A-Za-z\s]+$/.test(nextWithoutDate) ||
          /\b(?:remote|india|usa|uk|canada)\b/i.test(nextWithoutDate);

        if (nextLooksLikeLocationOnly && parts.length >= 2) {
          currentTitle = parts[0];
          currentCompany = parts[1];
        } else {
          currentCompany = parts[0];
          if (parts[1]) currentLocation = parts[1];
        }
        pendingCompanyLineStart = docStart;
        entryStart = docStart;
        entryEnd = docEnd;
      } else {
        if (!currentTitle && currentBullets.length === 0) {
          entryStart = docStart;
        }
        // P09: Merge wrapped continuation lines into the preceding bullet instead of splitting
        const prevBullet = currentBullets[currentBullets.length - 1];
        const isWrappedContinuation =
          Boolean(prevBullet) &&
          (!/[.!?]$/.test(prevBullet.trim()) || /^[a-z(,;)\-–—]/.test(line));
        if (isWrappedContinuation) {
          currentBullets[currentBullets.length - 1] = `${prevBullet} ${line}`;
        } else {
          currentBullets.push(line);
        }
        entryEnd = docEnd;
      }
    }

    commitEntry();
  }

  return entries;
}
