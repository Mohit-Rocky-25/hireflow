// Browser side of "Improve this line": contact details are removed first, and the answer is checked again here.
import { currentAccessToken } from './aiExtractionClient';
import { redactPii, restorePii } from './piiRedaction';
import { addsNothing, IMPROVE_LINE_TASK, type ImproveLineInput } from './improveLineContract';
import type { ImproveLineResponse } from '@/server/improveLineHandler';

const TIMEOUT_MS = 20_000;
export type ImproveOutcome = { ok: true; versions: string[] } | { ok: false; reason: string; message: string };

export async function improveLine(input: ImproveLineInput, options?: { fetchImpl?: typeof fetch; accessToken?: string | null }): Promise<ImproveOutcome> {
  const line = redactPii(input.line);
  const answer = redactPii(input.answer);
  const token = options?.accessToken !== undefined ? options.accessToken : await currentAccessToken();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await (options?.fetchImpl ?? fetch)('/api/ats/extract', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify({ task: IMPROVE_LINE_TASK, line: line.text, answer: answer.text, role: input.role ?? '' }),
      signal: controller.signal,
    });
    const body = (await res.json()) as ImproveLineResponse;
    if (!body.available) return { ok: false, reason: body.reason, message: body.message };
    const versions = body.versions.map((v) => restorePii(v, [...line.replacements, ...answer.replacements])).filter((v) => addsNothing(v, input));
    return versions.length > 0 ? { ok: true, versions } : { ok: false, reason: 'invalid_model_output', message: 'The AI added something you did not write, so its version was dropped.' };
  } catch {
    return { ok: false, reason: controller.signal.aborted ? 'timeout' : 'network', message: 'HireFlow AI could not be reached. Your own version is ready to use.' };
  } finally {
    clearTimeout(timer);
  }
}
