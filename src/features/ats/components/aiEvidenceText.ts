// "How we read your resume", as text, for the panel and the downloaded report.
import type { MatchStatus, RequirementPriority } from '@/lib/ai/extractionContract';
import type { EvidencePipelineReport } from '@/features/ats/engine/aiEvidenceMerge';
import type { RequirementRow } from '@/features/ats/v6/types';
import { aiProviderLabel, aiReadingSource } from '@/lib/ai/providerLabels';

export const AI_STATUS_LABEL: Record<MatchStatus, string> = {
  demonstrated: 'Shown in your work',
  mentioned: 'Listed only',
  missing: 'Not found',
};

export const AI_PRIORITY_LABEL: Record<RequirementPriority, string> = {
  must: 'Must-have',
  nice: 'Preferred',
  context: 'Background only',
};

const PRIORITY_ORDER: Record<RequirementPriority, number> = { must: 0, nice: 1, context: 2 };

export function aiReadIntro(report?: EvidencePipelineReport): string {
  if (report?.mode === 'ai+rules') {
    return `AI (${aiReadingSource(report?.provider, report?.model)}) read your whole resume against every line of the job description, so differently worded experience counts. Every quote it gave was checked word for word against your resume before it touched the score; the rule engine's own evidence is never removed.`;
  }
  return report?.reason ? `Rule engine only for this scan: ${report.reason}` : 'Rule engine only for this scan.';
}

export const aiPrivacyLine = (report?: EvidencePipelineReport): string =>
  `Your name, email, phone and links are removed before any text is sent to ${report?.mode === 'ai+rules' ? aiProviderLabel(report?.provider) : 'the AI service'}.`;

/** What the AI reading changed, read from the scored rows themselves. */
export function aiRowsOf(report: EvidencePipelineReport | undefined, rows: RequirementRow[]) {
  const softSet = new Set((report?.softSkills || []).map((x) => x.requirement));
  const reworded = rows.filter((r) => r.source === 'ai_verified' && !r.aiRequirement && r.resumeQuote);
  const readByAi = rows.filter((r) => r.aiRequirement);
  const scoredLabels = new Set(readByAi.map((r) => r.label.toLowerCase()));
  const other = [...(report?.otherRequirements || [])]
    .filter((o) => o.priority !== 'context' && !softSet.has(o.requirement) && !scoredLabels.has(o.requirement.toLowerCase()))
    .sort((a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority]);
  return { reworded, readByAi, other };
}
