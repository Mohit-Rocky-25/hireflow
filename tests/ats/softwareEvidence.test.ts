// Software and IT: a framework proves its language, a listed tool is linked to the work it was used for, and
// software work told in plain words is read. Invented people and posts.
import { describe, expect, it } from 'vitest';
import { runAtsEngine } from '../../src/features/ats/engine';
import { scanSkillMentions } from '../../src/features/ats/engine/jdSpecification';
import { readResumeLines } from '../../src/features/ats/v6/lineContext';
import { splitResumeSections } from '../../src/features/ats/engine/sectionSplitter';
import { provenBy, SHOWN_WITH, USED_THROUGH, WRITTEN_IN } from '../../src/config/impliedSkills';
import { SKILL_CLUES } from '../../src/config/skillClues';
import { bestClueLine, cluesIn, CLUES_WHEN_LISTED, CLUES_WHEN_UNNAMED } from '../../src/features/ats/v6/clues';
import { SOFTWARE_ASKED, SOFTWARE_TOLD } from '../../src/config/softwarePhrases';
import { SKILL_BY_ID } from '../../src/features/ats/knowledge/taxonomy';

const resume = (projects: string, skills: string) =>
  `Asha Rao\nasha@example.com\n\nProjects\n${projects}\n\nSkills\n${skills}\n\nEducation\nB.Tech Computer Science, 2022 to 2026, 7.8 CGPA`;
const row = (text: string, post: string, id: string) => {
  const r = runAtsEngine(text, post);
  if (!r.success) throw new Error(r.error);
  return r.result.v6!.requirements.find((x) => x.skillIds.includes(id));
};
const POST = 'Software Engineer\n\nRequirements\n- Python\n- JavaScript\n- Java\n- Power BI\n- Git';
const told = (line: string) => scanSkillMentions(line, undefined, { keepBrandTails: true }).map((m) => m.skill.id);

describe('one skill proves another', () => {
  it('names only skills the engine knows', () => {
    const ids = [
      ...Object.entries(WRITTEN_IN).flatMap(([k, v]) => [k, ...v]),
      ...Object.entries(USED_THROUGH).flatMap(([k, v]) => [k, ...v]),
      ...Object.entries(SHOWN_WITH).flatMap(([k, v]) => [k, ...(v.by ?? []), ...(v.rivals ?? [])]),
      ...Object.keys(SKILL_CLUES),
      ...[...SOFTWARE_ASKED, ...SOFTWARE_TOLD].map((x) => x.id),
    ];
    expect(ids.filter((id) => !SKILL_BY_ID.has(id))).toEqual([]);
  });

  it('reads Django work as Python work, and Spring Boot work as neither Java nor Kotlin', () => {
    const text = resume('Mess menu site\n- Built the menu and rating pages in Django with PostgreSQL for 340 hostel students; slow list fixed by an index.\n- Added a Spring Boot service that sends the weekly bill.', 'Django, PostgreSQL');
    expect(row(text, POST, 'python')?.level).toBe('project');
    expect(row(text, POST, 'java')?.level).toBe('missing');
    expect(provenBy('java')).not.toContain('spring_boot');
    expect(provenBy('oauth')).not.toContain('jwt_auth');
  });

  // Owner decision, 26 Dec 2026: on a CS post a skill counts only when it is named; a line that looks like it is advice.
  it('keeps a listed tool listed, and points at the project line that should name it', () => {
    const text = resume('Leaf disease model\n- Trained a model on 2,400 photos I took on two farms; it was right on 81 of 100 from a third farm not used in training.', 'Python, Power BI');
    const py = row(text, POST, 'python');
    expect(py?.level).toBe('listed');
    expect(py?.resumeQuote).toMatch(/Python/);
    expect(py?.advice[0].text).toMatch(/If you used Python here, name it in the line.*2,400 photos/);
    expect(row(text, POST, 'power_bi')?.level).toBe('listed');
  });

  it('gives nothing to a tool the resume never lists, or to a boast', () => {
    const honest = resume('Leaf disease model\n- Trained a model on 2,400 photos I took on two farms; it was right on 81 of 100 from a third farm.', 'Excel');
    expect(row(honest, POST, 'python')?.level).toBe('missing');
    const boast = resume('AI platform\n- Revolutionary machine learning system with 100% accuracy and zero errors for the entire city.', 'Python, Power BI, Excel');
    expect(row(boast, POST, 'python')?.level).toBe('listed');
  });
});

describe('a negative word speaks only for what it is about', () => {
  const level = (line: string, id: string) => row(resume(line, 'Excel'), `Engineer\n\nRequirements\n- PyTorch\n- Flutter\n- Docker\n- HTML`, id)?.level;
  it('keeps the skill when something else was removed or unused', () => {
    expect(level('Fee app\n- Flutter app for 210 schools was 61 MB; removed two unused packages, now 27 MB.', 'flutter')).toBe('project');
    expect(level('Leaf model\n- Trained in PyTorch, tested on villages not used in training: 76 of 100 right.', 'pytorch')).toBe('project');
  });
  it('still refuses a skill that was not used', () => {
    expect(['missing', 'contradicted']).toContain(level('Notes site\n- Built a small notes site in HTML for 30 classmates and fixed the search after two complaints.\n- I have not used Docker yet, planning to learn it this summer.', 'docker'));
  });
});

describe('software work in plain words', () => {
  it.each([
    ['Restored the site from backup after the disk died, lost half a day of notes', 'enterprise_storage'],
    ['Free delivery test: half of the visitors for 4 weeks, orders up by 7 percent', 'a_b_testing'],
    ['Release goes to 5%, then 25%, then all', 'app_store_release'],
    ['Moved 29 passwords from code to Vault', 'secrets_management'],
    ['Trip is saved and closes later, so drivers can work in dead zone', 'mobile_architecture'],
    ['Two people booked the same seat, so I added a row lock', 'concurrency'],
  ])('%s', (line, id) => expect(told(line)).toContain(id));
  it.each([
    ['Fine tuning the existing applications', 'llm_finetuning'],
    ['i have soap making small business with mother also', 'enterprise_integration'],
    ['LoRa nodes for soil in three estates', 'llm_finetuning'],
  ])('%s is not %s', (line, id) => expect(told(line)).not.toContain(id));
});

it('opens a job at its dated line, with the month after the year or under a summary', () => {
  const kinds = (t: string) => readResumeLines(splitResumeSections(t)).map((l) => l.kind);
  expect(kinds('Experience\nFlutter developer, school app company, Patna, 2023 July to present')[0]).toBe('work');
  expect(kinds('Summary\nSecurity engineer, hotel booking company, Panaji, 2022 to present\nMoved 29 passwords from code to Vault')).toEqual(['work', 'work']);
});

describe('several clues in one line', () => {
  const line = (text: string) => [{ section: 'experience', line: text }];
  it('reads backup work and data checking that never use the word', () => {
    expect(cluesIn('enterprise_storage', 'The disk died on Friday and I recovered the nightly copy before office opened')).toBeGreaterThanOrEqual(CLUES_WHEN_UNNAMED);
    expect(cluesIn('data_quality', 'Found wrong dates in 210 entries by comparing the totals with the paper register')).toBeGreaterThanOrEqual(CLUES_WHEN_UNNAMED);
  });
  it('asks for more clues when the resume never lists the skill', () => {
    const l = line('Checked the alerts for the servers in the evening shift and closed them');
    expect(bestClueLine(['infra_monitoring'], l, CLUES_WHEN_LISTED)).not.toBeNull();
    expect(bestClueLine(['infra_monitoring'], l, CLUES_WHEN_UNNAMED)).toBeNull();
  });
  it('does not read another trade as software', () => {
    expect(cluesIn('enterprise_storage', 'Restored the old temple door and the house front with lime from the same quarry')).toBe(0);
    expect(cluesIn('manual_testing', 'Tested concrete cubes at 7 and 28 days and noted the steps in the register')).toBe(0);
  });
  // Owner decision, 26 Dec 2026: on a CS post a skill counts only when it is named; a line that looks like it is advice.
  it('gives such a line no credit and tells the person to name the skill', () => {
    const text = resume('Hostel records\n- The disk died on Friday and I recovered the nightly copy in 5 hours; half a day of notes was lost.', 'Excel');
    const r = row(text, 'System Administrator\n\nRequirements\n- Backup and restore\n- Linux\n- Python', 'enterprise_storage');
    expect(r?.level).toBe('missing');
    expect(r?.advice[0].text).toMatch(/If you used .* here, name it in the line.*nightly copy/);
  });
});
