// "Python, FastAPI or Django, SQL, Git": only the tools around "or" are a choice. One tool must never pass the whole list.
import { describe, expect, it } from 'vitest';
import { analyzeJobDescription } from '../../src/features/ats/engine/jdAnalyzer';
import { runAtsEngine } from '../../src/features/ats/engine';
import { scanSkillMentions } from '../../src/features/ats/engine/jdSpecification';
import { readResumeLines } from '../../src/features/ats/v6/lineContext';
import { splitResumeSections } from '../../src/features/ats/engine/sectionSplitter';
import { indexResumeMentions } from '../../src/features/ats/v6/requirements';

const asks = (line: string) =>
  analyzeJobDescription(`Engineer\n\n${line}`).requiredSkills.map((s) => [s.skillId, ...(s.orAlternatives ?? [])].sort().join('|')).sort();

describe('either/or inside a longer list', () => {
  it.each([
    ['Required: Python, one web framework such as FastAPI, Django or Flask, SQL, Git.', ['django|fastapi|flask', 'git', 'python', 'sql']],
    ['Required: Python, PyTorch or TensorFlow, computer vision.', ['computer_vision', 'python', 'pytorch|tensorflow']],
    ['Required: C++, Java, Python or Go, Git, Docker', ['cpp|go|java|python', 'docker', 'git']],
    ['Required: either Java or Kotlin, SQL, Git', ['git', 'java|kotlin', 'sql']],
    ['Required: Java, Python or Go', ['go|java|python']],
    ['- Python or Java, and SQL', ['java|python', 'sql']],
    ['Required: ADAS functions such as lane keeping and adaptive cruise, data analysis in Python or MATLAB, vehicle testing.', ['adas', 'matlab|python', 'vehicle_testing']],
  ])('%s', (line, want) => expect(asks(line)).toEqual(want));

  it('does not let one tool answer the whole list', () => {
    const r = runAtsEngine(
      'Asha Rao\nasha@example.com\n\nProjects\nNotes site\n- Kept the code of our class notes site in Git and fixed 12 merge conflicts for five friends.\n- Wrote a short guide so that new members could send their first change without help, and nine of them did in the first month.\n\nSkills\nGit, HTML, CSS\n\nEducation\nB.Tech Computer Science, 2022 to 2026, 7.4 CGPA',
      'Backend Engineer\n\nRequired: Python, one web framework such as FastAPI, Django or Flask, SQL, REST APIs, Git.'
    );
    if (!r.success) throw new Error(r.error);
    const rows = r.result.v6!.requirements;
    expect(rows.filter((x) => x.level === 'missing').length).toBeGreaterThanOrEqual(4);
    expect(rows.find((x) => x.skillIds.includes('git'))?.skillIds).toEqual(['git']);
  });
});

describe('work told in plain words', () => {
  const kinds = (text: string) => readResumeLines(splitResumeSections(text)).map((l) => l.kind);
  it('reads a dated job line and a circuit board as work', () => {
    expect(kinds('Experience\nDesktop engineer, same company, Pune, 2020 to 2022. Intune for 1,900 laptops')).toContain('work');
    expect(kinds('Ravi Kumar\nHospital maintenance, 8 years. Lift, oxygen line and electrical panels').at(-1)).toBe('work');
    expect(kinds('Service engineer at LED repair shop, 2 years\ndaily 8 to 10 board i am soldering and testing').at(-1)).toBe('work');
  });
  it('credits a fault followed to its cause', () => {
    const at = (line: string) => indexResumeMentions(splitResumeSections(`Experience\nTest engineer, Pune, 2023 to 2024\n- ${line}`)).get('root_cause_analysis');
    expect(at('One bike kept stopping when hot; the ignition coil was failing by heat, so I replaced it.')).toBeDefined();
    expect(at('Prepared weekly plans and shared them with the stores team every Monday.')).toBeUndefined();
  });
  it('reads reports and training on a resume, and not in what a post promises', () => {
    const told = (l: string) => scanSkillMentions(l, undefined, { keepBrandTails: true }).map((m) => m.skill.id);
    expect(told('Trained 26 operators for jog, home and recovery')).toContain('training_development');
    expect(told('New standard, result ok, I wrote the deviation')).toContain('technical_reporting');
    expect(told('I wrote a Python script for the attendance sheet')).not.toContain('technical_reporting');
    expect(scanSkillMentions('We train new operators for the first month').map((m) => m.skill.id)).not.toContain('training_development');
    expect(scanSkillMentions('All decisions are made without regard to status protected by law').map((m) => m.skill.id)).not.toContain('national_building_code');
  });
});
