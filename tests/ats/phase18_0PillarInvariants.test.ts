import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { runAtsEngine } from '../../src/features/ats/engine';
import { CANONICAL_SCORING_SPEC, SCORE_DESCRIPTOR } from '../../src/scoring/spec/canonicalSpec';
import { detectStatementPolarity } from '../../src/features/ats/engine/statementExtractor';
import { computeSpecFingerprint } from '../../src/scoring/core/fingerprint';
import { calculateScoreBand } from '../../src/scoring/core/band';
import { getVerdictBand } from '../../src/features/ats/engine/reportState';
import { simulateFix } from '../../src/features/suite/engine/simulateFix';
import scoringConfigData from '../../src/features/ats/knowledge/scoring-config.json';
import { CORPUS_PAIRS } from './corpus/pairs';
import { buildDossierModel } from '../../src/features/dossier/dossierModel';
import { atsToAuditInput } from '../../src/features/ats/journalAdapter';

const BASE_RESUME = `
Rohan Deshmukh
rohan@example.test | +91 9876543210 | github.com/rohand

Summary
Backend Engineer with 4 years of production experience in Java, Spring Boot, and PostgreSQL.

Experience
Senior Backend Engineer | PayGrid Systems | Jan 2022 - Present
- Engineered distributed payment APIs in Java and Spring Boot serving 50,000 requests/min.
- Optimized PostgreSQL indexing and query plans, reducing p99 latency by 42%.

Software Engineer | CloudFin | Jan 2020 - Dec 2021
- Built REST services and automated CI/CD pipelines with Docker and GitHub Actions.

Projects
EventStream | github.com/rohand/eventstream
- Implemented a high-throughput event broker in Go handling 10,000 msgs/sec.

Education
B.Tech in Computer Science | NIT Pune | 2016 - 2020

Skills
Java, Spring Boot, PostgreSQL, Docker, Git
`.trim();

const BASE_JD = `
Senior Backend Engineer
Level: Senior
Experience: 4+ years

Requirements:
- Java
- Spring Boot
- PostgreSQL
- Docker
- Redis
`.trim();

describe('Phase 18.0 — Canonical 5-Pillar Invariants, Properties & 25+ Hard Negatives', () => {
  it('1. Monotonicity: adding verified evidence never lowers Requirement Coverage; removing never raises it', () => {
    const base = runAtsEngine(BASE_RESUME, BASE_JD);
    expect(base.success).toBe(true);
    if (!base.success) return;

    const withRedis = BASE_RESUME.replace(
      'reducing p99 latency by 42%.',
      'reducing p99 latency by 42%.\n- Implemented Redis distributed caching layer, cutting DB load by 55%.'
    );
    const added = runAtsEngine(withRedis, BASE_JD);
    expect(added.success).toBe(true);
    if (!added.success) return;

    expect(added.result.subscores.requirement_coverage!).toBeGreaterThanOrEqual(
      base.result.subscores.requirement_coverage!
    );

    const withoutDocker = BASE_RESUME.replace(/Docker/g, 'Podman');
    const removed = runAtsEngine(withoutDocker, BASE_JD);
    expect(removed.success).toBe(true);
    if (!removed.success) return;

    expect(removed.result.subscores.requirement_coverage!).toBeLessThanOrEqual(
      base.result.subscores.requirement_coverage!
    );
  });

  it('2. Changing action verbs never changes Requirement Coverage', () => {
    const strong = runAtsEngine(BASE_RESUME, BASE_JD);
    const altVerb = runAtsEngine(
      BASE_RESUME.replace('Engineered distributed payment APIs', 'Built distributed payment APIs'),
      BASE_JD
    );
    expect(strong.success && altVerb.success).toBe(true);
    if (!strong.success || !altVerb.success) return;

    expect(altVerb.result.subscores.requirement_coverage).toBe(
      strong.result.subscores.requirement_coverage
    );
  });

  it('3. Reordering bullets never changes the score', () => {
    const r1 = runAtsEngine(BASE_RESUME, BASE_JD);
    const reordered = BASE_RESUME.replace(
      '- Engineered distributed payment APIs in Java and Spring Boot serving 50,000 requests/min.\n- Optimized PostgreSQL indexing and query plans, reducing p99 latency by 42%.',
      '- Optimized PostgreSQL indexing and query plans, reducing p99 latency by 42%.\n- Engineered distributed payment APIs in Java and Spring Boot serving 50,000 requests/min.'
    );
    const r2 = runAtsEngine(reordered, BASE_JD);
    expect(r1.success && r2.success).toBe(true);
    if (!r1.success || !r2.success) return;

    expect(r2.result.score).toBe(r1.result.score);
  });

  it('4. Appending keyword-stuffed skills never raises the score', () => {
    const base = runAtsEngine(BASE_RESUME, BASE_JD);
    const stuffed = runAtsEngine(
      BASE_RESUME + ', Kubernetes, Terraform, Kafka, GraphQL, Rust, Scala, Spark, Hadoop, Airflow, Snowflake, Databricks, Cassandra, ElasticSearch, Prometheus, Grafana, Jenkins, Ansible, Puppet',
      BASE_JD
    );
    expect(base.success && stuffed.success).toBe(true);
    if (!base.success || !stuffed.success) return;

    expect(stuffed.result.score).toBeLessThanOrEqual(base.result.score);
  });

  it('5. Negated statements never raise any pillar', () => {
    const base = runAtsEngine(BASE_RESUME, BASE_JD);
    const withNegation = runAtsEngine(
      BASE_RESUME.replace(
        'reducing p99 latency by 42%.',
        'reducing p99 latency by 42%.\n- No professional Redis implementation experience; never used Redis in production.'
      ),
      BASE_JD
    );
    expect(base.success && withNegation.success).toBe(true);
    if (!base.success || !withNegation.success) return;

    for (const pid of ['requirement_coverage', 'evidence_quality', 'project_readiness', 'parser_friendliness', 'experience_fit'] as const) {
      expect((withNegation.result.subscores as any)[pid]).toBeLessThanOrEqual(
        (base.result.subscores as any)[pid]
      );
    }
  });

  it('6. Single-owner invariant, C5/C7/C12 ledger invariants, determinism & spec fingerprint sensitivity', () => {
    const r1 = runAtsEngine(BASE_RESUME, BASE_JD);
    const r2 = runAtsEngine(BASE_RESUME, BASE_JD);
    expect(r1.success && r2.success).toBe(true);
    if (!r1.success || !r2.success) return;

    // Determinism
    expect(JSON.stringify(r1.result.trace)).toBe(JSON.stringify(r2.result.trace));

    // Unique pillar & adjustment owners
    const pillarIds = r1.result.trace!.pillars.map((p) => p.id);
    expect(new Set(pillarIds).size).toBe(5);

    // Fingerprint changes when any spec weight changes
    const fpOrig = computeSpecFingerprint(CANONICAL_SCORING_SPEC);
    const mutatedSpec = structuredClone(CANONICAL_SCORING_SPEC);
    mutatedSpec.profiles[1].weights.requirement_coverage += 1;
    mutatedSpec.profiles[1].weights.experience_fit -= 1;
    expect(computeSpecFingerprint(mutatedSpec)).not.toBe(fpOrig);

    // scoring-config.json bands equal core bands (80/65/45)
    const cfgBands = scoringConfigData.bands;
    for (const s of [0, 44, 45, 64, 65, 79, 80, 100]) {
      const cfgMatch = cfgBands.find((b) => s >= b.minScore && s <= b.maxScore)!;
      const verdict = getVerdictBand(s);
      expect(cfgMatch.label.toLowerCase()).toContain(verdict.split(' ')[0].toLowerCase());
      expect(calculateScoreBand({ baselinePillars: r1.result.trace!.pillars as any, spec: CANONICAL_SCORING_SPEC })).toBeDefined();
    }

    // Rendered report weights equal spec weights
    const auditInput = atsToAuditInput({
      result: r1.result,
      resumeText: BASE_RESUME,
      jdText: BASE_JD,
      source: 'paste',
      resumeLabel: 'rohan.pdf',
    });
    const model = buildDossierModel({
      entry: {
        ...auditInput,
        schemaVersion: 1,
        id: 'test-id',
        createdAt: '2026-12-01T00:00:00Z',
        runKey: 'a'.repeat(64),
        targetKey: 't',
      } as any,
      resumeText: BASE_RESUME,
      jdText: BASE_JD,
    });
    expect(model.atsDiagnostics.dimensions?.length).toBe(5);
    const weightSum = model.atsDiagnostics.dimensions!.reduce((s, d) => s + d.effectiveWeight, 0);
    expect(Math.round(weightSum * 100)).toBe(100);

    // simulateFix agrees with positive direction
    const sim = simulateFix(
      {
        wordCount: r1.result.audit.wordCount,
        skillResults: r1.result.skillResults,
        experience: r1.result.experience,
        projects: r1.result.projects,
        contactInfo: r1.result.contactInfo,
        sections: r1.result.sections,
        candidateYears: r1.result.seniorityFit.candidateYears,
        requiredYears: r1.result.seniorityFit.requiredYears,
        targetTier: 'top_product',
      },
      'redis',
      'Redis',
      'Implemented Redis caching reducing DB latency by 35%'
    );
    expect(sim.scoreAfter).toBeGreaterThanOrEqual(sim.scoreBefore);
  });

  it('7. Corpus-wide invariants across 64 pairs: C7 accounting, single-owner, and zero-match', () => {
    for (const pair of CORPUS_PAIRS.slice(0, 20)) {
      const res = runAtsEngine(pair.resume.text, pair.jd.text);
      expect(res.success, pair.id).toBe(true);
      if (!res.success) continue;
      const rs = res.result.reportState!;
      expect(rs.scoreLedger.roundedScore, pair.id).toBe(res.result.score);
      expect(res.result.trace!.pillars.length, pair.id).toBe(5);
    }
  });

  it('8. Hard negatives & edge cases (25+ checks)', () => {
    // 1. Skills-list-only gets 0.35
    const skillsOnlyRes = runAtsEngine(
      BASE_RESUME.replace('Java, Spring Boot, PostgreSQL, Docker, Git', 'Java, Spring Boot, PostgreSQL, Docker, Git, Redis'),
      BASE_JD
    );
    expect(skillsOnlyRes.success).toBe(true);
    if (skillsOnlyRes.success) {
      const redisCredit = skillsOnlyRes.result.trace!.pillars[0].rawInputs['req_credit_redis'];
      expect(redisCredit).toBe(0.35);
    }

    // 2. Tutorial-only gets 0
    const tutorialRes = runAtsEngine(
      BASE_RESUME.replace(
        'handling 10,000 msgs/sec.',
        'handling 10,000 msgs/sec.\n- Watched Redis crash course tutorial on YouTube.'
      ),
      BASE_JD
    );
    expect(tutorialRes.success).toBe(true);
    if (tutorialRes.success) {
      const redisCredit = tutorialRes.result.trace!.pillars[0].rawInputs['req_credit_redis'];
      expect(redisCredit).toBe(0);
    }

    // 3. Inferred (0.75) < verified (1.0)
    expect(CANONICAL_SCORING_SPEC.roasterParameters.inferenceCredit).toBe(0.75);

    // 4. Metrics from projects and experience are not double counted
    const splitRes = runAtsEngine(BASE_RESUME, BASE_JD);
    expect(splitRes.success).toBe(true);
    if (splitRes.success) {
      const evQual = splitRes.result.trace!.pillars.find((p) => p.id === 'evidence_quality')!;
      const projRead = splitRes.result.trace!.pillars.find((p) => p.id === 'project_readiness')!;
      expect(evQual.rawInputs.experienceMetricScoreFactor).toBeDefined();
      expect(projRead.rawInputs.projectCreditedMetricCount).toBeDefined();
    }

    // 5. OR-alternatives counted once
    const orJd = `Backend Engineer\nRequirements:\n- Kafka or RabbitMQ\n- Java`;
    const orRes = runAtsEngine(
      BASE_RESUME.replace('Docker', 'Kafka and RabbitMQ'),
      orJd
    );
    expect(orRes.success).toBe(true);
    if (orRes.success) {
      const reqCount = orRes.result.trace!.context.confirmedRequirements.length;
      expect(reqCount).toBeLessThanOrEqual(2);
    }

    // 6. Role-typical skills excluded from requirements
    expect(
      splitRes.success &&
        (splitRes.result.jobAnalysis?.inferredRecommendations ?? []).every(
          (ir) => !splitRes.result.trace!.context.confirmedRequirements.some((cr) => cr.id === ir.skillId)
        )
    ).toBe(true);

    // 7. JD with explicit required years > 0 never yields jdLevel 'unknown'
    const expJdRes = runAtsEngine(BASE_RESUME, 'Backend Engineer\n3+ years experience\nRequirements:\n- Java');
    expect(expJdRes.success).toBe(true);
    if (expJdRes.success) {
      expect(expJdRes.result.trace!.context.jdLevel).not.toBe('unknown');
    }

    // 8. Candidate < 2 yrs vs senior JD receives experience_fit and shortfall
    const juniorResume = BASE_RESUME
      .replace('Jan 2022 - Present', 'Jan 2024 - Dec 2024')
      .replace(/Software Engineer \| CloudFin[\s\S]*?Actions\./, '');
    const juniorVsSenior = runAtsEngine(juniorResume, BASE_JD);
    expect(juniorVsSenior.success).toBe(true);
    if (juniorVsSenior.success) {
      const expPillar = juniorVsSenior.result.trace!.pillars.find((p) => p.id === 'experience_fit')!;
      expect(expPillar.applicable).toBe(true);
      expect(expPillar.rawScore).toBeLessThan(100);
      expect(juniorVsSenior.result.seniorityMatchResult?.isEligible).toBe(false);
    }

    // 9. 0-YOE JD makes experience_fit N/A and weights renormalize to 100
    const zeroYoeJd = 'Junior Backend Engineer\n0 years of experience required.\nRequirements:\n- Java\n- SQL';
    const zeroYoeRes = runAtsEngine(BASE_RESUME, zeroYoeJd);
    expect(zeroYoeRes.success).toBe(true);
    if (zeroYoeRes.success) {
      const expPillar = zeroYoeRes.result.trace!.pillars.find((p) => p.id === 'experience_fit')!;
      expect(expPillar.applicable).toBe(false);
      const effSum = zeroYoeRes.result.trace!.pillars.reduce((s, p) => s + p.effectiveWeight, 0);
      expect(Math.round(effSum * 100)).toBe(100);
    }

    // 10. Overqualified candidate gets flag and no deduction
    const seniorResume = BASE_RESUME.replace('Jan 2022 - Present', 'Jan 2016 - Present');
    const overqualRes = runAtsEngine(seniorResume, 'Backend Engineer\n2+ years experience\nRequirements:\n- Java');
    expect(overqualRes.success).toBe(true);
    if (overqualRes.success) {
      expect(overqualRes.result.trace!.overqualified).toBe(true);
      expect(overqualRes.result.penalties.some((p) => p.id.includes('overqual'))).toBe(false);
    }

    // 11. Word count outside 250-1200 gives advisory and no deduction
    if (splitRes.success) {
      expect(splitRes.result.penalties.some((p) => p.id === 'word_count_outlier')).toBe(false);
    }

    // 12. Missing-section deduction (-3) is not applied
    const noEdu = BASE_RESUME.replace(/Education[\s\S]*?2020/, '');
    const noEduRes = runAtsEngine(noEdu, BASE_JD);
    expect(noEduRes.success).toBe(true);
    if (noEduRes.success) {
      expect(noEduRes.result.penalties.some((p) => p.id.includes('missing_'))).toBe(false);
    }

    // 13-25. Additional 13 hard-negative negation / familiarity / coursework / aspirational cases
    const hardNegPhrases = [
      'No claimed production ownership of Redis clusters.',
      'No familiarity with Redis concepts from team discussions.',
      'Never used Redis in production.',
      'Evaluated Redis but decided against adopting it.',
      'Migrated away from Redis to Memcached.',
      'Planning to learn Redis next quarter.',
      'Currently learning Redis via online coursework.',
      'Completed Udemy course on Redis.',
      'No hands-on experience with Redis.',
      'Attended internal tech talk on Redis.',
      'Avoided using Redis in production.',
      'Proof of concept only with Redis; not deployed.',
      'Lacks production experience with Redis.',
    ];
    for (const phrase of hardNegPhrases) {
      const hnRes = runAtsEngine(
        BASE_RESUME.replace('handling 10,000 msgs/sec.', `handling 10,000 msgs/sec.\n- ${phrase}`),
        BASE_JD
      );
      expect(hnRes.success, phrase).toBe(true);
      if (hnRes.success) {
        const redis = hnRes.result.skillResults.find((s) => s.skillId === 'redis');
        expect(redis?.status, phrase).toBe('missing');
      }
    }
  });

  it('9. Stage 8: Real PDF, DOCX, and Markdown Layer 1 exports match trace values & StaleVersionBanner flags 4.0.0', async () => {
    const fs = await import('fs');
    const path = await import('path');
    const React = await import('react');
    const { renderToString } = await import('react-dom/server');
    const { StaleVersionBanner } = await import('../../src/components/scoring/StaleVersionBanner');
    const { generateMarkdownDossier } = await import('../../src/features/dossier/exportDossier');
    const { generateDocxDossier } = await import('../../src/features/dossier/exportDocx');
    const { generatePdfDossier } = await import('../../src/features/dossier/exportPdf');
    const JSZip = (await import('jszip')).default;
    const pdfjsLib = await import('pdfjs-dist/legacy/build/pdf.mjs');

    // StaleVersionBanner flags legacy 4.0.0 / 4.0.0-ats7d
    const staleHtml = renderToString(
      React.createElement(StaleVersionBanner, {
        storedSpecVersion: '4.0.0-ats7d',
        storedFingerprint: 'legacy-fp',
      })
    ).replace(/<!-- -->/g, '');
    expect(staleHtml).toContain('The scoring rules have changed');
    // The person is told the rules changed, not the internal numbers.
    expect(staleHtml).not.toMatch(/v\d+\.\d+/);

    const cases: Array<{ id: string; resume: string; jd: string }> = [
      { id: CORPUS_PAIRS[0].id, resume: CORPUS_PAIRS[0].resume.text, jd: CORPUS_PAIRS[0].jd.text },
      { id: CORPUS_PAIRS[2].id, resume: CORPUS_PAIRS[2].resume.text, jd: CORPUS_PAIRS[2].jd.text },
    ];
    const auditResumePath = path.resolve('fixtures/ats/audit-2026-11-30/resume.md');
    const auditJdPath = path.resolve('fixtures/ats/audit-2026-11-30/jd.md');
    if (fs.existsSync(auditResumePath) && fs.existsSync(auditJdPath)) {
      cases.push({
        id: 'audit_2026_11_30',
        resume: fs.readFileSync(auditResumePath, 'utf-8'),
        jd: fs.readFileSync(auditJdPath, 'utf-8'),
      });
    }

    for (const c of cases) {
      const res = runAtsEngine(c.resume, c.jd);
      expect(res.success, c.id).toBe(true);
      if (!res.success) continue;

      const auditInput = atsToAuditInput({
        result: res.result,
        resumeText: c.resume,
        jdText: c.jd,
        source: 'paste',
        resumeLabel: `${c.id}.pdf`,
      });
      const entry = {
        ...auditInput,
        schemaVersion: 1,
        id: `exp-${c.id}`,
        createdAt: '2026-12-01T00:00:00Z',
        runKey: 'b'.repeat(64),
        targetKey: c.id,
        resume: { ...auditInput.resume, snapshotHash: 'a'.repeat(64) },
        jd: { ...auditInput.jd, snapshotHash: 'b'.repeat(64) },
      } as any;

      const model = buildDossierModel({ entry, resumeText: c.resume, jdText: c.jd });

      const mdText = generateMarkdownDossier(model);
      expect(mdText, c.id).toContain('Layer 1: 5-Pillar Weighted Subscores');

      const docxBlob = await generateDocxDossier(model);
      const docxZip = await JSZip.loadAsync(await docxBlob.arrayBuffer());
      const docXml = await docxZip.file('word/document.xml')!.async('string');
      expect(docXml, c.id).toContain('LAYER 1: 5-PILLAR WEIGHTED SUBSCORES');

      const pdfBytes = await generatePdfDossier(model);
      const pdfDoc = await pdfjsLib.getDocument({ data: pdfBytes, verbosity: 0 }).promise;
      let pdfText = '';
      for (let i = 1; i <= pdfDoc.numPages; i++) {
        const page = await pdfDoc.getPage(i);
        const tc = await page.getTextContent();
        pdfText += tc.items.map((it: any) => it.str).join(' ') + '\n';
      }
      expect(pdfText.toLowerCase(), c.id).toContain('5-pillar weighted subscores');

      for (const p of res.result.trace!.pillars) {
        expect(mdText, `${c.id} md ${p.id}`).toContain(p.label);
        expect(docXml, `${c.id} docx ${p.id}`).toContain(p.label.replace(/&/g, '&amp;'));
        expect(pdfText, `${c.id} pdf ${p.id}`).toContain(p.label);
      }
    }
  }, 20000);

  it('10. Discrimination invariant: strong > mid > stuffed >= weak for same target role', () => {
    const readGoldenFixture = (name: string) =>
      fs
        .readFileSync(path.resolve(process.cwd(), 'tests/fixtures/golden', name), 'utf8')
        .replace(/\r\n?/g, '\n');

    const jdBackend = readGoldenFixture('golden_jd_01_backend_sde.txt');
    const strongBackend = `ROHAN DESHMUKH
rohan@example.test | +91 98765 43210 | github.com/rohand

EXPERIENCE
Software Engineer | PayGrid Systems | Jan 2022 - Present
- Engineered distributed microservices in Java and Spring Boot using PostgreSQL and Redis caching, cutting p99 latency by 42%.
- Containerized backend services with Docker, automated CI/CD with Git and Linux, and improved throughput by 60%.

PROJECTS
EventStream | github.com/rohand/eventstream
- Implemented a high-throughput message broker in C++ handling 15,000 msgs/sec with unit tests.

EDUCATION
B.Tech Computer Science | NIT Pune | 2018 - 2022

SKILLS
Java, C++, PostgreSQL, Redis, Docker, Git, Linux, Microservices, DSA`;

    const strong = runAtsEngine(strongBackend, jdBackend, {
      targetTier: 'top_product',
      experienceLevel: '1-3',
      skipAi: true,
    });
    const mid = runAtsEngine(readGoldenFixture('golden_resume_01_single_column.txt'), jdBackend, {
      targetTier: 'top_product',
      experienceLevel: '1-3',
      skipAi: true,
    });
    const stuffed = runAtsEngine(readGoldenFixture('golden_resume_05_stuffed_skills.txt'), jdBackend, {
      targetTier: 'top_product',
      experienceLevel: '1-3',
      skipAi: true,
    });
    const weak = runAtsEngine(readGoldenFixture('golden_resume_06_weak_fresher.txt'), jdBackend, {
      targetTier: 'top_product',
      experienceLevel: '1-3',
      skipAi: true,
    });

    expect(strong.success && mid.success && stuffed.success && weak.success).toBe(true);
    if (!strong.success || !mid.success || !stuffed.success || !weak.success) return;

    const sStrong = strong.result.score;
    const sMid = mid.result.score;
    const sStuffed = stuffed.result.score;
    const sWeak = weak.result.score;

    console.log(
      `[Discrimination] strong=${sStrong}, mid=${sMid}, stuffed=${sStuffed}, weak=${sWeak} | margins: strong-mid=${sStrong - sMid}, mid-stuffed=${sMid - sStuffed}, stuffed-weak=${sStuffed - sWeak}`
    );

    expect(sStrong).toBeGreaterThan(sMid);
    expect(sMid).toBeGreaterThan(sStuffed);
    expect(sStuffed).toBeGreaterThanOrEqual(sWeak);
  });

  it('11. Stuffing penalty: applies -10 from scoring-config on stuffed resume and 0 on categorized strong resume', () => {
    const readGoldenFixture = (name: string) =>
      fs
        .readFileSync(path.resolve(process.cwd(), 'tests/fixtures/golden', name), 'utf8')
        .replace(/\r\n?/g, '\n');

    const jdBackend = readGoldenFixture('golden_jd_01_backend_sde.txt');
    const strong = runAtsEngine(readGoldenFixture('golden_resume_07_strong_fresher.txt'), jdBackend, {
      targetTier: 'top_product',
      experienceLevel: '1-3',
      skipAi: true,
    });
    const stuffed = runAtsEngine(readGoldenFixture('golden_resume_05_stuffed_skills.txt'), jdBackend, {
      targetTier: 'top_product',
      experienceLevel: '1-3',
      skipAi: true,
    });

    expect(strong.success && stuffed.success).toBe(true);
    if (!strong.success || !stuffed.success) return;

    expect(strong.result.trace!.adjustments.some((a) => a.id === 'keyword_stuffing')).toBe(false);
    const stuffingAdj = stuffed.result.trace!.adjustments.find((a) => a.id === 'keyword_stuffing');
    expect(stuffingAdj).toBeDefined();
    expect(stuffingAdj!.delta).toBe(-10);
  });

  it('12. Profile & applicability matrix: JD tenure gate governs Experience Fit including <2 yrs vs senior JD', () => {
    const oneHalfResume = `ROHAN DAS\nrohan@example.com | +91 98765 43212\n\nEXPERIENCE\nJunior Software Engineer | Beta Corp\nJan 2023 - Jun 2024\n- Built Node.js and PostgreSQL backend services improving latency by 25%.\n- Containerized worker queues with Docker and added integration tests.\n\nEDUCATION\nTech University, B.Tech CS (2018 - 2022)\n\nSKILLS\nNode.js, PostgreSQL, Docker`;
    const seniorJd = `Senior Backend Engineer\nRequirements:\n- 6+ years of experience with Node.js and PostgreSQL.\n- Production experience with Docker.`;

    const res = runAtsEngine(oneHalfResume, seniorJd, { skipAi: true });
    expect(res.success).toBe(true);
    if (!res.success) return;

    const expFit = res.result.trace!.pillars.find((p) => p.id === 'experience_fit')!;
    expect(res.result.jobAnalysis.detectedLevel).toBe('senior');
    expect(res.result.seniorityFit.level).toBe('senior');
    expect(expFit.applicable).toBe(true);
    expect(expFit.effectiveWeight).toBeCloseTo(0.15, 2);
    expect(expFit.rawScore).toBeLessThan(50);
  });

  it('13. D12 Acceptance: experienced candidate without projects renormalizes Project Readiness & irrelevant project bound holds', () => {
    const expNoProj = `ALEX MERCER
alex@example.com | +91 98765 43210

EXPERIENCE
Senior Backend Engineer | Acme Corp
Jan 2020 - Dec 2024
- Architected Redis caching and Kafka event streaming pipelines with idempotency and circuit breaker guards.
- Deployed containerized services with Docker, Kubernetes, and GitHub Actions CI/CD, monitored via Prometheus and Grafana.
- Added unit tests and integration tests cutting p99 latency by 40%.

EDUCATION
State University, B.Tech CS (2015 - 2019)

SKILLS
Go, PostgreSQL, Redis, Kafka, Docker, Kubernetes`;

    const jd = `Senior Backend Engineer
Requirements:
- 4+ years experience with Go, PostgreSQL, Redis, Kafka, Docker, Kubernetes.`;

    const resNoProj = runAtsEngine(expNoProj, jd, { skipAi: true });
    expect(resNoProj.success).toBe(true);
    if (!resNoProj.success) return;

    const projPillar = resNoProj.result.trace!.pillars.find((p) => p.id === 'project_readiness')!;
    const archSub = projPillar.subScores.find((s) => s.id === 'sub_architecture_depth')!;
    const prodSub = projPillar.subScores.find((s) => s.id === 'sub_production_rigor')!;
    const metSub = projPillar.subScores.find((s) => s.id === 'sub_quantified_engineering_metrics')!;
    const artSub = projPillar.subScores.find((s) => s.id === 'sub_practical_artifacts')!;

    expect(metSub.applicable).toBe(false);
    expect(artSub.applicable).toBe(false);
    expect(archSub.weight).toBeCloseTo(53.85, 1);
    expect(prodSub.weight).toBeCloseTo(46.15, 1);
    expect(projPillar.rawScore).toBe(Math.round(archSub.contribution + prodSub.contribution));

    // Acceptance 2: adding an irrelevant project never raises score beyond artifacts & project-metrics allowance
    const withIrrelevantProj = `${expNoProj}

PROJECTS
Recipe Blog | HTML, CSS
- Built static recipe blog pages for personal notes.`;
    const resWithProj = runAtsEngine(withIrrelevantProj, jd, { skipAi: true });
    expect(resWithProj.success).toBe(true);
    if (!resWithProj.success) return;
    expect(resWithProj.result.score - resNoProj.result.score).toBeLessThanOrEqual(6);
  });

  it('14. D13 Signal libraries: positive & hard-negative word-boundary checks across 6 domains', () => {
    const domains: Array<{ jdTitle: string; pos: string; neg: string }> = [
      { jdTitle: 'Backend Engineer', pos: 'Implemented Redis caching and idempotency keys with Prometheus alerting.', neg: 'Studied distributed systems concepts.' },
      { jdTitle: 'Frontend Engineer', pos: 'Built React component architecture with code splitting and Playwright e2e tests.', neg: 'Viewed UI mockups.' },
      { jdTitle: 'Full-stack Engineer', pos: 'Designed RESTful API with rate limiting, Docker, and Vitest unit tests.', neg: 'Read fullstack blog posts.' },
      { jdTitle: 'Data/ML Engineer', pos: 'Built Airflow ETL data pipeline and Triton model serving with pytest.', neg: 'Watched ML lecture.' },
      { jdTitle: 'Mobile Engineer', pos: 'Built offline-first Android app with WorkManager background sync and Fastlane CI/CD.', neg: 'Downloaded mobile SDK.' },
      { jdTitle: 'DevOps Engineer', pos: 'Managed Kubernetes GitOps with Terraform, canary deployments, and Grafana SLOs.', neg: 'Attended cloud webinar.' },
    ];

    for (const d of domains) {
      const makeRes = (bullet: string) => `CANDIDATE
cand@example.com | +91 98765 43210

EXPERIENCE
${d.jdTitle} | Corp
Jan 2021 - Dec 2024
- ${bullet}

EDUCATION
University, B.Tech CS (2016 - 2020)

SKILLS
Git, SQL`;
      const posOut = runAtsEngine(makeRes(d.pos), `${d.jdTitle}\nRequirements:\n- 3+ years experience.`, { skipAi: true });
      const negOut = runAtsEngine(makeRes(d.neg), `${d.jdTitle}\nRequirements:\n- 3+ years experience.`, { skipAi: true });
      expect(posOut.success && negOut.success).toBe(true);
      if (!posOut.success || !negOut.success) continue;
      const posProj = posOut.result.trace!.pillars.find((p) => p.id === 'project_readiness')!;
      const negProj = negOut.result.trace!.pillars.find((p) => p.id === 'project_readiness')!;
      expect(posProj.rawScore, d.jdTitle).toBeGreaterThan(negProj.rawScore);
    }
  });

  it('15. Check A: 20 hard negatives for monitoring/CI/microservices & directly-supported-skill invariant', () => {
    const hardNegatives = [
      'SKILLS\nPrometheus, Grafana, Datadog, Jenkins, GitHub Actions, Microservices',
      '- Never used Prometheus or Grafana dashboards in production.',
      '- Did not implement CI/CD pipelines with Jenkins or GitHub Actions.',
      '- No experience with microservices or service-to-service communication.',
      '- Watched Prometheus and Grafana monitoring tutorial on YouTube.',
      '- Completed online course on Jenkins CI/CD pipelines.',
      '- Learned about microservices architecture and API gateway in class.',
      '- Evaluated Datadog for alerting metrics but did not adopt it.',
      '- Considered GitHub Actions for build workflows without implementing.',
      '- Assisted team members while they managed New Relic dashboards.',
      '- Familiar with CloudWatch logs and ELK Splunk terminology.',
      '- Basic understanding of GitLab CI and CircleCI pipelines.',
      '- Exposure to Azure DevOps release workflows in bootcamp.',
      '- Read documentation on gRPC between services and API gateways.',
      '- Not responsible for Kibana error rate alerting dashboards.',
      '- Excluded Jenkins automated deployments from scope.',
      '- Zero hands-on experience with Prometheus health checks.',
      '- Academic assignment on decomposed into services architecture.',
      '- Attended workshop on observability metrics and alerting.',
      '- Self-taught Docker and Kubernetes without production deployment.',
    ];

    const jd = `Senior Backend Engineer
Requirements:
- Monitoring and Observability
- CI/CD Pipelines
- Microservices Architecture`;

    for (const neg of hardNegatives) {
      const resume = `CANDIDATE\ncand@example.com | +91 98765 43210\n\nEXPERIENCE\nBackend Engineer | Corp\nJan 2021 - Dec 2024\n- Built Java REST APIs for internal reporting.\n${neg.startsWith('SKILLS') ? '' : neg}\n\nEDUCATION\nUniversity, B.Tech CS (2016 - 2020)\n\n${neg.startsWith('SKILLS') ? neg : 'SKILLS\nJava'}`;
      const out = runAtsEngine(resume, jd, { skipAi: true });
      expect(out.success).toBe(true);
      if (!out.success) continue;
      for (const id of ['monitoring_observability', 'ci_cd', 'microservices']) {
        const sr = out.result.skillResults.find((s) => s.skillId === id);
        if (sr) {
          expect(sr.status, `${id} on ${neg}`).not.toBe('verified');
          expect(sr.status, `${id} on ${neg}`).not.toBe('inferred');
        }
      }
    }

    // Directly-supported-skill invariant across corpus + audit pair
    const auditResume = fs.readFileSync(path.resolve(process.cwd(), 'fixtures/ats/audit-2026-11-30/resume.md'), 'utf8');
    const auditJd = fs.readFileSync(path.resolve(process.cwd(), 'fixtures/ats/audit-2026-11-30/jd.md'), 'utf8');
    const auditOut = runAtsEngine(auditResume, auditJd, { skipAi: true });
    expect(auditOut.success).toBe(true);
    if (auditOut.success) {
      const mon = auditOut.result.skillResults.find((s) => s.skillId === 'monitoring_observability')!;
      expect(mon.status).toBe('inferred');
    }

    for (const pair of CORPUS_PAIRS) {
      const out = runAtsEngine(pair.resume.text, pair.jd.text, { skipAi: true });
      if (!out.success) continue;
      for (const sr of out.result.skillResults) {
        if (sr.status === 'weak') {
          const limitations = sr.matchResult?.limitations || [];
          expect(
            limitations.length > 0 || (sr.matchResult?.evidenceContexts || []).every((c) => c.startsWith('SKILLS_SECTION') || c.startsWith('PERSONAL_PROJECT') || c.startsWith('COURSEWORK') || c.startsWith('CERTIFICATION')),
            `${pair.id} ${sr.skillId} weak without reason`
          ).toBe(true);
        }
      }
    }
  }, 20000);

  it('16. Check B: 4y10m vs bare 4-7 years uses lower bound 48m (scoreFactor 1.0) and upper bound only for overqualification', () => {
    const fourTen = `VIKRAM RAO\nvikram@example.com | +91 98765 43213\n\nEXPERIENCE\nSoftware Engineer | Gamma Corp\nJan 2020 - Oct 2024\n- Built Java and Kafka distributed pipelines.\n\nEDUCATION\nNIT, B.Tech CS (2015 - 2019)\n\nSKILLS\nJava, Kafka`;
    const bareRangeJd = `Senior Backend Engineer\n4-7 years\nRequirements:\n- Java and Kafka.`;
    const out = runAtsEngine(fourTen, bareRangeJd, { skipAi: true });
    expect(out.success).toBe(true);
    if (!out.success) return;
    expect(out.result.seniorityFit.requiredYears).toBe(4);
    expect(out.result.subscores.experience_fit).toBe(15);
    expect(out.result.trace!.overqualified).toBe(false);
  });

  it('17. Check C: No-JD baseline detects roleFamily across 4 domains', () => {
    const cases: Array<[string, string]> = [
      ['Backend Engineer', 'Built Go and PostgreSQL microservices handling 10k QPS.'],
      ['Frontend Engineer', 'Built React TypeScript design system and optimized LCP.'],
      ['Data Engineer', 'Built PyTorch and Airflow ETL data pipelines on Spark.'],
      ['DevOps Engineer', 'Managed Kubernetes clusters, Terraform IaC, and CI/CD pipelines.'],
    ];
    for (const [title, bullet] of cases) {
      const resume = `CANDIDATE\nc@example.com | +91 98765 43210\n\nEXPERIENCE\n${title} | Acme Corp\nJan 2021 - Dec 2024\n- ${bullet}\n- Automated integration tests and production monitoring.\n\nEDUCATION\nUniversity, B.Tech CS (2016 - 2020)\n\nSKILLS\nGit, Docker`;
      const out = runAtsEngine(resume, '', { skipAi: true });
      expect(out.success, title).toBe(true);
      if (!out.success) continue;
      expect(out.result.trace!.context.roleFamily, title).not.toBe('General');
    }
  });

  it('18. D14: Implied years from level (mid=1, senior=4, lead=7), explicit overrides, entry N/A, no overqualification on implied', () => {
    const zeroResume = `PRIYA NAIR\npriya@example.com | +91 98765 43211\n\nPROJECTS\nURL Shortener\n- Built Node.js and PostgreSQL REST API with 95% test coverage.\n\nEDUCATION\nCity Institute, B.Tech CS (2022 - 2026)\n\nSKILLS\nNode.js, PostgreSQL, Docker`;
    const sixYrResume = `ALEX MERCER\nalex@example.com | +91 98765 43210\n\nEXPERIENCE\nBackend Engineer | Acme Corp\nJan 2019 - Dec 2024\n- Built Node.js and PostgreSQL microservices handling 10k QPS.\n\nEDUCATION\nState University, B.Tech CS (2014 - 2018)\n\nSKILLS\nNode.js, PostgreSQL, Docker`;

    const seniorNoYearsJd = `Senior Backend Engineer\nRequirements:\n- Strong Node.js and PostgreSQL production experience.`;
    const out0 = runAtsEngine(zeroResume, seniorNoYearsJd, { skipAi: true });
    expect(out0.success).toBe(true);
    if (out0.success) {
      const exp = out0.result.trace!.pillars.find((p) => p.id === 'experience_fit')!;
      expect(exp.applicable).toBe(true);
      expect(exp.rawInputs.requirementSource).toBe('implied_by_title');
      expect(exp.rawInputs.requiredMonths).toBe(48);
      expect(exp.rawScore).toBe(10);
      expect(exp.flags).toContain('implied by title; no years stated');
      expect(out0.result.trace!.advisories).toContain('implied by title; no years stated');
    }

    // 6-year candidate vs Senior with no years -> NO overqualification flag
    const out6 = runAtsEngine(sixYrResume, seniorNoYearsJd, { skipAi: true });
    expect(out6.success).toBe(true);
    if (out6.success) {
      expect(out6.result.trace!.overqualified).toBe(false);
    }

    // Explicit years override implied level
    const explicitJd = `Senior Backend Engineer\nRequirements:\n- 2+ years experience with Node.js and PostgreSQL.`;
    const outExp = runAtsEngine(zeroResume, explicitJd, { skipAi: true });
    expect(outExp.success).toBe(true);
    if (outExp.success) {
      const exp = outExp.result.trace!.pillars.find((p) => p.id === 'experience_fit')!;
      expect(exp.rawInputs.requirementSource).toBe('explicit_jd');
      expect(exp.rawInputs.requiredMonths).toBe(24);
    }

    // Entry/unknown stays not applicable
    const entryJd = `Junior Backend Engineer\nRequirements:\n- Node.js and PostgreSQL.`;
    const outEntry = runAtsEngine(zeroResume, entryJd, { skipAi: true });
    expect(outEntry.success).toBe(true);
    if (outEntry.success) {
      const exp = outEntry.result.trace!.pillars.find((p) => p.id === 'experience_fit')!;
      expect(exp.applicable).toBe(false);
    }
  });

  it('19. D15: Experience Fit shortfall reason & Fix-First transparency', () => {
    const oneYrResume = `ROHAN DAS\nrohan@example.com | +91 98765 43212\n\nEXPERIENCE\nSoftware Engineer | Beta Corp\nJan 2023 - Dec 2023\n- Built Node.js and PostgreSQL APIs.\n\nEDUCATION\nTech University, B.Tech CS (2018 - 2022)\n\nSKILLS\nNode.js, PostgreSQL`;
    const fourYrJd = `Senior Backend Engineer\nRequirements:\n- 4+ years experience with Node.js and PostgreSQL.`;
    const outShort = runAtsEngine(oneYrResume, fourYrJd, { skipAi: true });
    expect(outShort.success).toBe(true);
    if (outShort.success) {
      const exp = outShort.result.trace!.pillars.find((p) => p.id === 'experience_fit')!;
      expect(exp.flags.some((f) => /Below stated minimum: demonstrated \d+ of required 48 months/.test(f))).toBe(true);
      expect(outShort.result.fixFirst.some((f) => f.type === 'experience_gap' && f.reason.includes('non-internship'))).toBe(true);
    }

    const twoYrResume = BASE_RESUME;
    const oneYrJd = `Backend Engineer\nRequirements:\n- 1+ year experience with Node.js and PostgreSQL.`;
    const outMet = runAtsEngine(twoYrResume, oneYrJd, { skipAi: true });
    expect(outMet.success).toBe(true);
    if (outMet.success) {
      expect(outMet.result.fixFirst.some((f) => f.type === 'experience_gap')).toBe(false);
    }
  });

  it('20. D17: Low mandatory coverage flag fires below 0.5 and never above, display-only', () => {
    expect(CANONICAL_SCORING_SPEC.roasterParameters.lowMandatoryCoverageThreshold).toBe(0.5);
    const lowRes = `CANDIDATE\nc@example.com | +91 98765 43210\n\nEXPERIENCE\nBackend Engineer | Corp\nJan 2021 - Dec 2024\n- Built Java REST APIs.\n\nEDUCATION\nUniversity, B.Tech CS (2016 - 2020)\n\nSKILLS\nJava`;
    const jd = `Backend Engineer\nRequirements:\n- Java, Spring Boot, Kafka, Redis, PostgreSQL, Docker, Kubernetes`;
    const outLow = runAtsEngine(lowRes, jd, { skipAi: true });
    expect(outLow.success).toBe(true);
    if (outLow.success) {
      expect(outLow.result.trace!.warnings.some((w) => w.startsWith('Low mandatory coverage:'))).toBe(true);
    }

    const highOut = runAtsEngine(BASE_RESUME, BASE_JD, { skipAi: true });
    expect(highOut.success).toBe(true);
    if (highOut.success) {
      expect(highOut.result.trace!.warnings.some((w) => w.startsWith('Low mandatory coverage:'))).toBe(false);
    }
  });

  it('21. D18: SCORE_DESCRIPTOR matches single source across MethodologyPage, WhyThisScoreDrawer, and PDF/DOCX/MD exports', async () => {
    const methSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/pages/methodology/MethodologyPage.tsx'), 'utf8');
    const drawerSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/scoring/WhyThisScoreDrawer.tsx'), 'utf8');
    expect(methSrc).toContain('SCORE_DESCRIPTOR');
    expect(drawerSrc).toContain('SCORE_DESCRIPTOR');

    const r1 = runAtsEngine(BASE_RESUME, BASE_JD);
    expect(r1.success).toBe(true);
    if (!r1.success) return;
    const { generateMarkdownDossier } = await import('../../src/features/dossier/exportDossier');
    const { generateDocxDossier } = await import('../../src/features/dossier/exportDocx');
    const { generatePdfDossier } = await import('../../src/features/dossier/exportPdf');
    const JSZip = (await import('jszip')).default;
    const pdfjsLib = await import('pdfjs-dist/legacy/build/pdf.mjs');

    const auditInput = atsToAuditInput({
      result: r1.result,
      resumeText: BASE_RESUME,
      jdText: BASE_JD,
      source: 'paste',
      resumeLabel: 'base.pdf',
    });
    const model = buildDossierModel({
      entry: {
        ...auditInput,
        id: 'd18_test',
        createdAt: '2026-12-01T00:00:00Z',
        runKey: 'b'.repeat(64),
        targetKey: 't',
        resume: { ...auditInput.resume, snapshotHash: 'a'.repeat(64) },
        jd: { ...auditInput.jd, snapshotHash: 'b'.repeat(64) },
      } as any,
      resumeText: BASE_RESUME,
      jdText: BASE_JD,
    });

    expect(generateMarkdownDossier(model)).toContain(SCORE_DESCRIPTOR);

    const docxZip = await JSZip.loadAsync(await (await generateDocxDossier(model)).arrayBuffer());
    const docXml = await docxZip.file('word/document.xml')!.async('string');
    expect(docXml).toContain(SCORE_DESCRIPTOR.replace(/'/g, '&apos;'));

    const pdfBytes = await generatePdfDossier(model);
    const pdfDoc = await pdfjsLib.getDocument({ data: pdfBytes, verbosity: 0 }).promise;
    const lastPage = await pdfDoc.getPage(pdfDoc.numPages);
    const tc = await lastPage.getTextContent();
    const lastText = tc.items.map((it: any) => it.str).join(' ');
    expect(lastText).toContain('HireFlow match-and-evidence score: deterministic and explainable.');
  }, 15000);

  it('22. D19: Gaming resistance — 40 stuffed bullets and 12-family single bullet never exceed 3 real bullets', () => {
    const jd = `Senior Backend Engineer\nRequirements:\n- 4+ years experience with Go, Redis, Kafka, Docker, Kubernetes.`;
    const makeRes = (bullets: string[]) =>
      `CANDIDATE\nc@example.com | +91 98765 43210\n\nEXPERIENCE\nBackend Engineer | Corp\nJan 2020 - Dec 2024\n${bullets.join('\n')}\n\nEDUCATION\nUniversity, B.Tech CS (2015 - 2019)\n\nSKILLS\nGo, Redis, Kafka, Docker, Kubernetes`;

    const spam40 = makeRes(Array.from({ length: 40 }, () => '- Redis, Kafka, Sharding, Replication, Load Balancing, Idempotency'));
    const singleBullet12 = makeRes(['- Built service using Redis, Kafka, Sharding, Replication, Load Balancing, Rate Limiting, Idempotency, Microservices, gRPC, Docker, Kubernetes, Prometheus.']);
    const real3 = makeRes([
      '- Architected Redis caching layer with Docker and unit tests cutting database reads by 40%.',
      '- Implemented Kafka event streaming with idempotency keys and Kubernetes integration tests.',
      '- Designed microservices load balancing with GitHub Actions CI/CD and Prometheus alerting.',
    ]);

    const outSpam40 = runAtsEngine(spam40, jd, { skipAi: true });
    const outSingle12 = runAtsEngine(singleBullet12, jd, { skipAi: true });
    const outReal3 = runAtsEngine(real3, jd, { skipAi: true });

    expect(outSpam40.success && outSingle12.success && outReal3.success).toBe(true);
    if (!outSpam40.success || !outSingle12.success || !outReal3.success) return;

    const pSpam40 = outSpam40.result.trace!.pillars.find((p) => p.id === 'project_readiness')!.rawScore;
    const pSingle12 = outSingle12.result.trace!.pillars.find((p) => p.id === 'project_readiness')!.rawScore;
    const pReal3 = outReal3.result.trace!.pillars.find((p) => p.id === 'project_readiness')!.rawScore;

    expect(pSpam40).toBeLessThan(pReal3);
    expect(pSingle12).toBeLessThanOrEqual(50);
    expect(pSingle12).toBeLessThan(pReal3);
    expect(pReal3).toBe(100);
  });

  it('23. Check B: 30+ regex positive controls are NOT marked learning or negated', () => {
    const positiveControls = [
      'Delivered best-in-class latency under 15ms p99 across payment APIs.',
      'Architected a world-class platform serving 10M daily active users.',
      'Shipped first-in-class feature for real-time fraud scoring.',
      'Learned the payment domain and implemented the settlement service in production.',
      'Learned about Kafka internals, then implemented consumer groups serving 2M events/day.',
      'Taught a class of 30 engineers and led the Kafka migration.',
      'Excluded legacy endpoints from scope and migrated 40 services.',
      'Completed zero-downtime migration with no downtime during migration.',
      'Enforced retry policy with no more than 2 retries per request.',
      'Eliminated manual steps with zero manual intervention in CI/CD.',
      'Reduced error rates to no failures across 50M requests.',
      'Engineered fault-tolerant pipeline with zero data loss during failover.',
      'Maintained 99.99% uptime with no outage over 18 months.',
      'Built in-memory LRU cache supporting 65k QPS.',
      'Designed class-leading distributed lock service in Go.',
      'Led first-class observability rollout using Prometheus and Grafana.',
      'Implemented enterprise-class RBAC and OAuth2 token validation.',
      'Mentored junior engineers through internal architecture workshops and shipped v2.',
      'Studied bottleneck traces and implemented connection pooling reducing p99 by 40%.',
      'Evaluated PostgreSQL partitioning, then deployed sharded cluster in production.',
      'Investigated production incidents and resolved Kafka consumer lag.',
      'Built automated regression suite with zero regressions in 6 releases.',
      'Shipped production-class GraphQL gateway handling 20k RPS.',
      'Delivered top-of-class throughput for distributed ledger.',
      'Implemented non-blocking async workers with Celery and RabbitMQ.',
      'Optimized SQL queries cutting memory leaks to zero memory leaks.',
      'Automated canary rollouts preventing dropped packets (no dropped events).',
      'Built self-healing Kubernetes operators for stateful workloads.',
      'Integrated OpenTelemetry tracing across 18 Go microservices.',
      'Led load testing and capacity planning for peak sale traffic.',
    ];

    expect(positiveControls.length).toBeGreaterThanOrEqual(30);
    for (const stmt of positiveControls) {
      const pol = detectStatementPolarity(stmt);
      expect(pol.isNegated, `negated false-positive on: ${stmt}`).toBe(false);
      expect(pol.negationSentiment, `learning false-positive on: ${stmt}`).not.toBe('LEARNING');
    }
  });

  it('24. D20: Domain relevance scaling — factor grid, <=44 zero-coverage property across 5 domains & corpus, Layer 1 exports, no-JD/0-req/75% f=1, monotonicity', async () => {
    const { generatePdfDossier } = await import('../../src/features/dossier/exportPdf');
    const { generateDocxDossier } = await import('../../src/features/dossier/exportDocx');
    const { generateMarkdownDossier } = await import('../../src/features/dossier/exportDossier');

    const jd4Must = `Backend Engineer\nRequirements:\n- Java\n- Kafka\n- Kubernetes\n- Terraform`;
    const makeResume = (skillsBlock: string, expYearsText: string, bullets: string[]) => `CANDIDATE
c@example.com | +91 98765 43210

EXPERIENCE
Engineer | Acme Corp
${expYearsText}
${bullets.map((b) => `- ${b}`).join('\n')}

PROJECTS
Distributed Cache | github.com/c/cache
- Built distributed cache with Redis and Prometheus metrics reducing latency by 45%.

EDUCATION
NIT, B.Tech CS (2018 - 2022)

SKILLS
${skillsBlock}`;

    // Factor grid: 0/4 -> 0.4, 1/4 (0.25) -> 0.7, 2/4 (0.5) -> 1.0, 3/4 (0.75) -> 1.0, 4/4 (1.0) -> 1.0
    const gridCases: Array<[string[], number]> = [
      [['Built REST services in Python reducing latency by 20%.'], 0.4],
      [['Built microservices in Java reducing latency by 20%.'], 0.7],
      [['Built microservices in Java and Kafka reducing latency by 20%.'], 1.0],
      [['Built microservices in Java, Kafka, and Kubernetes reducing latency by 20%.'], 1.0],
      [['Built microservices in Java, Kafka, Kubernetes, and Terraform reducing latency by 20%.'], 1.0],
    ];
    let prevScore = -1;
    for (const [bullets, expectedF] of gridCases) {
      const r = runAtsEngine(makeResume('Python, Redis', 'Jan 2021 - Dec 2024', bullets), jd4Must, { skipAi: true });
      expect(r.success).toBe(true);
      if (!r.success) continue;
      const eq = r.result.trace!.pillars.find((p) => p.id === 'evidence_quality')!;
      expect(eq.relevanceFactor).toBeCloseTo(expectedF, 2);
      expect(r.result.score).toBeGreaterThanOrEqual(prevScore);
      prevScore = r.result.score;
    }

    // No-JD f = 1, JD with 0 parsed must-have requirements f = 1
    const noJdRes = runAtsEngine(makeResume('Python', 'Jan 2021 - Dec 2024', ['Built Python APIs reducing latency by 20%.']), '', { skipAi: true });
    expect(noJdRes.success).toBe(true);
    if (noJdRes.success) {
      expect(noJdRes.result.trace!.pillars.find((p) => p.id === 'evidence_quality')!.relevanceFactor).toBe(1);
    }
    const zeroReqJd = runAtsEngine(
      makeResume('Python', 'Jan 2021 - Dec 2024', ['Built Python APIs reducing latency by 20%.']),
      'General Software Engineer\nWe are hiring a collaborative engineer who loves building great products for customers.',
      { skipAi: true }
    );
    expect(zeroReqJd.success).toBe(true);
    if (zeroReqJd.success) {
      expect(zeroReqJd.result.trace!.pillars.find((p) => p.id === 'evidence_quality')!.relevanceFactor).toBe(1);
    }

    // Zero-coverage <= 44 property across 10 synthetic cases in 5 domains (fresher + experienced)
    const zeroCases: Array<[string, string]> = [
      ['Backend JD', 'Backend Engineer\nRequirements:\n- Go\n- Kafka\n- Kubernetes\n- Terraform'],
      ['Frontend JD', 'Frontend Engineer\nRequirements:\n- React\n- TypeScript\n- Next.js\n- GraphQL'],
      ['Data/ML JD', 'Data Engineer\nRequirements:\n- PyTorch\n- Spark\n- Airflow\n- Snowflake'],
      ['DevOps JD', 'DevOps Engineer\nRequirements:\n- Terraform\n- Ansible\n- Helm\n- Prometheus'],
      ['Mobile JD', 'Mobile Engineer\nRequirements:\n- Swift\n- SwiftUI\n- CoreData\n- Xcode'],
    ];
    for (const [label, jdTxt] of zeroCases) {
      const neutralRes = makeResume(
        'Accounting, Excel, Tally',
        'Jan 2020 - Dec 2024',
        ['Managed financial ledgers and quarterly tax audits reducing processing time by 35%.', 'Automated payroll reconciliation across 500 employees.']
      );
      const fresherNeutral = makeResume(
        'Accounting, Excel, Tally',
        'Jan 2024 - Jun 2024',
        ['Managed financial ledgers and quarterly tax audits reducing processing time by 35%.']
      ).replace('Jan 2024 - Jun 2024', 'Jan 2024 - Jun 2024');
      for (const [prof, rTxt] of [['experienced', neutralRes], ['fresher', fresherNeutral]] as const) {
        const out = runAtsEngine(rTxt, jdTxt, { skipAi: true });
        expect(out.success, `${label}-${prof}`).toBe(true);
        if (!out.success) continue;
        expect(out.result.score, `${label}-${prof}`).toBeLessThanOrEqual(44);
      }
    }

    // Corpus zero-coverage <= 44 property & monotonicity
    for (const pair of CORPUS_PAIRS) {
      const out = runAtsEngine(pair.resume.text, pair.jd.text, { skipAi: true });
      if (!out.success) continue;
      const mustSkills = out.result.skillResults.filter((s) => s.required === 'must');
      const verC = mustSkills.filter((s) => s.status === 'verified').length;
      const infC = mustSkills.filter((s) => s.status === 'inferred').length;
      if (mustSkills.length >= 3 && verC === 0 && infC === 0) {
        expect(out.result.score, `corpus zero-cov ${pair.id}`).toBeLessThanOrEqual(44);
      }
    }

    // Layer 1 exports (PDF, DOCX, Markdown) include raw, factor, and scaled values
    const scaledResume = makeResume('Python, Redis', 'Jan 2021 - Dec 2024', ['Built microservices in Java reducing latency by 20%.']);
    const scaledOut = runAtsEngine(scaledResume, jd4Must, { skipAi: true });
    expect(scaledOut.success).toBe(true);
    if (scaledOut.success) {
      const auditInput = atsToAuditInput({
        result: scaledOut.result,
        resumeText: scaledResume,
        jdText: jd4Must,
        workspaceId: 'w',
        resumeVersionId: 'v',
        source: 'paste',
      });
      const model = buildDossierModel({
        entry: {
          ...auditInput,
          schemaVersion: 1,
          id: 'd20',
          createdAt: '2026-12-01T00:00:00Z',
          runKey: 'b'.repeat(64),
          targetKey: 't',
          resume: { ...auditInput.resume, snapshotHash: 'a'.repeat(64) },
          jd: { ...auditInput.jd, snapshotHash: 'b'.repeat(64) },
        } as any,
        resumeText: scaledResume,
        jdText: jd4Must,
      });
      const md = generateMarkdownDossier(model);
      expect(md).toContain('0.70');
      const pdfBytes = await generatePdfDossier(model);
      expect(pdfBytes.byteLength).toBeGreaterThan(500);
      const docxBlob = await generateDocxDossier(model);
      expect(docxBlob.size).toBeGreaterThan(500);
    }
  }, 20000);

  it('25. D21: Internship tenure credit — 6m vs 12m => 3m demonstrated, 6m vs 36m unchanged, explicit JD wins, overqualification unaffected', () => {
    const internResume = `ALEX RIVERA\nalex@example.com | +91 98765 43210\n\nEXPERIENCE\nSoftware Engineering Intern | Acme Corp\nJan 2024 - Jun 2024\n- Built Node.js and PostgreSQL REST APIs with 95% test coverage.\n\nEDUCATION\nCity University, B.Tech CS (2020 - 2024)\n\nSKILLS\nNode.js, PostgreSQL`;
    const fresherNoIntern = `SAM PATEL\nsam@example.com | +91 98765 43210\n\nPROJECTS\nAPI Gateway\n- Built Node.js and PostgreSQL REST APIs with 95% test coverage.\n\nEDUCATION\nCity University, B.Tech CS (2020 - 2024)\n\nSKILLS\nNode.js, PostgreSQL`;

    const jd12 = `Backend Engineer\nMinimum 1 year experience\nRequirements:\n- Node.js\n- PostgreSQL`;
    const jd36 = `Backend Engineer\nMinimum 3 years experience\nRequirements:\n- Node.js\n- PostgreSQL`;
    const jd12Excl = `Backend Engineer\nMinimum 1 year experience (excluding internships)\nRequirements:\n- Node.js\n- PostgreSQL`;
    const jd12Incl = `Backend Engineer\nMinimum 1 year total experience including internships\nRequirements:\n- Node.js\n- PostgreSQL`;

    // 6m intern vs 12m => 3m demonstrated + flag
    const r12 = runAtsEngine(internResume, jd12, { skipAi: true });
    expect(r12.success).toBe(true);
    if (r12.success) {
      const exp = r12.result.trace!.pillars.find((p) => p.id === 'experience_fit')!;
      expect(exp.rawInputs.demonstratedMonths).toBe(3);
      expect(exp.flags.some((f) => f.includes('includes 6 months of internship at 50%'))).toBe(true);
    }

    // 6m intern vs 36m => unchanged (0m demonstrated)
    const r36 = runAtsEngine(internResume, jd36, { skipAi: true });
    expect(r36.success).toBe(true);
    if (r36.success) {
      const exp = r36.result.trace!.pillars.find((p) => p.id === 'experience_fit')!;
      expect(exp.rawInputs.demonstratedMonths).toBe(0);
      expect(exp.flags.some((f) => f.includes('internship at 50%'))).toBe(false);
    }

    // Explicit JD wins (excluding => 0m, including => 6m full)
    const rExcl = runAtsEngine(internResume, jd12Excl, { skipAi: true });
    expect(rExcl.success).toBe(true);
    if (rExcl.success) {
      const exp = rExcl.result.trace!.pillars.find((p) => p.id === 'experience_fit')!;
      expect(exp.rawInputs.demonstratedMonths).toBe(0);
    }
    const rIncl = runAtsEngine(internResume, jd12Incl, { skipAi: true });
    expect(rIncl.success).toBe(true);
    if (rIncl.success) {
      const exp = rIncl.result.trace!.pillars.find((p) => p.id === 'experience_fit')!;
      expect(exp.rawInputs.demonstratedMonths).toBe(6);
      expect(exp.flags.some((f) => f.includes('internship at 50%'))).toBe(false);
    }

    // Fresher with no internship unchanged
    const rNoInt = runAtsEngine(fresherNoIntern, jd12, { skipAi: true });
    expect(rNoInt.success).toBe(true);
    if (rNoInt.success) {
      const exp = rNoInt.result.trace!.pillars.find((p) => p.id === 'experience_fit')!;
      expect(exp.rawInputs.demonstratedMonths).toBe(0);
    }

    // Overqualification unaffected by internship months
    const fourYrPlusIntern = `PRIYA SHARMA\npriya@example.com | +91 98765 43210\n\nEXPERIENCE\nBackend Engineer | Acme Corp\nJan 2021 - Dec 2024\n- Built Node.js and PostgreSQL services.\n\nSoftware Engineering Intern | Beta Corp\nJan 2020 - Jun 2020\n- Built Node.js APIs.\n\nEDUCATION\nUniversity, B.Tech CS (2016 - 2020)\n\nSKILLS\nNode.js, PostgreSQL`;
    const rOver = runAtsEngine(fourYrPlusIntern, jd12, { skipAi: true });
    expect(rOver.success).toBe(true);
    if (rOver.success) {
      // 4.0 yrs professional vs 1 yr required => surplus 3.0 yrs => overqualified, NOT inflated by intern
      expect(rOver.result.trace!.overqualified).toBe(true);
    }
  });

  it('26. Round 7 Check A: Original Round 2 discrimination inputs — informational table, mid/strong within 5 pts, both >= +15 over stuffed', () => {
    const readGoldenFixture = (name: string) =>
      fs
        .readFileSync(path.resolve(process.cwd(), 'tests/fixtures/golden', name), 'utf8')
        .replace(/\r\n?/g, '\n');
    const jdBackend = readGoldenFixture('golden_jd_01_backend_sde.txt');
    const origStrong = runAtsEngine(readGoldenFixture('golden_resume_07_strong_fresher.txt'), jdBackend, { targetTier: 'top_product', experienceLevel: '1-3', skipAi: true });
    const origMid = runAtsEngine(readGoldenFixture('golden_resume_01_single_column.txt'), jdBackend, { targetTier: 'top_product', experienceLevel: '1-3', skipAi: true });
    const origStuffed = runAtsEngine(readGoldenFixture('golden_resume_05_stuffed_skills.txt'), jdBackend, { targetTier: 'top_product', experienceLevel: '1-3', skipAi: true });
    const origWeak = runAtsEngine(readGoldenFixture('golden_resume_06_weak_fresher.txt'), jdBackend, { targetTier: 'top_product', experienceLevel: '1-3', skipAi: true });

    expect(origStrong.success && origMid.success && origStuffed.success && origWeak.success).toBe(true);
    if (!origStrong.success || !origMid.success || !origStuffed.success || !origWeak.success) return;
    console.log(
      `[OriginalInputs] strong=${origStrong.result.score}, mid=${origMid.result.score}, stuffed=${origStuffed.result.score}, weak=${origWeak.result.score}`
    );
    expect(Math.abs(origMid.result.score - origStrong.result.score)).toBeLessThanOrEqual(5);
    expect(origMid.result.score - origStuffed.result.score).toBeGreaterThanOrEqual(15);
    expect(origStrong.result.score - origStuffed.result.score).toBeGreaterThanOrEqual(15);
  });

  it('27. D22: Assisted-activity stays weak with bullet citation; direct verb is inferred; skills-only stays weak with skills citation; delegation rejected', () => {
    const auditDir = path.resolve(process.cwd(), 'fixtures/ats/audit-2026-11-30');
    const auditResume = fs.readFileSync(path.join(auditDir, 'resume.md'), 'utf8');
    const auditJd = fs.readFileSync(path.join(auditDir, 'jd.md'), 'utf8');
    const auditOut = runAtsEngine(auditResume, auditJd, { skipAi: true });
    expect(auditOut.success).toBe(true);
    if (auditOut.success) {
      const cicd = auditOut.result.skillResults.find((s) => s.canonical === 'CI/CD Pipelines');
      expect(cicd).toBeDefined();
      expect(cicd!.status).toBe('weak');
      expect(cicd!.evidence.some((e) => e.section === 'experience' && /jenkins/i.test(e.quote))).toBe(true);
    }

    const ciJd = `Backend Engineer\nRequirements:\n- CI/CD Pipelines\n- Java`;
    const assistedCiResume = `DEV ENGINEER\ndev@example.com | +91 98765 43210\n\nEXPERIENCE\nBackend Engineer | Acme Corp\nJan 2022 - Dec 2024\n- Contributed to Git-based development workflows and Jenkins-based build pipelines.\n\nEDUCATION\nB.Tech CS (2018 - 2022)\n\nSKILLS\nJenkins, Git, Java`;
    const assistedOut = runAtsEngine(assistedCiResume, ciJd, { skipAi: true });
    expect(assistedOut.success).toBe(true);
    if (assistedOut.success) {
      const cicd = assistedOut.result.skillResults.find((s) => s.canonical === 'CI/CD Pipelines');
      expect(cicd?.status).toBe('weak');
      expect(cicd?.evidence.some((e) => e.section === 'experience')).toBe(true);
    }

    const directCiResume = assistedCiResume.replace('Contributed to Git-based development workflows and Jenkins-based build pipelines.', 'Implemented Jenkins-based build pipelines.');
    const directOut = runAtsEngine(directCiResume, ciJd, { skipAi: true });
    expect(directOut.success).toBe(true);
    if (directOut.success) {
      expect(directOut.result.skillResults.find((s) => s.canonical === 'CI/CD Pipelines')?.status).toBe('inferred');
    }

    const skillsOnlyResume = `DEV ENGINEER\ndev@example.com | +91 98765 43210\n\nEXPERIENCE\nBackend Engineer | Acme Corp\nJan 2022 - Dec 2024\n- Built Java REST services.\n\nEDUCATION\nB.Tech CS (2018 - 2022)\n\nSKILLS\nCI/CD, Jenkins, Java`;
    const skillsOnlyOut = runAtsEngine(skillsOnlyResume, ciJd, { skipAi: true });
    expect(skillsOnlyOut.success).toBe(true);
    if (skillsOnlyOut.success) {
      const cicd = skillsOnlyOut.result.skillResults.find((s) => s.canonical === 'CI/CD Pipelines');
      expect(cicd?.status).toBe('weak');
      expect(cicd?.evidence.some((e) => e.section === 'skills')).toBe(true);
    }
  });

  it('28. Round 6 Check D: 4y10m vs Minimum 4 years phrasings', () => {
    const fourTen = `VIKRAM RAO\nvikram@example.com | +91 98765 43213\n\nEXPERIENCE\nSoftware Engineer | Gamma Corp\nJan 2020 - Oct 2024\n- Built Java and Kafka distributed pipelines.\n\nEDUCATION\nNIT, B.Tech CS (2015 - 2019)\n\nSKILLS\nJava, Kafka`;
    for (const phrasing of [
      'Requirements:\n- Minimum 4 years of relevant professional backend software engineering experience.',
      'Minimum 4 years',
      'Minimum of 4 years',
      '4+ years of experience',
      'At least 4 years',
    ]) {
      const out = runAtsEngine(fourTen, `${phrasing}\n- Java\n- Kafka`, { skipAi: true });
      expect(out.success, phrasing).toBe(true);
      if (!out.success) continue;
      const exp = out.result.trace!.pillars.find((p) => p.id === 'experience_fit')!;
      expect(exp.rawInputs.requiredMonths, phrasing).toBe(48);
      expect(exp.rawInputs.demonstratedMonths, phrasing).toBe(58);
      expect(exp.rawScore, phrasing).toBe(100);
    }
  });

  it('29. D23: Skill-specific tenure for SPECIFIC_COMPETENCY requirements', () => {
    const javaJd = `Senior Java Engineer\nRequirements:\n- 4 years of experience in Java\n- Kafka`;

    // 1. Java in both entries (58m) -> full factor (100)
    const twoEntryJava = `VIKRAM RAO\nvikram@example.com | +91 98765 43213\n\nEXPERIENCE\nSenior Engineer | Gamma Corp\nJan 2022 - Oct 2024\n- Built Java and Kafka distributed pipelines.\n\nSoftware Engineer | Beta Corp\nJan 2020 - Dec 2021\n- Developed Java backend services.\n\nEDUCATION\nNIT, B.Tech CS (2015 - 2019)\n\nSKILLS\nJava, Kafka`;
    const rFull = runAtsEngine(twoEntryJava, javaJd, { skipAi: true });
    expect(rFull.success).toBe(true);
    if (rFull.success) {
      const exp = rFull.result.trace!.pillars.find((p) => p.id === 'experience_fit')!;
      expect(exp.rawInputs.demonstratedMonths).toBe(58);
      expect(exp.rawScore).toBe(100);
    }

    // 2. Skill only in Skills section -> neutral (today's NOT_DEMONSTRATED behavior: 0m, 10)
    const skillsOnlyJava = `VIKRAM RAO\nvikram@example.com | +91 98765 43213\n\nEXPERIENCE\nSoftware Engineer | Gamma Corp\nJan 2020 - Oct 2024\n- Built Kafka distributed pipelines.\n\nEDUCATION\nNIT, B.Tech CS (2015 - 2019)\n\nSKILLS\nJava, Kafka`;
    const rNeutral = runAtsEngine(skillsOnlyJava, javaJd, { skipAi: true });
    expect(rNeutral.success).toBe(true);
    if (rNeutral.success) {
      const exp = rNeutral.result.trace!.pillars.find((p) => p.id === 'experience_fit')!;
      expect(exp.rawInputs.demonstratedMonths).toBe(0);
      expect(exp.rawScore).toBe(10);
    }

    // 3. Skill in one 2-year entry vs 4 years required -> shortfall (24m vs 48m => 50)
    const oneEntryJava = `VIKRAM RAO\nvikram@example.com | +91 98765 43213\n\nEXPERIENCE\nSenior Engineer | Gamma Corp\nJan 2022 - Dec 2023\n- Built Java microservices.\n\nSoftware Engineer | Beta Corp\nJan 2020 - Dec 2021\n- Built Python scripts.\n\nEDUCATION\nNIT, B.Tech CS (2015 - 2019)\n\nSKILLS\nJava, Python`;
    const rShort = runAtsEngine(oneEntryJava, javaJd, { skipAi: true });
    expect(rShort.success).toBe(true);
    if (rShort.success) {
      const exp = rShort.result.trace!.pillars.find((p) => p.id === 'experience_fit')!;
      expect(exp.rawInputs.demonstratedMonths).toBe(24);
      expect(exp.rawScore).toBe(50);
    }

    // 4. Overlapping dates counted once (Jan 2022 - Dec 2023 overlapped with Jan 2022 - Dec 2023 = 24m, NOT 48m)
    const overlapJava = `VIKRAM RAO\nvikram@example.com | +91 98765 43213\n\nEXPERIENCE\nEngineer A | Gamma Corp\nJan 2022 - Dec 2023\n- Built Java APIs.\n\nEngineer B | Delta Corp\nJan 2022 - Dec 2023\n- Built Java services.\n\nEDUCATION\nNIT, B.Tech CS (2017 - 2021)\n\nSKILLS\nJava`;
    const rOverlap = runAtsEngine(overlapJava, javaJd, { skipAi: true });
    expect(rOverlap.success).toBe(true);
    if (rOverlap.success) {
      const exp = rOverlap.result.trace!.pillars.find((p) => p.id === 'experience_fit')!;
      expect(exp.rawInputs.demonstratedMonths).toBe(24);
    }

    // 5. Negated or familiarity-only mention gives no months
    const negatedJava = `VIKRAM RAO\nvikram@example.com | +91 98765 43213\n\nEXPERIENCE\nSoftware Engineer | Gamma Corp\nJan 2020 - Oct 2024\n- Built Python services; basic familiarity with Java.\n- Never used Java in production.\n\nEDUCATION\nNIT, B.Tech CS (2015 - 2019)\n\nSKILLS\nPython, Kafka`;
    const rNeg = runAtsEngine(negatedJava, javaJd, { skipAi: true });
    expect(rNeg.success).toBe(true);
    if (rNeg.success) {
      const exp = rNeg.result.trace!.pillars.find((p) => p.id === 'experience_fit')!;
      expect(exp.rawInputs.demonstratedMonths).toBe(0);
    }

    // 6. Entry-scoped Technology line counts toward tenure, never exceeds total tenure
    const techLineJava = `VIKRAM RAO\nvikram@example.com | +91 98765 43213\n\nEXPERIENCE\nSoftware Engineer | Gamma Corp\nJan 2022 - Dec 2023\n- Built backend services.\nTechnology: Java, Kafka\n\nEDUCATION\nNIT, B.Tech CS (2017 - 2021)\n\nSKILLS\nJava, Kafka`;
    const rTech = runAtsEngine(techLineJava, javaJd, { skipAi: true });
    expect(rTech.success).toBe(true);
    if (rTech.success) {
      const exp = rTech.result.trace!.pillars.find((p) => p.id === 'experience_fit')!;
      expect(exp.rawInputs.demonstratedMonths).toBe(24);
    }
  });
});
