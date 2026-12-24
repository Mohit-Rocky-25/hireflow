import { describe, it, expect } from 'vitest';
import { readYearsAsk } from '../../../src/features/ats/v6/yearsAsk';
import { readSpan } from '../../../src/features/ats/v6/experienceDates';
import { headingKind, typeOfExperience } from '../../../src/features/ats/v6/experience';
import { runAtsEngine } from '../../../src/features/ats/engine';

const today = new Date(2026, 11, 24);
const min = (line: string) => readYearsAsk(`Site Engineer\nRequirements:\n- ${line}`).ask?.min ?? null;

describe('years a post asks of the candidate', () => {
  it.each([
    'We are a construction company with 25 years of experience.',
    'With over 30 years of experience in infrastructure, we build roads.',
    'Our team brings 15+ years of experience in EPC projects.',
    'Founded in 1998, Sree Infra has 27 years of experience in building construction.',
    'Must sign a 2 years service agreement',
    'Bachelor degree (4 years) in engineering',
    '3 years warranty on equipment',
    '0-2 years of experience',
  ])('asks for none: %s', (line) => expect(min(line)).toBeNull());

  it.each([
    ['We are a firm with 20 years of experience looking for a site engineer with 2 years of experience.', 2],
    ['Minimum 2 years experience in site supervision', 2],
    ['Experience: 2-4 years', 2],
    ['two to three years of experience in a hospital', 2],
    ['A minimum of 2 (two) years of relevant experience', 2],
    ['8+ yrs in software development', 8],
    ['At least 18 months of experience as a staff nurse', 1.5],
    ['Freshers need not apply. 2 years of experience required', 2],
    ['Fresher or 1 year of experience', 0],
    ['Internship or 1+ year of experience', 0],
    ['One to three years of experience, or strong own projects that people use.', 0],
  ] as Array<[string, number]>)('%s -> %d', (line, years) => expect(min(line)).toBe(years));

  it('knows when training does not count', () => {
    expect(readYearsAsk('Field Engineer\n- 1 year post qualification experience. Training period will not be counted as experience').trainingExcluded).toBe(true);
  });
});

describe('how long something lasted', () => {
  it.each([
    ['June 2022 - Present', 55],
    ["Jun'22 - Dec'24", 31],
    ['01.06.2022 - 31.12.2024', 31],
    ['06/2022 to till date', 55],
    ['Since June 2022', 55],
    ['May - July 2024', 3],
    ['Site Engineer, X (3 years)', 36],
    ['3 years 2 months', 38],
    ['2022 - 2023 (8 months)', 8],
    ['2022-2024', 24],
  ] as Array<[string, number]>)('%s -> %d months', (text, months) => expect(readSpan(text, today)?.months).toBe(months));
  it('does not make up a length from one date', () => expect(readSpan('July 2022', today)).toBeNull());
});

describe('kinds of experience', () => {
  it.each([
    ['Site Engineer Intern, L&T\nMay 2024 - July 2024', '', 'internship'],
    ['Graduate Engineer Trainee, L&T', 'WORK EXPERIENCE', 'trainee'],
    ['Graduate Apprentice, NTPC', '', 'apprenticeship'],
    ['Articled assistant at Rao & Co for 1 year', '', 'articleship'],
    ['Undergone 45 days industrial training at NCC Limited', 'TRAINING', 'industrial_training'],
    ['Industrial visit to a refinery, two days', 'TRAINING', 'visit'],
    ['Python training from Internshala Training, 6 weeks', 'TRAINING', 'course'],
    ['Virtual internship in GIS, 6 weeks', 'INTERNSHIP', 'course'],
    ['Site Engineer, Sri Constructions', 'WORK EXPERIENCE', 'job'],
  ])('%s', (text, heading, type) => expect(typeOfExperience(text, heading)).toBe(type));
  it('leaves other headings alone', () => {
    for (const h of ['SKILLS', 'PROJECTS', 'EDUCATION', 'CERTIFICATIONS', 'Languages']) expect(headingKind(h)).toBeNull();
  });
});

describe('a years gap', () => {
  const body = '- Did quantity surveying for two blocks\n- Did concrete testing with cubes';
  const resume = (entry: string) => `Ravi Kumar\nravi@gmail.com | 9876543210\n\nEDUCATION\nB.Tech Civil Engineering, JNTU, 2017 - 2021\n\nWORK EXPERIENCE\n${entry}\n${body}\n\nSKILLS\nMS Excel\n`;
  const v6 = (entry: string, ask: string) => (runAtsEngine(resume(entry), `Site Engineer\nRequirements:\n- Quantity surveying\n- Concrete testing\n- ${ask}`, { today }) as any).result.v6;

  it('is shown beside the score and does not force a D when it is small', () => {
    const v = v6('Site Engineer, Sri Constructions\nJune 2022 - December 2024', '4+ years of experience');
    expect(v.fit.notEligible).toBe(false);
    expect(v.eligibility[0]).toMatchObject({ kind: 'years', status: 'check', headline: 'Post asks 4 years, resume shows 2.6 years' });
    expect(v.guidance).not.toBe('Ready to apply');
  });
  it('makes the grade D when it is large and certain', () => {
    expect(v6('Site Intern, L&T, 6 weeks', '5+ years of experience').fit.grade).toBe('D');
  });
  it('asks for dates instead of counting zero', () => {
    const v = v6('Site Engineer, Sri Constructions', '2+ years of experience');
    expect(v.fit.notEligible).toBe(false);
    expect(v.fixFirst[0].text).toMatch(/could not read the dates/);
  });
  it('leaves trainee time out only when the post says so', () => {
    const entry = 'Graduate Engineer Trainee, L&T\nJuly 2022 - July 2024';
    expect(v6(entry, '2+ years of experience').eligibility[0].status).toBe('pass');
    expect(v6(entry, '2 years of experience excluding training period').eligibility[0].status).toBe('fail');
  });
});
