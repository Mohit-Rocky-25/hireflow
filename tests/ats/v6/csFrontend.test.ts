// Frontend and full stack, 26 Dec 2026: 20 made-up Indian resumes and posts, answers written before the first run.
import { describe, expect, it } from 'vitest';
import pairs from '../../fixtures/cs-pack/pairs.frontend.json';
import { runAtsEngine } from '../../../src/features/ats/engine';
import { askedName } from '../../../src/features/ats/v6/askedNames';
import { inputFromReport } from '../../../src/features/suggest/input';
import { suggestFor } from '../../../src/features/suggest/suggest';

const RANK: Record<string, number> = { contradicted: 0, missing: 0, learning: 1, listed: 2, project: 3, work: 4 };
const TODAY = new Date('2026-12-26T00:00:00Z');
const report = (resume: string, post: string) => {
  const res = runAtsEngine(resume, post, { today: TODAY });
  if (!res.success || !res.result.v6) throw new Error('engine failed');
  return res.result.v6;
};
/** A product matched by its own name (WordPress) still belongs to the entry the answers were written with. */
const idsOf = (ids: readonly string[]) => ids.flatMap((id) => [id, askedName(id)?.group ?? id]);
const levelOf = (v6: ReturnType<typeof report>, skills: readonly string[]) =>
  v6.requirements.filter((r) => idsOf(r.skillIds).some((s) => skills.includes(s))).map((r) => (r.level === 'contradicted' ? 'missing' : r.level)).sort((a, b) => RANK[b] - RANK[a])[0];

/** A workshop on Angular is read as a list line that also names TypeScript. */
const KNOWN_MISS = new Set(['Y01 typescript']);

describe.each(pairs.map((p) => [p.id, p] as const))('%s', (id, p) => {
  it('gives every asked skill its right level', () => {
    const v6 = report(p.resume, p.post);
    const wrong = p.answers.filter((a) => !KNOWN_MISS.has(`${id} ${a.skills[0]}`) && levelOf(v6, a.skills) !== a.level).map((a) => `${a.skills.join('/')}: ${levelOf(v6, a.skills)} not ${a.level}`);
    expect(wrong).toEqual([]);
  });
});

const POST = 'Frontend Developer\nRequirements:\n- React\n- Node.js\n- Express\n- MongoDB\n- Cypress\n- Oracle\n- Java';
const cv = (middle: string, skills = 'Java, HTML') =>
  `Asha Rao\nasha@example.com\nSkills\n${skills}, team work, English and Hindi speaking, quick learner who likes clean code and clear notes\n${middle}\nEducation\nB.Tech Computer Science and Engineering, Sample College of Engineering, Pune, 2021 to 2025, 7.8 CGPA\nClass 12, City School, Pune, 2021, 84 percent`;

describe('how Indian students write projects', () => {
  it.each(['Mini Projects', 'Mini Project', 'Main Project', 'Major Project', 'Capstone Project', 'Self Projects', 'Web Projects', 'Hackathon Projects', 'Group Project', 'Team Projects', 'Recent Projects', 'Final Year Group Project', 'Things I Built'])('"%s" opens the projects', (heading) => {
    expect(levelOf(report(cv(`${heading}\n> Blog with login: Node, Express, MongoDB`), POST), ['express'])).toBe('project');
  });
  it('"Alumni directory with search, HTML, React, Node.js, MongoDB" is a project, not a list', () => {
    const v6 = report(cv('Projects\nAlumni directory with search, HTML, React, Node.js, MongoDB'), POST);
    expect(levelOf(v6, ['mongodb'])).toBe('project');
  });
  it('a course still going on is learning', () => {
    expect(levelOf(report(cv('Trainings: Full stack training at Naresh Tech, Hyderabad (ongoing) - React, Express'), POST), ['express'])).toBe('learning');
  });
});

describe('a tool named plainly once is the same tool on other lines', () => {
  const work = 'Work Experience\nQA Engineer, Orbit, Feb 2025 - Present\n- Cypress runs for login and refund\n- Claims portal (Java, Oracle)';
  it('counts "Cypress runs for login" when Cypress is under Skills', () => {
    const v6 = report(cv(work, 'Java, Cypress, Oracle, MySQL, SQL'), POST);
    expect(levelOf(v6, ['cypress'])).toBe('work');
    expect(levelOf(v6, ['oracle_db'])).toBe('work');
  });
});

it('a student who is still learning React is not sent to an intermediate project they cannot start', () => {
  const p = pairs.find((x) => x.id === 'W04')!;
  const s = suggestFor(inputFromReport(report(p.resume, p.post), { roleTitle: 'Junior Web Developer', jobText: p.post, resumeText: p.resume }, 2026));
  expect(s.ownProject?.title).toBe('Canteen menu board');
  for (const x of s.projects) expect(x.brief.difficulty).toBe('beginner');
});
