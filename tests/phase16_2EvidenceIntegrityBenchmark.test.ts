import { describe, it, expect } from 'vitest';
import fixtures from './fixtures/phase16_1/benchmarkFixtures.json';
import {  runAtsEngine as _runAtsEngineBase  } from '../src/features/ats/engine';
const runAtsEngine = (r: string, j: string, o?: any) => _runAtsEngineBase(r, j, { scoringEngine: 'legacy_v4', ...o });
import { extractMetricsFromText } from '../src/features/ats/engine/metricExtractor';
import { analyzeStatement } from '../src/features/ats/engine/statementExtractor';

describe('Phase 16.2 — Evidence Integrity, Authoritative Matching & Scoring Calibration', () => {
  const jd = fixtures.jd.markdownHeaderJd;

  it('strips Markdown formatting from candidate name, JD role title, and employer name', () => {
    const res = runAtsEngine(fixtures.resumes.candidateA_specificInternAndProjects, jd);
    expect(res.success).toBe(true);
    if (!res.success) return;

    expect(res.result.candidateName).toBe('Priya Nair');
    expect(res.result.jobAnalysis?.roleTitle).toBe('Associate Backend Engineer (Java)');
    expect(res.result.employerName).toBe('Example Technology Labs');
    expect(res.result.jobAnalysis?.roleTitle).not.toContain('**');
    expect(res.result.jobAnalysis?.roleTitle).not.toContain('#');
  });

  it('preserves INTERNSHIP provenance and non-PRODUCTION maturity even when quantified metrics exist', () => {
    const res = runAtsEngine(fixtures.resumes.candidateA_specificInternAndProjects, jd);
    expect(res.success).toBe(true);
    if (!res.success) return;

    const springResult = res.result.skillResults.find((s) => s.skillId === 'spring_boot');
    expect(springResult).toBeDefined();
    const internEvidence = springResult?.evidence.find((e) => e.sourceType === 'INTERNSHIP');
    expect(internEvidence).toBeDefined();
    expect(internEvidence?.environmentMaturity).not.toBe('PRODUCTION');

    const pgResult = res.result.skillResults.find((s) => s.skillId === 'postgresql');
    expect(pgResult).toBeDefined();
    expect(pgResult?.evidence.every((e) => e.environmentMaturity !== 'PRODUCTION')).toBe(true);
  });

  it('parses compound duration range "from 3 hours to 2 hours 15 minutes" without splitting "15 minutes"', () => {
    const metrics = extractMetricsFromText(
      'Reduced batch reconciliation job runtime from 3 hours to 2 hours 15 minutes by indexing PostgreSQL queries.'
    );
    expect(metrics.length).toBe(1);
    expect(metrics[0].baselineValue).toBe(180);
    expect(metrics[0].resultValue).toBe(135);
    expect(metrics[0].unit).toBe('minutes');
    expect(metrics[0].calculatedDelta).toBe(45);
    expect(Math.abs(metrics[0].calculatedRelativeChange ?? 0)).toBe(25);
    expect(metrics[0].credibilityStatus).toBe('SUPPORTED');
  });

  it('recognizes JUnit as satisfying Automated Testing / Unit Testing via ontology', () => {
    const res = runAtsEngine(fixtures.resumes.candidateA_specificInternAndProjects, jd);
    expect(res.success).toBe(true);
    if (!res.success) return;

    const unitTest = res.result.skillResults.find((s) => s.skillId === 'unit_testing');
    expect(unitTest).toBeDefined();
    expect(unitTest?.found).toBe(true);
    expect(unitTest?.status).toBe('verified');
  });

  it('prevents HubSpot CRM and "learning and experimentation environment" taxonomy false positives', () => {
    const resA = runAtsEngine(fixtures.resumes.candidateA_specificInternAndProjects, jd);
    const resB = runAtsEngine(fixtures.resumes.candidateB_honestResearchAndDisclaimers, jd);
    expect(resA.success).toBe(true);
    expect(resB.success).toBe(true);
    if (!resA.success || !resB.success) return;

    const aProfileIds = new Set(
      (resA.result.structuredProfile?.allEvidenceRecords || []).flatMap((e) => e.competencyIds)
    );
    expect(aProfileIds.has('seo_growth')).toBe(false);

    const bProfileIds = new Set(
      (resB.result.structuredProfile?.allEvidenceRecords || []).flatMap((e) => e.competencyIds)
    );
    expect(bProfileIds.has('a_b_testing')).toBe(false);
    expect(bProfileIds.has('statistical_analysis')).toBe(false);
  });

  it('treats documentation research as FAMILIARITY_ONLY / PARTIALLY_SATISFIED (never CONTRADICTED) while honoring non-production disclaimers', () => {
    const stmt = analyzeStatement(
      'Investigated Linux kernel and network configuration documentation to understand container troubleshooting.'
    );
    expect(stmt.isNegated).toBe(false);
    expect(stmt.candidateContribution).toBe('FAMILIARITY_ONLY');

    const resB = runAtsEngine(fixtures.resumes.candidateB_honestResearchAndDisclaimers, jd);
    expect(resB.success).toBe(true);
    if (!resB.success) return;

    const linux = resB.result.skillResults.find((s) => s.skillId === 'linux');
    expect(linux).toBeDefined();
    expect(linux?.matchResult?.status).not.toBe('CONTRADICTED');
    expect(linux?.matchResult?.status).toBe('PARTIALLY_SATISFIED');
  });

  it('flags implausible outlier metrics ("99.999%", "1000000000 RPS") and awards zero positive impact credit', () => {
    const metrics = extractMetricsFromText(
      'Improved system performance by 99.999% and handled 1000000000 RPS.'
    );
    expect(metrics.length).toBeGreaterThanOrEqual(2);
    for (const m of metrics) {
      expect(m.credibilityStatus).toBe('OUTLIER_REQUIRES_REVIEW');
    }

    const resC = runAtsEngine(fixtures.resumes.candidateC_genericKeywordStuffed, jd);
    expect(resC.success).toBe(true);
    if (!resC.success) return;

    const creditedCount = (resC.result.impactTrace || []).filter((t) => t.credited).length;
    expect(creditedCount).toBe(0);
    expect(resC.result.subscores.impactMetrics).toBe(0);
    expect(resC.result.confidence).not.toBe('High');
  });

  it('rewards specific, attributable evidence (Candidate A) above generic keyword stuffing (Candidate C)', () => {
    const resA = runAtsEngine(fixtures.resumes.candidateA_specificInternAndProjects, jd);
    const resB = runAtsEngine(fixtures.resumes.candidateB_honestResearchAndDisclaimers, jd);
    const resC = runAtsEngine(fixtures.resumes.candidateC_genericKeywordStuffed, jd);
    expect(resA.success).toBe(true);
    expect(resB.success).toBe(true);
    expect(resC.success).toBe(true);
    if (!resA.success || !resB.success || !resC.success) return;

    expect(resA.result.score).toBeGreaterThan(resC.result.score);
    expect(resA.result.score).toBeGreaterThan(resB.result.score);
    expect(resA.result.subscores.impactMetrics).toBeGreaterThan(
      resC.result.subscores.impactMetrics
    );
    expect(resC.result.subscores.projectsAndOss).toBeLessThan(15);
  });
});
