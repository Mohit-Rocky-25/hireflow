// ============================================================
// Daily AI-call cap shared by every Vercel server instance.
// Counts live in Upstash Redis (Vercel → Storage → Upstash adds the env vars). Two counters per UTC day:
// one for the whole site, one per visitor (a salted hash of their IP, never the IP itself).
// If Redis isn't configured or can't be reached, each instance falls back to its own per-minute guard.
// ============================================================
import { AI_PIPELINE } from '../config/aiPipeline.js';

export interface QuotaEnv {
  UPSTASH_REDIS_REST_URL?: string;
  UPSTASH_REDIS_REST_TOKEN?: string;
  KV_REST_API_URL?: string;
  KV_REST_API_TOKEN?: string;
  AI_DAILY_LIMIT?: string;
  AI_DAILY_LIMIT_PER_VISITOR?: string;
}

export type QuotaDecision =
  | { allowed: true; shared: boolean }
  | { allowed: false; scope: 'site' | 'visitor'; message: string };

export function redisConfig(env: QuotaEnv): { url: string; token: string } | null {
  const url = (env.UPSTASH_REDIS_REST_URL || env.KV_REST_API_URL || '').trim().replace(/\/+$/, '');
  const token = (env.UPSTASH_REDIS_REST_TOKEN || env.KV_REST_API_TOKEN || '').trim();
  return url && token && /^https:\/\//.test(url) ? { url, token } : null;
}

function limit(raw: string | undefined, fallback: number): number {
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback;
}

export function utcDay(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

/**
 * Reserve one AI call for today. `visitorKey` must already be an anonymous hash.
 * Returns allowed:true with shared:false when no shared store is configured (the caller keeps
 * its per-instance guard in that case).
 */
export async function reserveAiCall(env: QuotaEnv, visitorKey: string | null, fetchImpl: typeof fetch = fetch, now = new Date()): Promise<QuotaDecision> {
  const cfg = redisConfig(env);
  if (!cfg) return { allowed: true, shared: false };
  const day = utcDay(now);
  const siteKey = `hireflow:ai:${day}:site`;
  const visitor = visitorKey ? `hireflow:ai:${day}:v:${visitorKey}` : null;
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
    if (siteCount > limit(env.AI_DAILY_LIMIT, AI_PIPELINE.dailyCallLimit)) {
      return { allowed: false, scope: 'site', message: "Today's HireFlow AI limit is used up, so this used the rule engine alone. AI is back tomorrow (00:00 UTC)." };
    }
    if (visitor && visitorCount > limit(env.AI_DAILY_LIMIT_PER_VISITOR, AI_PIPELINE.dailyCallLimitPerVisitor)) {
      return { allowed: false, scope: 'visitor', message: "You've used today's AI readings, so this used the rule engine alone. They reset at 00:00 UTC." };
    }
    return { allowed: true, shared: true };
  } catch {
    return { allowed: true, shared: false };
  }
}
