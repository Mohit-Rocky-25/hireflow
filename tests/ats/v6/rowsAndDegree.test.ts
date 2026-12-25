// Live re-test of 25 Dec 2026 (Case 2 frontend, Case 3 data analyst): one skill split into several rows,
// a wrong skill read from "component testing", a plus read from a later clause, and a degree row
// that quoted a certificate line and the job title.
import { describe, expect, it } from 'vitest';
import { runAtsEngine } from '@/features/ats/engine';
import { analyzeJobDescription } from '@/features/ats/engine/jdAnalyzer';
import { tagJdLines } from '@/features/ats/engine/jdTagger';
import { extractEligibility } from '@/features/ats/engine/eligibilityExtractor';

const RESUME = `Asha Verma
asha@example.com | +91 9000000000 | Hyderabad
EDUCATION
B.Tech, Computer Science, Sample Institute of Technology, 2022 - 2026, CGPA 8.4
EXPERIENCE
Frontend Intern | Sample Shop | Jul 2025 - Dec 2025
- Moved the cart state of a React app from prop drilling to Redux Toolkit; 14 screens now read one store.
- Cut the product page LCP from 4.1s to 2.3s by lazy-loading images and splitting the bundle.
PROJECTS
Notes app
- Built a React notes app with Zustand for state and Jest component tests for the editor.
CERTIFICATIONS
Microsoft PL-300 Power BI Data Analyst - preparing, exam planned for March 2027
SKILLS
React, TypeScript, Redux, Zustand, Jest, Git`;

const POST = `Frontend Developer - Graduate Hire (2026 batch)
Requirements:
- B.Tech / B.Sc / B.Com in any discipline, 2025 or 2026 pass-out
- State management with Redux or Zustand
- Understanding of web performance and caching
- Component testing with Jest
Responsibilities:
- Optimize web vitals (LCP, CLS) and bundle size.`;

const v6 = () => {
  const res = runAtsEngine(RESUME, POST, { today: new Date('2026-12-25T00:00:00Z'), skipAi: true });
  if (!res.success || !res.result.v6) throw new Error('engine failed');
  return res.result.v6;
};

describe('one skill is one row', () => {
  it('State Management with Redux or Zustand is one row, not three', () => {
    const rows = v6().requirements.filter((r) => r.skillIds.some((id) => ['state_management', 'redux', 'zustand'].includes(id)));
    expect(rows).toHaveLength(1);
    expect(rows[0].skillIds[0]).toBe('state_management');
  });

  it('web performance and web vitals are one row', () => {
    const rows = v6().requirements.filter((r) => r.skillIds.some((id) => ['web_performance', 'web_vitals'].includes(id)));
    expect(rows).toHaveLength(1);
  });

  it('component testing is not vehicle testing', () => {
    expect(v6().requirements.some((r) => r.skillIds.includes('vehicle_testing'))).toBe(false);
  });
});

describe('a plus in a later clause does not soften the line', () => {
  const tags = (post: string) => Object.fromEntries(tagJdLines(analyzeJobDescription(post).specification).map((l) => [l.text.replace(/^[•-] /, ''), l.tag]));
  it('"English; Telugu is a plus" stays Required', () => {
    const t = tags('Requirements:\n• Fluent spoken and written English communication; Telugu is a plus\n• Knowledge of Python is a plus');
    expect(t['Fluent spoken and written English communication; Telugu is a plus']).toBe('required');
    expect(t['Knowledge of Python is a plus']).toBe('preferred');
  });
});

describe('the degree row quotes degree lines', () => {
  const degree = () => extractEligibility({ jdText: POST, resumeText: RESUME }).find((c) => c.kind === 'degree')!;
  it('quotes the post line that names a degree, not the job title', () => {
    expect(degree().jdQuote).toContain('B.Tech / B.Sc / B.Com');
  });
  it('quotes the resume degree, not a certificate planned for March', () => {
    expect(degree().resumeQuote).toContain('B.Tech, Computer Science');
    expect(degree().status).toBe('pass');
  });
  it('still reads M.Arch and B.Ed written as degrees', () => {
    const c = extractEligibility({ jdText: 'Requirements:\n- B.Arch or M.Arch from a recognised university', resumeText: 'EDUCATION\nM.Arch, Sample School of Planning, 2024' });
    expect(c.find((x) => x.kind === 'degree')?.status).toBe('pass');
  });
});

describe('a list of separate asks keeps its rows', () => {
  it('"Feature Engineering, AWS and Machine Learning" keeps Feature Engineering as its own row', () => {
    const res = runAtsEngine(RESUME, 'Requirements:\n- Hands-on with Feature Engineering, AWS, REST APIs and Machine Learning', { today: new Date('2026-12-25T00:00:00Z'), skipAi: true });
    const rows = res.success ? res.result.v6!.requirements : [];
    expect(rows.find((r) => r.skillIds.includes('machine_learning'))?.skillIds).toEqual(['machine_learning']);
  });
});
