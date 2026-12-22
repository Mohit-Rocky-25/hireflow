// Requirement preview for the Confirm Requirements step. It runs the job-description analyser, so it
// lives apart from the Resume Checker controller and loads only when the step opens.
import { analyzeJobDescription } from '../engine/jdAnalyzer';
import { repairJobText } from '../engine/pastedText';
import type { JdAnalysis } from '../engine/types';
import type { ExtractedRequirement } from '../../../lib/ats/types';

export interface ModalParsedJdPreview {
  extractedRequirements: ExtractedRequirement[];
  unrecognizedRequirements: ExtractedRequirement[];
  analysis: JdAnalysis;
}

/**
 * Canonical JD requirement preview for ConfirmRequirementsModal.
 * Uses the exact same `analyzeJobDescription()` logic as `runAtsEngine()`.
 */
export function previewJdRequirementsForModal(
  jdText: string,
  confirmedList?: Array<{ text: string; type: 'must' | 'nice' }>
): ModalParsedJdPreview {
  const analysis = analyzeJobDescription(repairJobText(jdText), confirmedList);
  const extractedRequirements: ExtractedRequirement[] = analysis.requiredSkills.map((req) => ({
    id: req.skillId,
    text: req.canonical,
    canonical: req.canonical,
    type: req.required === 'must' ? 'must' : 'nice',
    confidence: 'high',
    sourceSentence: req.sourceSentence || req.canonical,
    inTaxonomy: true,
  }));
  const unrecognizedRequirements: ExtractedRequirement[] = (analysis.unresolvedRequirements || []).map(
    (u, idx) => ({
      id: `unresolved_${idx}`,
      text: u.rawText,
      canonical: u.rawText,
      type: u.required === 'must' ? 'must' : 'nice',
      confidence: 'low',
      sourceSentence: u.reason,
      inTaxonomy: false,
    })
  );

  return {
    extractedRequirements,
    unrecognizedRequirements,
    analysis,
  };
}
