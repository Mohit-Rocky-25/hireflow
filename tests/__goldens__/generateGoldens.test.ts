import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { runAtsEngine } from '../../src/features/ats/engine';
import { computeScore, deepAnalyzeCompetency } from '../../src/pages/demo/talentLensEngine';
import { compareJDsAndCandidate } from '../../src/engine/compare/compareEngine';
import { SkillEvidence } from '../../src/engine/matching/types';
import { ResumeFactLedger } from '../../src/engine/ledger/types';

const FIXTURES = path.resolve(process.cwd(), 'tests/fixtures/golden');
export function normalizeGoldenNewlines(text: string): string {
  return text.replace(/\r\n?/g, '\n');
}
function readFixture(name: string): string {
  return normalizeGoldenNewlines(fs.readFileSync(path.join(FIXTURES, name), 'utf-8'));
}

describe('Capture and verify engine goldens', () => {
  it('normalizes CRLF, CR, and LF fixture newlines identically without altering other whitespace', () => {
    const lf = readFixture('golden_jd_01_backend_sde.txt');
    const crlf = lf.replace(/\n/g, '\r\n');
    const cr = lf.replace(/\n/g, '\r');
    expect(lf).not.toContain('\r');
    expect(normalizeGoldenNewlines(crlf)).toBe(lf);
    expect(normalizeGoldenNewlines(cr)).toBe(lf);
  });
  it('captures 8 golden fixtures across 3 engines', async () => {
    const jdBackend = readFixture('golden_jd_01_backend_sde.txt');
    const jdFrontend = readFixture('golden_jd_02_frontend_react.txt');
    const resumeSingle = readFixture('golden_resume_01_single_column.txt');
    const resumeStuffed = readFixture('golden_resume_05_stuffed_skills.txt');
    const resumeWeak = readFixture('golden_resume_06_weak_fresher.txt');
    const resumeStrong = readFixture('golden_resume_07_strong_fresher.txt');

    const goldens: Record<string, unknown> = {};

    // 1. ATS Roaster on 5 combinations
    goldens['ats_single_backend'] = await runAtsEngine(resumeSingle, jdBackend, { targetTier: 'top_product', experienceLevel: '1-3', skipAi: true });
    goldens['ats_single_frontend'] = await runAtsEngine(resumeSingle, jdFrontend, { targetTier: 'top_product', experienceLevel: '1-3', skipAi: true });
    goldens['ats_stuffed_backend'] = await runAtsEngine(resumeStuffed, jdBackend, { targetTier: 'top_product', experienceLevel: '1-3', skipAi: true });
    goldens['ats_weak_backend'] = await runAtsEngine(resumeWeak, jdBackend, { targetTier: 'top_product', experienceLevel: '1-3', skipAi: true });
    goldens['ats_strong_backend'] = await runAtsEngine(resumeStrong, jdBackend, { targetTier: 'top_product', experienceLevel: '1-3', skipAi: true });

    // 2. TalentLens computeScore on 2 combinations
    const comps = ['python', 'postgresql', 'docker', 'system design'];
    const reqLevelMap: Record<string, string> = {
      python: 'working',
      postgresql: 'working',
      docker: 'working',
      'system design': 'working'
    };
    const analysesStrong = comps.map((c) => deepAnalyzeCompetency(resumeStrong, c, reqLevelMap[c] || 'working'));
    const analysesWeak = comps.map((c) => deepAnalyzeCompetency(resumeWeak, c, reqLevelMap[c] || 'working'));

    const dummyCompany = { name: 'Swiggy', tier: 'top_product', industry: 'tech' };
    const dummyRole = { title: 'Software Engineer - Backend', level: 'IC2' };

    goldens['talentlens_strong'] = {
      score: computeScore(analysesStrong, reqLevelMap, resumeStrong, dummyCompany, dummyRole),
      analyses: analysesStrong.map(a => ({ status: a.status }))
    };
    goldens['talentlens_weak'] = {
      score: computeScore(analysesWeak, reqLevelMap, resumeWeak, dummyCompany, dummyRole),
      analyses: analysesWeak.map(a => ({ status: a.status }))
    };

    // 3. Compare JDs
    const dummyEvidence: SkillEvidence[] = [
      { skillId: 'react', canonical: 'React', level: 2, section: 'Work Experience', phrase: 'Developed React UI', spanStart: 0, spanEnd: 20, strength: 'strong', confidence: 'high', hasMetric: false },
      { skillId: 'python', canonical: 'Python', level: 2, section: 'Work Experience', phrase: 'Engineered Python backend', spanStart: 0, spanEnd: 20, strength: 'strong', confidence: 'high', hasMetric: false }
    ];
    goldens['compare_jds'] = compareJDsAndCandidate(dummyEvidence, jdBackend, jdFrontend);

    const outDir = path.resolve(process.cwd(), 'tests/__goldens__');
    const targetFile = path.join(outDir, 'golden_engine_outputs.json');
    if (process.env.HIREFLOW_UPDATE_GOLDENS === '1') {
      if (!fs.existsSync(outDir)) {
        fs.mkdirSync(outDir, { recursive: true });
      }
      fs.writeFileSync(targetFile, JSON.stringify(goldens, null, 2), 'utf-8');
    } else if (!fs.existsSync(targetFile)) {
      throw new Error(`Missing golden snapshot file at ${targetFile}. Re-run with HIREFLOW_UPDATE_GOLDENS=1 to generate.`);
    }

    const saved = JSON.parse(fs.readFileSync(targetFile, 'utf-8'));
    expect(Object.keys(saved).length).toBe(8);
    for (const k of Object.keys(goldens)) {
      if (saved[k]?.result?.canonicalResult) {
        delete saved[k].result.canonicalResult.timestamp;
      }
      if (goldens[k]?.result?.canonicalResult) {
        delete goldens[k].result.canonicalResult.timestamp;
      }
      expect(JSON.stringify(goldens[k])).toBe(JSON.stringify(saved[k]));
    }
  });
});
