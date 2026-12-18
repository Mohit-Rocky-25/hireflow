// ============================================================
// Pathways fact confirmation: the deterministic checks (no network, no AI).
//
// The AI only points at a sentence. A fact is confirmed only when:
//   1. the quote appears word for word in the page text that was actually fetched, and
//   2. the value in that quote equals HireFlow's value (numbers compared after units).
// ============================================================

export type RowValue = string | number | boolean | string[] | number[];

export type ConfirmationStatus = 'confirmed' | 'differs' | 'not_stated' | 'page_unavailable' | 'skipped';

/** Fields that name the program rather than state a fact about it. */
export const IDENTITY_FIELDS = new Set(['officialName', 'programName', 'programPageUrl']);

export const MAX_QUOTE_WORDS = 20;

export function normalizeText(s: string): string {
  return s
    .toLowerCase()
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u20b9/g, 'rs ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function quoteInText(quote: string, text: string): boolean {
  const q = normalizeText(quote);
  return q.length >= 8 && normalizeText(text).includes(q);
}

export function wordCount(s: string): number {
  return s.trim().split(/\s+/).filter(Boolean).length;
}

/** Every number written in the text, in plain units: "4 lakh" → 400000, "12%" → 0.12 and 12, "2 years" → 2 and 24. */
export function numbersIn(text: string): number[] {
  const out: number[] = [];
  const re = /(\d[\d,]*(?:\.\d+)?)\s*(lakhs?|lacs?|crores?|%|per\s*cent|percent|years?|months?)?/gi;
  for (const m of text.matchAll(re)) {
    const n = Number(m[1].replace(/,/g, ''));
    if (!Number.isFinite(n)) continue;
    const unit = (m[2] || '').toLowerCase().replace(/\s+/g, '');
    out.push(n);
    if (/^la(kh|c)s?$/.test(unit)) out.push(n * 100_000);
    else if (/^crores?$/.test(unit)) out.push(n * 10_000_000);
    else if (unit === '%' || unit === 'percent' || unit === 'percent') out.push(n / 100);
    else if (/^years?$/.test(unit)) out.push(n * 12);
  }
  return out;
}

function sameNumber(a: number, b: number): boolean {
  return Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));
}

/** Whether the quote states HireFlow's value. */
export function valueInQuote(value: RowValue, quote: string): boolean {
  const q = normalizeText(quote);
  if (typeof value === 'number') return numbersIn(quote).some((n) => sameNumber(n, value));
  if (typeof value === 'boolean') return false;
  if (Array.isArray(value)) {
    return value.length > 0 && value.every((v) => (typeof v === 'number' ? numbersIn(quote).some((n) => sameNumber(n, v)) : q.includes(normalizeText(String(v)))));
  }
  const s = normalizeText(String(value));
  return s.length > 0 && q.includes(s);
}

export interface PageText {
  url: string;
  text: string;
}

export interface AiFinding {
  rowId: string;
  stated: boolean;
  page?: number; // 1-based index into the pages given to the AI
  quote?: string;
  value?: string;
}

export interface RowConfirmation {
  status: ConfirmationStatus;
  url?: string;
  quote?: string;
  pageValue?: string;
  note?: string;
}

/** Turns one AI finding into a confirmation, trusting nothing the page does not show. */
export function judgeFinding(value: RowValue, finding: AiFinding | undefined, pages: PageText[]): RowConfirmation {
  if (!pages.length) return { status: 'page_unavailable' };
  if (!finding || !finding.stated || !finding.quote) return { status: 'not_stated' };
  const quote = finding.quote.trim();
  if (wordCount(quote) > MAX_QUOTE_WORDS) return { status: 'not_stated', note: 'quote too long to show' };
  const page = pages[(finding.page ?? 0) - 1] ?? pages.find((p) => quoteInText(quote, p.text));
  if (!page || !quoteInText(quote, page.text)) {
    const other = pages.find((p) => quoteInText(quote, p.text));
    if (!other) return { status: 'not_stated', note: 'quote not found on the fetched page' };
    return judgeOnPage(value, quote, other, finding.value);
  }
  return judgeOnPage(value, quote, page, finding.value);
}

function judgeOnPage(value: RowValue, quote: string, page: PageText, pageValue?: string): RowConfirmation {
  if (valueInQuote(value, quote)) return { status: 'confirmed', url: page.url, quote };
  return { status: 'differs', url: page.url, quote, pageValue };
}
