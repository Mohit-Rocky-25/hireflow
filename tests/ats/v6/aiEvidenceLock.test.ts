import { describe, it, expect } from 'vitest';
import { runAtsEngine } from '../../../src/features/ats/engine';
import type { AiExtraction } from '../../../src/lib/ai/extractionContract';
import { get30SyntheticResumes } from '../../../scripts/generateTalentLensGoldens';

// Owner decision, 16 Dec 2026: no AI guesses in the score. An AI reading may point at evidence;
// only lines the engine itself ties to the skill can count. These tests play a lying AI.

const RESUME = `Ravi Kumar
ravi@example.com | +91 98765 43210

EDUCATION
B.Tech Computer Science, 2026, CGPA 7.8

EXPERIENCE
Software Intern, LocalTech (Jun 2025 - Aug 2025)
- Built REST APIs in Java and Spring Boot for the order service.
- Fixed keyboard navigation and screen-reader labels on the checkout page.
- Coordinated testing for six weekly releases with the QA team.
- Optimised slow report queries for the admin dashboard.

PROJECTS
Campus Marketplace | React, Node.js
- Built listing and search pages in React with server-side filtering.

SKILLS
Languages: Java, Python, JavaScript
Tools: Git, Docker, Linux`;

const JD = `SDE-1, Backend
Required:
- Strong Java and Spring Boot
- Experience with Kafka or RabbitMQ
- Kubernetes for deploying services
- SQL databases
Preferred:
- AWS
- Docker`;

const req = (requirement: string, jdQuote: string) => ({ requirement, kind: 'hard' as const, priority: 'must' as const, jdQuote });

function scan(ai?: AiExtraction) {
  const r: any = runAtsEngine(RESUME, JD, ai ? { aiEvidence: { model: 'lying-ai', extraction: ai } } : undefined);
  return r.result.v6 as import('../../../src/features/ats/v6/types').RoasterReportV6;
}
const level = (v6: ReturnType<typeof scan>, label: RegExp) => v6.requirements.find((x) => label.test(x.label))?.level;

describe('AI evidence lock', () => {
  const rules = scan();

  it('ignores a quote that is not in the resume', () => {
    const v6 = scan({
      jdRequirements: [req('Kafka', 'Experience with Kafka or RabbitMQ')],
      matches: [{ requirement: 'Kafka', status: 'demonstrated', resumeQuote: 'Built event pipelines in Kafka at LocalTech', note: null }],
      resumeSkills: [{ skill: 'Kubernetes', kind: 'hard', resumeQuote: 'Deployed services on Kubernetes clusters' }],
    });
    expect(v6.fit.value).toBe(rules.fit.value);
    expect(level(v6, /kafka/i)).toBe(level(rules, /kafka/i));
  });

  it('ignores a real line that does not name the skill (wording-only guess)', () => {
    const v6 = scan({
      jdRequirements: [req('Kubernetes', 'Kubernetes for deploying services'), req('SQL databases', 'SQL databases')],
      matches: [
        { requirement: 'Kubernetes', status: 'demonstrated', resumeQuote: 'Coordinated testing for six weekly releases with the QA team.', note: null },
        { requirement: 'SQL databases', status: 'demonstrated', resumeQuote: 'Built listing and search pages in React with server-side filtering.', note: null },
      ],
      resumeSkills: [],
    });
    expect(v6.fit.value).toBe(rules.fit.value);
    expect(level(v6, /kubernetes/i)).toBe('missing');
    expect(level(v6, /sql/i)).toBe(level(rules, /sql/i));
  });

  it('ignores a guess from loose wording ("queries" is not SQL until the line says SQL)', () => {
    const v6 = scan({
      jdRequirements: [req('SQL databases', 'SQL databases')],
      matches: [{ requirement: 'SQL databases', status: 'demonstrated', resumeQuote: 'Optimised slow report queries for the admin dashboard.', note: null }],
      resumeSkills: [],
    });
    expect(level(v6, /sql/i)).toBe(level(rules, /sql/i));
    expect(v6.fit.value).toBe(rules.fit.value);
    const row = v6.requirements.find((x) => /sql/i.test(x.label))!;
    expect(row.advice.some((a) => /not counted/.test(a.text))).toBe(true);
  });

  it('never lets a skills-list line count as work', () => {
    const v6 = scan({
      jdRequirements: [req('Docker', 'Docker')],
      matches: [{ requirement: 'Docker', status: 'demonstrated', resumeQuote: 'Tools: Git, Docker, Linux', note: null }],
      resumeSkills: [],
    });
    expect(level(v6, /docker/i)).toBe('listed');
    expect(v6.fit.value).toBe(rules.fit.value);
  });

  it('ignores tiny quotes that could match anywhere', () => {
    const v6 = scan({
      jdRequirements: [req('AWS', 'AWS')],
      matches: [{ requirement: 'AWS', status: 'demonstrated', resumeQuote: 'in', note: null }],
      resumeSkills: [{ skill: 'Kafka', kind: 'hard', resumeQuote: 'the' }],
    });
    expect(v6.fit.value).toBe(rules.fit.value);
  });

  it('still uses an AI quote the engine can verify (the skill is named in a real line)', () => {
    const v6 = scan({
      jdRequirements: [req('Java and Spring Boot', 'Strong Java and Spring Boot')],
      matches: [{ requirement: 'Java and Spring Boot', status: 'demonstrated', resumeQuote: 'Built REST APIs in Java and Spring Boot for the order service.', note: null }],
      resumeSkills: [],
    });
    expect(level(v6, /^java$/i)).toBe('work');
  });

  it('a random lying AI never raises the Fit score above the rules-only score (30 resumes)', () => {
    const resumes = get30SyntheticResumes();
    let seed = 11;
    let compared = 0;
    const rand = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
    const fake = ['Led Kafka migration for payments', 'Deployed on Kubernetes at scale', 'Designed AWS infrastructure', 'Wrote SQL for analytics'];
    for (const r of resumes.slice(0, 30)) {
      const lines = r.text.split('\n').map((l) => l.replace(/^[\s\-*•]+/, '').trim()).filter((l) => l.length > 15);
      const pickLine = () => lines[Math.floor(rand() * lines.length)] ?? 'x';
      const lie: AiExtraction = {
        jdRequirements: [req('Kafka', 'Experience with Kafka or RabbitMQ'), req('Kubernetes', 'Kubernetes for deploying services'), req('AWS', 'AWS')],
        matches: ['Kafka', 'Kubernetes', 'AWS'].map((n) => ({
          requirement: n,
          status: 'demonstrated' as const,
          resumeQuote: rand() < 0.5 ? fake[Math.floor(rand() * fake.length)] : pickLine(),
          note: null,
        })),
        resumeSkills: [{ skill: 'Kafka', kind: 'hard', resumeQuote: pickLine() }],
      };
      const baseOut: any = runAtsEngine(r.text, JD);
      if (!baseOut.success) continue; // unreadable synthetic resumes have no report to compare
      const base = baseOut.result.v6;
      const withLie = (runAtsEngine(r.text, JD, { aiEvidence: { model: 'lying-ai', extraction: lie } }) as any).result.v6;
      // Lines that really name the skill may count; everything else must not move the score.
      for (const row of withLie.requirements as any[]) {
        if (row.source !== 'ai_verified' || !row.quote) continue;
        expect(r.text.toLowerCase().replace(/\s+/g, ' ')).toContain(row.quote.toLowerCase().replace(/\s+/g, ' ').trim());
        expect(row.quote.toLowerCase()).toMatch(new RegExp(row.label.split(/[\s(/]/)[0].toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
      }
      const honestLinesNameSkill = (withLie.requirements as any[]).some((row) => row.source === 'ai_verified');
      if (!honestLinesNameSkill) expect(withLie.fit.value).toBe(base.fit.value);
      compared++;
    }
    expect(compared).toBeGreaterThanOrEqual(25);
  }, 300_000);
});
