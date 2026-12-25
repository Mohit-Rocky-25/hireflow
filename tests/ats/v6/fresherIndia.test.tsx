import React from 'react';
import { describe, it, expect } from 'vitest';
import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { V6RequirementTable } from '../../../src/features/ats/components/v6/V6Report';
import fs from 'node:fs';
import path from 'node:path';
import { runAtsEngine } from '../../../src/features/ats/engine';
import type { RoasterReportV6, RequirementRow } from '../../../src/features/ats/v6/types';
import { fitWithRange, paramsForRole } from '../../../src/features/ats/v6/score';
import { V6_PARAMS } from '../../../src/features/ats/v6/params';
import { findUnrecognizedTerms } from '../../../src/features/ats/v6/unrecognized';

const DIR = path.resolve(__dirname, '../../../src/features/ats/__tests__/fixtures/fresher-india');
const file = (prefix: string) => {
  const f = fs.readdirSync(DIR).find((n) => n.startsWith(prefix));
  if (!f) throw new Error(`missing fixture ${prefix}`);
  return fs.readFileSync(path.join(DIR, f), 'utf8');
};
const cache = new Map<string, RoasterReportV6>();
function v6(r: string, j: string): RoasterReportV6 {
  const key = `${r}x${j}`;
  if (!cache.has(key)) {
    const out: any = runAtsEngine(file(r), file(j), { skipAi: true });
    cache.set(key, out.result.v6);
  }
  return cache.get(key)!;
}
const rowWith = (rep: RoasterReportV6, id: string): RequirementRow | undefined =>
  rep.requirements.find((r) => r.skillIds.includes(id));
const rowsWith = (rep: RoasterReportV6, id: string) => rep.requirements.filter((r) => r.skillIds.includes(id));

describe('Indian fresher regression suite', () => {
  it('credits Redis caching on the resume as caching work', () => {
    const rep = v6('R1', 'J2');
    for (const id of ['redis', 'caching_strategies']) {
      const r = rowWith(rep, id);
      expect(r, id).toBeDefined();
      expect(r!.level, id).toBe('work');
    }
  });

  it('credits a cache-aside caching strategy line as caching work, not missing', () => {
    const resume = file('R1').replace(
      'Added Redis caching, cutting p95 latency by 40% on the rate lookup endpoint.',
      'Implemented a cache-aside caching strategy, cutting p95 latency by 40% on the rate lookup endpoint.'
    );
    const out: any = runAtsEngine(resume, file('J2'), { skipAi: true });
    const rep: RoasterReportV6 = out.result.v6;
    expect(['work', 'project']).toContain(rowWith(rep, 'caching_strategies')!.level);
  });

  it('counts a resume that names MySQL as naming SQL and DBMS (D1)', () => {
    const r6 = v6('R6', 'J1');
    const sql = rowWith(r6, 'sql')!;
    expect(sql.level).toBe('project');
    expect(sql.resumeQuote).toMatch(/MySQL/);
    expect(['listed', 'project', 'work']).toContain(rowWith(r6, 'dbms_fundamentals')!.level);
    expect(['listed', 'project', 'work']).toContain(rowWith(v6('R2', 'J1'), 'sql')!.level);
  });

  it('does not let a resume that names no database pass a SQL row', () => {
    expect(rowWith(v6('R4', 'J3'), 'sql')!.level).not.toBe('missing');
    const resume = file('R1').replace(/MySQL|PostgreSQL|SQL/g, 'React').replace(/DBMS/g, 'UI');
    const out: any = runAtsEngine(resume, file('J1'), { skipAi: true });
    expect(rowWith(out.result.v6, 'sql')!.level).toBe('missing');
  });

  it('reads "SQL databases (PostgreSQL or MySQL)" and "Redis or another caching layer" as one row each', () => {
    const req = v6('R1', 'J2').requirements.filter((r) => r.tag === 'required');
    const sqlRows = req.filter((r) => r.skillIds.some((id) => ['sql', 'postgresql', 'mysql'].includes(id)));
    expect(sqlRows).toHaveLength(1);
    expect([...sqlRows[0].skillIds].sort()).toEqual(['mysql', 'postgresql', 'sql']);
    const cacheRows = req.filter((r) => r.skillIds.some((id) => ['redis', 'caching_strategies'].includes(id)));
    expect(cacheRows).toHaveLength(1);
    expect([...cacheRows[0].skillIds].sort()).toEqual(['caching_strategies', 'redis']);
  });

  it.each(['classic'] as const)('%s: shows an OR row once with every option named', (variant) => {
    const out = renderToString(
      <MemoryRouter>
        <V6RequirementTable report={v6('R1', 'J2')} variant={variant} />
      </MemoryRouter>
    );
    expect(out.replace(/<!-- -->/g, '')).toContain('any one of SQL, PostgreSQL, MySQL');
  });

  it('fails the backlog check on "I have 1 active backlog." and quotes it', () => {
    const b = v6('R6', 'J1').eligibility.find((e) => e.kind === 'backlogs')!;
    expect(b.status).toBe('fail');
    expect(b.resumeQuote).toContain('1 active backlog');
    expect(v6('R1', 'J1').eligibility.find((e) => e.kind === 'backlogs')!.status).toBe('check');
  });

  it('reads "OOPS concepts" in a job post as an OOP requirement', () => {
    const row = rowWith(v6('R2', 'J1'), 'oop');
    expect(row).toBeDefined();
    expect(row!.tag).toBe('required');
  });

  it('reports an all-caps word with a known stem and a capital S as unrecognized, not as a plural', () => {
    const lines = [{ text: 'Knowledge of SQLS tooling', tag: 'required' as const, skillIds: [] }];
    const terms = findUnrecognizedTerms(lines as never, [], '');
    expect(terms.map((t) => t.term)).toContain('SQLS');
  });

  it('reads "Good communication skills" as communication, shown but not scored, not Stakeholder Management', () => {
    const rep = v6('R6', 'J1');
    expect(rep.requirements.some((r) => /Stakeholder/.test(r.label))).toBe(false);
    const row = rowWith(rep, 'communication_skills')!;
    expect(row.unsure).toBe(true);
    expect(row.notScored).toBe(true);
    const withoutRow = { ...rep, requirements: rep.requirements.filter((r) => r !== row) };
    expect(fitWithRange(withoutRow.requirements.filter((r) => !r.notScored), paramsForRole(V6_PARAMS, Boolean(rep.fresherRole)))!.value).toBe(rep.fit.value);
  });

  it('reads a Graduate Engineer Trainee post as a mass campus post', () => {
    expect(v6('R1', 'J1').jdKind).toBe('mass_campus');
    expect(v6('R1', 'J2').jdKind).toBe('standard');
  });

  it('accepts a CS degree in Education as listed evidence for CS fundamentals on a campus post', () => {
    const r1 = v6('R1', 'J1');
    for (const id of ['dbms_fundamentals', 'sql', 'oop']) {
      const row = rowWith(r1, id)!;
      expect(row, id).toBeDefined();
      expect(row.level, id).not.toBe('missing');
    }
    expect(r1.fit.value).toBeGreaterThan(v6('R2', 'J1').fit.value + 10);
  });

  it('puts a failed eligibility check first on a campus post', () => {
    expect(v6('R6', 'J1').fixFirst[0].rule).toBe('eligibility_check');
    expect(v6('R6', 'J1').fixFirst[0].text).toMatch(/backlog|CGPA/i);
  });

  it('gives the same report for the same input twice', () => {
    const a: any = runAtsEngine(file('R1'), file('J2'), { skipAi: true });
    const b: any = runAtsEngine(file('R1'), file('J2'), { skipAi: true });
    expect(JSON.stringify(b.result.v6)).toBe(JSON.stringify(a.result.v6));
  });

  it('keeps a keyword-stuffed resume below a strong one and gives "currently learning" only its small part', () => {
    for (const j of ['J1', 'J2', 'J3']) expect(v6('R4', j).fit.value, j).toBeLessThan(v6('R1', j).fit.value);
    const r5 = v6('R5', 'J2');
    // Owner decision, 26 Dec 2026: learning a skill earns a small part, never nothing.
    expect(rowWith(r5, 'docker')!.level).toBe('learning');
    expect(['missing', 'learning']).toContain(rowWith(r5, 'redis')!.level);
  });

  it('orders the 18 fresher pairs sensibly', () => {
    expect(v6('R1', 'J2').fit.value).toBeGreaterThan(v6('R2', 'J2').fit.value);
    expect(v6('R3', 'J3').fit.value).toBeGreaterThan(v6('R1', 'J3').fit.value);
    expect(v6('R6', 'J1').fit.grade).toBe('D');
  });
});
