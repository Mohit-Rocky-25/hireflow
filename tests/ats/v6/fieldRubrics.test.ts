// Every kind of work gets its own question, and never another trade's (owner request, 24 Dec 2026).
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ANY_FIELD, FIELD_PROOF } from '../../../src/config/fieldProof';
import { wordStarts } from '../../../src/config/wordStarts';
import { runAtsEngine } from '../../../src/features/ats/engine';
import { isAboutPerson } from '../../../src/features/ats/v6/bulletProof';
import { fieldOfLine } from '../../../src/features/ats/v6/fieldOfLine';
import { DID_LEAD, withAnswer } from '../../../src/features/ats/v6/joinAnswer';
import { rewriteWeakLines } from '../../../src/features/ats/v6/rewrites';
import { skillLine } from '../../../src/features/ats/v6/skillLine';
import fields from '../../fixtures/experience-pack/fields.json';

const rows = (file: string) => fs.readFileSync(`tests/fixtures/field-rubrics/${file}`, 'utf8').split('\n').filter((l) => l && !l.startsWith('#')).map((l) => l.split(' | '));
const byId = new Map([...FIELD_PROOF, ANY_FIELD].map((f) => [f.id, f]));
const KINDS = rows('lines.txt').map(([id, heading, lines]) => ({ id, heading, lines: lines.split(' ; ') }));
const PARTS = ['how', 'scope', 'check', 'outcome'] as const;

describe('the rubrics', () => {
  it('each kind of work is tested', () => expect(KINDS.map((k) => k.id).sort()).toEqual(FIELD_PROOF.filter((f) => !f.general).map((f) => f.id).sort()));
  it.each([...byId.values()].map((f) => [f.id, f] as const))('%s asks four full questions with an example each', (_, f) => {
    for (const p of PARTS) {
      const { ask, lead, hint } = f.parts[p];
      expect(ask).toMatch(/^[A-Z].+\?$/);
      expect(lead).toBeTruthy();
      expect(hint.length).toBeGreaterThan(5);
      expect(`${ask} ${hint}`).not.toMatch(/%|percent|what came of it/i);
      // The example, joined to a line, keeps its own lead.
      expect(withAnswer('Did the work', lead, hint)).toBe(`Did the work${/^(?:using|for|on|in|with|following|at|through|under|over|by)$/.test(lead) ? '' : ','} ${lead} ${/^(?:The|A|An)\b/.test(hint) ? hint.charAt(0).toLowerCase() + hint.slice(1) : hint}`);
    }
    expect(new Set(PARTS.map((p) => f.parts[p].ask)).size).toBe(4);
  });
});

describe('the right question for every kind of work', () => {
  it.each(KINDS.map((k) => [k.id, k] as const))('%s', (id, { heading, lines }) => {
    const sector = byId.get(id)!.sector;
    for (const l of lines) {
      expect([id, sector, 'any'], `${heading}: ${l}`).toContain(fieldOfLine(l, { heading }).id);
      // With no job heading at all it may be unsure, but it does not name another trade.
      const alone = fieldOfLine(l);
      if (alone !== ANY_FIELD && !/exercises|yoga/.test(l)) expect(alone.sector, l).toBe(sector);
    }
  });
  it('names the kind itself in nearly every line', () => {
    const all = KINDS.flatMap((k) => k.lines.map((l) => fieldOfLine(l, { heading: k.heading }).id === k.id));
    expect(all.filter(Boolean).length / all.length).toBeGreaterThan(0.98);
  });
  it('holds through the whole engine', () => {
    let asked = 0;
    for (const { id, heading, lines } of KINDS) {
      const [title, org] = heading.split(', ');
      const cv = `Asha Rao\nasha.rao@gmail.com | 9876543210 | Hyderabad\n\nEDUCATION\nGraduate, Osmania University, 2017 - 2020\n\nWORK EXPERIENCE\n${title}, ${org}\nJune 2021 - December 2024\n${lines.map((l) => `- ${l}`).join('\n')}\n\nLANGUAGES\nEnglish, Hindi and Telugu\n`;
      const out = runAtsEngine(cv, `${title}\nRequirements:\n- Communication\n- Microsoft Excel`) as any;
      if (!out.success) continue;
      for (const r of out.result.v6.learning.rewrites) {
        asked++;
        const f = byId.get(r.field)!;
        expect([id, byId.get(id)!.sector, 'any'], `${heading}: ${r.originalBullet}`).toContain(r.field);
        // The field's own question, perhaps naming the line's own thing in place of "it" (owner request, 24 Dec 2026).
        const own = (ask: string) => new RegExp(`^${ask.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\b(?:it|them)\b/, '(?:it|them|the [^?]+)')}$`);
        if (r.question && !/yourself|come from|refer to|measure to get|change to get/.test(r.question)) expect(PARTS.some((p) => own(f.parts[p].ask).test(r.question)), r.question).toBe(true);
      }
    }
    expect(asked).toBeGreaterThan(180);
  }, 60_000);
});

describe('never the wrong question', () => {
  it.each(rows('traps.txt'))('%s | %s | %s', (fair, heading, line) => {
    expect([...fair.split('/'), 'any']).toContain(fieldOfLine(line, { heading }).id);
  });
  it('the 48 fields of the experience pack stay in their own sectors', () => {
    const other: string[] = [];
    for (const f of fields as any[]) for (const l of f.lines) {
      const got = fieldOfLine(l, { heading: `${f.title}, ${f.org}` });
      if (/automobile/.test(got.id) && !/vehicle/i.test(f.title)) other.push(`${f.title}: ${l}`);
    }
    expect(other).toEqual([]);
  });
  it('a job title inside a bullet is somebody else', () => {
    const [r] = rewriteWeakLines(['Worked on the brake after the driver called'], { jdText: '', skillResults: [], about: () => 'Service Technician, Auto Care' });
    expect(r.field).not.toBe('driving');
  });
});

describe('skills that share a word', () => {
  it.each([
    ['Web Vitals', 'nursing'], ['Chef / Puppet / SaltStack', 'kitchen'], ['Microsoft Fabric', 'textile'], ['DBMS Concepts', 'roads'], ['Cadence EDA Tools', 'data_analysis'],
    ['Automotive SPICE and V-Model', 'chip_layout'], ['Water and Drainage Network Design', 'networking'], ['Physical Design (Back End)', 'backend'], ['CMMS', 'quality'],
    ['Airport and Port Engineering', 'aviation_service'], ['HIL / SIL / MIL Testing', 'calibration'], ['Climate Responsive Design and Energy Simulation', 'frontend'], ['Quality Control', 'quality'],
  ])('%s is not %s', (skill, wrong) => expect(fieldOfLine(skill).id).not.toBe(wrong));
});

describe('job titles that share a word', () => {
  it.each([
    ['Solutions Architect, Cloud Co', 'Worked on layouts', ['architecture', 'building_design', 'interior']],
    ['Senior Cloud Architect, IT Co', 'Prepared the plan and drawing', ['architecture', 'building_design']],
    ['Data Protection Engineer, Secure Co', 'Worked on relay', ['power_systems', 'electrical']],
    ['Software Engineer - Kernel/Driver, Chip Co', 'Worked on fuel route', ['driving']],
    ['Data Engineer, Data Co', 'Worked on jobs and tables', ['data_analysis']],
    ['Security Automation Engineer, IT Co', 'Worked on panel', ['automation', 'plc_scada']],
  ])('%s | %s', (heading, line, wrong) => expect(wrong).not.toContain(fieldOfLine(line, { heading }).id));
  it('an architect is still an architect', () => {
    for (const h of ['Architect, Studio Nila', 'Junior Architect, Studio Nila', 'B.Arch']) expect(fieldOfLine('Prepared the plan and section', { heading: h }).sector).toBe('architecture');
  });
});

it('a line that lists languages is not work, a translation is', () => {
  expect(isAboutPerson('Tamil, Telugu and simple English')).toBe(true);
  expect(isAboutPerson('I am doing motor connection star delta and change bearing')).toBe(false);
  expect(isAboutPerson('I am site supervisor in one school building. I check level by tube level')).toBe(false);
  expect(isAboutPerson('Hindi and English translate work for one NGO, 40 pages')).toBe(false);
});

describe('which lines are asked about', () => {
  const ask = (line: string) => rewriteWeakLines([line], { jdText: '', skillResults: [] });
  it.each(['Handled Tally work', 'Made reports in Excel', 'Handled SQL work', 'Handled dyeing work', 'Did AutoCAD drawings', 'Worked on Java', 'Worked on vehicle testing'])('a few bare words: %s', (l) => {
    expect(ask(l)[0]?.question).toBeTruthy();
    expect(ask(l)[0].score).toBeLessThan(60);
  });
  it.each(['Modelled a house in Revit', 'Drew icons in Illustrator', 'Ran haematology counts', 'Did patient counselling on inhalers', 'Kept leave records in Excel'])('short but real work is left alone: %s', (l) => expect(ask(l)).toEqual([]));
  it.each([
    'I am an ECE student who builds small useful devices',
    'My aim is to build an AI company from my district',
    'Punjabi and Hindi well, English I write better than I speak',
    'I declare that all the above is true to my knowledge',
    'Willing to relocate, passport is there',
    'Certified in NPTEL course on power electronics',
    'Test engineer, body ECU maker, Pune, 2023, 10 months',
    'He says I ask too many questions',
  ])('not a piece of work: %s', (l) => expect(ask(l)).toEqual([]));
});

describe('the answer joins the line', () => {
  it.each([
    ['using', 'used AutoCAD', 'Drew the plan using AutoCAD'],
    ['checked against', 'I compared it with the old bill', 'Drew the plan, and compared it with the old bill'],
    ['checked by', 'checked it with the drawings', 'Drew the plan, checked it with the drawings'],
    ['after which', 'reduced the waste', 'Drew the plan, and reduced the waste'],
    ['after which', 'The bill was passed', 'Drew the plan, after which the bill was passed'],
    ['after which it was', 'fitted on the machine', 'Drew the plan, after which it was fitted on the machine'],
    ['compared with', 'published test data', 'Drew the plan, compared with published test data'],
  ])('%s + %s', (lead, answer, want) => expect(withAnswer('Drew the plan', lead, answer)).toBe(want));
  it('keeps "guest check in" as the topic', () => expect(withAnswer('Worked on guest check in', DID_LEAD, 'Checked the arrival list')).toBe('Guest check in: checked the arrival list'));
});

it('skipping a word list never loses a match', () => {
  const texts = [...KINDS.flatMap((k) => [k.heading, ...k.lines]), ...rows('traps.txt').flat(), ...(fields as any[]).flatMap((f) => [f.title, f.degree, f.training, ...f.lines, ...f.skills])];
  for (const t of texts) {
    const starts = wordStarts(t);
    for (const f of FIELD_PROOF) for (const c of [f.titles, f.strong, f.weak]) if (c && !c.mayMatch(starts)) expect([...t.matchAll(c.re())].map((m) => m[0]), `${f.id}: ${t}`).toEqual([]);
  }
}, 60_000);

it('a skill to add is described in its own trade, or in words true of any', () => {
  expect(skillLine('STAAD.Pro')).toMatch(/G\+3 house/);
  expect(skillLine('SystemVerilog')).toMatch(/UART/);
  expect(skillLine('Communication')).not.toMatch(/for example/);
});
