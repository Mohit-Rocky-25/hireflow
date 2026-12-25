import { describe, expect, it } from 'vitest';
import { analyzeJobDescription } from '@/features/ats/engine/jdAnalyzer';
import { PLUS_LINE_REGEX, tagJdLines } from '@/features/ats/engine/jdTagger';
import { getCatalogPlaybook, getResources } from '@/features/ats/knowledge/learningCatalog';
import { SKILL_PLAN_RESOURCES, SKILL_PLANS } from '@/features/ats/knowledge/learningSkillPlans';
import { SKILL_BY_ID } from '@/features/ats/knowledge/taxonomy';

// Evaluation of 25 Dec 2026: 1,372 of 1,614 learning items came from a plan picked by the skill's
// category, and many categories are wrong for that (Agile under backend, manual testing under core engineering).
const planFor = (id: string) => {
  const s = SKILL_BY_ID.get(id)!;
  return getCatalogPlaybook(id, s.category, s.canonical, 'QA Engineer')!;
};
const text = (id: string) => {
  const p = planFor(id);
  return [p.whyItMatters, p.concepts, p.proofProject, p.resumeAction, ...p.topics, ...p.evidence].join(' ');
};

describe('skills get a plan written for them, not their category', () => {
  it('manual testing is test cases and bug reports, not CI test suites', () => {
    expect(text('manual_testing')).toMatch(/bug report/i);
    expect(text('manual_testing')).not.toMatch(/GitHub Actions|\bCI\b|mocks/i);
  });
  it('Agile / Scrum is not a REST API build', () => {
    expect(text('scrum_agile')).toMatch(/Scrum Guide/);
    expect(text('scrum_agile')).not.toMatch(/REST API|endpoint/i);
  });
  it('communication is not a metrics plan', () => {
    expect(text('communication_skills')).not.toMatch(/metric|guardrail|querying the data/i);
  });
  it('RabbitMQ is a queue, not a database with joins', () => {
    expect(text('rabbitmq')).toMatch(/dead-letter/i);
    expect(text('rabbitmq')).not.toMatch(/joins|aggregation/i);
  });
  it('civil QA/QC names the site tests and paperwork', () => {
    expect(text('qa_qc_civil')).toMatch(/cube/i);
    expect(text('qa_qc_civil')).toMatch(/NCR/);
  });
  it('every written plan follows the catalogue rules: no time words, numbers only when measured', () => {
    for (const id of Object.keys(SKILL_PLANS)) {
      const t = text(id);
      expect(t, id).not.toMatch(/\b(?:days?|weeks?|months?|hours?|daily|weekly|monthly|deadlines?)\b/i);
      expect(planFor(id).resumeAction, id).toMatch(/only if measured|\[/);
    }
  });
  it('resources are free https links', () => {
    for (const [id, list] of Object.entries(SKILL_PLAN_RESOURCES)) for (const r of list) expect(r.url, id).toMatch(/^https:\/\//);
    expect(getResources('scrum_agile', SKILL_BY_ID.get('scrum_agile')!.category)[0].url).toContain('scrumguides.org');
  });
});

describe('a Required line that says it is only a plus is Preferred', () => {
  const tags = (post: string) => Object.fromEntries(tagJdLines(analyzeJobDescription(post).specification).map((l) => [l.text.replace(/^• /, ''), l.tag]));
  it('reads "will be a plus" and "is an advantage" as Preferred', () => {
    const t = tags('Requirements:\n• 3+ years with Java\n• Knowledge of Python will be a big plus\n• Experience with Kafka is an advantage');
    expect(t['3+ years with Java']).not.toBe('preferred');
    expect(t['Knowledge of Python will be a big plus']).toBe('preferred');
    expect(t['Experience with Kafka is an advantage']).toBe('preferred');
  });
  it('keeps a line that also says "must"', () => {
    expect(tags('Requirements:\n• Must have Java; Kotlin is a plus')['Must have Java; Kotlin is a plus']).toBe('required');
  });
  it('does not read "plus" as a conjunction as a softener', () => {
    expect(PLUS_LINE_REGEX.test('Strong Java skills plus Spring')).toBe(false);
  });
});
