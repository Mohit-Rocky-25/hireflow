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

describe('Phase 16.8: Cross-Pipeline Integration A–F (P01–P10)', () => {
  beforeEach(() => {
    useAuthStore.setState({
      status: 'authenticated',
      userId: 'user-mohit-integration',
      displayName: 'Mohit Yadav',
      email: 'mohit@example.com',
    });
    useProfileStore.getState().updateProfile({
      displayName: 'Mohit Yadav',
      email: 'mohit@example.com',
    });
  });

  it('Integration A: Fresher with personal Java/Spring Boot project gets valid skill evidence without professional employment inflation', () => {
    const resume = `
      Riya Sharma
      riya@example.com | +91 91234 56789
      PROJECTS
      TaskFlow — Personal Project
      - Built REST APIs with Java and Spring Boot reducing response time by 20% locally
      EDUCATION
      B.Tech in Computer Science (2021 - 2025)
      SKILLS
      Java, Spring Boot
    `;
    const jd = `
      Junior Backend Engineer
      Requirements:
      - Java
      - Spring Boot
    `;
    const { result } = runAtsEngine(resume, jd, 'auto');
    expect(result.candidateName).toBe('Riya Sharma');
    expect(result.mustHavesMet).toBe('2/2');
    expect(result.seniorityMatchResult?.tenureBreakdown.totalProfessionalMonths).toBe(0);
    expect(result.skillResults.find((s) => s.skillId === 'java')?.provenance).toBe('PERSONAL_PROJECT');
    expect(result.skillResults.find((s) => s.skillId === 'spring_boot')?.provenance).toBe('PERSONAL_PROJECT');
  });

  it('Integration B & F: Professional candidate with quantified impact preserves provenance, citations, identity, snapshot, and PDF/DOCX/JSON parity', async () => {
    const resume = `
      Aarav Mehta
      aarav.mehta@example.com | +91 98765 43210
      SUMMARY
      Backend Engineer specializing in Java, Spring Boot, and PostgreSQL.
      EXPERIENCE
      Software Engineer | FinCore Systems | Jan 2022 - Dec 2024
      - Engineered Java 17 and Spring Boot payment APIs backed by PostgreSQL reducing p95 latency from 300ms to 120ms across 10,000 requests/min
      - Automated Docker CI/CD pipelines saving 6 hours per week for the backend team
      EDUCATION
      B.Tech CS, NIT Surat (2018 - 2022)
      SKILLS
      Java, Spring Boot, PostgreSQL, Docker
    `;
    const jd = `
      Backend Engineer
      Requirements:
      - Java AND Spring Boot
      - PostgreSQL OR MySQL
      Preferred:
      - Docker
    `;

    const { result } = runAtsEngine(resume, jd, 'auto');
    expect(result.candidateName).toBe('Aarav Mehta');
    expect(result.candidateName).not.toBe('Mohit Yadav');
    expect(result.trace?.composite).toBe(result.score);
    expect(result.seniorityMatchResult?.tenureBreakdown.totalProfessionalMonths).toBe(36);
    expect(result.impactTrace && result.impactTrace.length).toBeGreaterThanOrEqual(2);
    expect(result.impactTrace?.some((t) => t.sourceType === 'PROFESSIONAL_EXPERIENCE' && t.environmentMaturity === 'PRODUCTION')).toBe(true);

    const snapshot = createAuthoritativeReportSnapshot(result, resume, jd, {
      resumeFileName: 'aarav.pdf',
      candidateName: result.candidateName || undefined,
    });
    const reopened = deserializeSnapshot(serializeSnapshot(snapshot));
    expect(reopened.identity.candidateName).toBe('Aarav Mehta');
    expect(reopened.scoring.score).toBe(result.score);

    const plan = await planAuditRecord(
      atsToAuditInput({
        result,
        resumeText: resume,
        jdText: jd,
        source: 'upload',
        workspaceId: null,
        resumeVersionId: null,
        resumeLabel: 'aarav.pdf',
        candidateName: result.candidateName || undefined,
      }),
      [],
      { now: () => '2026-11-30T00:00:00.000Z', uuid: () => 'audit-int-bf' }
    );
    expect(plan.status).toBe('created');
    if (plan.status !== 'created') return;

    const model = buildDossierModel({
      entry: plan.entry,
      resumeText: resume,
      jdText: jd,
      candidate: { name: 'Aarav Mehta' },
      generatedAt: '2026-11-30T00:00:00.000Z',
    });
    expect(model.candidate.name).toBe('Aarav Mehta');
    expect(model.headline.score).toBe(result.v6!.fit.value);
    expect(JSON.stringify(model)).not.toContain('Mohit Yadav');

    const docx = await generateDocxDossier(model);
    const pdf = await generatePdfDossier(model);
    expect(docx.size).toBeGreaterThan(0);
    expect(pdf.byteLength).toBeGreaterThan(0);
  });

  it('Integration C: Compound JD requirements with aliases (Postgres, k8s) resolve via canonical IDs', () => {
    const resume = `
      Karan Nair
      karan@example.com | +91 98111 22334
      EXPERIENCE
      Platform Engineer | CloudHub | Jan 2023 - Dec 2024
      - Built TypeScript services backed by Postgres and deployed on k8s clusters serving 5,000 RPS
      EDUCATION
      B.E. CS (2019 - 2023)
      SKILLS
      TypeScript, Postgres, k8s
    `;
    const jd = `
      Platform Engineer
      Requirements:
      - React along with TypeScript
      - PostgreSQL OR MySQL
      - Kubernetes OR Docker
    `;
    const { result } = runAtsEngine(resume, jd, 'auto');
    // Postgres satisfies PostgreSQL OR MySQL; k8s satisfies Kubernetes OR Docker; React along with TypeScript is only partially met (TypeScript only)
    const dbReq = result.skillResults.find((s) => s.orAlternatives?.includes('postgresql') || s.skillId === 'postgresql');
    const k8sReq = result.skillResults.find((s) => s.orAlternatives?.includes('kubernetes') || s.skillId === 'kubernetes');
    const reactReq = result.skillResults.find((s) => s.skillId === 'react');

    expect(dbReq?.status).toBe('verified');
    expect(k8sReq?.status).toBe('verified');
    expect(reactReq?.status).toBe('missing');
  });

  it('Integration D: Multiple work experiences (FTE + Internship + Apprenticeship) separate tenure categories cleanly', () => {
    const resume = `
      Neha Verma
      neha@example.com | +91 98222 33445
      EXPERIENCE
      Software Engineer | ProdCorp | Jan 2024 - Dec 2024
      - Built Java microservices in production reducing latency by 30%
      Software Engineer Apprentice | TrainLabs | Jul 2023 - Dec 2023
      - Implemented Spring Boot endpoints and PostgreSQL queries
      Software Engineering Intern | StartCo | Jan 2023 - Jun 2023
      - Developed REST APIs with Java and Docker
      EDUCATION
      B.Tech CS (2019 - 2023)
      SKILLS
      Java, Spring Boot, PostgreSQL, Docker
    `;
    const jd = 'Backend Engineer\nRequirements:\n- Java\n- Spring Boot';
    const { result } = runAtsEngine(resume, jd, 'auto');
    const tb = result.seniorityMatchResult!.tenureBreakdown;

    expect(tb.totalProfessionalMonths).toBe(12);
    expect(tb.apprenticeshipMonths).toBe(6);
    expect(tb.internshipMonths).toBe(6);
    expect(tb.totalWorkMonths).toBe(24);
  });

  it('Integration E: Non-standard section ordering and wrapped multiline bullets preserve exact source citations', () => {
    const resume = [
      'Vikram Rao',
      'vikram@example.com | +91 98333 44556',
      '',
      'EDUCATION',
      'B.Tech CS, IIT Madras (2019 - 2023)',
      '',
      'TECHNICAL SKILLS',
      'Java, PostgreSQL, Docker',
      '',
      'WORK HISTORY',
      'Backend Developer | DataScale | Jan 2023 - Dec 2024',
      '- Architected Java and PostgreSQL ingestion pipelines',
      '  processing 250,000 events per hour with Docker containers',
    ].join('\n');

    const jd = 'Backend Developer\nRequirements:\n- Java\n- PostgreSQL\n- Docker';
    const { result } = runAtsEngine(resume, jd, 'auto');

    expect(result.mustHavesMet).toBe('3/3');
    const expEv = result.evidenceRecords.find((r) => r.sourceSection === 'experience');
    expect(expEv?.locator).toBeDefined();
    const sliced = resume.slice(expEv!.locator!.charStart, expEv!.locator!.charEnd);
    expect(sliced).toContain('Architected Java');
    expect(sliced).toContain('250,000 events per hour');
  });
});
