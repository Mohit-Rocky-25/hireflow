// ============================================================
// HireFlow — server side of the AI rewrites, served by the same POST /api/ats/extract function.
// One request holds a scan's weak lines and what the job asks for, never the whole resume. Same keys, sign-in and router
// as the AI reading, with the writing models first. Only versions that pass the fact check are returned
// (lib/ai/rewriteContract.ts).
// ============================================================

import { redactPii } from '../lib/ai/piiRedaction.js';
import { parseModelJson } from '../lib/ai/extractionContract.js';
import { buildRewritePrompt, readRewriteRequest, REWRITE_SCHEMA, verifyRewrites, type LineRewrite } from '../lib/ai/rewriteContract.js';
import { reserveAiCall, redisConfig } from './aiQuota.js';
import { readAiPipelineConfig, writerConfig } from './ai/config.js';
import { routeAiRequest } from './ai/router.js';
import { upstashSlotStore } from './ai/slotState.js';
import type { AtsExtractEnv } from './atsExtractHandler.js';

export type RewriteResponse =
  | { available: true; provider: string; model: string; lines: LineRewrite[] }
  | { available: false; reason: string; message: string };

const no = (status: number, reason: string, message: string): { status: number; body: RewriteResponse } => ({ status, body: { available: false, reason, message } });
const BUSY = 'HireFlow AI is busy right now, so the rewrites are not ready. Your score is not affected. Try again in a minute.';

export async function handleRewriteLines(
  payload: Record<string, unknown>,
  env: AtsExtractEnv,
  takeSlot: (perMinute: number) => boolean,
  fetchImpl: typeof fetch = fetch
): Promise<{ status: number; body: RewriteResponse }> {
  const asked = readRewriteRequest(payload);
  if (!asked) return no(400, 'bad_request', 'Send one to ten resume lines.');
  const config = readAiPipelineConfig(env);
  if (config.slots.length === 0) return no(200, 'not_configured', 'AI is not configured on this server.');
  if (!takeSlot(config.instanceCallsPerMinute)) return no(200, 'rate_limited', BUSY);
  const quota = await reserveAiCall(env, config.daily, env.VISITOR_KEY ?? null, { use: 'rewrite' }, fetchImpl);
  if (!quota.allowed) return no(200, 'daily_limit', quota.message);

  // The browser already removed contact details; done again so a direct call cannot send them on.
  const safe = (t: string) => redactPii(t).text;
  const request = { role: safe(asked.role), asks: asked.asks.map(safe), targets: asked.targets.map((t) => ({ ...t, heading: safe(t.heading), line: safe(t.line) })) };
  const routed = await routeAiRequest<LineRewrite[]>(writerConfig(config, env), {
    prompt: buildRewritePrompt(request),
    responseSchema: REWRITE_SCHEMA,
    accept: (text) => verifyRewrites(parseModelJson(text), request),
    fetchImpl,
    store: upstashSlotStore(redisConfig(env), fetchImpl),
  });
  if (!routed.ok) {
    await quota.refund(routed.reason === 'invalid_model_output' ? 'person' : 'both');
    return no(200, routed.reason, routed.reason === 'invalid_model_output' ? 'The AI could not reword these lines without adding something you did not write, so nothing is shown. Try again.' : BUSY);
  }
  return { status: 200, body: { available: true, provider: routed.slot.provider.id, model: routed.slot.model, lines: routed.value } };
}
