// ============================================================
// Regression: synthetic evaluation pairs (resume + JD)
// Locks in role-family mapping, section recognition and the
// experience reading for every pair in fixtures/eval-pairs.
// Scores are deliberately not pinned: V5 owns the numbers.
// ============================================================

import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { join } from 'path';
import { runAtsEngine, analyzeJobDescription, splitResumeSections } from '../engine';

const FIXTURES = join(__dirname, 'fixtures', 'eval-pairs');
const read = (name: string) => readFileSync(join(FIXTURES, `${name}.txt`), 'utf8');

interface PairExpectation {
  resume: string;
  jd: string;
  role: string;
  sections: string[];
  experience: string;
}

const PAIRS: PairExpectation[] = [
  { resume: '01_Resume_java_backend', jd: '01_JD_java_backend', role: 'backend_engineer', sections: ['summary', 'skills', 'experience', 'education', 'certifications'], experience: 'MEETS_REQUIREMENT' },
  { resume: '02_Resume_frontend_react', jd: '02_JD_frontend_react', role: 'frontend_engineer', sections: ['summary', 'skills', 'experience', 'projects', 'education'], experience: 'MEETS_REQUIREMENT' },
  { resume: '03_Resume_data_analyst', jd: '03_JD_data_analyst', role: 'data_analyst', sections: ['summary', 'skills', 'experience', 'projects', 'education', 'certifications'], experience: 'MEETS_REQUIREMENT' },
  { resume: '04_Resume_soc_analyst', jd: '04_JD_soc_analyst', role: 'security_operations', sections: ['summary', 'skills', 'experience', 'projects', 'education'], experience: 'MEETS_REQUIREMENT' },
  { resume: '05_Resume_product_business_analyst', jd: '05_JD_product_business_analyst', role: 'data_analyst', sections: ['summary', 'skills', 'experience', 'projects', 'education', 'certifications'], experience: 'MEETS_REQUIREMENT' },
  { resume: 'Resume1_Ananya_Rao_Backend', jd: 'JD1_Backend_Engineer_Fintech', role: 'backend_engineer', sections: ['summary', 'experience', 'skills', 'education'], experience: 'EXCEEDS_REQUIREMENT' },
  { resume: 'Resume2_Rohit_Verma_Analyst', jd: 'JD2_Data_Analyst_Product', role: 'data_analyst', sections: ['summary', 'experience', 'skills', 'education'], experience: 'MEETS_REQUIREMENT' },
  { resume: 'Resume3_Sneha_Iyer_Fresher', jd: 'JD3_Frontend_Intern_Fresher', role: 'frontend_engineer', sections: ['education', 'experience', 'projects', 'skills'], experience: 'MEETS_REQUIREMENT' },
  { resume: '06_Resume_soc_riya_nair', jd: '06_JD_soc_northbridge', role: 'security_operations', sections: ['summary', 'experience', 'skills', 'education'], experience: 'MEETS_REQUIREMENT' },
];

describe('evaluation pairs regression', () => {
  for (const pair of PAIRS) {
    describe(pair.resume, () => {
      const resumeText = read(pair.resume);
      const jdText = read(pair.jd);

      it(`maps the JD to ${pair.role}`, () => {
        expect(analyzeJobDescription(jdText).roleId).toBe(pair.role);
      });

      it('recognises every resume section heading', () => {
        const types = splitResumeSections(resumeText).map((s) => s.type);
        for (const expected of pair.sections) {
          expect(types, `missing ${expected} section`).toContain(expected);
        }
      });

      it(`reads experience as ${pair.experience} and produces a non-zero evidence score`, () => {
        const response = runAtsEngine(resumeText, jdText);
        expect(response.success).toBe(true);
        if (!response.success) return;
        const result = response.result as unknown as {
          score: number;
          seniorityFit?: { status?: string };
          subscores: Record<string, number>;
        };
        expect(result.seniorityFit?.status).toBe(pair.experience);
        expect(result.score).toBeGreaterThan(0);
        expect(result.subscores.requirement_coverage).toBeGreaterThan(0);
      });
    });
  }
});
