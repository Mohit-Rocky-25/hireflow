// ============================================================
// HireFlow — server handler for POST /api/ats/extract
// Shared by the Vite dev middleware and the Vercel function.
// The Gemini key is read from the server environment only and is
// never accepted from, or returned to, the client.
// ============================================================

import { redactPii } from '../lib/ai/piiRedaction';
import { AI_PIPELINE } from '../config/aiPipeline';
import { reserveAiCall, type QuotaEnv } from './aiQuota';
import {
  AI_EXTRACTION_PROMPT_VERSION,
  AI_EXTRACTION_RESPONSE_SCHEMA,
  AI_EXTRACTION_SCHEMA_VERSION,
  buildExtractionPrompt,
  parseModelJson,
  verifyExtraction,
  type AiExtraction,
} from '../lib/ai/extractionContract';

export const ATS_EXTRACT_MAX_DOC_CHARS = 20_000;
export const ATS_EXTRACT_MAX_BODY_BYTES = 128 * 1024;
export const DEFAULT_GEMINI_EXTRACTION_MODEL = 'gemini-3.5-flash-lite';
const UPSTREAM_TIMEOUT_MS = 30_000;
const GEMINI_ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/models';

export type ExtractUnavailableReason =
  | 'not_configured'
  | 'rate_limited'
  | 'upstream_error'
  | 'invalid_model_output'
  | 'timeout';

export type AtsExtractResponse =
  | {
      available: true;
      provider: 'gemini';
      model: string;
      schemaVersion: string;
      promptVersion: string;
      extraction: AiExtraction;
      droppedClaims: number;
      downgradedClaims: number;
    }
  | { available: false; reason: ExtractUnavailableReason; message: string }
  | { available: false; reason: 'bad_request'; message: string };

export interface AtsExtractEnv extends QuotaEnv {
  GEMINI_API_KEY?: string;
  GEMINI_MODEL?: string;
  /** Anonymous per-visitor key (salted hash of the IP and day), set by the transport layer. */
  VISITOR_KEY?: string | null;
  /** Wait before the single retry after a 503/500 (tests set 0). */
  GEMINI_RETRY_DELAY_MS?: string | number;
}

export interface AtsExtractResult {
  status: number;
  body: AtsExtractResponse;
}

function badRequest(message: string): AtsExtractResult {
  return { status: 400, body: { available: false, reason: 'bad_request', message } };
}

function unavailable(reason: ExtractUnavailableReason, message: string): AtsExtractResult {
  return { status: 200, body: { available: false, reason, message } };
}

function resolveModel(raw: string | undefined): string {
  const candidate = (raw || '').trim();
  return /^[a-zA-Z0-9._-]{3,64}$/.test(candidate) ? candidate : DEFAULT_GEMINI_EXTRACTION_MODEL;
}

function readModelText(data: unknown): string {
  const candidates = (data as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> })?.candidates;
  const parts = candidates?.[0]?.content?.parts || [];
  return parts.map((p) => (typeof p?.text === 'string' ? p.text : '')).join('');
}

async function callGemini(
  prompt: string,
  model: string,
  apiKey: string,
  fetchImpl: typeof fetch,
  useLegacyJsonConfig: boolean
): Promise<Response> {
  const generationConfig = useLegacyJsonConfig
    ? { temperature: 0, responseMimeType: 'application/json', responseSchema: AI_EXTRACTION_RESPONSE_SCHEMA }
    : {
        temperature: 0,
        responseFormat: { text: { mimeType: 'application/json', schema: AI_EXTRACTION_RESPONSE_SCHEMA } },
      };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);
  try {
    return await fetchImpl(`${GEMINI_ENDPOINT}/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig }),
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

// ---- Per-instance cache and rate guard (protects the shared free-tier quota) -------------------
const serverCache = new Map<string, AtsExtractResult>();
const callTimes: number[] = [];

function cacheKeyFor(model: string, a: string, b: string): string {
  let h1 = 5381;
  let h2 = 52711;
  const s = `${AI_EXTRACTION_PROMPT_VERSION}\u0000${model}\u0000${a}\u0000${b}`;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    h1 = ((h1 << 5) + h1 + c) | 0;
    h2 = ((h2 << 5) + h2 + c) | 0;
  }
  return `${s.length}:${h1}:${h2}`;
}

/** True when another upstream call is allowed now; records it. */
function takeCallSlot(now: number, perMinute: number): boolean {
  while (callTimes.length && now - callTimes[0] > 60_000) callTimes.shift();
  if (callTimes.length >= perMinute) return false;
  callTimes.push(now);
  return true;
}

/** Test hook: clear the server cache and rate window. */
export function resetAtsExtractServerState(): void {
  serverCache.clear();
  callTimes.length = 0;
}

/**
 * Validates the request, redacts contact details again (defence in depth), calls Gemini once
 * (plus one retry with the older JSON config if the newer field is rejected) and returns only
 * quote-verified claims. Any failure returns { available: false } so the caller keeps the local engine.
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

  const apiKey = (env.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    return unavailable('not_configured', 'AI extraction is not configured on this server (GEMINI_API_KEY is not set).');
  }
  const model = resolveModel(env.GEMINI_MODEL);

  // The browser already redacts; repeat it here so a direct API call cannot send contact details upstream.
  const safeResume = redactPii(resumeText).text;
  const safeJd = redactPii(jdText).text;
  const prompt = buildExtractionPrompt(safeResume, safeJd);

  const key = cacheKeyFor(model, safeResume, safeJd);
  const hit = serverCache.get(key);
  if (hit) return hit;
  if (!takeCallSlot(Date.now(), AI_PIPELINE.serverCallsPerMinute)) {
    return unavailable('rate_limited', 'HireFlow AI is busy right now, so this scan used the rule engine alone. Try again in a minute.');
  }
  // Daily cap shared by every server (Upstash Redis). Cached answers above never count against it.
  const quota = await reserveAiCall(env, env.VISITOR_KEY ?? null, fetchImpl);
  if (!quota.allowed) return unavailable('rate_limited', quota.message);

  let response: Response;
  try {
    response = await callGemini(prompt, model, apiKey, fetchImpl, false);
    if (response.status === 400) {
      response = await callGemini(prompt, model, apiKey, fetchImpl, true);
    }
    // 503/500 from Gemini usually means "overloaded right now" (seen in the live eval): wait and retry once.
    if (response.status === 503 || response.status === 500) {
      await new Promise((r) => setTimeout(r, env.GEMINI_RETRY_DELAY_MS !== undefined ? Number(env.GEMINI_RETRY_DELAY_MS) : 1500));
      response = await callGemini(prompt, model, apiKey, fetchImpl, false);
    }
  } catch (err) {
    const aborted = (err as { name?: string })?.name === 'AbortError';
    return aborted
      ? unavailable('timeout', 'The AI provider did not respond in time.')
      : unavailable('upstream_error', 'The AI provider could not be reached.');
  }

  if (response.status === 429) {
    return unavailable('rate_limited', 'The free AI quota is used up for now. Try again later.');
  }
  if (response.status === 503 || response.status === 500) {
    return unavailable('upstream_error', 'Google Gemini is overloaded right now, so this scan used the rule engine alone. Try again in a minute.');
  }
  if (!response.ok) {
    return unavailable('upstream_error', `The AI provider returned an error (HTTP ${response.status}).`);
  }

  let data: unknown;
  try {
    data = await response.json();
  } catch {
    return unavailable('invalid_model_output', 'The AI provider returned an unreadable response.');
  }
  const verified = verifyExtraction(parseModelJson(readModelText(data)), safeResume, safeJd);
  if (!verified) {
    return unavailable('invalid_model_output', 'The AI response did not match the expected format.');
  }

  const result: AtsExtractResult = {
    status: 200,
    body: {
      available: true,
      provider: 'gemini',
      model,
      schemaVersion: AI_EXTRACTION_SCHEMA_VERSION,
      promptVersion: AI_EXTRACTION_PROMPT_VERSION,
      extraction: verified.extraction,
      droppedClaims: verified.droppedClaims,
      downgradedClaims: verified.downgradedClaims,
    },
  };
  if (serverCache.size >= AI_PIPELINE.serverCacheEntries) serverCache.delete(serverCache.keys().next().value as string);
  serverCache.set(key, result);
  return result;
}
