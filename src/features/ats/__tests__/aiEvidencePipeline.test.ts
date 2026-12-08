// ============================================================
// AI evidence pipeline: one AI reading feeds the real engine, under rules it cannot bend.
// Uses a fixed AI reading, so no network is involved.
// ============================================================

import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { join } from 'path';
import { runAtsEngine } from '../engine';
import type { AiExtraction } from '../../../lib/ai/extractionContract';

const FIXTURES = join(__dirname, 'fixtures', 'eval-pairs');
const read = (n: string) => readFileSync(join(FIXTURES, `${n}.txt`), 'utf8');
const RESUME = read('04_Resume_soc_analyst');
const JD = read('04_JD_soc_analyst');

const run = (extraction?: AiExtraction, reason?: string) => {
  const r = runAtsEngine(RESUME, JD, {
    aiEvidence: extraction ? { model: 'test-model', extraction } : null,
    aiUnavailableReason: reason,
  });
  if (!r.success) throw new Error('engine failed');
  return r.result;
};
const statusOf = (res: any, id: string) => res.skillResults.find((s: any) => s.skillId === id)?.status;

const reading = (over: Partial<AiExtraction> = {}): AiExtraction => ({
  jdRequirements: [
    { requirement: 'Threat intelligence', kind: 'hard', priority: 'must', jdQuote: 'detection improvements using threat intelligence' },
    { requirement: 'Concise technical documentation', kind: 'soft', priority: 'must', jdQuote: 'concise technical documentation' },
  ],
  matches: [
    {
      requirement: 'Threat intelligence',
      status: 'demonstrated',
      resumeQuote: 'Created Python helpers to enrich IP and hash indicators from approved internal sources',
      note: null,
    },
    { requirement: 'Concise technical documentation', status: 'demonstrated', resumeQuote: 'Maintained incident timelines and handover notes', note: null },
  ],
  resumeSkills: [],
  ...over,
});

describe('AI evidence pipeline', () => {
  const base = run();

  it('without an AI reading the result is exactly the rule engine (no pipeline field, same score)', () => {
    expect(base.evidencePipeline).toBeUndefined();
    const again = run();
    expect(again.score).toBe(base.score);
    expect(JSON.stringify(again.skillResults)).toBe(JSON.stringify(base.skillResults));
  });

  it('records why the AI was not used', () => {
    const res = run(undefined, 'quota');
    expect(res.evidencePipeline?.mode).toBe('rules');
    expect(res.evidencePipeline?.reason).toBe('quota');
    expect(res.score).toBe(base.score);
  });

  it('a checked work-line quote shows a skill the rules missed: inferred (partial credit), never verified', () => {
    expect(statusOf(base, 'threat_intelligence')).toBe('missing');
    const res = run(reading());
    expect(res.evidencePipeline?.mode).toBe('ai+rules');
    expect(statusOf(res, 'threat_intelligence')).toBe('inferred');
    expect(res.evidencePipeline?.upgraded.map((u) => u.skillId)).toContain('threat_intelligence');
    expect(res.score).toBeGreaterThanOrEqual(base.score);
  });

  it('throws out a quote that is not in the resume', () => {
    const res = run(
      reading({
        matches: [{ requirement: 'Threat intelligence', status: 'demonstrated', resumeQuote: 'Led the national threat intel program', note: null }],
      })
    );
    expect(statusOf(res, 'threat_intelligence')).toBe('missing');
    expect(res.evidencePipeline?.rejectedClaims).toBeGreaterThan(0);
    expect(res.score).toBe(base.score);
  });

  it('a skills-list quote is "listed", never "shown in your work"', () => {
    const res = run(
      reading({
        jdRequirements: [{ requirement: 'MITRE ATT&CK', kind: 'hard', priority: 'must', jdQuote: 'Apply MITRE ATT&CK to classify adversary behaviors' }],
        matches: [{ requirement: 'MITRE ATT&CK', status: 'demonstrated', resumeQuote: 'Sigma rules, MITRE ATT&CK mapping, YARA fundamentals', note: null }],
      })
    );
    expect(statusOf(res, 'mitre_attack')).not.toBe('inferred');
    expect(statusOf(res, 'mitre_attack')).not.toBe('verified');
  });

  it('never removes evidence the rules quoted', () => {
    const res = run(
      reading({
        jdRequirements: [{ requirement: 'Splunk', kind: 'hard', priority: 'nice', jdQuote: 'Splunk or QRadar experience' }],
        matches: [{ requirement: 'Splunk', status: 'missing', resumeQuote: null, note: null }],
      })
    );
    for (const s of base.skillResults) {
      if (s.status === 'verified') expect(statusOf(res, s.skillId)).toBe('verified');
    }
  });

  it('requirements the AI reads that are not known skills are shown, not scored', () => {
    const res = run(reading());
    const other = res.evidencePipeline?.otherRequirements || [];
    expect(other.some((o) => /documentation/i.test(o.requirement))).toBe(true);
    expect(res.skillResults.some((s: any) => /documentation/i.test(s.canonical) && s.evidence?.some((e: any) => e.sourceType === 'AI_READ'))).toBe(false);
  });

  it('adds a JD requirement only when the skill is named in a real JD line, and never an invented one', () => {
    const invented = run(
      reading({
        jdRequirements: [{ requirement: 'Kubernetes', kind: 'hard', priority: 'must', jdQuote: 'Kubernetes cluster administration' }],
        matches: [],
      })
    );
    expect(invented.evidencePipeline?.addedRequirements).toHaveLength(0);
    expect(invented.skillResults.some((s: any) => s.skillId === 'kubernetes')).toBe(false);
  });
});
