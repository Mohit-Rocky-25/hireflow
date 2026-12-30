// The day an employer first posted a job, in whichever form its board writes it. Null when the board does not say.
const DAY_MS = 86_400_000;
const EARLIEST = '2005-01-01';

/** A job open for longer than this is almost always a forgotten post or a standing advert, so it is not listed as open. */
export const MAX_POSTED_DAYS = 365;

export function postedDay(value: unknown, nowIso: string): string | undefined {
  const now = Date.parse(nowIso);
  if (value === null || value === undefined || value === '') return undefined;
  const ago = typeof value === 'string' ? /^\s*posted\s+(?:(today)|(yesterday)|(\d+)(\+)?\s+days?\s+ago)/i.exec(value) : null;
  // "Posted 30+ Days Ago" gives no day.
  if (ago) return ago[4] ? undefined : new Date(now - (ago[1] ? 0 : ago[2] ? 1 : Number(ago[3])) * DAY_MS).toISOString().slice(0, 10);
  // "2026-12-04T..." and "2026-12-04" keep their own day; anything else is read as a date in words or milliseconds.
  const iso = typeof value === 'string' ? /^\d{4}-\d{2}-\d{2}/.exec(value)?.[0] : undefined;
  const time = iso ? Date.parse(iso) : typeof value === 'number' ? value : Date.parse(`${String(value).replace(/\s+/g, ' ')} UTC`);
  if (!Number.isFinite(time) || time > now + DAY_MS) return undefined;
  const day = iso ?? new Date(time).toISOString().slice(0, 10);
  return day < EARLIEST ? undefined : day;
}

export const postedTooLongAgo = (posted: string | undefined, nowIso: string): boolean => !!posted && Date.parse(nowIso) - Date.parse(posted) > MAX_POSTED_DAYS * DAY_MS;
