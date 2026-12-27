import { runAtsEngine } from '@/features/ats/engine';
import type { AtsEngineResult } from '@/features/ats/engine/types';
import type { RoasterReportV6 } from '@/features/ats/v6/types';
import { inputFromReport } from '@/features/suggest/input';
import { suggestFor, type Suggestions } from '@/features/suggest/suggest';

type WithReport = AtsEngineResult & { v6: RoasterReportV6 };

/**
 * TalentLens scores a role with the resume checker's rules, so its download is the same report. A TalentLens scan keeps
 * the scored part only; the reading around it (learning steps, claims to check) is worked out again from the same texts.
 * The scored part is always the one the person saw, AI reading and answers included. Null for results saved before these rules.
 */
export function talentLensReportResult(findings: unknown, resumeText: string, jobText: string): WithReport | null {
  const v6 = (findings as { result?: { v6?: RoasterReportV6 } } | null)?.result?.v6;
  if (!v6?.fit) return null;
  let read: Partial<AtsEngineResult> = {};
  try {
    const res = runAtsEngine(resumeText, jobText, { today: new Date() });
    if (res.success) read = res.result;
  } catch {
    /* the scored part is enough for a report */
  }
  const ai = v6.readMode === 'rules_plus_ai';
  return { ...read, evidencePipeline: ai ? { mode: 'ai+rules', model: 'a free AI service' } : { mode: 'rules' }, v6 } as WithReport;
}

/** The projects, certificates and open source the result screen suggests for this role and resume. */
export function talentLensSuggestions(v6: RoasterReportV6, findings: unknown, roleTitle: string, resumeText: string, jobText: string, createdAt: string): Suggestions {
  const about = (findings as { company?: { industry?: string } } | null)?.company?.industry;
  return suggestFor(inputFromReport(v6, { roleTitle, jobText, resumeText, about }, new Date(createdAt).getFullYear()));
}
