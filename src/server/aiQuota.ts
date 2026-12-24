// ============================================================
// Daily AI-call cap shared by every Vercel server instance.
// Counts live in Upstash Redis (Vercel → Storage → Upstash adds the env vars). Two counters per UTC day:
// one for the whole site, one per visitor (a salted hash of their IP, never the IP itself).
// If Redis isn't configured or can't be reached, each instance falls back to its own per-minute guard.
// ============================================================

export interface QuotaEnv {
  UPSTASH_REDIS_REST_URL?: string;
  UPSTASH_REDIS_REST_TOKEN?: string;
  KV_REST_API_URL?: string;
  KV_REST_API_TOKEN?: string;
}

/** Readings allowed today, from readAiPipelineConfig. */
export interface DailyLimits {
  site: number;
  person: number;
}

export type QuotaDecision =
  | { allowed: true; shared: boolean }
  | { allowed: false; scope: 'site' | 'visitor'; message: string };

export function redisConfig(env: QuotaEnv): { url: string; token: string } | null {
  const url = (env.UPSTASH_REDIS_REST_URL || env.KV_REST_API_URL || '').trim().replace(/\/+$/, '');
  const token = (env.UPSTASH_REDIS_REST_TOKEN || env.KV_REST_API_TOKEN || '').trim();
  return url && token && /^https:\/\//.test(url) ? { url, token } : null;
}

export function utcDay(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

function quotaKeys(visitorKey: string | null, now: Date): { siteKey: string; visitor: string | null } {
  const day = utcDay(now);
  return { siteKey: `hireflow:ai:${day}:site`, visitor: visitorKey ? `hireflow:ai:${day}:v:${visitorKey}` : null };
}

/** Gives one reading back: it was refused, or no AI service answered. Best effort, never throws. */
export async function refundAiCall(env: QuotaEnv, visitorKey: string | null, fetchImpl: typeof fetch = fetch, now = new Date()): Promise<void> {
  const cfg = redisConfig(env);
  if (!cfg) return;
  const { siteKey, visitor } = quotaKeys(visitorKey, now);
  try {
    await fetchImpl(`${cfg.url}/pipeline`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${cfg.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify([['DECR', siteKey], ...(visitor ? [['DECR', visitor]] : [])]),
      signal: AbortSignal.timeout(1500),
    });
  } catch {
    // The count stays one too high until midnight UTC.
  }
}

/**
 * Reserve one AI call for today. `visitorKey` must already be an anonymous hash.
 * Returns allowed:true with shared:false when no shared store is configured (the caller keeps
 * its per-instance guard in that case).
 */
export async function reserveAiCall(env: QuotaEnv, limits: DailyLimits, visitorKey: string | null, fetchImpl: typeof fetch = fetch, now = new Date()): Promise<QuotaDecision> {
  const cfg = redisConfig(env);
  if (!cfg) return { allowed: true, shared: false };
  const { siteKey, visitor } = quotaKeys(visitorKey, now);
  const commands: (string | number)[][] = [['INCR', siteKey], ['EXPIRE', siteKey, 172800]];
  if (visitor) commands.push(['INCR', visitor], ['EXPIRE', visitor, 172800]);
  try {
    const res = await fetchImpl(`${cfg.url}/pipeline`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${cfg.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(commands),
      signal: AbortSignal.timeout(2500),
    });
    if (!res.ok) return { allowed: true, shared: false };
    const out = (await res.json()) as { result?: number }[];
    const siteCount = Number(out?.[0]?.result);
    const visitorCount = visitor ? Number(out?.[2]?.result) : 0;
    // A refused reading gives its count back, so one person pressing the button cannot use up everyone's day.
    if (siteCount > limits.site) {
      await refundAiCall(env, visitorKey, fetchImpl, now);
      return { allowed: false, scope: 'site', message: "Today's HireFlow AI limit is used up, so this used the rule engine alone. AI is back at 00:00 UTC (5:30 AM in India)." };
    }
    if (visitor && visitorCount > limits.person) {
      await refundAiCall(env, visitorKey, fetchImpl, now);
      return { allowed: false, scope: 'visitor', message: "You've used today's AI readings, so this used the rule engine alone. They reset at 00:00 UTC (5:30 AM in India)." };
    }
    return { allowed: true, shared: true };
  } catch {
    return { allowed: true, shared: false };
  }
}
