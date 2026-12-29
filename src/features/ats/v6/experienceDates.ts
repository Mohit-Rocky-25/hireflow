// ============================================================
// ATS Resume Roaster V6 — how long something lasted, from the many ways people write it:
// "June 2022 - Present", "Jun'22 to Dec'24", "01.06.2022 - 31.12.2024", "06/2022 till date", "2022-2024",
// "May - July 2024", "Since June 2022", "(3 years 2 months)", "45 days", "150 hours".
// ============================================================

export interface Span {
  /** Month index (year * 12 + month) of the first and last month; null when only a length is given. */
  start: number | null;
  end: number | null;
  months: number;
  /** How many months the real length could differ by ("2022-2024" can be 13 to 35 months). */
  slack: number;
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const MON = String.raw`(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)`;
const POINT = new RegExp(
  [
    String.raw`(?<![\d.])(\d{1,2})[./-](\d{1,2})[./-]((?:19|20)\d{2}|\d{2})(?!\d)`,
    String.raw`(?<![\d.])((?:19|20)\d{2})[./-](0[1-9]|1[0-2])(?:[./-]\d{1,2})?(?!\d)`,
    String.raw`(?<![\d.])(0?[1-9]|1[0-2])\s?[./-]\s?((?:19|20)\d{2})(?!\d)`,
    String.raw`(?<![a-z])(?:\d{1,2}(?:st|nd|rd|th)?\s+)?(${MON})(?![a-z])\.?,?\s*(?:\d{1,2}(?:st|nd|rd|th)?,?\s+(?=(?:19|20)\d{2}))?(?:['\u2018\u2019\u00b4\x60-]\s*(\d{2})(?!\d)|[-\s]*((?:19|20)\d{2})(?!\d))?`,
    String.raw`(?<![\d.])((?:19|20)\d{2})(?!\d)`,
  ].join('|'),
  'gi'
);
const PRESENT = /^\s*(?:present|current(?:ly)?|now|today|on\s?going|date|to\s?date|till\s?(?:date|now|present)|continuing|working)\b/i;
const JOIN = /^\s*(?:[-\u2013\u2014~\u2192]+|to|till|until|upto|up\s+to|through)\s*$/i;
const JOIN_START = /^\s*(?:[-\u2013\u2014~\u2192]+|to\b|till\b|until\b|upto\b|up\s+to\b)\s*/i;
const SINCE = /\b(?:since|w\.?\s?e\.?\s?f\.?|with\s+effect\s+from|joined\s+(?:in|on)?|from)\s*:?\s*$/i;

interface Point { at: number; to: number; year: number | null; month: number | null }

const fullYear = (t: string) => (t.length === 4 ? Number(t) : 2000 + Number(t));
function pointsIn(text: string): Point[] {
  const out: Point[] = [];
  for (const m of text.matchAll(POINT)) {
    const p: Point = { at: m.index!, to: m.index! + m[0].trimEnd().length, year: null, month: null };
    if (m[3]) {
      // Day first, as in India; "06.18.2022" can only be month first.
      const [d, mo] = [Number(m[1]), Number(m[2])];
      p.month = mo <= 12 ? mo - 1 : d <= 12 ? d - 1 : null;
      p.year = fullYear(m[3]);
    } else if (m[4]) { p.year = Number(m[4]); p.month = Number(m[5]) - 1; }
    else if (m[7]) { p.year = Number(m[7]); p.month = Number(m[6]) - 1; }
    else if (m[8]) {
      p.month = MONTHS.indexOf(m[8].slice(0, 3).toLowerCase());
      p.year = m[10] ? Number(m[10]) : m[9] ? 2000 + Number(m[9]) : null;
    } else if (m[11]) p.year = Number(m[11]);
    out.push(p);
  }
  return out;
}

const WORDS: Record<string, number> = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12 };
const N = String.raw`(\d{1,4}(?:\.\d{1,2})?|one|two|three|four|five|six|seven|eight|nine|ten|twelve)`;
const LENGTH = new RegExp(String.raw`(?<![\d.])${N}\s*\+?\s*-?\s*(years?|yrs?|months?|mos?|mths?|weeks?|wks?|days?|hours?|hrs?)\b(?:\.?\s*(?:and|,|&)?\s*(\d{1,2})\s*(?:months?|mos?|mths?)\b)?`, 'i');
const PER: Array<[RegExp, number]> = [[/^y/i, 12], [/^m/i, 1], [/^w/i, 1 / 4.345], [/^d/i, 1 / 30], [/^h/i, 1 / 160]];

/** "3 years 2 months", "45 days", "six weeks". */
export function readLength(text: string): number | null {
  const m = LENGTH.exec(text);
  if (!m) return null;
  const n = WORDS[m[1].toLowerCase()] ?? parseFloat(m[1]);
  const per = PER.find(([re]) => re.test(m[2]))![1];
  const months = n * per + (m[3] ? Number(m[3]) : 0);
  return months > 0 && months <= 45 * 12 ? months : null;
}

/** "Augest 2017", "Setember 2019": the year beside it says a month was meant. */
const MONTH_SLIP = /\b(jan|feb|mar|apr|jun|jul|aug|sep|oct|nov|dec)[a-z]{1,8}(?=[\s.,'\u2019-]{0,3}(?:(?:19|20)\d{2}|['\u2019]\d{2})(?!\d))/gi;

export function readSpan(written: string, asOf: Date): Span | null {
  const text = written.replace(MONTH_SLIP, (_, m: string) => m);
  const today = asOf.getFullYear() * 12 + asOf.getMonth();
  const points = pointsIn(text);
  const length = readLength(text);
  for (let i = 0; i < points.length; i++) {
    const a = points[i];
    const rest = text.slice(a.to);
    const b = points[i + 1];
    let end: { index: number; yearOnly: boolean } | null = null;
    let startYear = a.year;
    if (b && JOIN.test(text.slice(a.to, b.at)) && (b.year !== null)) {
      if (startYear === null) startYear = b.month !== null && a.month !== null && a.month > b.month ? b.year - 1 : b.year;
      end = { index: b.year * 12 + (b.month ?? 0), yearOnly: b.month === null };
    } else {
      const joined = JOIN_START.exec(rest);
      const openEnd = joined ? PRESENT.test(rest.slice(joined[0].length)) || /^\s*[.)|]?\s*$/.test(rest.slice(joined[0].length)) : PRESENT.test(rest);
      const since = SINCE.test(text.slice(0, a.at)) && !b;
      if (openEnd || since) end = { index: today, yearOnly: false };
    }
    if (!end || startYear === null) continue;
    const start = startYear * 12 + (a.month ?? 0);
    if (a.month === null || end.yearOnly) {
      const isNow = end.index === today && !end.yearOnly;
      const months = isNow ? Math.max(1, today - (startYear * 12 + 6)) : end.index - startYear * 12 === 0 ? 6 : end.index - startYear * 12;
      if (months < 1 || months > 50 * 12) continue;
      // "2022 - 2023 (8 months)": the length said is better than the years.
      if (length !== null) return { start: null, end: null, months: length, slack: 0 };
      return { start: isNow ? startYear * 12 + 6 : start, end: isNow ? today : start + months - 1, months, slack: isNow ? 6 : 11 };
    }
    const last = Math.min(end.index, today);
    const months = last - start + 1;
    if (months < 1 || months > 50 * 12) continue;
    return { start, end: last, months, slack: 0 };
  }
  return length !== null ? { start: null, end: null, months: length, slack: 0 } : null;
}
