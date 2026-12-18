// ============================================================
// HireFlow — V5 consistency & invariant regression suite
// The retired canonicalAnalysis engine used to own these checks; they now run on the
// live V5 engine (runAtsEngine), the only scoring authority.
// ============================================================

import { buildQuickRoastProjection } from '../../../pages/tools/resumeReportModel';
import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { runAtsEngine } from '../engine';
import type { AtsEngineResult } from '../engine/types';

const FIXTURES_DIR = path.resolve(__dirname, '../../../data/ats/fixtures');
const loadFixture = (name: string) => fs.readFileSync(path.join(FIXTURES_DIR, name), 'utf-8');

function scan(resume: string, jd: string): AtsEngineResult {
  const res = runAtsEngine(resume, jd);
  if (!res.success) throw new Error(res.message);
  return res.result;
}
const fingerprint = (r: AtsEngineResult) => ({
  score: r.score,
  band: r.band,
  skills: r.skillResults.map((s) => [s.skillId, s.required, s.status]),
  fixes: r.fixFirst?.map((f) => f.title),
});

describe('V5 consistency & invariants', () => {
  const sampleResume = loadFixture('01-strong-fresher-resume.txt');
  const sampleJD = loadFixture('01-entry-fullstack-jd.txt');

  it('same resume + JD ten times gives the identical score, skills and fix order', () => {
    const first = fingerprint(scan(sampleResume, sampleJD));
    for (let i = 0; i < 9; i++) expect(fingerprint(scan(sampleResume, sampleJD))).toEqual(first);
  });

  it('line endings and trailing whitespace do not change the result', () => {
    const base = fingerprint(scan(sampleResume, sampleJD));
    const crlf = sampleResume.replace(/\n/g, '\r\n');
    const padded = sampleResume.split('\n').map((l) => l + '  \t').join('\n');
    expect(fingerprint(scan(crlf, sampleJD)).score).toBe(base.score);
    expect(fingerprint(scan(padded, sampleJD)).score).toBe(base.score);
  });

  it('score stays within [0, 100] across the bundled fixtures', () => {
    const files = fs.readdirSync(FIXTURES_DIR).filter((f) => f.endsWith('.txt'));
    const resumes = files.filter((f) => /resume/i.test(f));
    const jds = files.filter((f) => /jd/i.test(f));
    for (const r of resumes) {
      for (const j of jds.slice(0, 2)) {
        const res = runAtsEngine(loadFixture(r), loadFixture(j));
        if (!res.success) continue;
        expect(res.result.score).toBeGreaterThanOrEqual(0);
        expect(res.result.score).toBeLessThanOrEqual(100);
      }
    }
  });

  it('every evidence quote is verbatim text from the resume', () => {
    const r = scan(sampleResume, sampleJD);
    const flat = sampleResume.replace(/\s+/g, ' ');
    for (const s of r.skillResults) {
      for (const e of s.evidence) {
        expect(flat).toContain(e.quote.replace(/\s+/g, ' ').trim());
      }
    }
  });

  it('runAtsEngine is the single authority: Quick Roast, guidance and TalentLens readiness carry its score', () => {
    const r = scan(sampleResume, sampleJD);
    expect('canonicalResult' in r).toBe(false);
    expect(r.quickRoast?.finalScore).toBe(r.trace?.composite ?? r.score);
    expect(r.quickRoast?.finalScore).toBe(r.score);
    expect(r.applicationGuidance).toBeTruthy();
    // TalentLens readiness and the Quick Roast screen carry the V6 Fit score.
    expect(r.talentLensReadiness?.bestFitRoles[0]?.score).toBe(r.v6!.fit.value);
    expect(buildQuickRoastProjection(r).finalScore).toBe(r.v6!.fit.value);
  });
});
