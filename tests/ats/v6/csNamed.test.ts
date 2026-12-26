import { describe, expect, it } from 'vitest';
import tune from '../../fixtures/cs-pack/pairs.tune.json';
import { runAtsEngine } from '../../../src/features/ats/engine';
import { V6_PARAMS } from '../../../src/features/ats/v6/params';
import { fitFromLevels } from '../../../src/features/ats/v6/score';
import { isCsPost, isCsSkill } from '../../../src/features/ats/v6/csPost';
import type { AiExtraction } from '../../../src/lib/ai/extractionContract';

// Owner decisions, 26 Dec 2026. On a computer science post a skill counts when the resume names it, and where it is
// named decides the level. Learning a skill earns a small part, never nothing. A line that only sounds like the skill
// earns nothing and becomes advice. The AI never sets a level.

const TODAY = new Date('2026-12-26T00:00:00Z');
const scan = (resume: string, post: string, extraction?: AiExtraction) => {
  const out = runAtsEngine(resume, post, { today: TODAY, ...(extraction ? { aiEvidence: { extraction, provider: 'test', model: 'test' } } : {}) } as never) as any;
  if (!out.success) throw new Error(out.message);
  return out.result.v6;
};
const RANK: Record<string, number> = { contradicted: 0, missing: 1, learning: 2, listed: 3, project: 4, work: 5 };
const levelOf = (v6: any, ids: string[]) =>
  v6.requirements.filter((r: any) => r.skillIds.some((id: string) => ids.includes(id))).map((r: any) => (r.level === 'contradicted' ? 'missing' : r.level)).sort((a: string, b: string) => RANK[b] - RANK[a])[0];

const person = (parts: { skills?: string; projects?: string; work?: string; extra?: string }) =>
  `Ravi Teja\nravi@example.com | 90000 00000\n\nEDUCATION\nB.Tech CSE, Godavari College of Engineering, 2022 - 2026, 8.0 CGPA\nIntermediate, Sri Vidya Junior College, 2022, 91 percent\nClass 10, Zilla Parishad High School, 2020, 9.5 GPA\n\n${parts.work ? `EXPERIENCE\n${parts.work}\n\n` : ''}${parts.projects ? `PROJECTS\n${parts.projects}\n\n` : ''}SKILLS\n${parts.skills ?? 'Git'}\n${parts.extra ? `\n${parts.extra}\n` : ''}`;
const POST = (skills: string[], more = '') => `Backend Developer\nRequirements:\n${skills.map((s) => `- ${s}`).join('\n')}\n- Java\n- SQL\n- Git\n${more}`;

describe('where a skill is named decides its level', () => {
  const kafka = (r: string) => levelOf(scan(r, POST(['Kafka'])), ['kafka']);
  it('job, project, list, learning, never', () => {
    expect(kafka(person({ work: 'Software Engineer, Orbit Pay, Pune, 2023 - Present\n- Sent payment events through Kafka to three services' }))).toBe('work');
    expect(kafka(person({ projects: 'Bus tracker\n- Used Kafka to pass 2,000 bus positions a minute to the map page' }))).toBe('project');
    expect(kafka(person({ skills: 'Java, Kafka, Git' }))).toBe('listed');
    expect(kafka(person({}))).toBe('missing');
  });
  it.each(['Learning Kafka from YouTube', 'Currently learning: Kafka, Redis', 'Want to learn: Kafka', 'Studying Kafka', 'LEARNING\nKafka, Redis'])('"%s" is learning', (extra) => {
    expect(kafka(person({ extra }))).toBe('learning');
  });
  it.each(['No experience with Kafka', 'I have not used Kafka yet, planning to learn it this summer', 'Never used Kafka in a real system, only read about it'])('"%s" is not a claim', (extra) => {
    expect(kafka(person({ extra }))).toBe('missing');
  });
  it('known but not used at work is still listed', () => {
    expect(kafka(person({ extra: 'Kafka: finished a course, never used in work' }))).toBe('listed');
  });
  it('one sentence does not speak for the next', () => {
    const v6 = scan(person({ skills: 'know html css php mysql. learning java from january' }), 'Web Developer\nRequirements:\n- PHP\n- MySQL\n- HTML\n- Java');
    expect(levelOf(v6, ['php'])).toBe('listed');
    expect(levelOf(v6, ['java'])).toBe('learning');
  });
  it('a course title is not work, and a project beside it still counts', () => {
    const v6 = scan(person({ work: 'Clerk, Town Office, 2021 - 2024\n- Kept records\nReact and Node course (Udemy), finished Nov 2025' }), 'Web Developer\nRequirements:\n- React\n- Java\n- SQL');
    expect(levelOf(v6, ['react'])).toBe('listed');
  });
});

describe('nothing is guessed', () => {
  it('a line that sounds like the skill becomes advice and earns nothing', () => {
    const r = person({ projects: 'Leaf model\n- Trained a model on 2,400 photos I took on two farms; it was right on 81 of 100 from a third farm', skills: 'Python, Git' });
    const v6 = scan(r, 'ML Engineer\nRequirements:\n- Python\n- Machine learning\n- SQL');
    expect(levelOf(v6, ['python'])).toBe('listed');
    expect(v6.requirements.find((x: any) => x.skillIds.includes('python')).advice[0].text).toMatch(/If you used Python here, name it in the line/);
    expect(v6.questions).toEqual([]);
  });
  it('a name that holds another skill still counts', () => {
    const v6 = scan(person({ projects: 'Fees page\n- Built it in Django with MySQL for 300 students' }), POST(['Python']));
    expect(levelOf(v6, ['python'])).toBe('project');
    expect(levelOf(v6, ['sql'])).toBe('project');
  });
  it.each([['AWS Lambda', 'AWS', 'aws'], ['Linux Internals', 'Linux', 'linux'], ['Django REST Framework', 'Django', 'django'], ['Firebase Cloud Messaging', 'Firebase', 'firebase']])('"%s" names %s', (written, asked, id) => {
    expect(levelOf(scan(person({ skills: `Git, ${written}, Java` }), POST([asked])), [id])).toBe('listed');
  });
  it('"React Native" is not React, and finding an SQL injection is not SQL', () => {
    expect(levelOf(scan(person({ skills: 'React Native, Git' }), 'Frontend Developer\nRequirements:\n- React\n- Java\n- Git'), ['react'])).toBe('missing');
    expect(levelOf(scan(person({ projects: 'Site scanner\n- Found an SQL injection in the department page and reported it' }), 'Developer\nRequirements:\n- SQL\n- Java\n- Git'), ['sql'])).toBe('missing');
  });
  it('the AI can point at a line but never raises a level', () => {
    const r = person({ projects: 'Records\n- Restored the nightly copy after the disk died and lost only half a day of notes' });
    const line = 'Restored the nightly copy after the disk died and lost only half a day of notes';
    const ai: AiExtraction = {
      jdRequirements: [{ requirement: 'Kafka', kind: 'hard', priority: 'must', jdQuote: 'Kafka' }],
      matches: [{ requirement: 'Kafka', status: 'demonstrated', resumeQuote: line, note: null }],
      resumeSkills: [],
    };
    const plain = scan(r, POST(['Kafka']));
    const withAi = scan(r, POST(['Kafka']), ai);
    expect(levelOf(withAi, ['kafka'])).toBe('missing');
    expect(withAi.fit.value).toBe(plain.fit.value);
  });
});

describe('points', () => {
  const fit = (level: string) => fitFromLevels([{ tag: 'required', level } as never])!;
  it('learning earns less than listed and more than nothing', () => {
    expect(V6_PARAMS.thetaLearning).toBe(0.15);
    expect(fit('missing')).toBe(0);
    expect(fit('learning')).toBeGreaterThan(fit('missing'));
    expect(fit('learning')).toBeLessThan(fit('listed'));
  });
  it('a listed skill past the listed-only cap still earns the small part', () => {
    const rows = Array.from({ length: 4 }, () => ({ tag: 'required', level: 'listed' }) as never);
    expect(fitFromLevels(rows, V6_PARAMS, 0)).toBe(15);
    expect(fitFromLevels(rows, V6_PARAMS, 4)).toBe(35);
    // A stuffed list keeps its old rule: nothing past the cap.
    expect(fitFromLevels(rows, { ...V6_PARAMS, thetaPastCap: 0 }, 0)).toBe(0);
  });
});

describe('the job post', () => {
  it('keeps nice-to-have skills apart in a one-paragraph post', () => {
    const v6 = scan(person({ skills: 'Python, Linux, Git' }), 'Trainee cloud engineer. Required: AWS, Linux, Python. Preferred: Terraform, Docker.');
    const tag = (id: string) => v6.requirements.find((r: any) => r.skillIds.includes(id))?.tag;
    expect([tag('aws'), tag('linux'), tag('python')]).toEqual(['required', 'required', 'required']);
    expect([tag('terraform'), tag('docker')]).toEqual(['preferred', 'preferred']);
  });
  it('reads "Added advantage" and "(NestJS preferred)" as a plus', () => {
    const v6 = scan(person({}), 'Backend Developer\nRequirements:\n- Node.js (NestJS preferred)\n- SQL\nAdded advantage:\n- Docker');
    const tag = (id: string) => v6.requirements.find((r: any) => r.skillIds.includes(id))?.tag;
    expect([tag('node_js'), tag('nestjs'), tag('docker')]).toEqual(['required', 'preferred', 'preferred']);
  });
  it('one word of the post is one row', () => {
    const v6 = scan(person({}), 'Python Developer\nRequirements:\n- Python\n- Celery\n- SQL');
    expect(v6.requirements.filter((r: any) => /celery/i.test(r.jdQuote))).toHaveLength(1);
  });
  it('knows a computer science post from another', () => {
    expect(isCsPost(['java', 'spring_boot', 'mysql'], 'Java Developer')).toBe(true);
    expect(isCsPost(['c', 'cpp', 'rtos', 'microcontrollers'], 'Embedded C/C++ Developer')).toBe(false);
    expect(isCsPost(['autocad', 'solidworks', 'gdt_standards', 'python'], 'Graduate Trainee Engineer - Mechanical')).toBe(false);
    expect(isCsSkill('autocad')).toBe(false);
    expect(isCsSkill('operating_systems')).toBe(true);
    const v6 = scan(person({ skills: 'AutoCAD, SolidWorks' }), 'Mechanical Design Engineer\nRequirements:\n- AutoCAD\n- SolidWorks\n- GD&T');
    expect(v6.computerScience).toBe(false);
    expect(v6.limits.join(' ')).toMatch(/does not read as a computer science post/);
  });
});

// 40 made-up resumes and posts in the ways Indian CS students and working people write, with the answers written
// first. The other 20 (pairs.locked.json) are for release checks only and are never tuned on.
describe('40 made-up Indian CS pairs', () => {
  type Pair = { id: string; resume: string; post: string; notCs: boolean; answers: Array<{ skills: string[]; level: string; required: boolean }> };
  it('reads at least 97% of the asked skills at the right level, and nearly every must-have as one', () => {
    let n = 0, level = 0, tag = 0;
    for (const p of tune as Pair[]) {
      const v6 = scan(p.resume, p.post);
      expect(v6.computerScience, p.id).toBe(!p.notCs);
      if (p.notCs) continue;
      for (const a of p.answers) {
        n++;
        if (levelOf(v6, a.skills) === a.level) level++;
        const row = v6.requirements.find((r: any) => r.skillIds.some((id: string) => a.skills.includes(id)));
        if (row && (row.tag === 'required') === a.required) tag++;
        if (row && row.level !== 'missing') expect(p.resume.replace(/\s+/g, ''), `${p.id} ${row.label}`).toContain(row.resumeQuote.replace(/\s+/g, '').slice(0, 60));
      }
    }
    expect(level / n).toBeGreaterThanOrEqual(0.97);
    expect(tag / n).toBeGreaterThanOrEqual(0.98);
  }, 60_000);
});
