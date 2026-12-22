import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { runAtsEngine } from '../../../src/features/ats/engine';
import { boilerplateBlocks } from '../../../src/features/ats/v6/quality';

const DIR = path.resolve(__dirname, '../../../src/features/ats/__tests__/fixtures/fresher-india');
const read = (prefix: string) => fs.readFileSync(path.join(DIR, fs.readdirSync(DIR).find((f) => f.startsWith(prefix))!), 'utf8');
const check = (r: string) => {
  const out: any = runAtsEngine(read(r), read('J1'), { skipAi: true });
  return out.result.v6.qualityChecks.find((c: any) => c.id === 'boilerplate');
};

describe('V6 quality: Career Objective and Declaration blocks', () => {
  it.each(['R2', 'R6'])('%s fails with both blocks named', (r) => {
    const c = check(r);
    expect(c.score).toBe(0);
    expect(c.detail).toMatch(/Career Objective and Declaration blocks/);
    expect(c.examples).toHaveLength(2);
  });

  it('R1 passes', () => {
    expect(check('R1').score).toBe(1);
  });

  it('does not flag a project that mentions an objective', () => {
    expect(boilerplateBlocks('PROJECTS\n- Objective: reduce latency of the API by 30%.')).toEqual([]);
  });

  it('adds a cut-this-first line to the fix list when it fails', () => {
    const out: any = runAtsEngine(read('R2'), read('J1'), { skipAi: true });
    expect(out.result.v6.fixFirst.map((f: any) => f.text).join('\n')).toMatch(/Cut the Career Objective/);
  });
});

describe('V6 quality: length label matches the verdict', () => {
  const lengthCheck = (words: number) => {
    const body = Array.from({ length: words }, (_, i) => `word${i}`).join(' ');
    const out: any = runAtsEngine(`ASHA RAO\n\nPROJECTS\nNotes App (React, TypeScript, Node.js)\n- Built a React and TypeScript app with a Node.js REST API and PostgreSQL for ${body}\n\nSKILLS\nReact, TypeScript, Node.js, PostgreSQL, Git`, read('J1'), { skipAi: true });
    return out.result.v6.qualityChecks.find((c: any) => c.id === 'length');
  };

  it('says the resume is shorter than suggested when it is', () => {
    const c = lengthCheck(60);
    expect(c.score).toBe(0);
    expect(c.label).toBe('Resume is shorter than suggested');
  });

  it('says the length suits only when it passes', () => {
    const c = lengthCheck(300);
    expect(c.score).toBe(1);
    expect(c.label).toBe('Length suits your experience');
  });
});
