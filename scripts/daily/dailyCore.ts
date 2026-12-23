// ============================================================
// Daily data check: pure helpers (no network, no file system), unit-tested in
// tests/unit/dailyData.test.ts.
//  - page text and the date lines we watch on official pages
//  - link health: how a fetch result is classed and carried from day to day
//  - the truth gate for AI-proposed dates: the quote must be on the page and
//    every proposed date must be written in that quote
// ============================================================

import { createHash } from 'node:crypto';

// ── Page text ────────────────────────────────────────────────

const ENTITIES: Record<string, string> = {
  amp: '&', nbsp: ' ', quot: '"', apos: "'", lt: '<', gt: '>', ndash: '–', mdash: '—', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', hellip: '…',
};

/** HTML to plain text with one line per block, scripts and styles removed. */
export function htmlToText(html: string): string {
  return html
    .replace(/<(script|style|noscript|svg|template)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(br|\/p|\/div|\/li|\/tr|\/h[1-6]|\/section|\/article|\/td|\/th|\/dt|\/dd|\/header|\/footer|\/table)\b[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&([a-z]+);/gi, (m, n) => ENTITIES[n.toLowerCase()] ?? m)
    .split('\n')
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .join('\n');
}

const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
// "may" only counts as a month next to a number ("4 May", "May 4", "May 2027"), not in "may be".
const MONTH_RE = /\b(jan(uary)?|feb(ruary)?|mar(ch)?|apr(il)?|june?|july?|aug(ust)?|sep(t(ember)?)?|oct(ober)?|nov(ember)?|dec(ember)?)\b|\b\d{1,2}(st|nd|rd|th)?\s+may\b|\bmay\s+(\d{1,2}|20\d{2})\b/i;
/** Text that changes on its own and says nothing about an application window. */
const NOISE_RE = /\b(reviewed on|server time|current time|last updated|updated on|posted on|published on|copyright)\b|©|\b\d{1,2}:\d{2}(:\d{2})?\s*(am|pm)?\b/i;
const NUMERIC_DATE_RE = /\b(\d{4}-\d{2}-\d{2}|\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4})\b/;
const KEYWORD_RE = /\b(regist(er|ration)s?|deadline|apply|applications?|last date|opens?|closes?|submissions?|timeline|round|results?|announce[ds]?|launch(es)?|starts?|begins?|kick[- ]?off)\b/i;
const YEAR_RE = /\b(20\d{2})\b/g;
/**
 * A course page's button text, e.g. "Enroll for free Starts Dec 22". Course sites such as Coursera
 * roll this date forward every day, so it means "start any day", not an application window.
 */
const ROLLING_START_RE = /^\s*(enrol+(\s+(for\s+free|now|today))?[\s:.,-]*)?starts?\s+(on\s+)?([a-z]{3,9}\.?\s+\d{1,2}|\d{1,2}\s+[a-z]{3,9}\.?)(,?\s+20\d{2})?\s*$/i;

export function isRollingStart(line: string): boolean {
  return ROLLING_START_RE.test(line);
}

/**
 * Lines worth watching on an official page: they mention a date (or a current/next year)
 * together with a deadline-type word. Sorted and de-duplicated so the fingerprint only
 * changes when the dated text changes, not when the page layout or a counter does.
 */
export function dateLines(text: string, thisYear: number): string[] {
  const out = new Set<string>();
  for (const raw of text.split('\n')) {
    const line = raw.length > 240 ? raw.slice(0, 240) : raw;
    if (NOISE_RE.test(line) || isRollingStart(line)) continue;
    const years = [...line.matchAll(YEAR_RE)].map((m) => Number(m[1]));
    const recentYear = years.some((y) => y >= thisYear - 1 && y <= thisYear + 2);
    const hasDate = MONTH_RE.test(line) || NUMERIC_DATE_RE.test(line);
    const hasKeyword = KEYWORD_RE.test(line);
    if ((hasDate && (recentYear || hasKeyword)) || (hasKeyword && recentYear)) out.add(line);
  }
  return [...out].sort();
}

export function fingerprint(lines: string[]): string {
  return createHash('sha1').update(lines.join('\n')).digest('hex').slice(0, 16);
}

/** Lines that are new today, for the report (most useful first: ones naming a future year). */
export function newLines(previous: string[] | undefined, current: string[], thisYear: number, max = 4): string[] {
  const before = new Set(previous ?? []);
  const added = current.filter((l) => !before.has(l));
  const score = (l: string) => ([...l.matchAll(YEAR_RE)].some((m) => Number(m[1]) > thisYear) ? 0 : 1);
  return added.sort((a, b) => score(a) - score(b)).slice(0, max);
}

// ── Link health ──────────────────────────────────────────────

/** No answer at all, or an error on the server's side: worth asking again before calling a link broken. */
export const mayPass = (status: number | undefined): boolean => status === undefined || status >= 500;

export type LinkState = 'ok' | 'broken' | 'blocked' | 'error';

export interface FetchOutcome {
  status?: number;
  /** Node/undici error code or name, e.g. ENOTFOUND, TimeoutError. */
  errorCode?: string;
}

/**
 * broken  - the page is gone (404/410) or the domain no longer exists.
 * blocked - the site refused an automated check (401/403/429/451/503/999); not the link's fault.
 * error   - timeouts, other 5xx and network errors; may be temporary.
 */
export function classifyLink(r: FetchOutcome): LinkState {
  if (r.status !== undefined) {
    if (r.status >= 200 && r.status < 400) return 'ok';
    if (r.status === 404 || r.status === 410) return 'broken';
    if ([401, 403, 429, 451, 503, 999].includes(r.status)) return 'blocked';
    return 'error';
  }
  if (r.errorCode && /ENOTFOUND|EAI_NONAME|ERR_INVALID_URL/.test(r.errorCode)) return 'broken';
  return 'error';
}

export interface LinkProblem {
  state: Exclude<LinkState, 'ok'>;
  httpStatus: number | null;
  firstFailedOn: string;
  /** Consecutive daily checks that failed. */
  failCount: number;
}

/** Carries yesterday's problems forward: a link that passes today drops out. */
export function mergeLinkProblems(
  previous: Record<string, LinkProblem>,
  today: Record<string, FetchOutcome>,
  day: string,
): Record<string, LinkProblem> {
  const next: Record<string, LinkProblem> = {};
  for (const url of Object.keys(today).sort()) {
    const r = today[url];
    const state = classifyLink(r);
    if (state === 'ok') continue;
    const prev = previous[url];
    next[url] = {
      state,
      httpStatus: r.status ?? null,
      firstFailedOn: prev ? prev.firstFailedOn : day,
      failCount: prev ? prev.failCount + 1 : 1,
    };
  }
  return next;
}

// ── Truth gate for proposed dates ────────────────────────────

const squash = (s: string) => s.toLowerCase().replace(/[“”"'’‘]/g, '').replace(/[–—]/g, '-').replace(/\s+/g, ' ').trim();

export function quoteIsOnPage(quote: string, pageText: string): boolean {
  const q = squash(quote);
  return q.length >= 12 && squash(pageText).includes(q);
}

/** True when an ISO date (YYYY-MM-DD) is written in the quote: day and month, and the year unless the quote names none. */
export function dateAppearsIn(quote: string, iso: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return false;
  const [, y, mm, dd] = m;
  const day = String(Number(dd));
  const q = quote.toLowerCase();
  if (q.includes(iso)) return true;

  const monthName = MONTHS[Number(mm) - 1];
  const monthWord = new RegExp(`\\b(${monthName}|${monthName.slice(0, 3)}${monthName === 'september' ? '|sept' : ''})\\b`, 'i');
  const dayWord = new RegExp(`\\b0?${day}(st|nd|rd|th)?\\b`, 'i');
  const numeric = new RegExp(`\\b0?${day}[/.-]0?${Number(mm)}[/.-](${y}|${y.slice(2)})\\b`);

  const dayAndMonth = (dayWord.test(q) && monthWord.test(q)) || numeric.test(q);
  if (!dayAndMonth) return false;
  const yearsInQuote = [...q.matchAll(YEAR_RE)].map((x) => x[1]);
  return yearsInQuote.length === 0 || yearsInQuote.includes(y) || numeric.test(q);
}

export interface DateProposal {
  id: string;
  name: string;
  label: string;
  opens: string | null;
  closes: string | null;
  source: string;
  quote: string;
  foundOn: string;
}

/** Why a proposal is rejected, or null when it passes every check. */
export function rejectProposal(p: DateProposal, pageText: string, today: string): string | null {
  if (!p.opens && !p.closes) return 'no date';
  for (const d of [p.opens, p.closes]) if (d && !/^\d{4}-\d{2}-\d{2}$/.test(d)) return `bad date ${d}`;
  if (p.opens && p.closes && p.opens > p.closes) return 'opens after it closes';
  if ((p.closes ?? p.opens)! < today) return 'dates already passed';
  if (!p.closes && isRollingStart(p.quote)) return 'rolling start date, not a deadline';
  if (!quoteIsOnPage(p.quote, pageText)) return 'quote is not on the page';
  for (const d of [p.opens, p.closes]) if (d && !dateAppearsIn(p.quote, d)) return `${d} is not written in the quote`;
  if (!p.label.trim() || p.label.length > 200) return 'bad label';
  return null;
}
