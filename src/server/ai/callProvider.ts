// ============================================================
// HireFlow — one AI call to one slot (provider + model + key).
// Speaks Gemini's own API or the OpenAI-compatible chat API (Groq, Cerebras, Mistral,
// OpenRouter, any AI_PROVIDER_<NAME>). Returns the model's text or a classified failure.
// Provider error bodies are read only to classify the failure; they are never returned,
// because they can echo request details.
// ============================================================

import type { AiSlot } from './config.js';
import { msUntilMidnight } from './slotState.js';

export type CallOutcome =
  | { kind: 'ok'; text: string }
  | { kind: 'rate_limited'; cooldownMs: number; daily: boolean }
  | { kind: 'auth' }
  | { kind: 'payment' }
  | { kind: 'model_missing' }
  | { kind: 'too_large' }
  | { kind: 'bad_request' }
  | { kind: 'server' }
  | { kind: 'timeout' }
  | { kind: 'network' }
  | { kind: 'unreadable' };

export interface CallOptions {
  fetchImpl: typeof fetch;
  timeoutMs: number;
  now: () => number;
  /** JSON schema for structured output (Gemini) and as a written hint for the other APIs. */
  responseSchema: unknown;
  /** Cap on the reply length; the router lowers it for providers with small per-minute token limits. */
  maxOutputTokens?: number;
  /** Gemini only. Left out, the model answers at once. */
  thinking?: ThinkingLevel;
}

const MAX_OUTPUT_TOKENS = 8192;
const DEFAULT_RATE_COOLDOWN_MS = 60_000;
const MAX_RATE_COOLDOWN_MS = 6 * 3_600_000;

async function bodyText(res: Response): Promise<string> {
  try {
    return (await res.text()).slice(0, 8000);
  } catch {
    return '';
  }
}

/** Retry-After as seconds or an HTTP date; Gemini also puts "retryDelay": "17s" in the body. */
export function retryAfterMs(res: Response, body: string, now: number): number | null {
  const header = res.headers.get('retry-after');
  if (header) {
    const secs = Number(header);
    if (Number.isFinite(secs) && secs >= 0) return secs * 1000;
    const at = Date.parse(header);
    if (Number.isFinite(at)) return Math.max(0, at - now);
  }
  const m = body.match(/"retryDelay"\s*:\s*"(\d+(?:\.\d+)?)s"/);
  if (m) return Number(m[1]) * 1000;
  return null;
}

/** True when a 429 says the day's quota is gone (not just the minute's). */
export function isDailyLimit(res: Response, body: string): boolean {
  if (/PerDay|per[\s_-]?day|daily|free-models-per-day/i.test(body)) return true;
  if (res.headers.get('x-ratelimit-remaining-requests') === '0') return true; // Groq: requests left today
  return false;
}

function classifyFailure(slot: AiSlot, res: Response, body: string, now: number): CallOutcome {
  const s = res.status;
  if (s === 429) {
    const daily = isDailyLimit(res, body);
    const hinted = retryAfterMs(res, body, now);
    const base = daily ? msUntilMidnight(slot.provider.dailyResetTimeZone, now) : hinted ?? DEFAULT_RATE_COOLDOWN_MS;
    return { kind: 'rate_limited', daily, cooldownMs: Math.min(MAX_RATE_COOLDOWN_MS, Math.max(1_000, Math.max(base, hinted ?? 0))) };
  }
  // Gemini answers an invalid key with 400 API_KEY_INVALID.
  if (s === 401 || s === 403 || /API_KEY_INVALID|API key not valid|invalid[_\s-]?api[_\s-]?key|incorrect api key/i.test(body)) {
    return { kind: 'auth' };
  }
  if (s === 402) return { kind: 'payment' };
  if (s === 404) return { kind: 'model_missing' };
  if (s === 413 || /context[_\s-]?length|too many tokens|maximum context|request too large|prompt is too long|reduce the length/i.test(body)) {
    return { kind: 'too_large' };
  }
  if (s >= 500) return { kind: 'server' };
  return { kind: 'bad_request' };
}

async function post(url: string, headers: Record<string, string>, body: unknown, opts: CallOptions): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), opts.timeoutMs);
  try {
    return await opts.fetchImpl(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

function geminiText(data: unknown): string {
  const candidates = (data as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> })?.candidates;
  const parts = (candidates?.[0]?.content?.parts || []) as Array<{ text?: string; thought?: boolean }>;
  // Thinking models may send their reasoning as separate parts; only the answer is read.
  return parts.map((p) => (typeof p?.text === 'string' && !p.thought ? p.text : '')).join('');
}

function chatText(data: unknown): string {
  const content = (data as { choices?: Array<{ message?: { content?: unknown } }> })?.choices?.[0]?.message?.content;
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) {
    return content.map((p) => (typeof (p as { text?: unknown })?.text === 'string' ? (p as { text: string }).text : '')).join('');
  }
  return '';
}

/** How long a Gemini 3 model may think before it answers. Flash-Lite does not think unless it is told to. */
export type ThinkingLevel = 'low' | 'medium' | 'high';

function geminiBody(prompt: string, schema: unknown, legacy: boolean, thinking?: ThinkingLevel) {
  const generationConfig = legacy
    ? { temperature: 0, responseMimeType: 'application/json', responseSchema: schema }
    : { temperature: 0, responseFormat: { text: { mimeType: 'application/json', schema } }, ...(thinking ? { thinkingConfig: { thinkingLevel: thinking } } : {}) };
  return { contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig };
}

/** Gemma on the Gemini API: the schema goes in the prompt; JSON output is asked for first, plain text after. */
const isGemma = (slot: AiSlot) => slot.provider.kind === 'gemini' && /^gemma-/i.test(slot.model);
function gemmaBody(prompt: string, schema: unknown, plain: boolean, maxTokens: number) {
  // "minimal" turns Gemma 4's thinking off. Left on, one short answer can take more than a minute.
  const generationConfig: Record<string, unknown> = { temperature: 0, maxOutputTokens: maxTokens, thinkingConfig: { thinkingLevel: 'minimal' } };
  if (!plain) generationConfig.responseMimeType = 'application/json';
  return { contents: [{ role: 'user', parts: [{ text: `${schemaInstruction(schema)}\n\n${prompt}` }] }], generationConfig };
}

function requestBody(slot: AiSlot, prompt: string, schema: unknown, retry: boolean, maxTokens: number, thinking?: ThinkingLevel) {
  if (isGemma(slot)) return gemmaBody(prompt, schema, retry, maxTokens);
  if (slot.provider.kind === 'gemini') return geminiBody(prompt, schema, retry, thinking);
  return chatBody(slot, prompt, schema, retry, maxTokens);
}

/** The OpenAI-compatible APIs get the schema as text: JSON mode guarantees JSON, not this shape. */
export function schemaInstruction(schema: unknown): string {
  return [
    'Reply with one JSON object only (no Markdown, no commentary) that follows this JSON schema exactly.',
    'Use null where a nullable field has no value.',
    JSON.stringify(schema),
  ].join('\n');
}

function chatBody(slot: AiSlot, prompt: string, schema: unknown, plain: boolean, maxTokens: number) {
  const body: Record<string, unknown> = {
    model: slot.model,
    temperature: 0,
    max_tokens: maxTokens,
    messages: [
      { role: 'system', content: schemaInstruction(schema) },
      { role: 'user', content: prompt },
    ],
  };
  if (!plain) {
    body.response_format = { type: 'json_object' };
    // Reasoning models spend free-tier tokens on hidden reasoning; keep it short.
    if (/gpt-oss/i.test(slot.model)) body.reasoning_effort = 'low';
    else if (slot.provider.id === 'groq' && /^qwen\//i.test(slot.model)) body.reasoning_effort = 'none';
  }
  return body;
}

/** Calls one slot once (plus one retry in a plainer request format if the first is rejected as a bad request). */
export async function callSlot(slot: AiSlot, prompt: string, opts: CallOptions): Promise<CallOutcome> {
  const isGemini = slot.provider.kind === 'gemini';
  const maxTokens = Math.max(256, Math.min(MAX_OUTPUT_TOKENS, Math.floor(opts.maxOutputTokens ?? MAX_OUTPUT_TOKENS)));
  const url = isGemini
    ? `${slot.provider.baseUrl}/${encodeURIComponent(slot.model)}:generateContent`
    : `${slot.provider.baseUrl}/chat/completions`;
  const headers: Record<string, string> = { ...(slot.provider.extraHeaders || {}) };
  if (slot.key) {
    if (isGemini) headers['x-goog-api-key'] = slot.key;
    else headers.Authorization = `Bearer ${slot.key}`;
  }

  let res: Response;
  let body = '';
  try {
    res = await post(url, headers, requestBody(slot, prompt, opts.responseSchema, false, maxTokens, opts.thinking), opts);
    // Gemma can also answer a JSON-mode request with a server error; the plain format gets one try.
    if (res.status === 400 || res.status === 422 || (isGemma(slot) && res.status === 500)) {
      body = await bodyText(res);
      const first = classifyFailure(slot, res, body, opts.now());
      if (first.kind !== 'bad_request' && first.kind !== 'server') return first;
      // Older Gemini models want the legacy JSON fields; some OpenAI-compatible models reject JSON mode.
      res = await post(url, headers, requestBody(slot, prompt, opts.responseSchema, true, maxTokens), opts);
      body = '';
    }
  } catch (err) {
    return (err as { name?: string })?.name === 'AbortError' ? { kind: 'timeout' } : { kind: 'network' };
  }

  if (!res.ok) {
    if (!body) body = await bodyText(res);
    return classifyFailure(slot, res, body, opts.now());
  }
  let data: unknown;
  try {
    data = await res.json();
  } catch {
    return { kind: 'unreadable' };
  }
  const text = isGemini ? geminiText(data) : chatText(data);
  return text.trim() ? { kind: 'ok', text } : { kind: 'unreadable' };
}
