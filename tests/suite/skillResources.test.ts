import { describe, it, expect } from 'vitest';
import { readSkillQuery } from '../../src/features/suite/skillQuery';
import { briefsForSkill } from '../../src/features/suite/briefs/briefSkillMatch';
import { credentialsForSkill } from '../../src/features/suite/credentials/credentialSkillMatch';
import { resourceCountsForSkill } from '../../src/features/suite/skillResources';
import { actionsForGap } from '../../src/features/my-space/mySpaceLinks';

describe('gap links find what builds the skill', () => {
  it('reads skill names, aliases and decorated names as skills', () => {
    expect(readSkillQuery('Golang')?.ids).toContain('go');
    expect(readSkillQuery('REST APIs')?.ids).toContain('rest_apis');
    expect(readSkillQuery('Kubernetes (CKA)')?.ids).toContain('kubernetes');
    expect(readSkillQuery('SQL')?.ids).toEqual(expect.arrayContaining(['sql', 'postgresql', 'mysql']));
  });

  it('leaves company names and brief titles as plain searches', () => {
    expect(readSkillQuery('TCS')).toBeNull();
    expect(readSkillQuery('Infosys')).toBeNull();
    expect(readSkillQuery('Thread-Safe LRU and LFU Cache in Go with Sharded Locks')).toBeNull();
  });

  it('finds briefs a substring search missed, and only briefs that really use the skill', () => {
    // A text search for these returned nothing.
    expect(briefsForSkill(readSkillQuery('Machine Learning')!).length).toBeGreaterThan(0);
    expect(briefsForSkill(readSkillQuery('REST APIs')!).length).toBeGreaterThan(0);
    // "Java" must not pull in JavaScript-only briefs.
    for (const b of briefsForSkill(readSkillQuery('Java')!)) {
      const text = [...b.techStack, ...b.coveredSkills, b.title, b.domain].join(' ');
      expect(text).toMatch(/\bJava\b(?!Script)/i);
    }
  });

  it('finds certifications by listed skill or name and never an unrelated one', () => {
    const aws = credentialsForSkill(readSkillQuery('AWS')!);
    expect(aws.length).toBeGreaterThan(0);
    expect(aws.every((c) => c.kind === 'certification')).toBe(true);
    const sd = credentialsForSkill(readSkillQuery('System Design')!).map((c) => c.name);
    expect(sd.some((n) => /Revit/.test(n))).toBe(false);
  });

  it('gap buttons show counts, and browse instead of opening an empty list', () => {
    const kafka = resourceCountsForSkill('Kafka');
    expect(kafka && kafka.briefs).toBeGreaterThan(0);
    const [project] = actionsForGap({ label: 'Kafka', category: 'skill' }, null, kafka);
    expect(project.label).toMatch(/^\d+ projects?$/);
    expect(project.to).toBe('/tools/build-briefs?q=Kafka');

    const none = { briefs: 0, credentials: 0, label: 'Figma' };
    const [p0, c0] = actionsForGap({ label: 'Figma', category: 'skill' }, null, none);
    expect(p0).toMatchObject({ label: 'Browse projects', to: '/tools/build-briefs' });
    expect(c0).toMatchObject({ label: 'Browse courses', to: '/tools/credential-engine' });
  });
});
