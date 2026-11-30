import { describe, it, expect } from 'vitest';
import {  runAtsEngine as _runAtsEngineBase  } from '../../src/features/ats/engine';
const runAtsEngine = (r: string, j: string, o?: any) => _runAtsEngineBase(r, j, { scoringEngine: 'legacy_v4', ...o });
import { computeAtsScore } from '../../src/features/ats/engine/legacy/scorerV4';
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
import { analyzeCanonical, canonicalToAtsResult } from '../../src/lib/ats/canonicalAnalysis';

const JD_TEXT = `
  Backend Engineer (Java)
  Requirements:
  - Java and Spring Boot
  - PostgreSQL and SQL
  - Docker and REST APIs
`;

const BASE_RESUME_WITH_CONTACT = `
  Aarav Mehta
  aarav.mehta@example.com | +91 98765 43210

  SUMMARY
  Backend Engineer building deterministic Java and Spring Boot microservices with PostgreSQL, SQL, and Docker.

  EXPERIENCE
  Software Engineer | FinCore Systems | Jan 2022 - Dec 2024
  - Engineered Java and Spring Boot REST APIs backed by PostgreSQL reducing p95 latency from 240ms to 120ms across 12,000 requests/min
  - Containerized backend services with Docker and automated SQL query tuning cutting database CPU usage by 35%
  - Implemented fault-tolerant payment webhooks in Java processing 50,000 daily transactions with 99.95% uptime

  PROJECTS
  OrderStream Engine
  - Built event-driven Java and Spring Boot order processor using PostgreSQL and Docker handling 2,500 orders/hour

  EDUCATION
  B.Tech in Computer Science, NIT Surat (2018 - 2022)

  SKILLS
  Java, Spring Boot, PostgreSQL, SQL, Docker, REST APIs
`;

const BASE_RESUME_NO_CONTACT = BASE_RESUME_WITH_CONTACT.replace(
  'aarav.mehta@example.com | +91 98765 43210',
  'Bangalore, India'
);

describe('Priority 3: Unified ATS Scoring Engine & Effective Penalty Application', () => {
  it('1 & 2. Production runAtsEngine uses single-authority computeAtsScore and leaves legacy canonicalResult undefined', () => {
    const { result } = runAtsEngine(BASE_RESUME_WITH_CONTACT, JD_TEXT, 'auto');
    expect(result.canonicalResult).toBeUndefined();
    expect(result.specVersion).toBe('4.0.0-ats7d');
    expect(result.trace?.specVersion).toBe('4.0.0-ats7d');

    // Legacy compatibility adapter still agrees with its own CanonicalAnalysis input when called directly
    const legacy = analyzeCanonical(BASE_RESUME_WITH_CONTACT, JD_TEXT);
    const adapted = canonicalToAtsResult(legacy);
    expect(adapted.score).toBe(legacy.scores.finalScore);
  });

  it('3. Pillar scores, rawSubtotal, totalDeductions, preClampScore, and final score are derived consistently', () => {
    const { result } = runAtsEngine(BASE_RESUME_WITH_CONTACT, JD_TEXT, 'auto');
    const sub = result.subscores;
    const pillarSum =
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

    expect(result.trace?.rawSubtotal).toBe(pillarSum);
    const expectedPreClamp =
      Math.round(
        ((result.trace?.rawSubtotal ?? 0) +
          (result.trace?.totalBonuses ?? 0) -
          (result.trace?.totalDeductions ?? 0)) *
          10
      ) / 10;
    expect(result.trace?.preClampScore).toBe(expectedPreClamp);
    expect(result.score).toBe(Math.max(0, Math.min(100, Math.round(expectedPreClamp))));
    expect(result.trace?.composite).toBe(result.score);
    expect(result.trace?.compositeDisplay).toBe(result.score);
  });

  it('4 & 5. Applicable penalty (missing contact info: -5 pts) materially reduces final numerical score while non-applicable penalties do not', () => {
    const clean = runAtsEngine(BASE_RESUME_WITH_CONTACT, JD_TEXT, 'auto').result;
    const noContact = runAtsEngine(BASE_RESUME_NO_CONTACT, JD_TEXT, 'auto').result;

    // Clean resume has no contact penalty
    expect(clean.penalties.some((p) => p.id === 'no_contact_info')).toBe(false);

    // Missing contact resume triggers -5 penalty and drops score by exactly 5 points (same rawSubtotal)
    const contactPenalty = noContact.penalties.find((p) => p.id === 'no_contact_info');
    expect(contactPenalty).toBeDefined();
    expect(contactPenalty?.points).toBe(-5);
    expect(noContact.trace?.rawSubtotal).toBe(clean.trace?.rawSubtotal);
    expect(noContact.trace?.totalDeductions).toBe((clean.trace?.totalDeductions ?? 0) + 5);
    expect(noContact.score).toBe(clean.score - 5);
  });

  it('6. Multiple applicable penalties are applied once each without double-counting', () => {
    const briefNoContactNoEdu = `
      Aarav Mehta
      SUMMARY
      Backend Engineer experienced in Java, Spring Boot, PostgreSQL, SQL, and Docker.
      EXPERIENCE
      Software Engineer | FinCore | Jan 2023 - Dec 2024
      - Built Java and Spring Boot REST APIs with PostgreSQL and Docker reducing latency by 25%
      - Automated SQL query optimization for backend microservices
      SKILLS
      Java, Spring Boot, PostgreSQL, SQL, Docker
    `;
    const run = runAtsEngine(briefNoContactNoEdu, JD_TEXT, 'auto');
    expect(run.success).toBe(true);
    const res = run.result!;

    const ids = res.penalties.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toContain('no_contact_info');
    expect(ids).toContain('word_count_outlier');
    expect(ids).toContain('missing_education');

    const expectedDeductions =
      Math.round(res.penalties.reduce((sum, p) => sum + Math.abs(p.points), 0) * 10) / 10;
    expect(res.trace?.totalDeductions).toBe(expectedDeductions);
    expect(res.score).toBe(
      Math.max(0, Math.min(100, Math.round((res.trace?.rawSubtotal ?? 0) - expectedDeductions)))
    );
  });

  it('7. Score normalization remains clamped within [0, 100]', () => {
    const zeroResume = computeAtsScore({
      wordCount: 10,
      skillResults: [
        {
          skillId: 'java',
          canonical: 'Java',
          category: 'language',
          required: 'must',
          weight: 1,
          found: false,
          evidence: [],
          proficiency: 0,
          status: 'missing',
        },
      ],
      experience: [],
      projects: [],
      contactInfo: { name: null, email: null, phone: null },
      sections: [],
      candidateYears: 0,
      requiredYears: 5,
      targetTier: 'top_product',
    });
    expect(zeroResume.score).toBeGreaterThanOrEqual(0);
    expect(zeroResume.score).toBeLessThanOrEqual(100);

    const maxBonusResume = computeAtsScore({
      wordCount: 500,
      skillResults: [
        {
          skillId: 'java',
          canonical: 'Java',
          category: 'language',
          required: 'must',
          weight: 1,
          found: true,
          evidence: [{ quote: 'Built Java services', section: 'Experience', charStart: 0, charEnd: 19, hasMetric: true }],
          proficiency: 3,
          status: 'verified',
          evidenceScore: 1,
        },
      ],
      experience: [
        {
          id: 'e1',
          company: 'FinCore',
          title: 'Senior Software Engineer',
          dateRangeStr: 'Jan 2020 - Dec 2024',
          isCurrent: false,
          employmentType: 'FULL_TIME',
          bullets: [
            {
              rawText: 'Engineered Java APIs reducing latency from 200ms to 80ms across 10,000 RPS',
              wordCount: 13,
              hasStrongVerb: true,
              hasWeakPhrase: false,
              hasMetric: true,
              hasTechMention: true,
              score: 95,
              issues: [],
            },
          ],
          charStart: 0,
          charEnd: 100,
        },
      ],
      projects: [],
      contactInfo: { name: 'Aarav', email: 'a@b.com', phone: '+91 98765 43210' },
      sections: [
        { type: 'experience', title: 'EXPERIENCE', content: 'x', charStart: 0, charEnd: 1 },
        { type: 'education', title: 'EDUCATION', content: 'B.Tech CS', charStart: 2, charEnd: 11 },
        { type: 'skills', title: 'SKILLS', content: 'Java', charStart: 12, charEnd: 16 },
      ],
      candidateYears: 5,
      requiredYears: 3,
      targetTier: 'top_product',
      bonuses: [{ id: 'extra', label: 'Extra', points: 50, reason: 'Clamp test' }],
    });
    expect(maxBonusResume.score).toBe(100);
    expect(maxBonusResume.wasClamped).toBe(true);
  });

  it('8. Repeated identical evaluations produce identical numerical scores and breakdowns', () => {
    const run1 = runAtsEngine(BASE_RESUME_NO_CONTACT, JD_TEXT, 'auto').result;
    const run2 = runAtsEngine(BASE_RESUME_NO_CONTACT, JD_TEXT, 'auto').result;

    expect(run1.score).toBe(run2.score);
    expect(run1.subscores).toEqual(run2.subscores);
    expect(run1.penalties).toEqual(run2.penalties);
    expect(run1.trace?.rawSubtotal).toBe(run2.trace?.rawSubtotal);
    expect(run1.trace?.totalDeductions).toBe(run2.trace?.totalDeductions);
  });

  it('9, 10 & 11. Displayed report, saved/reopened historical snapshot, and PDF/DOCX/JSON exports share the exact authoritative score', async () => {
    const { result } = runAtsEngine(BASE_RESUME_NO_CONTACT, JD_TEXT, 'auto');

    // Displayed report projections
    expect(result.trace?.composite).toBe(result.score);
    expect(result.trace?.compositeDisplay).toBe(result.score);
    expect(result.quickRoast?.finalScore).toBe(result.score);
    expect(result.reportState?.scoreLedger.roundedScore).toBe(result.score);

    // Saved & reopened snapshot
    const snapshot = createAuthoritativeReportSnapshot(result, BASE_RESUME_NO_CONTACT, JD_TEXT, {
      resumeFileName: 'aarav.pdf',
      candidateName: result.candidateName || undefined,
    });
    const reopened = deserializeSnapshot(serializeSnapshot(snapshot));
    expect(reopened.scoring.score).toBe(result.score);
    expect(reopened.scoring.totalDeductions).toBe(result.trace?.totalDeductions);

    // Saved audit entry & PDF/DOCX/JSON dossier exports
    const plan = await planAuditRecord(
      atsToAuditInput({
        result,
        resumeText: BASE_RESUME_NO_CONTACT,
        jdText: JD_TEXT,
        source: 'upload',
        workspaceId: null,
        resumeVersionId: null,
        resumeLabel: 'aarav.pdf',
        candidateName: result.candidateName || undefined,
      }),
      [],
      { now: () => '2026-11-30T00:00:00.000Z', uuid: () => 'audit-p3-1' }
    );
    expect(plan.status).toBe('created');
    if (plan.status !== 'created') return;
    expect(plan.entry.overallScore).toBe(result.score);

    const model = buildDossierModel({
      entry: plan.entry,
      resumeText: BASE_RESUME_NO_CONTACT,
      jdText: JD_TEXT,
      candidate: { name: 'Aarav Mehta' },
      generatedAt: '2026-11-30T00:00:00.000Z',
    });
    expect(model.headline.score).toBe(result.score);
    expect(JSON.parse(JSON.stringify(model)).headline.score).toBe(result.score);

    const docx = await generateDocxDossier(model);
    const pdf = await generatePdfDossier(model);
    expect(docx.size).toBeGreaterThan(0);
    expect(pdf.byteLength).toBeGreaterThan(0);
  });
});
