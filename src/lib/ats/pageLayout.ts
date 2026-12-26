// ============================================================
// The reading order of one PDF page.
// A PDF holds pieces of text with positions, not lines or columns. Two mistakes ruin a resume:
//   1. reading straight across two real columns, which mixes "Skills" into the middle of a job;
//   2. taking right-aligned dates for a column, which moves the dates, and the long lines, away from their job.
// A page is cut into bands. A band is read column by column only when both sides are blocks of text of their own.
// Dates beside a job, labels beside a list and cells of a table are read across, row by row.
// ============================================================

export interface PlacedText {
  str: string;
  x: number;
  y: number;
  width: number;
  fontSize: number;
}

/** Narrowest space between columns, in letter heights: wider than a space between two words. */
const MIN_GUTTER = 0.8;
/** Two pieces sit on one row when their baselines differ by less than this. */
const ROW = 0.35;
const MIN_ROW_PT = 2.5;
const MIN_ROWS = 3;
/** Where a gutter can be, as a share of the page width. */
const FROM = 0.15;
const TO = 0.85;
const STEP_PT = 2;
/** A side without a heading is still a column when most of its rows do not line up with the other side. */
const MOSTLY = 0.5;
const ROWS_WITHOUT_HEADING = 4;
const BIGGER = 1.12;
const MAX_DEPTH = 6;

const HEADING = /^(?:(?:technical|key|core|professional|soft|other|computer|it|programming)\s+)?(?:skills?|education\w*|academics?|academic\s+\w+|(?:work\s+|professional\s+|relevant\s+)?experience|employment(?:\s+history)?|work\s+history|internships?|(?:academic\s+|personal\s+|key\s+)?projects?|project\s+work|certificat\w+|courses?|coursework|training|(?:career\s+)?objective|(?:professional\s+)?summary|profile|about(?:\s+me)?|contact(?:\s+(?:me|info\w*|details))?|personal\s+(?:details|info\w*)|languages?(?:\s+known)?|interests?|hobbies|achievements?|awards?(?:\s+.{1,20})?|honou?rs|activities|extra[\s-]?curricular\w*(?:\s+\w+)?|volunteer\w*|publications?|references?|declaration|strengths?|links?|tools?|technologies|positions?\s+of\s+responsibility|leadership)\s*[:\-–]?$/i;
const DATE_OR_PLACE = /\b(?:19|20)\d\d\b|\b(?:present|current|ongoing|till\s+(?:date|now))\b|^\s*(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b|^\s*\d{1,2}\s*[/-]\s*\d{2,4}|^\s*\d+(?:\.\d+)?\s*(?:%|cgpa|gpa)?\s*$/i;
const SHORT = 28;

interface Row<T> { y: number; items: T[] }

const rowGap = (a: PlacedText, b: PlacedText) => Math.max(MIN_ROW_PT, Math.max(a.fontSize, b.fontSize) * ROW);
const end = (it: PlacedText) => it.x + it.width;
const textOf = (items: readonly PlacedText[]) => [...items].sort((a, b) => a.x - b.x).map((i) => i.str.trim()).filter(Boolean).join(' ');

/** Rows from top to bottom. */
function rowsOf<T extends PlacedText>(items: readonly T[]): Row<T>[] {
  const out: Row<T>[] = [];
  for (const it of [...items].sort((a, b) => b.y - a.y || a.x - b.x)) {
    const last = out.at(-1);
    if (last && Math.abs(last.y - it.y) <= rowGap(last.items[0], it)) last.items.push(it);
    else out.push({ y: it.y, items: [it] });
  }
  return out;
}

const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)] ?? 0;

interface Split<T> { left: T[]; right: T[] }

/** The row on both sides of a gutter, or nothing when its text runs across it. */
function splitRow<T extends PlacedText>(row: Row<T>, gutter: number): Split<T> | null {
  const left: T[] = [];
  const right: T[] = [];
  for (const it of row.items) {
    if (end(it) <= gutter + 0.5) left.push(it);
    else if (it.x >= gutter - 0.5) right.push(it);
    else return null;
  }
  if (left.length && right.length) {
    const space = Math.min(...right.map((i) => i.x)) - Math.max(...left.map(end));
    if (space < MIN_GUTTER * Math.max(...row.items.map((i) => i.fontSize))) return null;
  }
  return { left, right };
}

interface Band<T> { top: number; bottom: number; rows: Split<T>[]; /** Rows of the shorter column. */ size: number; space: number }

const isBesideText = (side: readonly PlacedText[]) => {
  const t = textOf(side);
  return t.length <= SHORT && DATE_OR_PLACE.test(t);
};

function hasHeading(sides: readonly PlacedText[][], bodySize: number): boolean {
  return sides.some((s) => {
    const t = textOf(s);
    if (!t || t.length > 40 || isBesideText(s)) return false;
    return HEADING.test(t) || (Math.max(...s.map((i) => i.fontSize)) >= bodySize * BIGGER && /[a-z]/i.test(t));
  });
}

/** Two blocks of text side by side, not a date, a label or a table cell beside its row. */
function areColumns<T extends PlacedText>(rows: readonly Split<T>[], bodySize: number): boolean {
  const own = (side: 'left' | 'right') => rows.filter((r) => r[side].length > 0 && !(r.left.length > 0 && r.right.length > 0 && isBesideText(r[side])));
  const l = own('left');
  const r = own('right');
  if (l.length < MIN_ROWS || r.length < MIN_ROWS) return false;
  const isColumn = (side: 'left' | 'right', mine: readonly Split<T>[]) => {
    if (hasHeading(mine.map((x) => x[side]), bodySize)) return true;
    const alone = mine.filter((x) => x.left.length === 0 || x.right.length === 0).length;
    return mine.length >= ROWS_WITHOUT_HEADING && alone / mine.length > MOSTLY;
  };
  return isColumn('left', l) && isColumn('right', r);
}

/** The band that holds more of both columns; then the longer one; then the wider gutter. */
const better = (a: Band<unknown>, b: Band<unknown>) => (a.size - b.size || a.rows.length - b.rows.length || a.space - b.space) > 0;

/** The largest band with two columns, for the best place of the gutter. */
function bestBand<T extends PlacedText>(rows: readonly Row<T>[], x0: number, x1: number, bodySize: number): Band<T> | null {
  let best: Band<T> | null = null;
  const width = x1 - x0;
  for (let gutter = x0 + width * FROM; gutter <= x0 + width * TO; gutter += STEP_PT) {
    let from = 0;
    while (from < rows.length) {
      const split: Split<T>[] = [];
      let to = from;
      for (; to < rows.length; to++) {
        const s = splitRow(rows[to], gutter);
        if (!s) break;
        split.push(s);
      }
      if (split.length >= MIN_ROWS) {
        const band = trimmed(split, from, rows, bodySize);
        if (band && (!best || better(band, best))) best = band;
      }
      from = to + 1;
    }
  }
  return best;
}

/** Leaves out the rows above and below that belong to full-width text, then checks what is left. */
function trimmed<T extends PlacedText>(split: Split<T>[], from: number, rows: readonly Row<T>[], bodySize: number): Band<T> | null {
  let a = 0;
  let b = split.length;
  const inRight = (s: Split<T>) => s.right.length > 0 && !(s.left.length > 0 && isBesideText(s.right));
  const firstRight = split.findIndex(inRight);
  if (firstRight < 0) return null;
  // Text above that runs across the page was full width, and so are the short lines that follow it.
  if (from > 0) a = firstRight;
  const lastRight = split.length - 1 - [...split].reverse().findIndex(inRight);
  if (from + split.length < rows.length) {
    // Full-width text follows: it begins at the first heading below the last line of the right column.
    for (let i = lastRight + 1; i < split.length; i++) {
      if (hasHeading([split[i].left], bodySize)) { b = i; break; }
    }
  }
  const kept = split.slice(a, b);
  if (!areColumns(kept, bodySize)) return null;
  const lefts = kept.flatMap((s) => s.left.map(end));
  const rights = kept.flatMap((s) => s.right.map((i) => i.x));
  return { top: from + a, bottom: from + b, rows: kept, size: Math.min(kept.filter((s) => s.left.length).length, kept.filter((s) => s.right.length).length), space: Math.min(...rights) - Math.max(...lefts) };
}

/**
 * The page as blocks in reading order. Each block is read row by row.
 * One block means the page has one column.
 */
export function readingBlocks<T extends PlacedText>(items: readonly T[], depth = 0): T[][] {
  const text = items.filter((i) => i.str.trim().length > 0);
  if (text.length === 0) return [];
  if (depth >= MAX_DEPTH || text.length < MIN_ROWS * 2) return [text];
  const rows = rowsOf(text);
  const x0 = Math.min(...text.map((i) => i.x));
  const x1 = Math.max(...text.map(end));
  const band = bestBand(rows, x0, x1, median(text.map((i) => i.fontSize)));
  if (!band) return [text];
  const above = rows.slice(0, band.top).flatMap((r) => r.items);
  const below = rows.slice(band.bottom).flatMap((r) => r.items);
  return [
    ...readingBlocks(above, depth + 1),
    ...readingBlocks(band.rows.flatMap((r) => r.left), depth + 1),
    ...readingBlocks(band.rows.flatMap((r) => r.right), depth + 1),
    ...readingBlocks(below, depth + 1),
  ];
}

export interface PlacedLine { text: string; x: number; y: number; fontSize: number; /** Where its last letter ends. */ right?: number }

const STARTS_NEW = /^(?:[•●▪■➢►✓✔◦‣*·–—-]\s|\d{1,2}[.)]\s|[A-Z][\w &/+.-]{1,28}:(?:\s|$))/;
const LEADS_ON = /(?:[,&/(–-]|\b(?:and|or|of|with|in|on|for|to|the|a|an|using|by|from|at|as|via|into|through))$/i;
const ENDS = /[.;:!?]$/;
const LINE_STEP = 1.75;

/**
 * A line that ran out of room goes on in the next one: "Java, MySQL, Object Oriented" + "Programming". The page shows
 * it: the next word did not fit. A list with one item per line is left alone, because there the next word would fit.
 */
export function joinWrapped<T extends PlacedLine>(lines: readonly T[]): T[] {
  const edge = Math.max(0, ...lines.map((l) => l.right ?? 0));
  const out: Array<T & { startX: number }> = [];
  let last: T | null = null;
  for (const line of lines) {
    const prev = out.at(-1);
    if (prev && last && goesOn(prev, last, line, edge)) {
      prev.text = `${prev.text} ${line.text}`;
    } else out.push({ ...line, startX: line.x });
    last = line;
  }
  return out.map(({ startX: _startX, ...l }) => l as unknown as T);
}

function goesOn(whole: PlacedLine & { startX: number }, prev: PlacedLine, next: PlacedLine, edge: number): boolean {
  if (prev.right === undefined || next.right === undefined || !next.text) return false;
  const size = prev.fontSize;
  if (Math.abs(next.fontSize - size) > size * 0.06 || prev.y - next.y > size * LINE_STEP || prev.y <= next.y) return false;
  if (STARTS_NEW.test(next.text) || HEADING.test(next.text) || HEADING.test(prev.text)) return false;
  // "Backend Intern, Appnest Labs   Jan 2025 - Jun 2025" is a whole row.
  if (/(?:(?:19|20)\d\d|present|current|now)\)?$/i.test(prev.text) && !/^[a-z(]/.test(next.text)) return false;
  const word = next.text.split(' ')[0].length / next.text.length * (next.right - next.x);
  // The width of a word is an estimate, so nearly full counts as full.
  if (prev.right + size * 0.2 + word <= edge - size * 0.8) return false;
  const bullet = /^[•●▪■➢►✓✔◦‣*·–—-]\s/.test(whole.text);
  if (bullet && next.x > whole.startX + 2) return true;
  if (next.x < prev.x - 2 || next.x > whole.startX + size * 3) return false;
  if (/^[a-z(]/.test(next.text) || LEADS_ON.test(prev.text)) return true;
  return !ENDS.test(prev.text) && prev.text.split(',').length > 2 && prev.text.length >= 20;
}
