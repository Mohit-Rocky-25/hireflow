// Browser side of the AI rewrites: contact details are removed first, and every version is checked again here.
import { extractContactInfo } from '@/features/ats/engine/contactExtractor';
import { AI_PIPELINE } from '@/config/aiPipeline';
import type { RewriteResponse } from '@/server/rewriteHandler';
import { currentAccessToken } from './aiExtractionClient';
import { redactPii, restorePii } from './piiRedaction';
import { checkVersion, REWRITE_LIMITS, REWRITE_TASK, type RewriteRequest } from './rewriteContract';

export interface RewriteInput {
  role: string;
  asks: string[];
  lines: Array<{ originalBullet: string; heading?: string }>;
  resumeText: string;
}
export type RewriteOutcome =
  | { ok: true; lines: Record<string, { versions: Array<{ text: string; checks: string[] }>; tip: string; leave?: boolean }> }
  | { ok: false; reason: string; message: string };

const done = new Map<string, RewriteOutcome & { ok: true }>();
export function clearRewriteCache(): void {
  done.clear();
}

export async function requestRewrites(input: RewriteInput, options?: { fetchImpl?: typeof fetch; accessToken?: string | null }): Promise<RewriteOutcome> {
  let name: string | null = null;
  try {
    name = extractContactInfo(input.resumeText).name || null;
  } catch {
    name = null;
  }
  const hide = (t: string) => redactPii(t, { names: [name] });
  const L = REWRITE_LIMITS;
  const chosen = input.lines
    .map((l) => ({ original: l.originalBullet, line: hide(l.originalBullet), heading: hide((l.heading ?? '').slice(0, L.headingChars)) }))
    .filter((l) => l.line.text.length >= 8 && l.line.text.length <= L.lineChars)
    .slice(0, L.lines);
  if (chosen.length === 0) return { ok: false, reason: 'nothing', message: 'There are no lines to rewrite.' };
  const request: RewriteRequest = {
    role: hide(input.role).text.slice(0, L.roleChars),
    asks: input.asks.slice(0, L.asks).map((a) => a.slice(0, L.askChars)),
    targets: chosen.map((l, i) => ({ id: `L${i + 1}`, heading: l.heading.text, line: l.line.text })),
  };
  const body = JSON.stringify({ task: REWRITE_TASK, ...request });
  const known = done.get(body);
  if (known) return known;

  const token = options?.accessToken !== undefined ? options.accessToken : await currentAccessToken();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), AI_PIPELINE.writeClientTimeoutMs);
  try {
    const res = await (options?.fetchImpl ?? fetch)('/api/ats/extract', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body,
      signal: controller.signal,
    });
    const got = (await res.json()) as RewriteResponse;
    if (!got.available) return { ok: false, reason: got.reason ?? 'upstream_error', message: got.message ?? 'The rewrites are not ready. Try again in a minute.' };
    const lines: (RewriteOutcome & { ok: true })['lines'] = {};
    for (const l of Array.isArray(got.lines) ? got.lines : []) {
      const i = request.targets.findIndex((t) => t.id === l.id);
      if (i < 0) continue;
      const put = (t: string) => restorePii(t, [...chosen[i].line.replacements, ...chosen[i].heading.replacements]);
      const versions = (l.versions ?? []).flatMap((v) => {
        const checks = checkVersion(v.text, request.targets[i]);
        return checks ? [{ text: put(v.text), checks: checks.map(put) }] : [];
      });
      lines[chosen[i].original] = { versions, tip: put(l.tip ?? ''), ...(l.leave ? { leave: true } : {}) };
    }
    if (Object.keys(lines).length === 0) return { ok: false, reason: 'invalid_model_output', message: 'The AI answer could not be used. Try again.' };
    const out = { ok: true as const, lines };
    if (done.size >= AI_PIPELINE.cacheEntries) done.delete(done.keys().next().value as string);
    done.set(body, out);
    return out;
  } catch {
    return { ok: false, reason: controller.signal.aborted ? 'timeout' : 'network', message: 'The rewrites took too long. Your score is not affected. Try again.' };
  } finally {
    clearTimeout(timer);
  }
}
