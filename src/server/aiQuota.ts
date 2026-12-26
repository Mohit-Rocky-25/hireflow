// ============================================================
// Daily AI limits shared by every Vercel server instance (owner decision, 26 Dec 2026).
// One person gets a set number of AI scans a day, shared by ATS Resume Roaster and TalentLens. A scan is one resume
// against one job: reading the same pair again is the same scan, and a scan no AI answered is not counted.
// Rewrites belong to their scan and have a wider limit of their own; "Improve with AI" on one line has a small one.
// Counts live in Upstash Redis (Vercel → Storage → Upstash adds the env vars), per UTC day: one for the whole site and
// a few per visitor (a salted hash, never the IP or the account id).
// If Redis isn't configured or can't be reached, this server keeps the per-person counts in its own memory.
// ============================================================

export interface QuotaEnv {
  UPSTASH_REDIS_REST_URL?: string;
  UPSTASH_REDIS_REST_TOKEN?: string;
  KV_REST_API_URL?: string;
  KV_REST_API_TOKEN?: string;
}

export type AiUse = 'scan' | 'rewrite' | 'line';

/** What is allowed today, from readAiPipelineConfig. */
export interface DailyLimits {
  site: number;
  person: Record<AiUse, number>;
}

export interface ScanCount { used: number; limit: number }

interface Reservation {
  allowed: true;
  /** True when the count is shared by every server. */
  shared: boolean;
  /** Scans this person has used today, this one included. */
  scans?: ScanCount;
  /** Gives the person's share back, and the site's too when no AI service answered. Best effort, never throws. */
  refund: (what: 'person' | 'both') => Promise<void>;
}
export type QuotaDecision = Reservation | { allowed: false; scope: 'site' | 'visitor'; message: string; scans?: ScanCount };

export interface QuotaRequest {
  use: AiUse;
  /** Names the resume and job of a scan, so the same pair counts once. A hash, never the text. */
  scanId?: string;
}

export function redisConfig(env: QuotaEnv): { url: string; token: string } | null {
  const url = (env.UPSTASH_REDIS_REST_URL || env.KV_REST_API_URL || '').trim().replace(/\/+$/, '');
  const token = (env.UPSTASH_REDIS_REST_TOKEN || env.KV_REST_API_TOKEN || '').trim();
  return url && token && /^https:\/\//.test(url) ? { url, token } : null;
}

export function utcDay(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

/** The same pair may be read again this many times for each scan allowed, then even repeats stop. */
const REPEATS = 4;
const TWO_DAYS = 172_800;
const BACK = 'They come back at 5:30 AM India time (00:00 UTC).';
const MESSAGE: Record<AiUse, (n: number) => string> = {
  scan: (n) => `You have used your ${n} AI scans for today, across the Resume Checker and TalentLens. ${BACK}`,
  rewrite: () => `You have used today's AI rewrites. ${BACK}`,
  line: (n) => `You have improved ${n} lines with AI today, which is the daily limit. ${BACK}`,
};
const SITE_MESSAGE = `Today's HireFlow AI limit is used up. AI is back at 5:30 AM India time (00:00 UTC). You can still scan with the rule engine.`;

type Command = (string | number)[];

async function pipeline(cfg: { url: string; token: string }, commands: Command[], fetchImpl: typeof fetch, timeoutMs: number): Promise<unknown[] | null> {
  try {
    const res = await fetchImpl(`${cfg.url}/pipeline`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${cfg.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(commands),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) return null;
    const out = (await res.json()) as { result?: unknown }[];
    return Array.isArray(out) ? out.map((x) => x?.result) : null;
  } catch {
    return null;
  }
}

// ---- This server's own counts, used when there is no shared store --------------------------------

const own = new Map<string, Map<string, number>>();
export function resetOwnQuota(): void {
  own.clear();
}
function ownCounts(day: string, key: string): Map<string, number> {
  for (const k of own.keys()) if (!k.startsWith(day)) own.delete(k);
  const id = `${day}:${key}`;
  if (!own.has(id)) own.set(id, new Map());
  return own.get(id)!;
}
const add = (m: Map<string, number>, k: string, n: number) => {
  const next = (m.get(k) ?? 0) + n;
  if (next > 0) m.set(k, next);
  else m.delete(k);
};

function reserveHere(limits: DailyLimits, visitor: string, req: QuotaRequest, day: string): QuotaDecision {
  const counts = ownCounts(day, `${req.use}:${visitor}`);
  const limit = limits.person[req.use];
  if (req.use !== 'scan') {
    if ((counts.get('n') ?? 0) >= limit) return { allowed: false, scope: 'visitor', message: MESSAGE[req.use](limit) };
    add(counts, 'n', 1);
    return { allowed: true, shared: false, refund: async () => add(counts, 'n', -1) };
  }
  const id = req.scanId ?? 'scan';
  const isNew = !counts.has(id);
  if (isNew && counts.size >= limit) return { allowed: false, scope: 'visitor', message: MESSAGE.scan(limit), scans: { used: limit, limit } };
  if (!isNew && counts.get(id)! > REPEATS) return { allowed: false, scope: 'visitor', message: MESSAGE.scan(limit), scans: { used: counts.size, limit } };
  add(counts, id, 1);
  return { allowed: true, shared: false, scans: { used: counts.size, limit }, refund: async () => add(counts, id, -1) };
}

// ---- The shared store ----------------------------------------------------------------------------

const siteKey = (day: string) => `hireflow:ai:${day}:site`;
const visitorKeyOf = (day: string, use: string, visitor: string) => `hireflow:ai:${day}:${use}:${visitor}`;

/** Reserve one AI call for today. `visitor` must already be an anonymous hash. */
export async function reserveAiCall(env: QuotaEnv, limits: DailyLimits, visitor: string | null, req: QuotaRequest, fetchImpl: typeof fetch = fetch, now = new Date()): Promise<QuotaDecision> {
  const day = utcDay(now);
  const cfg = redisConfig(env);
  const alone = (): QuotaDecision => (visitor ? reserveHere(limits, visitor, req, day) : { allowed: true, shared: false, refund: async () => undefined });
  if (!cfg) return alone();

  const site = siteKey(day);
  const calls = visitor ? visitorKeyOf(day, req.use, visitor) : null;
  const set = visitor && req.use === 'scan' ? visitorKeyOf(day, 'scans', visitor) : null;
  const id = req.scanId ?? 'scan';
  const commands: Command[] = [['INCR', site], ['EXPIRE', site, TWO_DAYS]];
  if (calls) commands.push(['INCR', calls], ['EXPIRE', calls, TWO_DAYS]);
  if (set) commands.push(['SADD', set, id], ['SCARD', set], ['EXPIRE', set, TWO_DAYS]);
  const out = await pipeline(cfg, commands, fetchImpl, 2500);
  if (!out) return alone();

  const siteCount = Number(out[0]);
  const callCount = calls ? Number(out[2]) : 0;
  const isNew = set ? Number(out[4]) === 1 : false;
  const used = set ? Number(out[5]) : 0;
  const limit = limits.person[req.use];
  const refund = async (what: 'person' | 'both') => {
    const back: Command[] = [];
    if (what === 'both') back.push(['DECR', site]);
    if (calls) back.push(['DECR', calls]);
    if (set && isNew) back.push(['SREM', set, id]);
    if (back.length > 0) await pipeline(cfg, back, fetchImpl, 1500);
  };
  // A refused call gives its counts back, so one person pressing the button cannot use up everyone's day.
  if (siteCount > limits.site) {
    await refund('both');
    return { allowed: false, scope: 'site', message: SITE_MESSAGE };
  }
  const over = set ? (isNew && used > limit) || callCount > limit * REPEATS : calls !== null && callCount > limit;
  if (over) {
    await refund('both');
    return { allowed: false, scope: 'visitor', message: MESSAGE[req.use](limit), ...(set ? { scans: { used: Math.min(used, limit), limit } } : {}) };
  }
  return { allowed: true, shared: true, refund, ...(set ? { scans: { used, limit } } : {}) };
}

/** How many AI scans this person has used today. Null when it is not known. */
export async function scansUsedToday(env: QuotaEnv, limits: DailyLimits, visitor: string | null, fetchImpl: typeof fetch = fetch, now = new Date()): Promise<ScanCount | null> {
  if (!visitor) return null;
  const day = utcDay(now);
  const limit = limits.person.scan;
  const cfg = redisConfig(env);
  if (!cfg) return { used: ownCounts(day, `scan:${visitor}`).size, limit };
  const out = await pipeline(cfg, [['SCARD', visitorKeyOf(day, 'scans', visitor)]], fetchImpl, 1500);
  return out ? { used: Math.min(limit, Number(out[0]) || 0), limit } : null;
}
