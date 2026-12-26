// The list for the confirm step. It runs the engine, so it lives apart from the Resume Checker controller and loads only
// when the step opens.
import { runAtsEngine } from '../engine';
import { repairJobText, repairResumeText } from '../engine/pastedText';
import { asksShown, type ConfirmedAsk } from '../v6/confirmBox';
import { quoteLine } from '../v6/labels';
import { normalizeText } from '../../../lib/text/normalize';
import type { ExtractedRequirement } from '../../../lib/ats/types';

export interface ModalParsedJdPreview {
  extractedRequirements: ExtractedRequirement[];
  unrecognizedRequirements: ExtractedRequirement[];
}

/**
 * The rows the report will score, read by the same engine from the same two texts, so the box and the report can never
 * list different skills. `confirmed` is an earlier edit of the box, shown again as it was left. Null when the texts
 * cannot be read: the scan then says why.
 */
export function previewJdRequirementsForModal(resumeText: string, jdText: string, confirmed?: ConfirmedAsk[] | null): ModalParsedJdPreview | null {
  const out = runAtsEngine(repairResumeText(normalizeText(resumeText)), repairJobText(normalizeText(jdText)), { today: new Date(), ...(confirmed ? { confirmedRequirements: confirmed, confirmedInBox: true } : {}) });
  const v6 = out.success ? out.result.v6 : null;
  if (!v6) return null;
  return {
    extractedRequirements: asksShown(v6, confirmed ?? []).map((a) => ({ id: a.id ?? '', text: a.text, canonical: a.text, type: a.type, confidence: 'high', sourceSentence: quoteLine(a.source), inTaxonomy: true })),
    unrecognizedRequirements: v6.unrecognized.map((u, i) => ({ id: `unknown_${i}`, text: u.term, canonical: u.term, type: u.tag === 'required' ? 'must' : 'nice', confidence: 'low', sourceSentence: quoteLine(u.jdQuote), inTaxonomy: false })),
  };
}
