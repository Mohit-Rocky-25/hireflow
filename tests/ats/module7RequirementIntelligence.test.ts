import { describe, expect, it } from 'vitest';
import {
  getDefaultKnowledgeGovernanceRegistry,
  parseNestedBooleanExpression,
  runV51Evaluation,
} from '../../src/features/ats/v51';

describe('Module 7 — Job Description Requirement Intelligence (Gate A)', () => {
  it('1. Prevents role-archetype hallucination and preserves mandatory vs preferred classification', () => {
    const jd = `
Senior Software Engineer
Required Qualifications:
- Java
- SQL
Preferred Qualifications:
- Redis
`;
    const resume = `
Alex Dev
alex@example.com
Experience
Engineer | Acme | 2022 - 2025
- Built Java backend services with SQL queries.
`;
    const ev = runV51Evaluation({ jdText: jd, resumeText: resume });
    const skillIds = ev.jdLedger.requirements.map(r => r.canonical_skill_id);
    expect(skillIds).toContain('java');
    expect(skillIds).toContain('sql');
    expect(skillIds).toContain('redis');
    expect(skillIds).not.toContain('kubernetes');
    expect(skillIds).not.toContain('docker');
    expect(skillIds).not.toContain('dsa');

    const javaReq = ev.jdLedger.requirements.find(r => r.canonical_skill_id === 'java');
    const redisReq = ev.jdLedger.requirements.find(r => r.canonical_skill_id === 'redis');
    expect(javaReq?.requirement_classification).toBe('EXPLICIT_MANDATORY');
    expect(redisReq?.requirement_classification).toBe('EXPLICIT_PREFERRED');
    // Must not manufacture advanced proficiency expectation merely from "Senior" title
    expect(javaReq?.required_proficiency_expectation).toBeNull();
  });

  it('2. Never treats related non-equivalent skills as interchangeable', () => {
    const jd = `
Full Stack Engineer
Required Qualifications:
- React
- Kubernetes
- Machine Learning
- DSA
- PostgreSQL
`;
    const resume = `
Alex Dev
alex@example.com
Experience
Engineer | Acme | 2022 - 2025
- Built Angular frontend with Next.js SSR, Docker containers, Python scripts, Java services, and MySQL queries.
`;
    const ev = runV51Evaluation({ jdText: jd, resumeText: resume });
    for (const reqSkill of ['react', 'kubernetes', 'machine_learning', 'dsa', 'postgresql']) {
      const assess = ev.requirementEvaluation.assessments.find(
        a => a.canonical_skill_id === reqSkill
      );
      expect(assess?.outcome).not.toBe('SATISFIED');
    }
  });

  it('3. Parses nested Boolean expressions and rejects ambiguous unparenthesized mixed AND/OR', () => {
    const kb = getDefaultKnowledgeGovernanceRegistry();
    const resolve = (seg: string) => {
      const m = kb.getSortedAliasPairs().filter(p => new RegExp(`\\b${p.alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(seg));
      return m.slice(0, 1).map(p => ({ canonicalSkillId: p.id, rawPhrase: p.alias, normalizedName: p.canonical }));
    };

    const ast1 = parseNestedBooleanExpression('(React AND TypeScript) OR (Angular AND JavaScript)', resolve, 't1');
    expect(ast1?.operator).toBe('ANY_OF');
    expect(ast1?.children?.length).toBe(2);
    expect(ast1?.children?.[0].operator).toBe('ALL_OF');
    expect(ast1?.children?.[1].operator).toBe('ALL_OF');

    const ast2 = parseNestedBooleanExpression('AWS AND (Docker OR Kubernetes)', resolve, 't2');
    expect(ast2?.operator).toBe('ALL_OF');
    expect(ast2?.children?.some(c => c.operator === 'ANY_OF')).toBe(true);

    const ambig = parseNestedBooleanExpression('Python OR Java AND SQL', resolve, 't3');
    expect(ambig?.operator).toBe('UNRESOLVED');

    const jd = `
Cloud Engineer
Required Qualifications:
- AWS AND (Docker OR Kubernetes)
- (React AND TypeScript) OR (Angular AND JavaScript)
`;
    const resume = `
Alex Dev
alex@example.com
Experience
Engineer | Acme | 2022 - 2025
- Deployed Docker workloads on AWS EC2 and built Angular apps with JavaScript.
`;
    const ev = runV51Evaluation({ jdText: jd, resumeText: resume });
    const awsCompound = ev.requirementEvaluation.assessments.find(
      a => a.logical_operator === 'ALL_OF' && a.leaf_outcomes.some(l => l.canonical_skill_id === 'aws')
    );
    expect(awsCompound?.outcome).toBe('SATISFIED');
    expect(awsCompound?.leaf_outcomes.find(l => l.canonical_skill_id === 'docker')?.outcome).toBe('SATISFIED');
    expect(awsCompound?.leaf_outcomes.find(l => l.canonical_skill_id === 'kubernetes')?.outcome).toBe('NOT_DEMONSTRATED');

    const feCompound = ev.requirementEvaluation.assessments.find(
      a => a.logical_operator === 'ANY_OF' && a.leaf_outcomes.some(l => l.canonical_skill_id === 'react')
    );
    expect(feCompound?.outcome).toBe('SATISFIED');
  });

  it('4. Preserves independent ANY_OF leaf attribution (Python OR Java)', () => {
    const jd = `
Backend Engineer
Required Qualifications:
- Python OR Java
`;
    const resume = `
Alex Dev
alex@example.com
Experience
Engineer | Acme | 2022 - 2025
- Built Java Spring Boot microservices.
`;
    const ev = runV51Evaluation({ jdText: jd, resumeText: resume });
    const orReq = ev.requirementEvaluation.assessments.find(a => a.logical_operator === 'ANY_OF');
    expect(orReq?.outcome).toBe('SATISFIED');
    expect(orReq?.leaf_outcomes.find(l => l.canonical_skill_id === 'java')?.outcome).toBe('SATISFIED');
    expect(orReq?.leaf_outcomes.find(l => l.canonical_skill_id === 'python')?.outcome).toBe('NOT_DEMONSTRATED');
  });

  it('5. Enforces conservative duration and explicit proficiency checks', () => {
    const jd = `
Backend Engineer
Required Qualifications:
- At least 3 years of professional Python experience
- Architectural expertise in PostgreSQL
`;
    const resume = `
Alex Dev
alex@example.com
Experience
Operations Analyst | OpsCorp | 2020-01 - 2023-01
- Managed Excel vendor spreadsheets.
Junior Engineer | DevCorp | 2024-06 - 2024-12
- Wrote Python scripts.
Projects
Personal DB
- Used PostgreSQL for a personal blog.
`;
    const ev = runV51Evaluation({ jdText: jd, resumeText: resume });
    const pyReq = ev.requirementEvaluation.assessments.find(a => a.canonical_skill_id === 'python');
    expect(pyReq?.duration_check).not.toBeNull();
    expect(pyReq?.duration_check?.required_months).toBe(36);
    expect(pyReq?.duration_check?.documented_months).toBeLessThan(36);
    expect(pyReq?.duration_check?.satisfied).toBe(false);
    expect(pyReq?.outcome).not.toBe('SATISFIED');

    const pgReq = ev.requirementEvaluation.assessments.find(a => a.canonical_skill_id === 'postgresql');
    expect(pgReq?.proficiency_check?.expected_level).toBe('ADVANCED_ARCHITECTURAL');
    expect(pgReq?.proficiency_check?.satisfied).toBe(false);
    expect(pgReq?.outcome).toBe('PARTIALLY_SATISFIED');
  });
});
