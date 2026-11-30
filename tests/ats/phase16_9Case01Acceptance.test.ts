import { describe, it, expect } from 'vitest';
import { runAtsEngine } from '../../src/features/ats/engine';
import {
  createAuthoritativeReportSnapshot,
  serializeSnapshot,
  deserializeSnapshot,
} from '../../src/features/ats/engine/authoritativeSnapshot';
import { atsToAuditInput } from '../../src/features/ats/journalAdapter';
import { planAuditRecord } from '../../src/features/journal/auditRecorder';
import { buildDossierModel } from '../../src/features/dossier/dossierModel';
import { generateMarkdownDossier } from '../../src/features/dossier/exportDossier';
import { generateDocxDossier } from '../../src/features/dossier/exportDocx';
import { generatePdfDossier } from '../../src/features/dossier/exportPdf';
import { extractEmployerFromJd } from '../../src/features/ats/engine/companyExtractor';
import { parseProjectSection } from '../../src/features/ats/engine/projectParser';
import { splitResumeSections } from '../../src/features/ats/engine/sectionSplitter';

export const CASE01_RESUME = `AARAV MEHTA
aarav.mehta@example.com | +91 98765 43210 | github.com/aaravmehta | linkedin.com/in/aaravmehta

Professional Summary
Graduate Software Engineer with structured backend training in Java, Spring Boot, and relational databases, plus independent full-stack project experience.

Experience
Graduate Engineer Trainee — Northstar Technology Academy
January 2026 – June 2026
- Completed a six-month structured graduate training programme in backend software engineering.
- Learned Java, Spring Boot, and relational database concepts through guided exercises.
- Built a guided ticket-management prototype with REST API endpoints.
- Practiced SQL and relational database exercises in a sandbox training environment.
- Participated in supervised debugging and unit testing exercises.
- Explicitly no independent production deployment.

Projects
CampusFix — Personal Backend Development Project (April 2026 – September 2026)
- Independently developed a campus issue-reporting application using Java 17, Spring Boot, PostgreSQL, React, and Git.
- Designed REST APIs for issue submission, triage, and status tracking.
- Used PostgreSQL for relational data storage, including users, issues, and status history.
- Implemented database indexing on high-traffic query columns.
- Reduced p95 API response time from 420 ms to 280 ms in controlled testing.
- Tested with 100 concurrent requests.
- Deployed a publicly accessible demonstration version using Render and tested by 35 volunteer student users.
- Explicitly a personal project, not commercial enterprise deployment.

Student Expense Tracker — Academic Project (August 2025 – November 2025)
- Built with Python and SQLite for coursework.
- Implemented CRUD operations and input validation.
- Explicitly identified as an academic project.

Education
B.Tech in Computer Science, NIT Surat (2021 – 2025)

Skills
Java, Spring Boot, PostgreSQL, SQL, Python, SQLite, React, Git, REST APIs, Unit Testing

Certifications
Oracle Certified Foundations Associate
`;

export const CASE01_JD = `Graduate Backend Software Engineer — Vertex Digital Systems
Location: Bengaluru, India

Join its application engineering team at Vertex Digital Systems.
Experience: 0–1 years.
Fresh graduates and candidates with academic projects, personal projects, internships or structured training are welcome. Previous commercial production deployment is not mandatory.

Mandatory Requirements:
- Java AND Spring Boot
- PostgreSQL OR MySQL
- REST APIs and HTTP fundamentals
- Git-based version control
- OOP AND basic data structures
- Debugging and basic unit testing

Preferred Qualifications:
- Docker OR Kubernetes
- AWS OR Microsoft Azure
- CI/CD workflows
- Application deployment and monitoring
`;

describe('Case 01 Acceptance Remediation & End-to-End Verification', () => {
  it('satisfies all Case 01 evidence, project, tenure, metric, citation, metadata, JD, and export assertions', async () => {
    const { result } = runAtsEngine(CASE01_RESUME, CASE01_JD, 'auto');

    // 1. Candidate & Employer Identity (Defect G)
    expect(result.candidateName).toBe('AARAV MEHTA');
    expect(result.employerName).toBe('Vertex Digital Systems');
    expect(result.employerName).not.toContain('application engineering team');

    // 2. Section Detection: no duplicate 'summary' sections (Defect F)
    expect(result.audit.sectionsFound.filter((s) => s === 'summary').length).toBe(1);
    expect(result.audit.sectionsFound).toContain('header');

    // 3. Trainee Provenance, Maturity & Tenure (Defects A & C)
    const expEvidence = result.evidenceRecords.filter((r) => r.sourceSection === 'experience');
    expect(expEvidence.length).toBe(6);
    for (const rec of expEvidence) {
      expect(rec.sourceType).toBe('UNKNOWN');
      expect(rec.environmentMaturity).not.toBe('PRODUCTION');
    }

    const tb = result.seniorityMatchResult!.tenureBreakdown;
    expect(tb.totalProfessionalMonths).toBe(0);
    expect(tb.internshipMonths).toBe(0);
    expect(tb.apprenticeshipMonths).toBe(0);
    expect(tb.totalWorkMonths).toBe(6);
    expect(tb.intervals[0].type).toBe('UNKNOWN');
    expect(tb.intervals[0].professionalClassification).toBe('NON_PROFESSIONAL');

    // 4. Project Origin & Maturity Separation (Defect B)
    const campusFixEv = result.evidenceRecords.filter(
      (r) => r.sourceSection === 'projects' && r.originalText.includes('CampusFix') === false && !r.originalText.includes('SQLite') && !r.originalText.includes('CRUD') && !r.originalText.includes('academic project')
    );
    expect(campusFixEv.length).toBeGreaterThanOrEqual(6);
    for (const rec of campusFixEv) {
      expect(rec.sourceType).toBe('PERSONAL_PROJECT');
      expect(rec.environmentMaturity).toBe('PROTOTYPE');
    }

    const expenseEv = result.evidenceRecords.filter(
      (r) =>
        r.sourceSection === 'projects' &&
        (r.originalText.includes('SQLite') || r.originalText.includes('CRUD') || r.originalText.includes('academic project'))
    );
    expect(expenseEv.length).toBe(3);
    for (const rec of expenseEv) {
      expect(rec.sourceType).toBe('ACADEMIC_PROJECT');
      expect(rec.environmentMaturity).toBe('COURSEWORK_ENVIRONMENT');
    }

    // 5. Metric Classification & Impact Reconciliation (Defect D)
    const trace = result.impactTrace || [];
    const latencyMetric = trace.find((t) => t.sourceQuote.includes('420 ms to 280 ms'));
    const concurrencyMetric = trace.find((t) => t.sourceQuote.includes('100 concurrent requests'));
    const usersMetric = trace.find((t) => t.sourceQuote.includes('35 volunteer student users'));

    expect(latencyMetric?.metricCategories).toContain('LATENCY');
    expect(concurrencyMetric?.metricCategory).toBe('SCALE');
    expect(concurrencyMetric?.metricCategories).not.toContain('LATENCY');
    expect(usersMetric?.metricCategory).toBe('SCALE');

    // 6. Evidence Source Selection: PostgreSQL selects explicit PostgreSQL usage (not generic indexing) (Defect E)
    const pgSkill = result.skillResults.find((s) => s.skillId === 'postgresql');
    expect(pgSkill?.status).toBe('verified');
    expect(pgSkill?.provenance).toBe('PERSONAL_PROJECT');
    expect(pgSkill?.evidence[0]?.quote).toContain('PostgreSQL');
    expect(pgSkill?.evidence[0]?.quote).not.toContain('Implemented database indexing');
    const pgDirectRecord = result.evidenceRecords.find((r) =>
      r.originalText.includes('Used PostgreSQL for relational data storage')
    );
    expect(pgDirectRecord?.sourceType).toBe('PERSONAL_PROJECT');
    expect(pgDirectRecord?.competencyIds).toContain('postgresql');

    const gitSkill = result.skillResults.find((s) => s.skillId === 'git');
    expect(gitSkill?.status).toBe('verified');
    expect(gitSkill?.provenance).toBe('PERSONAL_PROJECT');

    // 7. Citation Validity & Exact Source Spans (Defect F)
    const citations = result.citationLedger?.citations || [];
    expect(citations.length).toBeGreaterThan(0);
    const ambiguousSupportCitations = citations.filter((c) => c.claimSupport === 'AMBIGUOUS');
    for (const cit of ambiguousSupportCitations) {
      expect(cit.charStart).toBeGreaterThanOrEqual(0);
      expect(cit.charEnd).toBeGreaterThan(cit.charStart);
      expect(CASE01_RESUME.slice(cit.charStart, cit.charEnd)).toContain(cit.originalQuotation.trim());
    }

    // 8. JD Requirement Completeness & AND/OR Logic (Defect H)
    const musts = result.skillResults.filter((s) => s.required === 'must');
    const nices = result.skillResults.filter((s) => s.required === 'nice');
    expect(musts.some((s) => s.skillId === 'mysql')).toBe(false); // Satisfied by PostgreSQL OR MySQL
    expect(nices.some((s) => s.skillId === 'docker')).toBe(true);
    expect(nices.some((s) => s.skillId === 'aws')).toBe(true);
    expect(nices.some((s) => s.skillId === 'ci_cd')).toBe(true);

    // 9. Seven-Dimension Numerical Reconciliation (Section 11.2)
    const sub = result.subscores;
    const expectedRawSubtotal =
      Math.round(
        (sub.mustHaveCoverage +
          sub.evidenceDepth +
          sub.impactMetrics +
          sub.projectsAndOss +
          sub.seniorityFit +
          sub.formatAndParse +
          sub.tierFit) *
          10
      ) / 10;
    expect(result.trace?.rawSubtotal).toBe(expectedRawSubtotal);
    expect(result.trace?.composite).toBe(result.score);

    // 10. Snapshot, Audit Record, Dossier, PDF & DOCX Consistency (Section 11.3)
    const snapshot = createAuthoritativeReportSnapshot(result, CASE01_RESUME, CASE01_JD, {
      resumeFileName: 'Scanned Resume',
      targetCompany: result.employerName || undefined,
      candidateName: result.candidateName || undefined,
    });
    const reopened = deserializeSnapshot(serializeSnapshot(snapshot));
    expect(reopened.identity.candidateName).toBe('AARAV MEHTA');
    expect(reopened.identity.targetCompany).toBe('Vertex Digital Systems');
    expect(reopened.scoring.score).toBe(result.score);

    const plan = await planAuditRecord(
      atsToAuditInput({
        result,
        resumeText: CASE01_RESUME,
        jdText: CASE01_JD,
        source: 'upload',
        workspaceId: null,
        resumeVersionId: null,
        resumeLabel: 'Scanned Resume',
        targetCompany: result.employerName || undefined,
        candidateName: result.candidateName || undefined,
      }),
      [],
      { now: () => '2026-11-30T00:00:00.000Z', uuid: () => 'case01-audit' }
    );
    expect(plan.status).toBe('created');
    if (plan.status !== 'created') return;

    const model = buildDossierModel({
      entry: plan.entry,
      resumeText: CASE01_RESUME,
      jdText: CASE01_JD,
      candidate: { name: 'AARAV MEHTA' },
      generatedAt: '2026-11-30T00:00:00.000Z',
    });
    expect(model.candidate.name).toBe('AARAV MEHTA');
    expect(model.target.company).toBe('Vertex Digital Systems');
    expect(model.headline.score).toBe(result.score);
    expect(model.summary[0]).toContain("AARAV MEHTA's resume");
    expect(model.summary[0]).not.toContain('The resume "Scanned Resume"');

    const md = generateMarkdownDossier(model);
    expect(md).toContain('- **Candidate**: AARAV MEHTA');
    expect(md).not.toContain('- **Candidate**: AARAV MEHTA (Scanned Resume)');
    expect(md).toContain('- **Source File**: Scanned Resume');
    expect(md).toContain('Training: 6m (excluded from professional tenure)');
    expect(md).toContain('**Skill Division**:');
    expect(md).toContain('**Contact Channels**:');
    expect(md).toContain('**Tenure Breakdown**: Professional 0m | Internship 0m | Apprenticeship 0m | Training 6m');
    expect(md).toContain('### Layer 6: Prerequisite-Ordered Learning Path');
    expect(model.atsDiagnostics?.skillDivision?.total).toBeGreaterThan(0);
    expect(model.atsDiagnostics?.tenureSummary?.trainingMonths).toBe(6);
    expect(model.atsDiagnostics?.atsLearningPath?.items.length).toBeGreaterThan(0);

    const docx = await generateDocxDossier(model);
    const pdf = await generatePdfDossier(model);
    expect(docx.size).toBeGreaterThan(0);
    expect(pdf.byteLength).toBeGreaterThan(0);
  });

  it('verifies preferred deployment recognition, practised/supervision quote validity, and 6m training duration', () => {
    const resumePractised = CASE01_RESUME.replace(
      '- Participated in supervised debugging and unit testing exercises.',
      '- Practised debugging, unit testing and API validation using Postman under mentor supervision.'
    );
    const { result } = runAtsEngine(resumePractised, CASE01_JD, 'auto');
    const snap = createAuthoritativeReportSnapshot(result, resumePractised, CASE01_JD, {
      resumeFileName: 'Scanned Resume',
      targetCompany: result.employerName || undefined,
      candidateName: result.candidateName || undefined,
    });

    // 1. Preferred Application Deployment recognized; Monitoring remains missing; no cloud/container inference
    const deployComp = snap.competencies.find((c) => c.skillId === 'application_deployment');
    const monitorComp = snap.competencies.find((c) => c.skillId === 'monitoring_observability');
    expect(deployComp).toBeDefined();
    expect(deployComp?.required).toBe('nice');
    expect(deployComp?.found).toBe(true);
    expect(monitorComp?.required).toBe('nice');
    expect(monitorComp?.found).toBe(false);
    for (const cloudId of ['aws', 'azure', 'docker', 'kubernetes', 'ci_cd']) {
      const c = snap.competencies.find((x) => x.skillId === cloudId);
      if (c) expect(c.found).toBe(false);
    }

    // 2. "Practised debugging, unit testing and API validation using Postman under mentor supervision." -> VERIFIED_EXACT + PARTIALLY_SUPPORTED
    const practisedCits = (result.citationLedger?.citations || []).filter((c) =>
      c.originalQuotation.includes('Practised debugging')
    );
    expect(practisedCits.length).toBeGreaterThan(0);
    for (const cit of practisedCits) {
      expect(cit.validationStatus).toBe('VERIFIED_EXACT');
      expect(cit.claimSupport).toBe('PARTIALLY_SUPPORTED');
      expect(cit.sourceType).toBe('UNKNOWN');
      expect(cit.environmentMaturity).not.toBe('PRODUCTION');
    }

    // 3. Training duration exposed separately (6m) without inflating professional tenure (0m)
    const tb = result.seniorityMatchResult?.tenureBreakdown;
    expect(tb?.totalProfessionalMonths).toBe(0);
    expect(tb?.internshipMonths).toBe(0);
    expect(tb?.apprenticeshipMonths).toBe(0);
    expect(tb?.trainingMonths).toBe(6);
    expect(snap.seniority.trainingMonths).toBe(6);
  });

  it('verifies metric semantics, direct SQL/PostgreSQL selection, quote/claim separation, and markdown employer cleanup', () => {
    const resumeWithExplicitSql = CASE01_RESUME.replace(
      '- Practiced SQL and relational database exercises in a sandbox training environment.',
      '- Designed basic relational database tables and performed CRUD operations using SQL.'
    ).replace(
      '- Reduced p95 API response time from 420 ms to 280 ms in controlled testing.\n- Tested with 100 concurrent requests.',
      '- Reduced p95 API response time from 420 ms to 280 ms in controlled testing under 100 concurrent requests.'
    );
    const jdWithMarkdownCompany = CASE01_JD.replace(
      'Vertex Digital Systems',
      '**Vertex Digital Systems**'
    );

    const { result } = runAtsEngine(resumeWithExplicitSql, jdWithMarkdownCompany, 'auto');

    // 1. Metric semantics: 100 concurrent requests is SCALE (never LATENCY) with 0 standalone credit
    const trace = result.impactTrace || [];
    const concurrencyMetric = trace.find((t) => t.sourceQuote.includes('100 concurrent requests'));
    expect(concurrencyMetric).toBeDefined();
    expect(concurrencyMetric?.metricCategory).toBe('SCALE');
    expect(concurrencyMetric?.metricCategories).not.toContain('LATENCY');
    expect(concurrencyMetric?.credited).toBe(false);
    expect(concurrencyMetric?.creditWeight).toBe(0);

    const latencyMetric = trace.find((t) => t.sourceQuote.includes('420 ms') && t.sourceQuote.includes('280 ms'));
    expect(latencyMetric?.metricCategory).toBe('OUTCOME');
    expect(latencyMetric?.metricCategories).toContain('LATENCY');
    expect(latencyMetric?.credited).toBe(true);

    const usersMetric = trace.find((t) => t.sourceQuote.includes('35 volunteer student users'));
    expect(usersMetric?.metricCategory).toBe('SCALE');

    // 2. Direct SQL and PostgreSQL evidence selection (not database indexing)
    const snap = createAuthoritativeReportSnapshot(result, resumeWithExplicitSql, jdWithMarkdownCompany, {
      resumeFileName: 'Scanned Resume',
      targetCompany: result.employerName || undefined,
      candidateName: result.candidateName || undefined,
    });
    const pgInv = snap.competencies.find((s) => /postgresql/i.test(s.canonical));
    expect(pgInv).toBeDefined();
    expect(pgInv?.evidenceQuotes?.[0]).toContain('PostgreSQL');
    expect(pgInv?.evidenceQuotes?.[0]).not.toContain('database indexing');
    const sqlInv = snap.competencies.find((s) => /\bsql\b/i.test(s.canonical) && !/postgresql|sqlite/i.test(s.canonical));
    if (sqlInv) {
      expect(sqlInv.evidenceQuotes?.[0]).toContain('CRUD operations using SQL');
      expect(sqlInv.evidenceQuotes?.[0]).not.toContain('database indexing');
    }

    // 3. Quote validity independent of claim strength for training sentences
    const trainingCitations = (result.citationLedger?.citations || []).filter((c) =>
      /Learned Java|guided ticket-management|supervised debugging/i.test(c.originalQuotation)
    );
    expect(trainingCitations.length).toBeGreaterThan(0);
    for (const cit of trainingCitations) {
      expect(cit.validationStatus).toBe('VERIFIED_EXACT');
      if (/Learned Java|supervised debugging/i.test(cit.originalQuotation)) {
        expect(cit.claimSupport).toBe('PARTIALLY_SUPPORTED');
      }
    }

    // 4. Employer markdown cleanup
    expect(result.employerName).toBe('Vertex Digital Systems');
    expect(result.employerName).not.toContain('**');

    // 5. Complete JD requirement classification and logical groups in authoritative snapshot
    const allReqs = snap.competencies;
    expect(allReqs.some((r) => /\bjava\b/i.test(r.canonical) && r.required === 'must')).toBe(true);
    expect(allReqs.some((r) => /spring/i.test(r.canonical) && r.required === 'must')).toBe(true);
    expect(allReqs.some((r) => /postgres/i.test(r.canonical) && r.required === 'must' && r.found)).toBe(true);
    expect(allReqs.some((r) => /\bmysql\b/i.test(r.canonical) && !r.found)).toBe(false);
    expect(allReqs.some((r) => /docker/i.test(r.canonical) && r.required === 'nice')).toBe(true);
    expect(allReqs.some((r) => /aws/i.test(r.canonical) && r.required === 'nice')).toBe(true);
    expect(allReqs.some((r) => /git/i.test(r.canonical))).toBe(true);
    expect(allReqs.some((r) => /test|debug/i.test(r.canonical))).toBe(true);
    expect(allReqs.some((r) => /ci\/cd/i.test(r.canonical))).toBe(true);
    expect(allReqs.some((r) => /oop/i.test(r.canonical) || /data structures/i.test(r.canonical))).toBe(true);
    expect(allReqs.some((r) => /http|rest/i.test(r.canonical))).toBe(true);
    expect(allReqs.some((r) => /deploy|monitor/i.test(r.canonical))).toBe(true);
  });

  it('generalizes 2-line project headers and company extraction without Aarav/Vertex hardcoding', () => {
    const sections = splitResumeSections(`
Projects
InventorySync — Personal Backend Project
May 2025 – August 2025
- Built REST APIs with Go and PostgreSQL.

StudyPlanner — Academic Project
January 2025 – April 2025
- Built Python CLI tool for coursework.
`);
    const projSec = sections.filter((s) => s.type === 'projects');
    const projects = parseProjectSection(projSec);
    expect(projects.length).toBe(2);
    expect(projects[0].projectOrigin).toBe('PERSONAL_PROJECT');
    expect(projects[1].projectOrigin).toBe('ACADEMIC_PROJECT');

    const companyRes = extractEmployerFromJd(
      'Backend Engineer — Acme Cloud Labs\nJoin its platform team at Acme Cloud Labs.'
    );
    expect(companyRes.companyName).toBe('Acme Cloud Labs');
  });
});
