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
