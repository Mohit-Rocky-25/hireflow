// ============================================================
// HireFlow — server handler for POST /api/ats/extract
// Shared by the Vite dev middleware and the Vercel function.
// AI keys are read from the server environment only and are never accepted from, or returned
// to, the client. Any number of free keys across providers can be configured (see
// docs/AI_PIPELINE.md); the router in ./ai/router.ts rotates them and falls back key by key,
// provider by provider, and finally to the rule engine alone.
// ============================================================

import { createHash } from 'node:crypto';
import { redactPii } from '../lib/ai/piiRedaction.js';
import { reserveAiCall, redisConfig, resetOwnQuota, scansUsedToday, type QuotaEnv, type ScanCount } from './aiQuota.js';
import {
  AI_EXTRACTION_PROMPT_VERSION,
  AI_EXTRACTION_RESPONSE_SCHEMA,
  AI_EXTRACTION_SCHEMA_VERSION,
  AI_EXTRACTION_WITH_FACTS_SCHEMA,
  buildExtractionPrompt,
  parseModelJson,
  verifyExtraction,
  type AiExtraction,
  type VerifiedExtraction,
} from '../lib/ai/extractionContract.js';
import { readAiPipelineConfig } from './ai/config.js';
import { routeAiRequest } from './ai/router.js';
import { resetSlotState, upstashSlotStore } from './ai/slotState.js';
import { IMPROVE_LINE_TASK } from '../lib/ai/improveLineContract.js';
import { REWRITE_TASK } from '../lib/ai/rewriteContract.js';
import { handleRewriteLines, type RewriteResponse } from './rewriteHandler.js';
import { handleImproveLine, type ImproveLineResponse } from './improveLineHandler.js';
import { DEFAULT_GEMINI_MODEL } from './ai/providers.js';

export const ATS_EXTRACT_MAX_DOC_CHARS = 20_000;
export const ATS_EXTRACT_MAX_BODY_BYTES = 128 * 1024;
export const DEFAULT_GEMINI_EXTRACTION_MODEL = DEFAULT_GEMINI_MODEL;

export type ExtractUnavailableReason =
  | 'not_configured'
  | 'rate_limited'
  | 'daily_limit'
  | 'upstream_error'
  | 'invalid_model_output'
  | 'timeout';

export type AtsExtractResponse =
  | {
      available: true;
      /** Which free provider answered (gemini, groq, cerebras, mistral, openrouter or a custom id). */
      provider: string;
      model: string;
      schemaVersion: string;
      promptVersion: string;
      extraction: AiExtraction;
      droppedClaims: number;
      downgradedClaims: number;
      /** AI scans this person has used today, when it is known. */
      scans?: ScanCount;
    }
  | { available: false; reason: ExtractUnavailableReason; message: string; scans?: ScanCount }
  | { available: false; reason: 'bad_request'; message: string };

export interface AtsExtractEnv extends QuotaEnv {
  GEMINI_API_KEY?: string;
  GEMINI_MODEL?: string;
  /** Anonymous per-visitor key (salted hash of the IP and day), set by the transport layer. */
  VISITOR_KEY?: string | null;
  /** Wait before the single retry after a 503/500 (tests set 0). */
  GEMINI_RETRY_DELAY_MS?: string | number;
  /** Every other AI setting (more keys, more providers): see docs/AI_PIPELINE.md. */
  [name: string]: string | number | null | undefined;
}

export interface AtsExtractResult {
  status: number;
  body: AtsExtractResponse;
}

function badRequest(message: string): AtsExtractResult {
  return { status: 400, body: { available: false, reason: 'bad_request', message } };
}

function unavailable(reason: ExtractUnavailableReason, message: string, scans?: ScanCount): AtsExtractResult {
  return { status: 200, body: { available: false, reason, message, ...(scans ? { scans } : {}) } };
}

// ---- Per-instance cache and rate guard (protects the shared free-tier quota) -------------------
const SERVER_CACHE_ENTRIES = 200;
const serverCache = new Map<string, AtsExtractResult>();
const callTimes: number[] = [];

/** Provider-agnostic: a reading verified against the same texts is reused whichever key produced it. */
function cacheKeyFor(a: string, b: string): string {
  let h1 = 5381;
  let h2 = 52711;
  const s = `${AI_EXTRACTION_PROMPT_VERSION}\u0000${a}\u0000${b}`;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    h1 = ((h1 << 5) + h1 + c) | 0;
    h2 = ((h2 << 5) + h2 + c) | 0;
  }
  return `${s.length}:${h1}:${h2}`;
}

/** True when another upstream request is allowed now; records it. */
function takeCallSlot(now: number, perMinute: number): boolean {
  while (callTimes.length && now - callTimes[0] > 60_000) callTimes.shift();
  if (callTimes.length >= perMinute) return false;
  callTimes.push(now);
  return true;
}

/** Test hook: clear the server cache, rate window and every key's rest and counters. */
export function resetAtsExtractServerState(): void {
  serverCache.clear();
  callTimes.length = 0;
  resetSlotState();
  resetOwnQuota();
}

/**
 * Validates the request, redacts contact details again (defence in depth), asks the configured
 * free AI providers in turn and returns only quote-verified claims. Any failure returns
 * { available: false } so the caller keeps the local engine.
 */
export async function handleAtsExtract(
  body: unknown,
  env: AtsExtractEnv,
  fetchImpl: typeof fetch = fetch
): Promise<AtsExtractResult> {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return badRequest('Request body must be a JSON object.');
  const payload = body as Record<string, unknown>;
  if (payload.apiKey !== undefined && payload.apiKey !== null && payload.apiKey !== '') {
    return badRequest('Client-supplied apiKey is not permitted.');
  }
  const resumeText = typeof payload.resumeText === 'string' ? payload.resumeText : '';
  const jdText = typeof payload.jdText === 'string' ? payload.jdText : '';
  if (resumeText.trim().length < 50 || jdText.trim().length < 50) {
    return badRequest('resumeText and jdText must each contain at least 50 characters.');
  }
  if (resumeText.length > ATS_EXTRACT_MAX_DOC_CHARS || jdText.length > ATS_EXTRACT_MAX_DOC_CHARS) {
    return badRequest(`resumeText and jdText must each be at most ${ATS_EXTRACT_MAX_DOC_CHARS} characters.`);
  }

  const config = readAiPipelineConfig(env);
  if (config.slots.length === 0) {
    return unavailable('not_configured', 'AI extraction is not configured on this server (no AI keys are set, for example GEMINI_API_KEY).');
  }

  // The browser already redacts; repeat it here so a direct API call cannot send contact details upstream.
  const safeResume = redactPii(resumeText).text;
  const safeJd = redactPii(jdText).text;
  const withFacts = payload.facts === true;
  const prompt = buildExtractionPrompt(safeResume, safeJd, withFacts);

  const key = `${withFacts ? 'facts:' : ''}${cacheKeyFor(safeResume, safeJd)}`;
  const hit = serverCache.get(key);
  if (hit) return hit;
  if (!takeCallSlot(Date.now(), config.instanceCallsPerMinute)) {
    return unavailable('rate_limited', 'HireFlow AI is busy right now, so this scan used the rule engine alone. Try again in a minute.');
  }
  // Daily limits shared by every server (Upstash Redis). Cached answers above never count against them.
  const visitor = env.VISITOR_KEY ?? null;
  const scanId = createHash('sha256').update(`${visitor}\u0000${safeResume}\u0000${safeJd}`).digest('hex').slice(0, 16);
  const quota = await reserveAiCall(env, config.daily, visitor, { use: 'scan', scanId }, fetchImpl);
  if (!quota.allowed) return unavailable(quota.scope === 'visitor' ? 'daily_limit' : 'rate_limited', quota.message, quota.scans);

  const routed = await routeAiRequest<VerifiedExtraction>(config, {
    prompt,
    responseSchema: withFacts ? AI_EXTRACTION_WITH_FACTS_SCHEMA : AI_EXTRACTION_RESPONSE_SCHEMA,
    accept: (text) => verifyExtraction(parseModelJson(text), safeResume, safeJd),
    fetchImpl,
    store: upstashSlotStore(redisConfig(env), fetchImpl),
  });
  if (!routed.ok) {
    // A scan the AI did not read is never counted against the person. An answer that failed verification did use free
    // quota, so the site's count keeps it.
    await quota.refund(routed.reason === 'invalid_model_output' ? 'person' : 'both');
    return unavailable(routed.reason, routed.message);
  }

  const verified = routed.value;
  const result: AtsExtractResult = {
    status: 200,
    body: {
      available: true,
      provider: routed.slot.provider.id,
      model: routed.slot.model,
      schemaVersion: AI_EXTRACTION_SCHEMA_VERSION,
      promptVersion: AI_EXTRACTION_PROMPT_VERSION,
      extraction: verified.extraction,
      droppedClaims: verified.droppedClaims,
      downgradedClaims: verified.downgradedClaims,
    },
  };
  if (serverCache.size >= SERVER_CACHE_ENTRIES) serverCache.delete(serverCache.keys().next().value as string);
  serverCache.set(key, result);
  return quota.scans ? { status: 200, body: { ...(result.body as AtsExtractResponse & { available: true }), scans: quota.scans } } : result;
}

export const SCANS_TASK = 'scans_today';

/** Everything POST /api/ats/extract answers: a full reading, a scan's rewrites, one line to improve, or today's count. */
export async function handleAiRequest(
  body: unknown,
  env: AtsExtractEnv,
  fetchImpl: typeof fetch = fetch
): Promise<AtsExtractResult | { status: number; body: ImproveLineResponse | RewriteResponse | { scans: ScanCount | null } }> {
  const payload = body && typeof body === 'object' && !Array.isArray(body) ? (body as Record<string, unknown>) : null;
  if (payload?.task === IMPROVE_LINE_TASK) return handleImproveLine(payload, env, (perMinute) => takeCallSlot(Date.now(), perMinute), fetchImpl);
  if (payload?.task === REWRITE_TASK) return handleRewriteLines(payload, env, (perMinute) => takeCallSlot(Date.now(), perMinute), fetchImpl);
  if (payload?.task === SCANS_TASK) {
    const config = readAiPipelineConfig(env);
    return { status: 200, body: { scans: config.slots.length > 0 ? await scansUsedToday(env, config.daily, env.VISITOR_KEY ?? null, fetchImpl) : null } };
  }
  return handleAtsExtract(body, env, fetchImpl);
}
