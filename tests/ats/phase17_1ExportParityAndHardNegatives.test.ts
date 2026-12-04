import { describe, it, expect } from 'vitest';
import JSZip from 'jszip';
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';
import { CORPUS_PAIRS } from './corpus/pairs';
import { runAtsEngine } from '../../src/features/ats/engine';
import { atsToAuditInput } from '../../src/features/ats/journalAdapter';
import { planAuditRecord } from '../../src/features/journal/auditRecorder';
import { buildDossierModel } from '../../src/features/dossier/dossierModel';
import { generatePdfDossier } from '../../src/features/dossier/exportPdf';
import { generateDocxDossier } from '../../src/features/dossier/exportDocx';
import { generateMarkdownDossier } from '../../src/features/dossier/exportDossier';

async function extractTextFromPdfBytes(pdfBytes: Uint8Array): Promise<string> {
  const loadingTask = pdfjsLib.getDocument({ data: pdfBytes, verbosity: 0 });
  const pdfDoc = await loadingTask.promise;
  let fullText = '';
  for (let p = 1; p <= pdfDoc.numPages; p++) {
    const page = await pdfDoc.getPage(p);
    const content = await page.getTextContent();
    fullText += content.items.map((i: any) => ('str' in i ? i.str : '')).join(' ') + '\n';
  }
  return fullText;
}

async function extractDocxText(docxBlob: Blob): Promise<string> {
  const buffer = await docxBlob.arrayBuffer();
  const zip = await JSZip.loadAsync(buffer);
  const xmlFile = zip.file('word/document.xml');
  if (!xmlFile) throw new Error('Missing word/document.xml');
  const xml = await xmlFile.async('string');
  return xml
    .replace(/<w:p[^>]*>/g, '\n')
    .replace(/<w:tr[^>]*>/g, '\n')
    .replace(/<w:tc[^>]*>/g, ' | ')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function manualBulletCount(resumeText: string): number {
  return resumeText
    .split(/\r?\n/)
    .filter((l) => /^(?:[-*•▪▫◦‣]|\d+\.)\s+/.test(l.trim())).length;
}

describe('Phase 17.1 — Real PDF/DOCX Export Parity & Composite Hard-Negatives', () => {
  it('CHECK 1: real PDF, DOCX, and Markdown exports match engine values across 12 diverse corpus pairs', { timeout: 120000 }, async () => {
    const targetPrefixes = ['p01_', 'p02_', 'p03_', 'p04_', 'p06_', 'p07_', 'p08_', 'p11_', 'p18_', 'p26_', 'p30_', 'p45_'];
    const pairs = CORPUS_PAIRS.filter((p) => targetPrefixes.some((pref) => p.id.startsWith(pref)));
    expect(pairs.length).toBe(12);

    for (const [idx, pair] of pairs.entries()) {
      const eng = runAtsEngine(pair.resume.text, pair.jd.text);
      expect(eng.success, pair.id).toBe(true);
      if (!eng.success) continue;
      const ats = eng.result;

      const auditInput = atsToAuditInput({
        result: ats,
        resumeText: pair.resume.text,
        jdText: pair.jd.text,
        source: 'paste',
        resumeLabel: pair.resume.label,
      });
      const plan = await planAuditRecord(auditInput, [], {
        now: () => '2026-11-30T12:00:00.000Z',
        uuid: () => `p17-1-${idx}-${pair.id}`,
      });
      expect(plan.status).toBe('created');
      if (plan.status !== 'created') continue;

      const model = buildDossierModel({
        entry: plan.entry,
        resumeText: pair.resume.text,
        jdText: pair.jd.text,
        generatedAt: '2026-11-30T12:00:00Z',
      });

      const pdfText = (await extractTextFromPdfBytes(await generatePdfDossier(model))).replace(/\s+/g, ' ');
      const docxText = (await extractDocxText(await generateDocxDossier(model))).replace(/\s+/g, ' ');
      const mdText = generateMarkdownDossier(model);

      // 1. Skill Division parity (verified + inferred + weak + missing === total)
      const expectedV = ats.skillResults.filter((s) => s.status === 'verified').length;
      const expectedI = ats.skillResults.filter((s) => s.status === 'inferred').length;
      const expectedW = ats.skillResults.filter((s) => s.status === 'weak').length;
      const expectedM = ats.skillResults.filter((s) => s.status === 'missing').length;
      const expectedTotal = ats.skillResults.length;

      expect(expectedV + expectedI + expectedW + expectedM, `${pair.id} division sum`).toBe(expectedTotal);
      const expectedDivStr = `Division: ${expectedTotal} Total | ${expectedV} Verified in Bullets | ${expectedI} Inferred | ${expectedW} Skills List Only | ${expectedM} Missing`;
      expect(pdfText, `${pair.id} PDF division`).toContain(expectedDivStr);
      expect(docxText, `${pair.id} DOCX division`).toContain(expectedDivStr);
      expect(mdText, `${pair.id} MD division`).toContain(`**Skill Division**: ${expectedTotal} Total | ${expectedV} Verified in Bullets | ${expectedI} Inferred | ${expectedW} Skills List Only | ${expectedM} Missing`);

      // 2. Per-skill status parity inside Layer 3 section
      const pdfL3Start = pdfText.indexOf('Layer 3: TARGET JOB SKILLS DIVISION');
      const pdfL4Start = pdfText.indexOf('Layer 4: FORMATTING, STRUCTURAL & BULLET QUALITY AUDIT');
      expect(pdfL3Start, `${pair.id} PDF L3 header`).toBeGreaterThanOrEqual(0);
      expect(pdfL4Start, `${pair.id} PDF L4 header`).toBeGreaterThan(pdfL3Start);
      const pdfLayer3 = pdfText.slice(pdfL3Start, pdfL4Start);

      const docxL3Start = docxText.indexOf('LAYER 3: TARGET JOB SKILLS INVENTORY');
      const docxL4Start = docxText.indexOf('LAYER 4: FORMATTING');
      expect(docxL3Start, `${pair.id} DOCX L3 header`).toBeGreaterThanOrEqual(0);
      expect(docxL4Start, `${pair.id} DOCX L4 header`).toBeGreaterThan(docxL3Start);
      const docxLayer3 = docxText.slice(docxL3Start, docxL4Start);

      const escRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      for (const sk of ats.skillResults) {
        const expectedStatus = sk.status.toUpperCase();
        // The PDF wraps long names onto several lines; the extracted text keeps the full name in order.
        const pdfPrefix = sk.canonical;
        const reqTagPdf = sk.required === 'must' ? 'MUST' : 'PREF';
        const pdfRowRx = new RegExp(`${pdfPrefix.split(/\s+/).map(escRe).join('\\s+')}\\s+${reqTagPdf}\\s+${expectedStatus}(?:\\s+\\[SUB\\])?`);
        expect(pdfLayer3, `${pair.id} PDF L3 row ${sk.canonical}:${expectedStatus}`).toMatch(pdfRowRx);

        const reqTagDocx = sk.required === 'must' ? 'MUST' : 'NICE';
        const docxRowRx = new RegExp(`${escRe(sk.canonical)}\\s+\\(${reqTagDocx}\\)\\s*\\|[^|]+\\|\\s*${expectedStatus}`);
        expect(docxLayer3, `${pair.id} DOCX L3 row ${sk.canonical}:${expectedStatus}`).toMatch(docxRowRx);
      }

      // 3. Bullet quality metrics parity (total bullets, weak bullets, quantified %)
      const manualTotal = manualBulletCount(pair.resume.text);
      expect(ats.audit.bulletsCount, `${pair.id} manual vs engine bullets`).toBe(manualTotal);

      const expectedWeak = ats.audit.weakBulletsCount;
      const expectedPct = Math.round((ats.audit.metricsRatio ?? 0) * 100);
      expect(pdfText, `${pair.id} PDF weak bullets`).toContain(`${expectedWeak} weak bullets`);
      expect(pdfText, `${pair.id} PDF quantified %`).toContain(`${expectedPct}% with credited impact metrics`);
      expect(pdfText, `${pair.id} PDF total bullets`).toContain(`Total Bullets: ${ats.audit.bulletsCount} total`);

      expect(docxText, `${pair.id} DOCX weak bullets`).toContain(`${expectedWeak} weak bullets detected`);
      expect(docxText, `${pair.id} DOCX quantified %`).toContain(`${expectedPct}% of bullets have credited impact metrics`);
      expect(docxText, `${pair.id} DOCX total bullets`).toContain(`Total Bullets: ${ats.audit.bulletsCount} total bullets`);

      expect(mdText, `${pair.id} MD total bullets`).toContain(`**Total Bullets**: ${ats.audit.bulletsCount} total bullets`);
      expect(mdText, `${pair.id} MD weak bullets`).toContain(`${expectedWeak} weak bullets detected`);
      expect(mdText, `${pair.id} MD quantified %`).toContain(`${expectedPct}% of bullets have credited impact metrics`);

      // 4. Action plan items parity
      for (const fix of ats.fixFirst) {
        expect(pdfText, `${pair.id} PDF fixFirst ${fix.title}`).toContain(fix.title);
        expect(docxText, `${pair.id} DOCX fixFirst ${fix.title}`).toContain(fix.title);
        expect(mdText, `${pair.id} MD fixFirst ${fix.title}`).toContain(fix.title);
      }
    }
  });

  it('CHECK 5: rejects 18 adversarial hard-negative cases across all 6 composite inference rules', () => {
    const cases: Array<{
      name: string;
      jdSkill: string;
      jdText?: string;
      resumeText: string;
      targetId: string;
    }> = [
      // Category 1: Skills list only (no experience/project execution)
      {
        name: '1. messaging & fault-tolerance tokens only in Skills section',
        jdSkill: 'Distributed Systems',
        targetId: 'distributed_systems',
        resumeText: `Aditi Sharma\naditi@example.test | +91 90000 10001\n\nSummary\nJunior web developer building static UI components and client forms.\n\nExperience\nJunior Developer | WebCorp | 2023 - Present\n- Built React login forms and updated CSS layouts for internal dashboards.\n- Collaborated with design teams on accessibility fixes.\n\nSkills\nKafka, RabbitMQ, Exponential Backoff, Idempotency, Dead-Letter Queues, Circuit Breaker`,
      },
      {
        name: '2. async tokens only in Skills section',
        jdSkill: 'Asynchronous Processing',
        targetId: 'async_processing',
        resumeText: `Aditi Sharma\naditi@example.test | +91 90000 10002\n\nSummary\nFrontend developer maintaining static marketing sites and documentation portals.\n\nExperience\nJunior Developer | WebCorp | 2023 - Present\n- Maintained static marketing pages in HTML and styled responsive cards in CSS.\n- Updated documentation templates for product releases.\n\nSkills\nKafka, Celery, BullMQ, Asynchronous Workers, Non-blocking Event Consumers`,
      },
      {
        name: '3. deployment tokens only in Skills section',
        jdSkill: 'Application Deployment',
        targetId: 'application_deployment',
        resumeText: `Aditi Sharma\naditi@example.test | +91 90000 10003\n\nSummary\nOperations analyst preparing monthly financial reconciliation spreadsheets.\n\nExperience\nAnalyst | DataCorp | 2023 - Present\n- Exported weekly spreadsheets and reconciled vendor invoices for finance.\n- Prepared slide decks summarizing quarterly operational metrics.\n\nSkills\nDocker, Kubernetes, AWS ECS, Deployment, Rollout, Canary`,
      },

      // Category 2: Tutorial or course mention
      {
        name: '4. Udemy course on Kafka retries & DLQ',
        jdSkill: 'Distributed Systems',
        targetId: 'distributed_systems',
        resumeText: `Rohan Das\nrohan.das@example.test | +91 90000 10004\n\nSummary\nTechnical support engineer troubleshooting customer portal tickets.\n\nExperience\nSupport Engineer | HelpDesk | 2023 - Present\n- Resolved customer tickets and escalated reproducible bugs for billing portal.\n- Completed a Udemy course covering Kafka retries, exponential backoff, and dead-letter queues.\n\nSkills\nCustomer Support, SQL`,
      },
      {
        name: '5. Coursera tutorial on FastAPI and Docker model serving',
        jdSkill: 'MLOps',
        targetId: 'mlops',
        resumeText: `Rohan Das\nrohan.das@example.test | +91 90000 10005\n\nSummary\nIntern learning basic Python scripting and ML fundamentals.\n\nExperience\nIntern | LabCorp | 2024 - Present\n- Assisted QA engineers with manual test data cleanup and documentation updates.\n- Followed an online tutorial using PyTorch, FastAPI, Docker, and feature-drift alerts.\n\nSkills\nPython`,
      },
      {
        name: '6. Workshop/coursework on Airflow & Snowflake ETL',
        jdSkill: 'ETL Pipelines',
        targetId: 'etl_pipelines',
        resumeText: `Rohan Das\nrohan.das@example.test | +91 90000 10006\n\nSummary\nGraduate student exploring analytics tools through weekend workshops.\n\nProjects\nWorkshop Notebook (2024)\n- Documented SQL table definitions for a sample sales spreadsheet.\n- Studied Airflow DAGs, schema validation, and Snowflake deduplication in a weekend bootcamp workshop.\n\nSkills\nPython, SQL`,
      },

      // Category 3: Negated usage
      {
        name: '7. explicitly negated idempotency and Kafka consumers',
        jdSkill: 'Distributed Systems',
        targetId: 'distributed_systems',
        resumeText: `Neha Roy\nneha@example.test | +91 90000 10007\n\nSummary\nBackend developer maintaining synchronous CRUD REST APIs.\n\nExperience\nBackend Developer | AppCo | 2022 - Present\n- Built synchronous REST endpoints in Java backed by PostgreSQL tables.\n- Never used Kafka consumers, exponential backoff retries, or idempotency keys in production.\n\nSkills\nJava, PostgreSQL`,
      },
      {
        name: '8. negated FastAPI & Docker rollout',
        jdSkill: 'MLOps',
        targetId: 'mlops',
        resumeText: `Neha Roy\nneha@example.test | +91 90000 10008\n\nSummary\nData analyst running exploratory notebooks on CSV exports.\n\nExperience\nData Analyst | AppCo | 2022 - Present\n- Generated monthly CSV summary tables using SQL and Pandas.\n- Trained offline PyTorch experiments locally; did not deploy inference endpoints with FastAPI or Docker.\n\nSkills\nPython, PyTorch`,
      },
      {
        name: '9. negated web performance optimizations',
        jdSkill: 'Web Performance Optimization',
        targetId: 'web_performance',
        resumeText: `Neha Roy\nneha@example.test | +91 90000 10009\n\nSummary\nFrontend developer building internal enterprise admin forms.\n\nExperience\nUI Developer | AppCo | 2022 - Present\n- Built multi-step admin forms and data tables in React.\n- No code splitting, lazy loading, or LCP optimization work performed.\n\nSkills\nReact, CSS`,
      },

      // Category 4: Atoms from unrelated statements / separate entries
      {
        name: '10. distributed_systems atoms split across unrelated entries (Kafka in Job A, retry button in Job B)',
        jdSkill: 'Distributed Systems',
        targetId: 'distributed_systems',
        resumeText: `Karan Mehta\nkaran@example.test | +91 90000 10010\n\nSummary\nAnalyst and frontend intern with disparate reporting and UI tasks.\n\nExperience\nData Support | BankSys | 2020 - 2022\n- Exported daily audit logs from Kafka topics to CSV files for compliance.\n\nFrontend Intern | UIStudio | 2023 - 2024\n- Added a form submit retry button on client browser timeout dialogs.\n\nSkills\nCSV, JavaScript`,
      },
      {
        name: '11. application_deployment non-deployment "hosted" + AWS billing in separate bullets',
        jdSkill: 'Application Deployment',
        targetId: 'application_deployment',
        resumeText: `Karan Mehta\nkaran@example.test | +91 90000 10011\n\nSummary\nOperations coordinator supporting engineering scheduling and finance reporting.\n\nExperience\nOperations Coordinator | CloudOrg | 2022 - Present\n- Hosted weekly engineering onboarding sessions and documented team agendas.\n- Audited monthly AWS billing spreadsheets for finance leadership.\n\nSkills\nSpreadsheets, Documentation`,
      },
      {
        name: '12. data_pipelines "streaming" video + BigQuery cost table in unrelated entries',
        jdSkill: 'ETL Pipelines',
        targetId: 'etl_pipelines',
        resumeText: `Karan Mehta\nkaran@example.test | +91 90000 10012\n\nSummary\nQA tester and billing analyst across media and advertising teams.\n\nExperience\nMedia Intern | VideoApp | 2021 - 2022\n- Tested HLS video streaming playback quality on iOS mobile devices.\n\nAnalyst | AdCo | 2023 - Present\n- Reviewed BigQuery billing invoices quarterly for marketing budget sign-off.\n\nSkills\nExcel, QA`,
      },

      // Category 5: Keyword-stuffed variants
      {
        name: '13. keyword-stuffed Summary + Skills with empty generic experience',
        jdSkill: 'Distributed Systems',
        targetId: 'distributed_systems',
        resumeText: `Vikram Nair\nvikram@example.test | +91 90000 10013\n\nSummary\nDistributed systems Kafka RabbitMQ exponential backoff retries idempotency dead-letter queue circuit breaker consensus sharding partitioning.\n\nExperience\nSoftware Trainee | GenericSoft | 2024 - Present\n- Attended daily standups and updated JIRA status tickets for senior engineers.\n- Formatted internal wiki pages in Confluence.\n\nSkills\nKafka, RabbitMQ, SQS, Retries, Idempotency, DLQ, Sharding`,
      },
      {
        name: '14. keyword-stuffed summary for web_performance',
        jdSkill: 'Web Performance Optimization',
        targetId: 'web_performance',
        resumeText: `Vikram Nair\nvikram@example.test | +91 90000 10014\n\nSummary\nCode splitting, lazy loading, tree-shaking, bundle size, LCP, FCP, CLS, INP, Lighthouse performance optimization.\n\nExperience\nIntern | SiteCorp | 2024 - Present\n- Updated copyright footer year and contact links across HTML marketing pages.\n\nSkills\nHTML, CSS, Lighthouse, LCP, Code Splitting`,
      },

      // Category 6: Learning project vs production requirement
      {
        name: '15. Academic coursework project vs Production Distributed Systems JD',
        jdSkill: 'Production Distributed Systems',
        jdText: `Senior Backend Engineer\nRequirements:\n- Production Distributed Systems (5+ years of experience)\n- High-scale fault-tolerant message processing`,
        targetId: 'distributed_systems',
        resumeText: `Pooja Kulkarni\npooja@example.test | +91 90000 10015\n\nSummary\nComputer science student working on distributed systems coursework assignments.\n\nAcademic Projects\nCoursework Queue Simulator (2024)\n- Built a learning exercise using Kafka consumer retries and dead-letter queues for distributed systems homework.\n\nSkills\nJava, Kafka`,
      },
      {
        name: '16. Learning ML project vs Production Model Deployment JD',
        jdSkill: 'MLOps',
        jdText: `ML Platform Engineer\nRequirements:\n- Production MLOps (4+ years of experience)\n- Live traffic inference serving`,
        targetId: 'mlops',
        resumeText: `Pooja Kulkarni\npooja@example.test | +91 90000 10016\n\nSummary\nGraduate student experimenting with offline machine learning demos.\n\nPersonal Project\nClass ML Demo (2024)\n- Learning exercise serving a toy PyTorch classifier with FastAPI and Docker on localhost.\n\nSkills\nPython, PyTorch, FastAPI, Docker`,
      },

      // Category 7: Synonym rewording without true composite mechanism
      {
        name: '17. synchronous SMTP email script without queue/broker or retry semantics',
        jdSkill: 'Asynchronous Processing',
        targetId: 'async_processing',
        resumeText: `Siddharth Rao\nsiddharth@example.test | +91 90000 10017\n\nSummary\nBackend developer writing synchronous notification utilities in Python.\n\nExperience\nDeveloper | MailOrg | 2023 - Present\n- Wrote Python scripts to send synchronous SMTP confirmation emails when users register.\n- Logged delivery timestamps into flat text files.\n\nSkills\nPython, SMTP`,
      },
      {
        name: '18. UI color/typography refactor without code splitting/lazy loading/Web Vitals',
        jdSkill: 'Web Performance Optimization',
        targetId: 'web_performance',
        resumeText: `Siddharth Rao\nsiddharth@example.test | +91 90000 10018\n\nSummary\nFrontend developer focused on CSS design tokens and component styling.\n\nExperience\nFrontend Developer | MailOrg | 2023 - Present\n- Refactored button color palette and typography tokens across React components.\n- Standardized modal spacing across mobile breakpoints.\n\nSkills\nReact, CSS, Tailwind CSS`,
      },
    ];

    expect(cases.length).toBeGreaterThanOrEqual(15);

    const failures: string[] = [];
    for (const tc of cases) {
      const jdText =
        tc.jdText ??
        `Software Engineer\nRequirements:\n- ${tc.jdSkill}`;
      const res = runAtsEngine(tc.resumeText, jdText);
      if (!res.success) {
        failures.push(`${tc.name}: engine failed (${res.error}: ${res.message})`);
        continue;
      }
      const skill = res.result.skillResults.find((s) => s.skillId === tc.targetId);
      if (!skill) {
        failures.push(`${tc.name}: skillResult missing`);
        continue;
      }
      if (skill.status === 'inferred' || skill.matchResult?.matchMethod === 'INFERRED') {
        failures.push(`${tc.name}: leaked INFERRED (${skill.matchResult?.explanation})`);
      }
      if (skill.status === 'verified') {
        failures.push(`${tc.name}: leaked VERIFIED (${skill.matchResult?.explanation})`);
      }
    }
    expect(failures).toEqual([]);
  });
});
