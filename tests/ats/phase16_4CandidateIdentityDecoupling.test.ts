import { describe, it, expect, beforeEach } from 'vitest';
import { runAtsEngine } from '../../src/features/ats/engine';
import {
  createAuthoritativeReportSnapshot,
  serializeSnapshot,
  deserializeSnapshot,
} from '../../src/features/ats/engine/authoritativeSnapshot';
import { atsToAuditInput } from '../../src/features/ats/journalAdapter';
import { planAuditRecord } from '../../src/features/journal/auditRecorder';
import { buildDossierModel } from '../../src/features/dossier/dossierModel';
import { generateDocxDossier } from '../../src/features/dossier/exportDocx';
import { generatePdfDossier } from '../../src/features/dossier/exportPdf';
import { useAuthStore } from '../../src/features/auth/useAuthStore';
import { useProfileStore } from '../../src/features/profile/useProfileStore';

const JD_TEXT = `
  Backend Engineer (Java)
  Requirements:
  - Java and Spring Boot
  - PostgreSQL and SQL
  - Docker and REST APIs
`;

const CANDIDATE_A_RESUME = `
  Aarav Mehta
  aarav.mehta@example.com | +91 98765 43210

  SUMMARY
  Backend Engineer experienced in Java and Spring Boot.

  EXPERIENCE
  Software Engineer | FinCore Systems | Jan 2023 - Dec 2024
  - Built Java and Spring Boot REST APIs backed by PostgreSQL reducing p95 latency by 30%

  SKILLS
  Java, Spring Boot, PostgreSQL, SQL, Docker, REST APIs
`;

const CANDIDATE_B_RESUME = `
  Riya Sharma
  riya.sharma@example.com | +91 91234 56789

  SUMMARY
  Backend Developer building containerized Java services.

  EXPERIENCE
  Backend Developer | CloudScale Labs | Feb 2023 - Nov 2024
  - Developed Spring Boot microservices with PostgreSQL and Docker serving 5,000 requests/min

  SKILLS
  Java, Spring Boot, PostgreSQL, SQL, Docker, REST APIs
`;

const ANONYMOUS_RESUME = `
  SUMMARY
  Backend Developer experienced with Java, Spring Boot, and PostgreSQL.

  EXPERIENCE
  Backend Developer | TechCorp | Jan 2023 - Dec 2024
  - Implemented Java and Spring Boot APIs with PostgreSQL reducing latency by 20%

  SKILLS
  Java, Spring Boot, PostgreSQL, SQL, Docker
`;

function setSignedInMohit() {
  useAuthStore.setState({
    status: 'authenticated',
    userId: 'user-mohit-1',
    displayName: 'Mohit Yadav',
    email: 'mohit@example.com',
  });
  useProfileStore.getState().updateProfile({
    displayName: 'Mohit Yadav',
    email: 'mohit@example.com',
  });
}

function setGuestUser() {
  useAuthStore.getState().setGuest();
  useProfileStore.getState().reset();
}

describe('Priority 2: Candidate Identity Decoupling in ATS Resume Roaster', () => {
  beforeEach(() => {
    setSignedInMohit();
  });

  it('1. Signed-in user Mohit evaluates Candidate A resume -> report shows Aarav Mehta, never Mohit Yadav', () => {
    const { result } = runAtsEngine(CANDIDATE_A_RESUME, JD_TEXT, 'auto');
    expect(result.candidateName).toBe('Aarav Mehta');
    expect(result.scanIdentity?.candidateName).toBe('Aarav Mehta');
    expect(result.scanIdentity?.candidateDisplayName).toBe('Aarav Mehta');
    expect(result.audit.contactInfo.name).toBe('Aarav Mehta');

    const snapshot = createAuthoritativeReportSnapshot(result, CANDIDATE_A_RESUME, JD_TEXT, {
      resumeFileName: 'aarav_resume.pdf',
      candidateName: result.candidateName || undefined,
    });
    expect(snapshot.identity.candidateName).toBe('Aarav Mehta');
    expect(snapshot.identity.candidateName).not.toBe('Mohit Yadav');
  });

  it('2. Signed-in user Mohit evaluates Candidate B resume -> report shows Riya Sharma, never Mohit Yadav', () => {
    const { result } = runAtsEngine(CANDIDATE_B_RESUME, JD_TEXT, 'auto');
    expect(result.candidateName).toBe('Riya Sharma');
    expect(result.scanIdentity?.candidateName).toBe('Riya Sharma');
    expect(result.scanIdentity?.candidateDisplayName).toBe('Riya Sharma');
    expect(result.audit.contactInfo.name).toBe('Riya Sharma');

    const snapshot = createAuthoritativeReportSnapshot(result, CANDIDATE_B_RESUME, JD_TEXT, {
      resumeFileName: 'riya_resume.pdf',
      candidateName: result.candidateName || undefined,
    });
    expect(snapshot.identity.candidateName).toBe('Riya Sharma');
    expect(snapshot.identity.candidateName).not.toBe('Mohit Yadav');
  });

  it('3. Resume without identifiable candidate name uses neutral fallback and never substitutes Mohit Yadav', () => {
    const { result } = runAtsEngine(ANONYMOUS_RESUME, JD_TEXT, 'auto');
    expect(result.candidateName).toBeNull();
    expect(result.scanIdentity?.candidateName).toBeNull();
    expect(result.scanIdentity?.candidateDisplayName).toBe('Candidate name not detected');
    expect(result.audit.contactInfo.name).toBeNull();

    const snapshot = createAuthoritativeReportSnapshot(result, ANONYMOUS_RESUME, JD_TEXT, {
      resumeFileName: 'anon.pdf',
    });
    expect(snapshot.identity.candidateName).toBeNull();
  });

  it('4. Guest evaluation with a candidate name extracts and preserves the resume candidate name', () => {
    setGuestUser();
    const { result } = runAtsEngine(CANDIDATE_A_RESUME, JD_TEXT, 'auto');
    expect(result.candidateName).toBe('Aarav Mehta');
    expect(result.scanIdentity?.candidateDisplayName).toBe('Aarav Mehta');
  });

  it('5. Guest evaluation without a candidate name uses neutral fallback', () => {
    setGuestUser();
    const { result } = runAtsEngine(ANONYMOUS_RESUME, JD_TEXT, 'auto');
    expect(result.candidateName).toBeNull();
    expect(result.scanIdentity?.candidateDisplayName).toBe('Candidate name not detected');
  });

  it('6. Switching between Candidate A and Candidate B under the same account never leaks identity across evaluations', () => {
    const evalA = runAtsEngine(CANDIDATE_A_RESUME, JD_TEXT, 'auto').result;
    const evalB = runAtsEngine(CANDIDATE_B_RESUME, JD_TEXT, 'auto').result;

    expect(evalA.candidateName).toBe('Aarav Mehta');
    expect(evalB.candidateName).toBe('Riya Sharma');
    expect(evalB.scanIdentity?.scanId).not.toBe(evalA.scanIdentity?.scanId);
    expect(JSON.stringify(evalB)).not.toContain('Aarav Mehta');
    expect(JSON.stringify(evalB)).not.toContain('Mohit Yadav');
  });

  it('7. Saving and reopening an evaluation preserves the exact candidate identity (never account owner)', async () => {
    const { result } = runAtsEngine(CANDIDATE_B_RESUME, JD_TEXT, 'auto');
    const auditInput = atsToAuditInput({
      result,
      resumeText: CANDIDATE_B_RESUME,
      jdText: JD_TEXT,
      source: 'paste',
      workspaceId: null,
      resumeVersionId: null,
      resumeLabel: 'riya.pdf',
      candidateName: result.candidateName || undefined,
    });

    const plan = await planAuditRecord(auditInput, [], {
      now: () => '2026-11-30T00:00:00.000Z',
      uuid: () => 'audit-p2-1',
    });
    expect(plan.status).toBe('created');
    if (plan.status !== 'created') return;

    const reopenedFindings = plan.entry.findingsJson as Record<string, any>;
    const serialized = serializeSnapshot(reopenedFindings.authoritativeSnapshot);
    const reopenedSnap = deserializeSnapshot(serialized);

    expect(reopenedFindings.candidateName).toBe('Riya Sharma');
    expect(reopenedSnap.identity.candidateName).toBe('Riya Sharma');
    expect(reopenedSnap.identity.candidateName).not.toBe('Mohit Yadav');
  });

  it('8. PDF, DOCX, and JSON exports never substitute the account owner name', async () => {
    const { result: resA } = runAtsEngine(CANDIDATE_A_RESUME, JD_TEXT, 'auto');
    const { result: resAnon } = runAtsEngine(ANONYMOUS_RESUME, JD_TEXT, 'auto');

    const auditA = await planAuditRecord(
      atsToAuditInput({
        result: resA,
        resumeText: CANDIDATE_A_RESUME,
        jdText: JD_TEXT,
        source: 'upload',
        workspaceId: null,
        resumeVersionId: null,
        resumeLabel: 'aarav.pdf',
        candidateName: resA.candidateName || undefined,
      }),
      [],
      { now: () => '2026-11-30T00:00:00.000Z', uuid: () => 'audit-export-a' }
    );

    const auditAnon = await planAuditRecord(
      atsToAuditInput({
        result: resAnon,
        resumeText: ANONYMOUS_RESUME,
        jdText: JD_TEXT,
        source: 'upload',
        workspaceId: null,
        resumeVersionId: null,
        resumeLabel: 'anon.pdf',
        candidateName: resAnon.candidateName || undefined,
      }),
      [],
      { now: () => '2026-11-30T00:01:00.000Z', uuid: () => 'audit-export-anon' }
    );

    if (auditA.status !== 'created' || auditAnon.status !== 'created') {
      throw new Error('Expected created audit records');
    }

    const modelA = buildDossierModel({
      entry: auditA.entry,
      resumeText: CANDIDATE_A_RESUME,
      jdText: JD_TEXT,
      candidate: { name: 'Aarav Mehta' },
      generatedAt: '2026-11-30T00:00:00.000Z',
    });
    expect(modelA.candidate.name).toBe('Aarav Mehta');
    expect(JSON.stringify(modelA)).not.toContain('Mohit Yadav');

    const modelAnon = buildDossierModel({
      entry: auditAnon.entry,
      resumeText: ANONYMOUS_RESUME,
      jdText: JD_TEXT,
      generatedAt: '2026-11-30T00:01:00.000Z',
    });
    expect(modelAnon.candidate.name).toBe('Unresolved Candidate');
    expect(JSON.stringify(modelAnon)).not.toContain('Mohit Yadav');

    const docxA = await generateDocxDossier(modelA);
    const docxAnon = await generateDocxDossier(modelAnon);
    expect(docxA.size).toBeGreaterThan(0);
    expect(docxAnon.size).toBeGreaterThan(0);

    const pdfA = await generatePdfDossier(modelA);
    const pdfAnon = await generatePdfDossier(modelAnon);
    expect(pdfA.byteLength).toBeGreaterThan(0);
    expect(pdfAnon.byteLength).toBeGreaterThan(0);
  });
});
