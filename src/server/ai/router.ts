// ============================================================
// HireFlow — the AI router. One request walks the configured slots (provider + model + key) in
// order, skipping any that are resting, over their per-minute or per-day free limit, or too small
// for this prompt, and stops at the first answer that passes `accept` (quote verification).
// Every failure moves on to the next key, then the next provider. When nothing is left it returns
// a reason, and the caller runs the rule engine alone. It never throws for a provider failure.
// ============================================================

import type { AiPipelineConfig, AiSlot } from './config.js';
import { callSlot, type CallOutcome, type ThinkingLevel } from './callProvider.js';
import {
  localBlock,
  recordLocalAttempt,
  rotatedSlots,
  setLocalCooldown,
  type SharedSlotStore,
} from './slotState.js';

export type RouteFailure = 'rate_limited' | 'upstream_error' | 'invalid_model_output' | 'timeout';

export type RouteResult<T> =
  | { ok: true; value: T; slot: AiSlot; attempts: number }
  | { ok: false; reason: RouteFailure; message: string; attempts: number; trail: string[] };

export interface RouteOptions<T> {
  prompt: string;
  responseSchema: unknown;
  /** Checks a model's text (parse + quote verification); null means "unusable, try the next slot". */
  accept: (text: string) => T | null;
  fetchImpl: typeof fetch;
  thinking?: ThinkingLevel;
  store?: SharedSlotStore | null;
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
}

/** Rest periods after each kind of failure. */
export const COOLDOWN_MS = {
  auth: 6 * 3_600_000,
  payment: 24 * 3_600_000,
  modelMissing: 6 * 3_600_000,
  badRequest: 10 * 60_000,
  transient: 30_000,
} as const;

const OUTPUT_TOKEN_RESERVE = 2_500;
/** A full reading of a long JD needs about this many output tokens; less room means a cut-off answer. */
const MIN_OUTPUT_ROOM = 2_000;
const CHARS_PER_TOKEN = 3.5;

/** Rough token count for a prompt plus the schema text the chat APIs receive. */
export function estimateRequestTokens(prompt: string, schema: unknown): number {
  return Math.ceil((prompt.length + JSON.stringify(schema).length) / CHARS_PER_TOKEN);
}

const realSleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

function trailLine(slot: AiSlot, outcome: string): string {
  // Provider, model and key fingerprint only: safe for logs.
  return `${slot.provider.id}/${slot.model}/${slot.keyFingerprint || 'local'}: ${outcome}`;
}

export async function routeAiRequest<T>(config: AiPipelineConfig, opts: RouteOptions<T>): Promise<RouteResult<T>> {
  const now = opts.now ?? Date.now;
  const sleep = opts.sleep ?? realSleep;
  const started = now();
  const trail: string[] = [];
  const shared = opts.store ? await opts.store.read(config.slots, now()) : null;
  const promptTokens = estimateRequestTokens(opts.prompt, opts.responseSchema);

  const skipGroups = new Set<string>(); // provider:model pairs ruled out for this request
  let attempts = 0;
  let sawRateLimit = 0;
  let sawInvalid = 0;
  let sawTimeout = 0;
  let sawServer = 0;
  let sawOther = 0;

  const ordered = rotatedSlots(config.slots);
  const usable = (slot: AiSlot, at: number): boolean => {
    if (skipGroups.has(`${slot.provider.id}:${slot.model}`)) return false;
    if (localBlock(slot, at)) return false;
    if (shared?.cooling.has(slot.id)) return false;
    if (slot.rpd > 0 && (shared?.dayCounts.get(slot.id) ?? 0) >= slot.rpd) return false;
    return true;
  };

  const cool = async (slot: AiSlot, ms: number, reason: string) => {
    setLocalCooldown(slot, ms, now());
    if (opts.store) await opts.store.cool(slot, ms, reason);
  };

  for (let i = 0; i < ordered.length; i++) {
    const slot = ordered[i];
    const group = `${slot.provider.id}:${slot.model}`;
    if (attempts >= config.maxAttempts) break;
    const elapsed = now() - started;
    const remaining = config.totalBudgetMs - elapsed;
    if (remaining < 1_500) break;
    if (!usable(slot, now())) {
      if (!skipGroups.has(group)) sawRateLimit += 1;
      continue;
    }
    // Free tiers with small token limits (Groq's 8K, Gemma's 16K per minute) cannot take a long resume + JD.
    const room = slot.maxRequestTokens - promptTokens;
    if (room < MIN_OUTPUT_ROOM) {
      skipGroups.add(group);
      trail.push(trailLine(slot, 'skipped, prompt too long for this free tier'));
      continue;
    }

    let retriedHere = false;
    for (;;) {
      attempts += 1;
      recordLocalAttempt(slot, now());
      const timeoutMs = Math.max(1_000, Math.min(config.attemptTimeoutMs, config.totalBudgetMs - (now() - started)));
      const outcome: CallOutcome = await callSlot(slot, opts.prompt, {
        fetchImpl: opts.fetchImpl,
        timeoutMs,
        now,
        responseSchema: opts.responseSchema,
        maxOutputTokens: Math.min(OUTPUT_TOKEN_RESERVE * 3, room),
        thinking: opts.thinking,
      });
      if (opts.store) await opts.store.count(slot, now());

      if (outcome.kind === 'ok') {
        const value = opts.accept(outcome.text);
        if (value !== null) return { ok: true, value, slot, attempts };
        sawInvalid += 1;
        trail.push(trailLine(slot, 'answer failed verification'));
        break;
      }
      trail.push(trailLine(slot, outcome.kind));
      if (outcome.kind === 'rate_limited') {
        sawRateLimit += 1;
        await cool(slot, outcome.cooldownMs, outcome.daily ? 'daily' : 'rate');
        break;
      }
      if (outcome.kind === 'auth') {
        sawOther += 1;
        await cool(slot, COOLDOWN_MS.auth, 'auth');
        break;
      }
      if (outcome.kind === 'payment') {
        sawOther += 1;
        await cool(slot, COOLDOWN_MS.payment, 'payment');
        break;
      }
      if (outcome.kind === 'model_missing') {
        sawOther += 1;
        skipGroups.add(group);
        for (const s of config.slots) if (s.provider.id === slot.provider.id && s.model === slot.model) setLocalCooldown(s, COOLDOWN_MS.modelMissing, now());
        break;
      }
      if (outcome.kind === 'too_large') {
        sawOther += 1;
        skipGroups.add(group);
        break;
      }
      if (outcome.kind === 'bad_request') {
        sawOther += 1;
        await cool(slot, COOLDOWN_MS.badRequest, 'bad_request');
        break;
      }
      if (outcome.kind === 'unreadable') {
        sawInvalid += 1;
        break;
      }
      // server, timeout, network: usually brief. Retry the same slot once only when no other slot is left.
      if (outcome.kind === 'timeout') sawTimeout += 1;
      else sawServer += 1;
      const othersLeft = ordered.slice(i + 1).some((s) => usable(s, now()));
      const budgetLeft = config.totalBudgetMs - (now() - started) - config.retryDelayMs;
      if (!retriedHere && !othersLeft && attempts < config.maxAttempts && budgetLeft >= 3_000 && outcome.kind !== 'timeout') {
        retriedHere = true;
        await sleep(config.retryDelayMs);
        continue;
      }
      await cool(slot, COOLDOWN_MS.transient, outcome.kind);
      break;
    }
  }

  const fail = (reason: RouteFailure, message: string): RouteResult<T> => ({ ok: false, reason, message, attempts, trail });
  if (attempts === 0) {
    return fail('rate_limited', 'Every free AI key is resting or at its limit right now, so this scan used the rule engine alone. Try again in a minute.');
  }
  if (sawInvalid > 0 && sawServer + sawTimeout === 0) {
    return fail('invalid_model_output', 'The AI response did not match the expected format.');
  }
  if (sawServer > 0) {
    return fail('upstream_error', 'The AI provider is overloaded or unreachable right now, so this scan used the rule engine alone. Try again in a minute.');
  }
  if (sawTimeout > 0) return fail('timeout', 'The AI provider did not respond in time.');
  if (sawRateLimit > 0 && sawOther === 0) {
    return fail('rate_limited', 'The free AI quota is used up for now, so this scan used the rule engine alone. Try again later.');
  }
  return fail('upstream_error', 'No AI provider could answer right now, so this scan used the rule engine alone.');
}
