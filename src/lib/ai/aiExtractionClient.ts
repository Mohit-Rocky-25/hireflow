// ============================================================
// HireFlow — browser client for POST /api/ats/extract
// Redacts name, email, phone and links before the request, and
// restores them in the returned quotes for on-screen display only.
// ============================================================

import { extractContactInfo } from '@/features/ats/engine/contactExtractor';
import { redactPii, restorePii, type PiiReplacement } from './piiRedaction';
import type { AiExtraction } from './extractionContract';
import type { AtsExtractResponse } from '@/server/atsExtractHandler';

export type AiEvidenceOutcome =
  | { ok: true; model: string; extraction: AiExtraction; droppedClaims: number; downgradedClaims: number; redactedFields: number }
  | { ok: false; reason: string; message: string };

function restoreExtraction(extraction: AiExtraction, replacements: PiiReplacement[]): AiExtraction {
  const r = (t: string | null) => (t === null ? null : restorePii(t, replacements));
  return {
    jdRequirements: extraction.jdRequirements.map((x) => ({ ...x, jdQuote: restorePii(x.jdQuote, replacements) })),
    matches: extraction.matches.map((x) => ({ ...x, resumeQuote: r(x.resumeQuote), note: r(x.note) })),
    resumeSkills: extraction.resumeSkills.map((x) => ({ ...x, resumeQuote: restorePii(x.resumeQuote, replacements) })),
  };
}

export async function requestAiEvidence(
  resumeText: string,
  jdText: string,
  options?: { candidateName?: string | null; fetchImpl?: typeof fetch }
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

  let response: Response;
  try {
    response = await fetchImpl('/api/ats/extract', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ resumeText: resume.text, jdText: jd.text }),
    });
  } catch {
    return { ok: false, reason: 'network', message: 'Could not reach the HireFlow AI service.' };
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
  if (!body.available) {
    return { ok: false, reason: body.reason, message: body.message };
  }
  const replacements = [...resume.replacements, ...jd.replacements];
  return {
    ok: true,
    model: body.model,
    extraction: restoreExtraction(body.extraction, replacements),
    droppedClaims: body.droppedClaims,
    downgradedClaims: body.downgradedClaims ?? 0,
    redactedFields: resume.replacements.length,
  };
}
