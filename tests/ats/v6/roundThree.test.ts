import { describe, expect, it } from 'vitest';
import { runAtsEngine } from '../../../src/features/ats/engine';
import { extractContactInfo } from '../../../src/features/ats/engine/contactExtractor';
import { classifyJdHeader } from '../../../src/features/ats/engine/jdSpecification';
import { repairResumeText } from '../../../src/features/ats/engine/pastedText';
import { applyCsAiReading, type CsAiInput } from '../../../src/features/ats/v6/csAi';
import { planForName } from '../../../src/features/ats/knowledge/names/namePlans';
import { inputFromReport } from '../../../src/features/suggest/input';
import { suggestFor } from '../../../src/features/suggest/suggest';

// Third round of manual tests, 27 Dec 2026. All text here is made up and is not from those files.
const CV = (work: string, more = '') => `Asha Verma\nasha@example.com | 9000000000\n\nExperience\nSoftware Engineer, Sample Labs, Jan 2022 - Present\n- ${work}\n- Wrote SQL reports for the finance team every week.\n\n${more}\n\nEducation\nB.Tech CSE, Sample Institute, 2021\n`;
const run = (cv: string, jd: string) => {
  const out = runAtsEngine(cv, jd, { today: new Date('2026-12-27') });
  if (!out.success) throw new Error(out.message);
  return out.result.v6!;
};
const POST = (...lines: string[]) => `Software Engineer\n\nRequirements\n${lines.map((l) => `- ${l}`).join('\n')}\n`;
const row = (cv: string, jd: string, label: RegExp) => run(cv, jd).requirements.find((r) => label.test(r.label));

describe('headings of a post', () => {
  it.each(['Your day', "What you'll work on", 'A day in the life', 'Your work', "What you'll build"])('%s opens the duties', (h) => expect(classifyJdHeader(h)?.kind).toBe('responsibilities'));
  it.each(['You must bring', 'You should have', 'Must-haves', 'Skills we need'])('%s opens the requirements', (h) => expect(classifyJdHeader(h)?.kind).toBe('requirements'));
  it.each(['Your work with Kubernetes', '- Your day', 'You must bring five years of Java'])('%s is no heading', (h) => expect(classifyJdHeader(h)).toBeNull());
  it('a duty under "Your day" weighs as a duty', () => {
    const v = run(CV('Built a billing page in Python for 200 users.'), 'Backend Developer\nExperience: 2 to 4 years\n\nYour day\n- Tune PostgreSQL queries\n\nYou must bring\n- Python\n- Redis\n');
    expect(v.requirements.map((r) => `${r.label}:${r.tag}`).sort()).toEqual(['PostgreSQL:duties', 'Python:required', 'Redis:required']);
  });
});

describe('certificates by name', () => {
  it('one of two passed is the whole ask, and the other is not sold', () => {
    const cv = CV('Ran two Kubernetes clusters for 30 services.', 'Certifications\nCertified Kubernetes Administrator (CKA), 2025');
    const jd = POST('Kubernetes', 'Docker', 'CKA or CKAD certification');
    const v = run(cv, jd);
    expect(v.requirements.find((r) => r.held)).toMatchObject({ label: 'CKA', level: 'work' });
    expect(suggestFor(inputFromReport(v, { roleTitle: 'DevOps Engineer', jobText: jd, resumeText: cv }, 2026)).certificates.map((c) => c.record.name).join()).not.toMatch(/CKAD/);
  });
  it('an exam still to come earns a small part only', () => expect(row(CV('Built 12 reports in Salesforce for sales.', 'Certifications\nSalesforce Platform Developer I: exam booked for March 2027'), POST('Apex', 'Salesforce Platform Developer I certification'), /Developer I$/)?.level).toBe('learning'));
  it('another certificate of the same maker does not answer it', () => expect(row(CV('Built 12 reports in Salesforce for sales.', 'Certifications\nSalesforce Certified Administrator, 2024'), POST('Apex', 'Salesforce Platform Developer I certification'), /Developer I$/)?.level).toBe('missing'));
});

describe('names of the post', () => {
  it('Flows on a Salesforce post are Salesforce Flow', () => expect(row(CV('Built 9 Flows for renewals.', 'Skills\nSalesforce'), POST('Salesforce', 'Apex', 'Flows and other automation tools'), /Flow/)?.level).toBe('work'));
  it('and a cash flow is not', () => expect(row(CV('Kept the cash flow sheet in Salesforce.'), POST('Salesforce', 'Apex', 'Flows and other automation tools'), /Flow/)?.level).toBe('missing'));
  it('LWC is called by its own name and is learned as code', () => {
    expect(row(CV('Built a page.'), POST('Apex', 'Lightning Web Components (LWC)'), /Lightning/)?.label).toBe('Lightning Web Components');
    expect(planForName('enterprise', 'LWC').whyItMatters).toMatch(/is code/);
  });
  it('one goroutine names goroutines', () => expect(row(CV('Built a Go service that polls buses with one goroutine per route.'), POST('Go', 'Goroutines'), /Goroutine/)?.level).toBe('work'));
  it('shared components are a component library', () => expect(row(CV('Set up shared components in React for two sites.'), POST('React', 'Component library'), /component library/i)?.level).toBe('work'));
});

describe('what the AI may add', () => {
  const add = (line: string, requirement: string, rows: CsAiInput['rows'] = [], jdText = `- ${line}`) =>
    applyCsAiReading({
      rows, jd: {} as CsAiInput['jd'], jdText, resumeText: '', sections: [], index: new Map(), resumeLines: [], doneLines: [],
      lines: [{ text: `- ${line}`, tag: 'required', skillIds: [], fromHeading: true }],
      reading: { jdRequirements: [{ requirement, jdQuote: line, priority: 'must', kind: 'technical' }], matches: [] } as unknown as CsAiInput['reading'],
    }).map((r) => r.label);
  it('not a sentence with "API" or a spoken language in it', () => {
    expect(add('Put the best model behind an API', 'Put the best model behind an API')).toEqual([]);
    expect(add('Label text data in Hindi and Tamil', 'Label text data in Hindi and Tamil')).toEqual([]);
  });
  it('not a skill name of its own making', () => expect(add('Break slow SQL into something that finishes', 'SQL performance optimization')).toEqual([]));
  it('not a second time under a longer name', () => {
    const mine = { id: 'required:x', tag: 'required', label: 'Hugging Face', jdQuote: '- Hugging Face Transformers', skillIds: ['name:hugging_face'], level: 'project', advice: [] } as unknown as CsAiInput['rows'][number];
    expect(add('Hugging Face Transformers', 'Hugging Face Transformers', [mine])).toEqual(['Hugging Face']);
  });
  it('and still a tool it finds', () => expect(add('Some KrakenD would help', 'KrakenD')).toEqual(['KrakenD']));
});

describe('reading the resume', () => {
  it('a title cut inside its bracket is one title', () => {
    expect(repairResumeText('Land records reader (Hugging Face   2024 - 2025\nTransformers, PyTorch)\n- Labelled 900 lines.')).toBe('Land records reader (Hugging Face Transformers, PyTorch) 2024 - 2025\n- Labelled 900 lines.');
    expect(repairResumeText('Land records reader (Hugging Face\nTransformers, PyTorch)\n2025')).toContain('Transformers, PyTorch)\n2025');
    const list = 'Languages: Java, Python (Django,\nFlask), Go';
    expect(repairResumeText(list)).toBe(list);
  });
  it('a city beside the name is not the name', () => {
    expect(extractContactInfo('Pune\nravi.menon@example.com\nSKILLS\nJava\nRavi Menon\nSoftware Engineer').name).toBe('Ravi Menon');
    expect(extractContactInfo('Ravi\nravi.menon@example.com\nSKILLS\nJava').name).toBe('Ravi');
    expect(extractContactInfo('Madonna\nhello@example.com\nSKILLS\nJava').name).toBe('Madonna');
  });
});

it('no project is better than one in a language neither the post nor the person has', () => {
  const cv = CV('Built 9 Flows in Salesforce for renewals.');
  const jd = 'Salesforce Developer\n\nRequirements\n- Apex\n- Lightning Web Components (LWC)\n- Visualforce\n';
  const s = suggestFor(inputFromReport(run(cv, jd), { roleTitle: 'Salesforce Developer', jobText: jd, resumeText: cv }, 2026));
  expect([...s.projects, ...s.moreProjects].map((p) => p.brief.title).join()).not.toMatch(/\bGo\b|\bJava\b/);
  expect(s.ownProject).not.toBeNull();
});
