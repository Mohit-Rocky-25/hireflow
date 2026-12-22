import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { AiEvidencePanel } from '@/features/ats/components/AiEvidencePanel';
import type { EvidencePipelineReport } from '@/features/ats/engine/aiEvidenceMerge';
import type { RequirementRow } from '@/features/ats/v6/types';

const LINE = 'Saved the most requested menu pages in memory so the server did not read them again.';
const note = (canonical: string) => `The quoted line does not mention ${canonical} or anything it involves, so it was not counted.`;
const report: EvidencePipelineReport = {
  mode: 'ai+rules', upgraded: [], addedRequirements: [], otherRequirements: [], softSkills: [], softSkillPoints: 0, rejectedClaims: 0,
  disagreements: [
    { skillId: 'caching_strategies', canonical: 'Caching Strategies', rules: 'no shared wording', ai: 'demonstrated', note: note('Caching Strategies') },
    { skillId: 'communication', canonical: 'Communication Skills', rules: 'no shared wording', ai: 'demonstrated', note: note('Communication Skills') },
  ],
};
const caching = {
  id: 'preferred:caching', tag: 'preferred', jdQuote: 'Experience with caching.', skillIds: ['caching_strategies'], label: 'Caching Strategies',
  level: 'project', resumeQuote: LINE, source: 'ai_verified', unsure: true, advice: [], fix: null,
} as unknown as RequirementRow;
const html = (rows: RequirementRow[]) =>
  renderToStaticMarkup(<AiEvidencePanel report={report} rows={rows} useAiReading onToggleAiReading={() => {}} />);

describe('AI reading panel: counted lines and overruled lines', () => {
  it('does not say a counted line was not counted', () => {
    const out = html([caching]);
    expect(out).toContain('Caching Strategies: Used in a project');
    expect(out).not.toContain(note('Caching Strategies'));
    expect(out).toContain(note('Communication Skills'));
  });

  it('still lists every overruled claim when none was counted', () => {
    const out = html([]);
    expect(out).toContain(note('Caching Strategies'));
    expect(out).toContain(note('Communication Skills'));
  });
});
