// ============================================================
// HireFlow — browser client for POST /api/ats/extract
// Redacts name, email, phone and links before the request, and
// restores them in the returned quotes for on-screen display only.
// ============================================================

import { extractContactInfo } from '@/features/ats/engine/contactExtractor';
import { redactPii, restorePii, type PiiReplacement } from './piiRedaction';
import type { AiExtraction } from './extractionContract';
import type { AtsExtractResponse } from '@/server/atsExtractHandler';
import { noteScanCount } from './scanCount';
import { AI_PIPELINE } from '@/config/aiPipeline';

/** The signed-in user's Supabase access token, or null for a guest (AI reading needs sign-in). */
export async function currentAccessToken(): Promise<string | null> {
  try {
    const { isSupabaseRuntimeConfigured, getSupabase } = await import('@/features/auth/supabaseClient');
    if (!isSupabaseRuntimeConfigured()) return null;
    const { data } = await (await getSupabase()).auth.getSession();
    return data.session?.access_token ?? null;
  } catch {
    return null;
  }
}

/** Session cache: the same resume + JD is read once, which keeps free-tier quota for new scans. */
const cache = new Map<string, AiEvidenceOutcome & { ok: true }>();
function cacheKey(a: string, b: string): string {
  let h = 5381;
  const s = `${a}\u0000${b}`;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return `${s.length}:${h}`;
}
export function clearAiEvidenceCache(): void {
  cache.clear();
}

export type AiEvidenceOutcome =
  | { ok: true; provider: string; model: string; extraction: AiExtraction; droppedClaims: number; downgradedClaims: number; redactedFields: number }
  | { ok: false; reason: string; message: string };

function restoreExtraction(extraction: AiExtraction, replacements: PiiReplacement[]): AiExtraction {
  const r = (t: string | null) => (t === null ? null : restorePii(t, replacements));
  return {
    jdRequirements: extraction.jdRequirements.map((x) => ({ ...x, jdQuote: restorePii(x.jdQuote, replacements) })),
    matches: extraction.matches.map((x) => ({ ...x, resumeQuote: r(x.resumeQuote), note: r(x.note) })),
    resumeSkills: extraction.resumeSkills.map((x) => ({ ...x, resumeQuote: restorePii(x.resumeQuote, replacements) })),
    ...(extraction.facts
      ? {
          facts: {
            jobs: extraction.facts.jobs.map((x) => ({ ...x, quote: restorePii(x.quote, replacements), dateQuote: r(x.dateQuote) })),
            degrees: extraction.facts.degrees.map((x) => ({ ...x, quote: restorePii(x.quote, replacements) })),
            notAsked: extraction.facts.notAsked.map((x) => restorePii(x, replacements)),
          },
        }
      : {}),
  };
}

export async function requestAiEvidence(
  resumeText: string,
  jdText: string,
  options?: { candidateName?: string | null; fetchImpl?: typeof fetch; timeoutMs?: number; accessToken?: string | null }
): Promise<AiEvidenceOutcome> {
  const fetchImpl = options?.fetchImpl ?? fetch;
  let detectedName: string | null = null;
  try {
    detectedName = extractContactInfo(resumeText).name || null;
  } catch {
    detectedName = null;
  }
  const names = [options?.candidateName, detectedName];
  const resume = redactPii(resumeText, { names });
  const jd = redactPii(jdText, { names });

  const key = cacheKey(resume.text, jd.text);
  const cached = cache.get(key);
  if (cached) return cached;

  const token = options?.accessToken !== undefined ? options.accessToken : await currentAccessToken();
  let response: Response;
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), options?.timeoutMs ?? AI_PIPELINE.requestTimeoutMs) : null;
  try {
    response = await fetchImpl('/api/ats/extract', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify({ resumeText: resume.text, jdText: jd.text, ...(AI_PIPELINE.factSheet ? { facts: true } : {}) }),
      signal: controller?.signal,
    });
  } catch {
    if (controller?.signal.aborted) {
      return { ok: false, reason: 'timeout', message: 'The AI reading took too long, so this scan used the rule engine alone.' };
    }
    return { ok: false, reason: 'network', message: 'Could not reach the HireFlow AI service.' };
  } finally {
    if (timer) clearTimeout(timer);
  }

  let body: AtsExtractResponse | null = null;
  try {
    body = (await response.json()) as AtsExtractResponse;
  } catch {
    body = null;
  }
  if (response.status === 404 || !body) {
    return {
      ok: false,
      reason: 'not_deployed',
      message: 'The AI service is not running on this deployment. Start the app with npm run dev, or deploy the /api function.',
    };
  }
  // Every page that reads with AI shows the same count.
  if ('scans' in body) noteScanCount(body.scans);
  if (!body.available) {
    return { ok: false, reason: body.reason, message: body.message };
  }
  const replacements = [...resume.replacements, ...jd.replacements];
  const outcome: AiEvidenceOutcome & { ok: true } = {
    ok: true,
    provider: typeof body.provider === 'string' ? body.provider : 'gemini',
    model: body.model,
    extraction: restoreExtraction(body.extraction, replacements),
    droppedClaims: body.droppedClaims,
    downgradedClaims: body.downgradedClaims ?? 0,
    redactedFields: resume.replacements.length,
  };
  if (cache.size >= AI_PIPELINE.cacheEntries) cache.delete(cache.keys().next().value as string);
  cache.set(key, outcome);
  return outcome;
}
