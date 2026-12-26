// The read-quality and domain notices shown above the Fit score, as text, for the screen and the download.
import type { AtsEngineResult } from '../../engine/types';

export interface RoasterNotice {
  id: 'ai_fallback' | 'low_read' | 'limited';
  title: string;
  text: string;
  extra: string[];
}

export function roasterNotices(result: AtsEngineResult): RoasterNotice[] {
  const limited =
    (result.domainCapability && result.domainCapability.tier !== 'supported') ||
    (result.jdState && result.jdState !== 'supported_technical');
  // Only a file that was hard to read: the evidence layer's other doubts are about its own score, which is not shown.
  const lowRead = Boolean(result.parseQuality) && result.parseQuality !== 'High';
  // AI reading was asked for but did not run (quota, outage, no key): say so next to the score.
  const pipeline = (result as any).evidencePipeline as { mode?: string; reason?: string } | undefined;
  const aiFellBack = Boolean(pipeline && pipeline.mode !== 'ai+rules' && pipeline.reason);
  const out: RoasterNotice[] = [];
  if (aiFellBack) out.push({ id: 'ai_fallback', title: 'Rule engine only for this scan: ', text: pipeline!.reason!, extra: [] });
  if (lowRead) out.push({ id: 'low_read', title: 'Parts of your resume were hard to read: ', text: 'the layout may have mixed up some lines, so a skill can show as not found when it is there. Use one column without tables or text boxes, or paste the text, and check again.', extra: [] });
  if (limited) {
    const extra: string[] = [];
    if (result.applicationGuidance === 'Insufficient evidence to evaluate') extra.push('Insufficient evidence to evaluate this post reliably; treat the Fit score as a rough guide.');
    const unresolved = result.jobAnalysis?.unresolvedRequirements ?? [];
    if (unresolved.length > 0) extra.push(`Clauses HireFlow could not map: ${unresolved.map((u) => u.rawText).join('; ')}`);
    out.push({
      id: 'limited',
      title: `${result.domainCapability?.label || 'Domain coverage'} (${result.domainCapability?.tier || 'limited'}): `,
      text:
        result.jdState === 'preferred_only'
          ? `Preferred-only JD: the post lists no Required skills, so the Fit score comes from its Preferred and Duties items. ${result.domainCapability?.reason || ''}`.trim()
          : result.domainCapability?.reason || 'HireFlow can read only part of this post.',
      extra,
    });
  }
  return out;
}
