// The engineering pack: skills of every branch, names with two meanings, broken text, and real work against
// empty numbers. The floors sit just under what the engine reaches today, so a change that loses ground fails.
// The "final" split is not used here: scripts/engine-pack/evaluate.ts reads it for a release check only.

import fs from 'node:fs';
import zlib from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { runAtsEngine } from '../../src/features/ats/engine';
import { scanSkillMentions } from '../../src/features/ats/engine/jdSpecification';
import { repairResumeText } from '../../src/features/ats/engine/pastedText';
import { repairGlyphs } from '../../src/features/ats/engine/glyphRepair';
import { repairBrokenLines } from '../../src/features/ats/engine/lineRepair';
import { splitResumeSections } from '../../src/features/ats/engine/sectionSplitter';
import { indexResumeMentions } from '../../src/features/ats/v6/requirements';
import { readResumeLines } from '../../src/features/ats/v6/lineContext';
import { readSubstance, showsItsNumber } from '../../src/features/ats/v6/substance';

const rows = (name: string) =>
  zlib.gunzipSync(fs.readFileSync(`tests/fixtures/engine-pack/${name}.jsonl.gz`)).toString().split('\n').filter(Boolean).map((l) => JSON.parse(l));
const ids = (line: string) => scanSkillMentions(line, undefined, { keepBrandTails: true }).filter((m) => !m.uncertain).map((m) => m.skill.id);

describe('names with two meanings', () => {
  it('reads the meaning the line gives, and leaves the rest to the whole resume', () => {
    let right = 0;
    let told = 0;
    for (const t of rows('traps')) {
      const hit = scanSkillMentions(t.line, undefined, { keepBrandTails: true }).find((m) => m.skill.id === t.skill);
      if (hit?.uncertain) continue;
      told++;
      if (Boolean(hit) === t.is_skill) right++;
    }
    expect(right / told).toBeGreaterThan(0.93);
  });

  it.each([
    ['Implemented circuit breakers per upstream service with Resilience4j', 'switchgear'],
    ['Wrote pytest fixtures for the orders API', 'jigs_fixtures'],
    ['Deep knowledge of CSS and DOM APIs', 'theory_of_machines'],
    ['Strong foundations in Python and statistics', 'foundation_design'],
    ['Users can log in and call endpoints with valid tokens', 'automotive_networks'],
    ['LoRA adapters on attention layers only, trained on one GPU', 'iot'],
    ['Class X at GPS Hanamkonda', 'satellite_radar'],
    ['Printed ABS bracket for the lab pump at 240 C', 'braking_systems'],
    ['CAN swim and play carrom', 'hardware_protocols'],
    ['Acts as a mentor for junior engineers', 'siemens_eda'],
  ])('%s is not %s', (line, skill) => expect(ids(line)).not.toContain(skill));

  it.each([
    ['ETAP, MATLAB, PLC', 'plc_programming'],
    ['I calibrated two gas detectors with a bottle', 'calibration'],
    ['Replaced VCBs in the 33/11 kV substation', 'switchgear'],
    ['Drew three crash box shapes in Siemens NX', 'siemens_nx'],
    ['Ran a two-week split test of two checkout page versions on 18,000 visitors', 'a_b_testing'],
  ])('%s is %s', (line, skill) => expect(ids(line)).toContain(skill));
});

describe('text broken by a PDF, a scanner or a paste', () => {
  it('reads the skills back', () => {
    let read = 0;
    let all = 0;
    for (const r of rows('reading')) {
      const found = indexResumeMentions(splitResumeSections(repairBrokenLines(repairResumeText(r.raw))));
      for (const s of r.should_read ?? []) {
        all++;
        if (found.has(s)) read++;
      }
    }
    expect(read / all).toBeGreaterThan(0.9);
  });

  it('leaves whole text alone and is stable', () => {
    for (const t of ['Power BI, Solid Edge, Spring Boot and Raspberry Pi', 'STM32CubeIDE, node.js, C++ and C#', 'A two-stage gear box - tested at 40 rpm']) expect(repairGlyphs(t)).toBe(t);
    for (const r of rows('reading')) expect(repairGlyphs(repairGlyphs(r.raw))).toBe(repairGlyphs(r.raw));
  });
});

describe('a resume without the usual headings', () => {
  it('still tells a job, a project and a list apart', () => {
    const text = 'Neelima Rao, neelima@example.com. BSc Chemistry 2020. Lab analyst 4 years in pharma QC\nHPLC and UV-Vis daily, 30 samples\nFinal year project: pH logger with an ESP32, checked against the lab meter\nTools: Excel, MATLAB';
    const kind = (start: string) => readResumeLines(splitResumeSections(text)).find((l) => l.line.startsWith(start))?.kind;
    expect(kind('HPLC')).toBe('work');
    expect(kind('Final year')).toBe('project');
    expect(kind('Tools')).toBe('listed');
  });
});

describe('real work against empty numbers', () => {
  const RANK: Record<string, number> = { real: 3, honest_small: 2, tutorial: 1, flaunt: 1, named_only: 0 };

  it('puts the project that shows its work first', () => {
    const groups = new Map<string, Array<{ version: string; level: number; claimOnly: boolean }>>();
    for (const p of rows('projects.tune')) groups.set(p.group, [...(groups.get(p.group) ?? []), { version: p.version, ...readSubstance(p.text) }]);
    let right = 0;
    let all = 0;
    for (const g of groups.values()) for (const a of g) for (const b of g) if (RANK[a.version] > RANK[b.version]) { all++; if (a.level > b.level) right++; }
    expect(right / all).toBeGreaterThan(0.92);
    const real = [...groups.values()].flat().filter((p) => p.version === 'real');
    expect(real.filter((p) => p.claimOnly).length).toBeLessThanOrEqual(1);
  });

  it('counts a number only when the line says what it stands on', () => {
    expect(showsItsNumber('Improved efficiency by 50%')).toBe(false);
    expect(showsItsNumber('Reduced errors by 80% using Python')).toBe(false);
    expect(showsItsNumber('Cut the report from 3 hours to 20 minutes')).toBe(true);
    expect(showsItsNumber('Compared readings from 5 printed brackets with the simulation; the largest gap was 11%')).toBe(true);
  });

  it('scores the same project higher when it is described honestly than when it only claims', () => {
    const cv = (b: string[]) =>
      `Riya Sharma\nriya@example.com | 9876543210\n\nEDUCATION\nB.Tech Mechanical Engineering, 2026\n\nSKILLS\nSolidWorks, ANSYS, Python\n\nACHIEVEMENTS\nMember of the college SAE club for two years and helped organise the annual technical festival\n\nPROJECTS\nBracket Design\n${b.map((x) => `- ${x}`).join('\n')}\n`;
    const jd = 'Graduate Engineer Trainee\n\nYou will design and check mechanical parts for our two-wheeler range and work with the test team in Pune.\n\nRequired:\n- SolidWorks\n- ANSYS\n- Python\n- CATIA';
    const run = (b: string[]) => {
      const r = runAtsEngine(cv(b), jd);
      if (!r.success) throw new Error(r.message);
      return r.result.v6!;
    };
    const real = run([
      'Modelled a scooter side-stand bracket in SolidWorks after the original cracked at the weld in 3 of 10 field samples',
      'Ran static and fatigue analysis in ANSYS, refined the mesh until stress changed under 3%, and moved the weld away from the peak',
      'Wrote a Python script to compare strain-gauge readings from 5 printed brackets with the simulation; the largest gap was 11%',
    ]);
    const empty = run(['Used SolidWorks and improved efficiency by 50%', 'Used ANSYS and increased performance by 35%', 'Used Python and reduced errors by 80%']);
    expect(real.fit.value).toBeGreaterThan(empty.fit.value + 15);
    expect(real.quality.value).toBeGreaterThan(empty.quality.value + 5);
    expect(empty.requirements.filter((r) => r.level === 'project')).toEqual([]);
  });
});

describe('labelled resumes and posts of 26 branches', () => {
  it('keeps the level it has reached', { timeout: 120_000 }, () => {
    const pairs = rows('pairs.tune').filter((_, i) => i % 5 === 0);
    let read = 0;
    let shown = 0;
    let exact = 0;
    for (const p of pairs) {
      const r = runAtsEngine(p.resume, p.job);
      if (!r.success) continue;
      for (const a of p.answers) {
        const row = r.result.v6!.requirements.find((x) => x.skillIds.includes(a.skill));
        if (!row) continue;
        read++;
        const got = row.level === 'contradicted' ? 'missing' : row.level;
        if ((got === 'missing') === (a.level === 'missing')) shown++;
        if (got === a.level) exact++;
      }
    }
    expect(read / pairs.reduce((n, p) => n + p.answers.length, 0)).toBeGreaterThan(0.76);
    expect(shown / read).toBeGreaterThan(0.85);
    expect(exact / read).toBeGreaterThan(0.74);
  });
});
