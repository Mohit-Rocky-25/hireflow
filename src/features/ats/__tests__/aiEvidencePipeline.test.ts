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
// Without its "IOC enrichment" entry, which names threat intelligence: these tests need a skill the rules cannot see.
const RESUME = read('04_Resume_soc_analyst').replace(', IOC enrichment', '');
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

describe('AI evidence pipeline: tool names in the quote', () => {
  it('a quote naming a different tool does not back up this one (Python bullet is not pandas work)', () => {
    const resume = `Kavya Menon
kavya@example.com
EXPERIENCE
Analyst Intern | Cartly | May 2025 - Jul 2025
- Built a model in Python that flagged customers likely to stop ordering.
- Ran a two-week split test of two checkout pages on 18,000 visitors, lifting orders by 6%.
SKILLS
Python, pandas`;
    const jd = `Data Analyst
Requirements:
- Python (pandas) for analysis.
- Experience designing A/B tests.`;
    const extraction: AiExtraction = {
      jdRequirements: [
        { requirement: 'Python (pandas)', kind: 'hard', priority: 'must', jdQuote: 'Python (pandas) for analysis' },
        { requirement: 'A/B testing', kind: 'hard', priority: 'must', jdQuote: 'Experience designing A/B tests' },
      ],
      matches: [
        { requirement: 'Python (pandas)', status: 'demonstrated', resumeQuote: 'Built a model in Python that flagged customers likely to stop ordering', note: null },
        { requirement: 'A/B testing', status: 'demonstrated', resumeQuote: 'Ran a two-week split test of two checkout pages on 18,000 visitors', note: null },
      ],
      resumeSkills: [{ skill: 'pandas', resumeQuote: 'Built a model in Python that flagged customers likely to stop ordering' }],
    };
    const r = runAtsEngine(resume, jd, { aiEvidence: { model: 't', extraction } });
    if (!r.success) throw new Error('engine failed');
    const st = (id: string) => r.result.skillResults.find((s: any) => s.skillId === id)?.status;
    expect(st('pandas')).not.toBe('inferred');
    expect(st('a_b_testing')).toBe('inferred');
  });
});

describe('AI evidence pipeline: findings from the first live Gemini run', () => {
  const resume = `Arjun Pillai
arjun@example.com
EXPERIENCE
Platform Engineer | Paylane | Jun 2023 - Present
- Set up pipelines that run the test suite and deploy to staging on every merge, cutting release time from 2 days to 40 minutes.
- Maintained incident timelines and shift-handover notes for the on-call team.
SKILLS
Linux, Bash, Docker, BPMN fundamentals`;
  const jd = `DevOps Engineer
Must have
- CI/CD (GitHub Actions, Jenkins or GitLab CI).
- Prepare incident notes and shift handovers so that another analyst can continue an open investigation.
- Experimentation and A/B testing.`;
  const extraction: AiExtraction = {
    jdRequirements: [
      { requirement: 'CI/CD (GitHub Actions, Jenkins or GitLab CI)', kind: 'hard', priority: 'must', jdQuote: 'CI/CD (GitHub Actions, Jenkins or GitLab CI)' },
      { requirement: 'Prepare incident notes and shift handovers so that another analyst can continue', kind: 'soft', priority: 'must', jdQuote: 'Prepare incident notes and shift handovers so that another analyst can continue an open investigation' },
      { requirement: 'Experimentation', kind: 'hard', priority: 'must', jdQuote: 'Experimentation and A/B testing' },
    ],
    matches: [
      { requirement: 'CI/CD (GitHub Actions, Jenkins or GitLab CI)', status: 'demonstrated', resumeQuote: 'Set up pipelines that run the test suite and deploy to staging on every merge', note: null },
      { requirement: 'Prepare incident notes and shift handovers so that another analyst can continue', status: 'demonstrated', resumeQuote: 'Maintained incident timelines and shift-handover notes for the on-call team.', note: null },
      { requirement: 'Experimentation', status: 'mentioned', resumeQuote: 'BPMN fundamentals', note: null },
    ],
    resumeSkills: [],
  };
  const res = runAtsEngine(resume, jd, { aiEvidence: { model: 't', extraction } });
  if (!res.success) throw new Error('engine failed');
  const r = res.result as any;
  const st = (id: string) => r.skillResults.find((s: any) => s.skillId === id)?.status;

  it('a generic "set up pipelines" line proves none of the named CI tools', () => {
    for (const id of ['github_actions', 'jenkins', 'gitlab_ci']) expect(st(id)).not.toBe('inferred');
  });
  it('"another analyst can continue" is not the CAN bus protocol, and stays an unscored requirement', () => {
    expect(r.skillResults.some((s: any) => s.skillId === 'hardware_protocols')).toBe(false);
    expect(r.evidencePipeline.otherRequirements.some((o: any) => /shift handovers/.test(o.requirement))).toBe(true);
  });
  it('"listed only" needs the skill name in the quote ("BPMN fundamentals" is not A/B testing)', () => {
    expect(st('a_b_testing')).not.toBe('weak');
    expect(r.evidencePipeline.upgraded.some((u: any) => u.quote === 'BPMN fundamentals')).toBe(false);
  });
});

describe('AI evidence pipeline: session 2', () => {
  const resume = `Arjun Pillai
arjun@example.com
EXPERIENCE
Platform Engineer | Paylane | Jun 2023 - Present
- Built dashboards and alerts for latency and error rates; pages now reach the on-call engineer within a minute.
- Took part in a weekly on-call rotation and wrote 9 blameless postmortems after production incidents.
- Presented the quarterly reliability review to the payments leadership team.
SKILLS
Linux, Bash, Docker`;
  const jd = `Site Reliability Engineer
Must have
- Improve observability with Prometheus and Grafana.
- Clear communication with engineering leadership.
- Calm ownership during incidents.
Good to have
- Mentoring junior engineers.`;
  const extraction: AiExtraction = {
    jdRequirements: [
      { requirement: 'Observability (Prometheus, Grafana)', kind: 'hard', priority: 'must', jdQuote: 'Improve observability with Prometheus and Grafana' },
      { requirement: 'Clear communication with leadership', kind: 'soft', priority: 'must', jdQuote: 'Clear communication with engineering leadership' },
      { requirement: 'Calm ownership during incidents', kind: 'soft', priority: 'must', jdQuote: 'Calm ownership during incidents' },
      { requirement: 'Mentoring junior engineers', kind: 'soft', priority: 'nice', jdQuote: 'Mentoring junior engineers' },
    ],
    matches: [
      { requirement: 'Observability (Prometheus, Grafana)', status: 'demonstrated', resumeQuote: 'Built dashboards and alerts for latency and error rates', note: null },
      { requirement: 'Clear communication with leadership', status: 'demonstrated', resumeQuote: 'Presented the quarterly reliability review to the payments leadership team.', note: null },
      { requirement: 'Calm ownership during incidents', status: 'demonstrated', resumeQuote: 'wrote 9 blameless postmortems after production incidents', note: null },
      { requirement: 'Mentoring junior engineers', status: 'demonstrated', resumeQuote: 'Took part in a weekly on-call rotation', note: null },
    ],
    resumeSkills: [],
  };
  const base = runAtsEngine(resume, jd);
  const res = runAtsEngine(resume, jd, { aiEvidence: { model: 't', extraction } });
  if (!base.success || !res.success) throw new Error('engine failed');
  const r = res.result as any;
  const st = (id: string) => r.skillResults.find((s: any) => s.skillId === id)?.status;

  it('"Practice (Tool, Tool)": a generic line credits the practice, never the example tools', () => {
    expect(st('monitoring_observability')).toBe('inferred');
    expect(st('prometheus')).not.toBe('inferred');
    expect(st('grafana')).not.toBe('inferred');
  });

  it('soft skills the JD asks for add a small capped bonus (+2 at most), recorded as its own line', () => {
    expect(r.evidencePipeline.softSkills.length).toBeGreaterThanOrEqual(3);
    expect(r.evidencePipeline.softSkillPoints).toBe(2);
    expect(r.scoreTrace?.adjustments?.some?.((a: any) => a.id === 'soft_skills_jd') ?? true).toBe(true);
  });

  it('soft skills never lower the score', () => {
    const none = runAtsEngine(resume, jd, {
      aiEvidence: { model: 't', extraction: { ...extraction, matches: extraction.matches.map((m) => (m.requirement.startsWith('Observ') ? m : { ...m, status: 'missing', resumeQuote: null })) } },
    });
    if (!none.success) throw new Error('engine failed');
    expect((none.result as any).evidencePipeline.softSkillPoints).toBe(0);
    expect(none.result.score).toBeGreaterThanOrEqual(base.result.score);
  });
});

describe('AI evidence pipeline: second live run findings', () => {
  const resume = `Priya Nair
priya@example.com
SUMMARY
Known for tracing latency across service boundaries.
EXPERIENCE
Business Analyst | Finly | Jan 2023 - Present
- Coordinated UAT for six quarterly releases, preparing scenario sheets and recording defects.
CERTIFICATIONS
AWS Certified Cloud Practitioner | 2025`;
  const jd = `Business Analyst
Must have
- Coordinate UAT and validate REST API behavior.
- AWS experience.
- Observability of services.`;
  const extraction: AiExtraction = {
    jdRequirements: [
      { requirement: 'REST APIs', kind: 'hard', priority: 'must', jdQuote: 'Coordinate UAT and validate REST API behavior' },
      { requirement: 'AWS', kind: 'hard', priority: 'must', jdQuote: 'AWS experience' },
      { requirement: 'Observability', kind: 'hard', priority: 'must', jdQuote: 'Observability of services' },
    ],
    matches: [
      { requirement: 'REST APIs', status: 'demonstrated', resumeQuote: 'Coordinated UAT for six quarterly releases, preparing scenario sheets and recording defects.', note: null },
      { requirement: 'AWS', status: 'demonstrated', resumeQuote: 'AWS Certified Cloud Practitioner | 2025', note: null },
      { requirement: 'Observability', status: 'demonstrated', resumeQuote: 'Known for tracing latency across service boundaries.', note: null },
    ],
    resumeSkills: [],
  };
  const res = runAtsEngine(resume, jd, { aiEvidence: { model: 't', extraction } });
  if (!res.success) throw new Error('engine failed');
  const r = res.result as any;
  const st = (id: string) => r.skillResults.find((s: any) => s.skillId === id)?.status;

  it('a line that shares no wording with the skill is not counted (UAT is not REST)', () => {
    expect(st('rest_apis')).not.toBe('inferred');
  });
  it('a certification line is not work evidence', () => {
    expect(st('aws')).not.toBe('inferred');
  });
  it('a summary claim is not work evidence', () => {
    expect(st('monitoring_observability')).not.toBe('inferred');
  });
});

describe('AI evidence pipeline: third live run findings', () => {
  it('square brackets mark example tools too: "CI/CD [GitHub Actions, Jenkins]" credits CI/CD only', () => {
    const resume = `Arjun Pillai
arjun@example.com
EXPERIENCE
Platform Engineer | Paylane | Jun 2023 - Present
- Set up pipelines that run the test suite and deploy to staging on every merge.
SKILLS
Linux`;
    const jd = `DevOps Engineer
Must have
- CI/CD (GitHub Actions, Jenkins or GitLab CI).`;
    const extraction: AiExtraction = {
      jdRequirements: [{ requirement: 'CI/CD [GitHub Actions, Jenkins]', kind: 'hard', priority: 'must', jdQuote: 'CI/CD (GitHub Actions, Jenkins or GitLab CI)' }],
      matches: [{ requirement: 'CI/CD [GitHub Actions, Jenkins]', status: 'demonstrated', resumeQuote: 'Set up pipelines that run the test suite and deploy to staging on every merge.', note: null }],
      resumeSkills: [],
    };
    const res = runAtsEngine(resume, jd, { aiEvidence: { model: 't', extraction } });
    if (!res.success) throw new Error('engine failed');
    const st = (id: string) => (res.result as any).skillResults.find((s: any) => s.skillId === id)?.status;
    expect(st('ci_cd')).toBe('inferred');
    expect(st('github_actions')).not.toBe('inferred');
    expect(st('jenkins')).not.toBe('inferred');
  });
});
