// "How we read your resume", as text, for the panel and the downloaded report.
import type { MatchStatus, RequirementPriority } from '@/lib/ai/extractionContract';
import type { EvidencePipelineReport } from '@/features/ats/engine/aiEvidenceMerge';
import type { RequirementRow } from '@/features/ats/v6/types';
import { MAY_SHOW } from '@/features/ats/v6/labels';
import { sameAsk } from '@/features/ats/v6/unrecognized';
import { aiProviderLabel, aiReadingSource } from '@/lib/ai/providerLabels';

export const AI_STATUS_LABEL: Record<MatchStatus, string> = {
  demonstrated: 'Shown in your work',
  mentioned: 'Named in your resume',
  missing: 'Not found',
};

export const AI_PRIORITY_LABEL: Record<RequirementPriority, string> = {
  must: 'Must-have',
  nice: 'Preferred',
  context: 'Background only',
};

const PRIORITY_ORDER: Record<RequirementPriority, number> = { must: 0, nice: 1, context: 2 };

export function aiReadIntro(report?: EvidencePipelineReport, computerScience?: boolean): string {
  if (report?.mode === 'ai+rules' && computerScience) {
    // Owner decision, 26 Dec 2026: on these posts AI never decides a level (v6/csAi.ts).
    return `AI (${aiReadingSource(report.provider, report.model)}) helped in two places: it read lines of the job post that our rules could not place, and it pointed at resume lines that may show a skill you did not name. It never decides how well you show a skill, and it never adds points: a skill counts only where your resume names it.`;
  }
  if (report?.mode === 'ai+rules') {
    return `AI (${aiReadingSource(report?.provider, report?.model)}) read your whole resume against every line of the job description, so differently worded experience counts. Every quote it gave was checked word for word against your resume before it touched the score; the rule engine's own evidence is never removed.`;
  }
  return report?.reason ? `Rule engine only for this scan: ${report.reason}` : 'Rule engine only for this scan.';
}

export const aiPrivacyLine = (report?: EvidencePipelineReport): string =>
  `Your name, email, phone and links are removed before any text is sent to ${report?.mode === 'ai+rules' ? aiProviderLabel(report?.provider) : 'the AI service'}.`;

/** What the AI reading changed, read from the scored rows themselves. */
export function aiRowsOf(report: EvidencePipelineReport | undefined, rows: RequirementRow[], asks: ReadonlyArray<{ text: string }> = []) {
  const softSet = new Set((report?.softSkills || []).map((x) => x.requirement));
  const reworded = rows.filter((r) => r.source === 'ai_verified' && !r.aiRequirement && r.resumeQuote);
  /** Lines the AI thinks show a skill the person never named: advice, no points. */
  const hinted = rows.filter((r) => r.advice.some((a) => a.text.startsWith(MAY_SHOW)));
  const readByAi = rows.filter((r) => r.aiRequirement);
  const scoredLabels = new Set(readByAi.map((r) => r.label.toLowerCase()));
  const other = [...(report?.otherRequirements || [])]
    .filter((o) => o.priority !== 'context' && !softSet.has(o.requirement) && !scoredLabels.has(o.requirement.toLowerCase()))
    // Told once, in the list of asks beside the scored skills.
    .filter((o) => !asks.some((a) => sameAsk(a.text, o.requirement)))
    .sort((a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority]);
  return { reworded, hinted, readByAi, other };
}
