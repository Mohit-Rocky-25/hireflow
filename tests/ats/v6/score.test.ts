import { describe, it, expect } from 'vitest';
import { fitFromLevels, fitWithRange, gradeFor, levelCredit } from '../../../src/features/ats/v6/score';
import { V6_PARAMS } from '../../../src/features/ats/v6/params';
import type { EvidenceLevel, RequirementRow, ScoredTag } from '../../../src/features/ats/v6/types';
import { runAtsEngine } from '../../../src/features/ats/engine';

const row = (tag: ScoredTag, level: EvidenceLevel, unsure = false): RequirementRow => ({
  id: `${tag}:${Math.random()}`,
  tag,
  jdQuote: '',
  skillIds: ['x'],
  label: 'x',
  level,
  resumeQuote: null,
  source: 'rules',
  unsure,
  advice: [],
  fix: null,
});

// Worked example from the plan (section 3).
const WORKED: RequirementRow[] = [
  ...(['work', 'work', 'work', 'work', 'project', 'project', 'listed', 'missing'] as EvidenceLevel[]).map((l, i) =>
    row('required', l, i === 4)
  ),
  row('preferred', 'project'),
  row('preferred', 'missing'),
  row('preferred', 'missing'),
  row('duties', 'work'),
  row('duties', 'work'),
  row('duties', 'missing'),
  row('duties', 'missing'),
];

describe('V6 Fit score, grade and range', () => {
  it('reproduces the worked example: 61, grade B, range 58-63', () => {
    const r = fitWithRange(WORKED)!;
    expect(r.value).toBe(61);
    expect(r.low).toBe(58);
    expect(r.high).toBe(63);
    expect(gradeFor(r.value, false)).toBe('B');
  });

  it('uses the published level credits', () => {
    expect(levelCredit('work')).toBe(1);
    expect(levelCredit('project')).toBe(V6_PARAMS.thetaProject);
    expect(levelCredit('listed')).toBe(V6_PARAMS.thetaListed);
    expect(levelCredit('missing')).toBe(0);
    expect(levelCredit('contradicted')).toBe(0);
  });

  it('drops a group with no rows and rescales the weights', () => {
    expect(fitFromLevels([row('required', 'work'), row('required', 'missing')])).toBe(50);
    expect(fitFromLevels([])).toBeNull();
  });

  it('cuts grades at the parameter thresholds and forces D when not eligible', () => {
    expect(gradeFor(V6_PARAMS.cutA, false)).toBe('A');
    expect(gradeFor(V6_PARAMS.cutA - 1, false)).toBe('B');
    expect(gradeFor(V6_PARAMS.cutB - 1, false)).toBe('C');
    expect(gradeFor(V6_PARAMS.cutC - 1, false)).toBe('D');
    expect(gradeFor(100, true)).toBe('D');
  });

  it('never lowers Fit when any row moves up a level, and stays within 0-100', () => {
    const levels: EvidenceLevel[] = ['contradicted', 'missing', 'listed', 'project', 'work'];
    const tags: ScoredTag[] = ['required', 'preferred', 'duties'];
    let seed = 7;
    const rand = (n: number) => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed % n;
    };
    for (let t = 0; t < 300; t++) {
      const rows = Array.from({ length: 1 + rand(12) }, () => row(tags[rand(3)], levels[rand(5)]));
      const before = fitFromLevels(rows)!;
      expect(before).toBeGreaterThanOrEqual(0);
      expect(before).toBeLessThanOrEqual(100);
      const i = rand(rows.length);
      const up = levels[Math.min(4, levels.indexOf(rows[i].level) + 1)];
      const after = fitFromLevels(rows.map((r, j) => (j === i ? { ...r, level: up } : r)))!;
      expect(after).toBeGreaterThanOrEqual(before);
    }
  });
});

describe('V6 report on runAtsEngine', () => {
  const RESUME = `Riya Sharma
riya@example.com | +91 9876543210
EDUCATION
B.Tech Computer Science, NIT Trichy, 2020 - 2024, CGPA 8.1/10
EXPERIENCE
Software Engineer | Acme Corp | Jan 2024 - Dec 2025
- Built Java Spring Boot REST APIs on PostgreSQL, cutting p95 latency by 40% for 12,000 requests per minute.
- Moved order events to RabbitMQ, reducing failed checkouts by 18%.
- Containerised three services with Docker and wrote JUnit tests for each.
SKILLS
Java, Spring Boot, PostgreSQL, Docker, RabbitMQ, Git`;
  const JD = `Backend Engineer
About us
Our engineering teams use Go, Kubernetes and Airflow across the company.
Requirements
- Java and Spring Boot
- Kafka or RabbitMQ
- PostgreSQL
Nice to have
- Redis
- B.Tech in CSE or IT, minimum 7.5 CGPA`;

  it('is deterministic and meets the contract', () => {
    const first = runAtsEngine(RESUME, JD);
    expect(first.success).toBe(true);
    if (!first.success) return;
    const v6 = first.result.v6!;
    for (let i = 0; i < 9; i++) {
      const again = runAtsEngine(RESUME, JD);
      if (again.success) expect(JSON.stringify(again.result.v6)).toBe(JSON.stringify(v6));
    }
    expect(v6.modelVersion).toBe(V6_PARAMS.modelVersion);
    expect(v6.calibrated).toBe(false);
    expect(v6.fit.value).toBeGreaterThanOrEqual(0);
    expect(v6.fit.value).toBeLessThanOrEqual(100);
    expect(v6.quality.value).toBeGreaterThanOrEqual(0);
    expect(v6.quality.value).toBeLessThanOrEqual(100);
    expect(v6.fixFirst.length).toBeLessThanOrEqual(3);
  });

  it('never scores company context and satisfies an OR group by its best member', () => {
    const res = runAtsEngine(RESUME, JD);
    if (!res.success) throw new Error(res.message);
    const v6 = res.result.v6!;
    const ids = v6.requirements.flatMap((r) => r.skillIds);
    for (const ctx of ['go', 'golang', 'kubernetes', 'airflow']) expect(ids).not.toContain(ctx);
    const broker = v6.requirements.find((r) => r.skillIds.includes('rabbitmq'));
    expect(broker?.tag).toBe('required');
    expect(broker?.level).toBe('work');
    expect(v6.requirements.find((r) => r.skillIds.includes('redis'))?.tag).toBe('preferred');
  });

  it('checks eligibility and forces grade D when the resume fails a stated condition', () => {
    const res = runAtsEngine(RESUME.replace('CGPA 8.1/10', 'CGPA 6.9/10'), JD);
    if (!res.success) throw new Error(res.message);
    const v6 = res.result.v6!;
    expect(v6.eligibility.find((e) => e.kind === 'cgpa')?.status).toBe('fail');
    expect(v6.fit.notEligible).toBe(true);
    expect(v6.fit.grade).toBe('D');
  });
});
