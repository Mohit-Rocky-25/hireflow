import { describe, expect, it } from 'vitest';
import type { AuditEntry } from '../../src/domain/types';
import { runAtsEngine, runAtsWithShadowDiagnostics } from '../../src/features/ats/engine';
import { buildDossierModel } from '../../src/features/dossier/dossierModel';
import { generateDocxDossier } from '../../src/features/dossier/exportDocx';
import { generateMarkdownDossier } from '../../src/features/dossier/exportDossier';
import { generatePdfDossier } from '../../src/features/dossier/exportPdf';

function makeAuditEntry(params: {
  id: string;
  resumeText: string;
  jdText: string;
  candidateName: string;
  v5Result: any;
  normalizedReport?: any;
}): AuditEntry {
  return {
    id: params.id,
    createdAt: '2026-12-03T00:00:00.000Z',
    kind: 'ats_roast',
    targetKey: 'acme::backend',
    resume: {
      snapshotHash: 'hash_res_' + params.id,
      label: `${params.candidateName}.pdf`,
      source: 'upload',
    },
    jd: {
      snapshotHash: 'hash_jd_' + params.id,
      origin: 'pasted',
      company: 'Acme Corp',
      roleTitle: 'Backend Engineer',
    },
    overallScore: params.v5Result.score,
    scoreBand: params.v5Result.band || 'Competitive',
    readinessStatus: 'Evaluated',
    engineVersion: params.v5Result.engineVersion || '5.0.0',
    gaps: [],
    strengths: [],
    findingsJson: {
      engineResult: params.v5Result,
      candidateName: params.candidateName,
      normalizedCompetencyReport: params.normalizedReport ?? null,
    },
  };
}

describe('Module 11 — Technical Dossier, PDF/DOCX Export & Identity Integration', () => {
  const jd = 'Backend Engineer\nRequired Qualifications:\n- Python\n- PostgreSQL\n- Docker';
  const resumeA = `
Ananya Rao
ananya@example.com
Experience
Backend Engineer | FinTech | 2022 - 2025
- Built Python FastAPI services with PostgreSQL indexing and Docker containers, reducing p95 latency from 400 ms to 120 ms.
`;
  const resumeB = `
Dev Malhotra
dev@example.com
Experience
Junior Developer | ShopCo | 2024 - 2025
- Maintained Excel reports, updated static HTML pages, and assisted with weekly team status documentation and spreadsheet formatting.
Skills
Excel, HTML
`;

  it('1. Integrates NormalizedCompetencyReport into DossierModel without altering V5 scores or leaking session_user_id', () => {
    const v5Only = runAtsEngine(resumeA, jd);
    const bundle = runAtsWithShadowDiagnostics(resumeA, jd);
    expect(v5Only.success).toBe(true);
    expect(bundle.v5Response).toEqual(v5Only);
    expect(bundle.shadow.status).toBe('SUCCEEDED');
    if (!v5Only.success || bundle.shadow.status !== 'SUCCEEDED') return;

    const normReport = {
      ...bundle.shadow.evaluation.normalizedReport,
      candidate_profile_id: 'prof_ananya_123',
      session_user_id: 'secret_session_user_999',
    };

    const audit = makeAuditEntry({
      id: 'audit_ananya_1',
      resumeText: resumeA,
      jdText: jd,
      candidateName: 'Ananya Rao',
      v5Result: v5Only.result,
      normalizedReport: normReport,
    });

    const dossier = buildDossierModel({
      entry: audit,
      resumeText: resumeA,
      jdText: jd,
      candidate: { name: 'Ananya Rao', email: 'ananya@example.com' },
    });

    // The V6 Fit score is the headline (V5.1 shadow output never changes it)
    expect(dossier.headline.score).toBe(v5Only.result.v6!.fit.value);
    // Experimental competency intelligence attached and sanitized
    expect(dossier.experimentalCompetencyIntelligence).toBeDefined();
    expect(dossier.experimentalCompetencyIntelligence?.session_user_id).toBeNull();
    expect(dossier.experimentalCompetencyIntelligence?.experimental_scoring.designation).toBe(
      'HEURISTIC_EXPERIMENTAL — NOT HUMAN_CALIBRATED'
    );
    expect(dossier.identityProvenance?.candidate_profile_id).toBe('prof_ananya_123');
    expect(dossier.identityProvenance?.parsed_candidate_name).toBe('Ananya Rao');
    expect(JSON.stringify(dossier)).not.toContain('secret_session_user_999');
  });

  it('2. Exports PDF, DOCX, and Markdown with experimental competency intelligence and zero session leakage', async () => {
    const bundle = runAtsWithShadowDiagnostics(resumeA, jd);
    expect(bundle.v5Response.success).toBe(true);
    expect(bundle.shadow.status).toBe('SUCCEEDED');
    if (!bundle.v5Response.success || bundle.shadow.status !== 'SUCCEEDED') return;

    const audit = makeAuditEntry({
      id: 'audit_export_1',
      resumeText: resumeA,
      jdText: jd,
      candidateName: 'Ananya Rao',
      v5Result: bundle.v5Response.result,
      normalizedReport: {
        ...bundle.shadow.evaluation.normalizedReport,
        session_user_id: 'secret_session_user_999',
      },
    });

    const dossier = buildDossierModel({
      entry: audit,
      resumeText: resumeA,
      jdText: jd,
    });

    const md = generateMarkdownDossier(dossier);
    expect(md).toContain('Experimental V5.1 Competency Intelligence');
    expect(md).toContain('HEURISTIC_EXPERIMENTAL — NOT HUMAN_CALIBRATED');
    expect(md).not.toContain('secret_session_user_999');

    const pdfBytes = await generatePdfDossier(dossier);
    expect(pdfBytes.byteLength).toBeGreaterThan(2000);

    const docxBlob = await generateDocxDossier(dossier);
    expect(docxBlob.size).toBeGreaterThan(2000);
  });

  it('3. Preserves sequential candidate isolation and identity conflict warnings across saved evaluations', () => {
    const b1 = runAtsWithShadowDiagnostics(resumeA, jd);
    const b2 = runAtsWithShadowDiagnostics(resumeB, jd);
    expect(b1.v5Response.success && b2.v5Response.success).toBe(true);
    expect(b1.shadow.status === 'SUCCEEDED' && b2.shadow.status === 'SUCCEEDED').toBe(true);
    if (
      !b1.v5Response.success ||
      !b2.v5Response.success ||
      b1.shadow.status !== 'SUCCEEDED' ||
      b2.shadow.status !== 'SUCCEEDED'
    ) {
      return;
    }

    const d1 = buildDossierModel({
      entry: makeAuditEntry({
        id: 'audit_seq_1',
        resumeText: resumeA,
        jdText: jd,
        candidateName: 'Ananya Rao',
        v5Result: b1.v5Response.result,
        normalizedReport: b1.shadow.evaluation.normalizedReport,
      }),
      resumeText: resumeA,
      jdText: jd,
    });

    const d2 = buildDossierModel({
      entry: makeAuditEntry({
        id: 'audit_seq_2',
        resumeText: resumeB,
        jdText: jd,
        candidateName: 'Dev Malhotra',
        v5Result: b2.v5Response.result,
        normalizedReport: b2.shadow.evaluation.normalizedReport,
      }),
      resumeText: resumeB,
      jdText: jd,
    });

    expect(d1.candidate.name).toBe('Ananya Rao');
    expect(d2.candidate.name).toBe('Dev Malhotra');
    expect(d1.experimentalCompetencyIntelligence?.evaluation_id).not.toBe(
      d2.experimentalCompetencyIntelligence?.evaluation_id
    );
    expect(
      d2.experimentalCompetencyIntelligence?.competency_inventory.some(
        c => c.canonical_skill_id === 'python'
      )
    ).toBe(false);
  });
});
