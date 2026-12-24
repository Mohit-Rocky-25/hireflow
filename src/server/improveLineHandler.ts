// ============================================================
// HireFlow — server side of "Improve this line", served by the same POST /api/ats/extract function.
// Same keys, sign-in, daily limits and router as the AI reading. The answer is returned only when it holds nothing
// the person did not write (lib/ai/improveLineContract.ts).
// ============================================================

import { redactPii } from '../lib/ai/piiRedaction.js';
import { parseModelJson } from '../lib/ai/extractionContract.js';
import { buildImprovePrompt, IMPROVE_LINE_SCHEMA, MAX_ANSWER_CHARS, MAX_LINE_CHARS, verifyImprovedLines } from '../lib/ai/improveLineContract.js';
import { refundAiCall, reserveAiCall, redisConfig } from './aiQuota.js';
import { readAiPipelineConfig } from './ai/config.js';
import { routeAiRequest } from './ai/router.js';
import { upstashSlotStore } from './ai/slotState.js';
import type { AtsExtractEnv } from './atsExtractHandler.js';

export type ImproveLineResponse =
  | { available: true; versions: string[] }
  | { available: false; reason: string; message: string };

const no = (status: number, reason: string, message: string): { status: number; body: ImproveLineResponse } => ({ status, body: { available: false, reason, message } });

export async function handleImproveLine(
  payload: Record<string, unknown>,
  env: AtsExtractEnv,
  takeSlot: (perMinute: number) => boolean,
  fetchImpl: typeof fetch = fetch
): Promise<{ status: number; body: ImproveLineResponse }> {
  const line = typeof payload.line === 'string' ? payload.line.trim() : '';
  const answer = typeof payload.answer === 'string' ? payload.answer.trim() : '';
  const role = typeof payload.role === 'string' ? payload.role : '';
  if (line.length < 8 || line.length > MAX_LINE_CHARS || answer.length > MAX_ANSWER_CHARS) return no(400, 'bad_request', 'Send one resume line and a short answer.');
  const config = readAiPipelineConfig(env);
  if (config.slots.length === 0) return no(200, 'not_configured', 'AI is not configured on this server.');
  if (!takeSlot(config.instanceCallsPerMinute)) return no(200, 'rate_limited', 'HireFlow AI is busy right now. Try again in a minute.');

  const visitor = env.VISITOR_KEY ?? null;
  const at = new Date();
  const quota = await reserveAiCall(env, { site: config.dailySiteLimit, person: config.dailyPersonLimit }, visitor, fetchImpl, at);
  if (!quota.allowed) return no(200, 'rate_limited', quota.message);
  const input = { line: redactPii(line).text, answer: redactPii(answer).text, role: redactPii(role).text };
  const routed = await routeAiRequest<string[]>(config, {
    prompt: buildImprovePrompt(input),
    responseSchema: IMPROVE_LINE_SCHEMA,
    accept: (text) => verifyImprovedLines(parseModelJson(text), input),
    fetchImpl,
    store: upstashSlotStore(redisConfig(env), fetchImpl),
  });
  if (!routed.ok) {
    if (quota.shared && routed.reason !== 'invalid_model_output') await refundAiCall(env, visitor, fetchImpl, at);
    return no(200, routed.reason, routed.reason === 'invalid_model_output' ? 'The AI could not improve this line without adding something you did not write, so nothing was changed.' : 'HireFlow AI could not answer right now. Your own version above is ready to use.');
  }
  return { status: 200, body: { available: true, versions: routed.value } };
}
