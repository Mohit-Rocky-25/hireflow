import { describe, expect, it } from 'vitest';
import data from '../fixtures/resume-variety/cases.json';
import { runAtsEngine } from '../../src/features/ats/engine';
import { quickSummaryFromV6 } from '../../src/pages/tools/resumeReportModel';
import { SKILL_BY_ID } from '../../src/features/ats/knowledge/taxonomy';
import { askedName } from '../../src/features/ats/v6/askedNames';
import { repairBrokenLines } from '../../src/features/ats/engine/lineRepair';

type Row = { skillIds: string[]; label: string; options?: string[]; level: string; resumeQuote: string | null };
const EXACT = new Set(['c', 'go', 'java', 'sql', 'git', 'rust', 'react']);
const report = (text: string, jd: string) => {
  const out = runAtsEngine(text, jd);
  if (!out.success) throw new Error(out.message);
  return out.result.v6!;
};
// A row is called what the post calls it ("Statistics"); the cases use our list's name ("Statistical Analysis").
const find = (rows: Row[], key: string) =>
  rows.find((r) =>
    key.toLowerCase().split('|').some((k) =>
      EXACT.has(k) ? r.label.toLowerCase() === k : [r.label, ...(r.options ?? []), ...r.skillIds.map((id) => SKILL_BY_ID.get(id)?.canonical ?? SKILL_BY_ID.get(askedName(id)?.group ?? '')?.canonical ?? '')].join(' ').toLowerCase().includes(k)
    )
  );
const flat = (t: string) => t.toLowerCase().replace(/[^a-z0-9%+#.]+/g, ' ').trim();

describe('resumes of many kinds and formats', () => {
  const jds = data.jds as Record<string, string>;
  for (const c of data.cases) {
    it(`${c.id}: reads each skill at the right level and quotes only the resume`, () => {
      const v6 = report(c.text, jds[c.jd]);
      const rows = v6.requirements as Row[];
      const got: Record<string, string> = {};
      for (const key of Object.keys(c.expected)) {
        const level = find(rows, key)?.level ?? 'missing';
        got[key] = level === 'contradicted' ? 'missing' : level;
      }
      expect(got).toEqual(c.expected);
      for (const r of rows) if (r.resumeQuote) expect(flat(c.text)).toContain(flat(r.resumeQuote));
    });
  }

  it('reads an HR job from the work itself, and gives no grade for a job it cannot read', () => {
    const hr = data.cases.find((c) => c.id === 'n_hr')!;
    const v6 = report(hr.text, jds[hr.jd]);
    expect(v6.fit.withheld).toBe(false);
    const levels = Object.fromEntries((v6.requirements as Row[]).map((r) => [r.label, r.level]));
    expect(levels.Payroll).toBe('work');
    expect(levels.Java).toBe('missing');
    const odd = report(hr.text, 'Falconer\n\nRequirements\n- Falconry\n- Raptor handling\n- Mews upkeep\n');
    expect(odd.fit.withheld).toBe(true);
    expect(odd.fit.withheldReason).toMatch(/^Not scored/);
  });

  it('scores a strong resume even when its headings are unusual or it is written in paragraphs', () => {
    for (const id of ['devops_abbrev', 'paragraph_style', 'n_analyst_sentences']) {
      const c = data.cases.find((x) => x.id === id)!;
      expect(report(c.text, jds[c.jd]).fit.withheld).toBe(false);
    }
  });

  it('finds the name when contact details share its line', () => {
    const c = data.cases.find((x) => x.id === 'n_fullstack_mixed')!;
    const out = runAtsEngine(c.text, jds[c.jd]);
    expect(out.success && out.result.candidateName).toBe('LEENA THOMAS');
  });

  it('keeps a keyword-only resume low', () => {
    const c = data.cases.find((x) => x.id === 'stuffed')!;
    expect(report(c.text, jds[c.jd]).fit.value).toBeLessThan(20);
  });
});

describe('repairBrokenLines', () => {
  it('joins only what a narrow column broke, and never changes the length', () => {
    const t = 'I have no experience with Java. I have not used\nKubernetes.\n- Moved ledgers from paper to Tally Prime and\nSAP FICO\n- Wrote services in Java and tuned Spring\nBoot startup\nSKILLS\nJava\nSpring Boot';
    const out = repairBrokenLines(t);
    expect(out).toHaveLength(t.length);
    expect(out).toContain('not used Kubernetes.');
    expect(out).toContain('Prime and SAP FICO');
    expect(out).toContain('Spring Boot startup\nSKILLS\nJava\nSpring Boot');
  });
});

describe('the summary card agrees with the report under it', () => {
  it('says a skill is absent when the resume never names it, and lists only what is listed', () => {
    const c = data.cases.find((x) => x.id === 'devops_abbrev')!;
    const v6 = report(c.text, (data.jds as Record<string, string>)[c.jd]);
    const s = quickSummaryFromV6(v6, { status: 'unknown', failedRules: [] });
    expect(s.topFixes.map((f) => [f.skillName, f.gapClass])).toEqual([['Docker', 'wording'], ['Python', 'learn']]);
    expect(s.topFixes.find((f) => f.skillName === 'Python')!.evidenceSnippet).toBeUndefined();
    expect(s.effortSplit).toEqual({ wording: 1, learn: 1 });
    expect(s.verdictReason).toBe(v6.summary);
  });
});
