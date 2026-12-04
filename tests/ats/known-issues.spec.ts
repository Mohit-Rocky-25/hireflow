// ATS Resume Roaster — known-issue regression suite (run by `npm run test:known-issues`).
// Each block pins a defect class that was found in real use. Never loosen an assertion to make it pass.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { runAtsEngine } from '@/features/ats/engine';

const KIT_DIRS = ['fixtures/manual-test-kit', 'fixtures/manual-test-kit-2'];

function kitPairs(): Array<{ id: string; jd: string; cv: string }> {
  const out: Array<{ id: string; jd: string; cv: string }> = [];
  for (const dir of KIT_DIRS) {
    const files = fs.readdirSync(dir);
    for (const jdFile of files.filter((f) => /^JD\d+/.test(f))) {
      const n = jdFile.match(/^JD(\d+)/)![1];
      const cvFile = files.find((f) => new RegExp(`^Resume${n}[_.]`).test(f));
      if (!cvFile) continue;
      out.push({
        id: `${path.basename(dir)}/${n}`,
        jd: fs.readFileSync(path.join(dir, jdFile), 'utf8'),
        cv: fs.readFileSync(path.join(dir, cvFile), 'utf8'),
      });
    }
  }
  return out;
}

const BRACKETED = /\[[^\]]*(?:\[[^\]]*\][^\]]*)*\]/g;
const NUMBER = /\b\d+(?:\.\d+)?%?/g;

describe('ATS known issues: rewrite truthfulness', () => {
  it('never adds a number outside [brackets] that the original bullet does not contain', () => {
    const pairs = kitPairs();
    expect(pairs.length).toBeGreaterThanOrEqual(6);
    for (const p of pairs) {
      const res = runAtsEngine(p.cv, p.jd, { today: new Date('2026-12-04') });
      if (!res.success) continue;
      for (const rw of res.result.learningPath.rewrites) {
        for (const out of [rw.structuredRewrite || rw.templateRewrite, rw.rewriteIfTrue || '']) {
          for (const n of out.replace(BRACKETED, '').match(NUMBER) || []) {
            expect(rw.originalBullet, `${p.id}: "${n}" added to "${out}"`).toContain(n);
          }
        }
      }
    }
  });
});

describe('ATS known issues: score bookkeeping', () => {
  it('reports must-haves met as an evidenced count no larger than the must-have total', () => {
    for (const p of kitPairs()) {
      const res = runAtsEngine(p.cv, p.jd, { today: new Date('2026-12-04') });
      if (!res.success) continue;
      const [met, total] = res.result.mustHavesMet.split('/').map(Number);
      const must = res.result.skillResults.filter((s) => s.required === 'must');
      expect(total, p.id).toBe(must.length);
      expect(met, p.id).toBeLessThanOrEqual(total);
    }
  });
});

// User-reported case (2026-12-04): SOC analyst scored 17/100 because the JD's company blurb and
// "A Note on Scope" became requirements, SIEM work was not recognised, and the skills list was
// counted as keyword stuffing. Text extracted from the user's PDFs (synthetic test material).
describe('ATS known issues: user-reported SOC analyst case', () => {
  const dir = 'fixtures/user-reported/soc-analyst';
  const jd = fs.readFileSync(path.join(dir, 'JD_Security_Operations_Analyst.txt'), 'utf8');
  const cv = fs.readFileSync(path.join(dir, 'Resume_Riya_Nair.txt'), 'utf8');
  const res = runAtsEngine(cv, jd, { today: new Date('2026-12-04') });

  it('does not require what the posting rules out or only mentions in passing', () => {
    expect(res.success).toBe(true);
    if (!res.success) return;
    const required = res.result.skillResults.flatMap((s) => [s.skillId, ...(s.orAlternatives || [])]);
    for (const id of ['kubernetes', 'terraform', 'snowflake', 'data_warehousing', 'ansible', 'site_reliability_engineering']) {
      expect(required, id).not.toContain(id);
    }
    expect(res.result.skillResults.find((s) => s.skillId === 'powershell' && s.required === 'must')).toBeUndefined();
  });

  it('recognises the SOC work the resume shows in its bullets', () => {
    if (!res.success) return;
    for (const id of ['siem_soc', 'kql', 'edr', 'phishing_analysis']) {
      const s = res.result.skillResults.find((r) => r.skillId === id);
      expect(s?.required, id).toBe('must');
      expect(s?.status, id).toBe('verified');
    }
  });

  it('does not treat a normal, mostly-evidenced skills list as keyword stuffing', () => {
    if (!res.success) return;
    expect(res.result.penalties.map((p) => p.id)).not.toContain('keyword_stuffing');
  });

  it('keeps the employer and title, not the PDF page header', () => {
    if (!res.success) return;
    expect(res.result.targetRoleTitle).toBe('Security Operations Analyst (L1/L2)');
    expect(res.result.employerName).toMatch(/^NorthBridge/);
  });

  it('rewrites without inventing verbs or credit', () => {
    if (!res.success) return;
    const all = res.result.learningPath.rewrites.map((r) => `${r.structuredRewrite} ${r.rewriteIfTrue || ''}`).join('\n');
    expect(all).not.toMatch(/\bDelivered a senior analyst\b|\bEngineered (?:investigate|use|review)\b|\bArchitected\b/i);
    expect(all).toMatch(/Tuned 8 Sentinel analytic rules with a senior analyst/);
  });
});
