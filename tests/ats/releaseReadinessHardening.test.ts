import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import type { AuditEntry } from '../../src/domain/types';
import { runAtsEngine, runAtsWithShadowDiagnostics } from '../../src/features/ats/engine';
import { buildDossierModel } from '../../src/features/dossier/dossierModel';
import { generateDocxDossier } from '../../src/features/dossier/exportDocx';
import { generateMarkdownDossier } from '../../src/features/dossier/exportDossier';
import { generatePdfDossier } from '../../src/features/dossier/exportPdf';
import { KnowledgeGovernanceRegistry } from '../../src/features/ats/v51/knowledge/knowledgeGovernance';
import JSZip from 'jszip';

const FIXTURES = path.resolve(process.cwd(), 'tests/fixtures/golden');
const readGoldenFixture = (name: string) =>
  fs.readFileSync(path.join(FIXTURES, name), 'utf-8').replace(/\r\n?/g, '\n');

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
      resumeText: params.resumeText,
      jdText: params.jdText,
      normalizedCompetencyReport: params.normalizedReport,
    },
    recommendations: [],
  } as unknown as AuditEntry;
}

describe('Release Readiness Hardening — Cross-Domain, Performance, Security & Export Content', () => {
  it('1. Verifies exact scope of golden_engine_outputs.json differences', () => {
    const saved = JSON.parse(
      fs.readFileSync(path.resolve(process.cwd(), 'tests/__goldens__/golden_engine_outputs.json'), 'utf-8')
    );
    const jdB = readGoldenFixture('golden_jd_01_backend_sde.txt');
    const jdF = readGoldenFixture('golden_jd_02_frontend_react.txt');
    const r1 = readGoldenFixture('golden_resume_01_single_column.txt');
    const r5 = readGoldenFixture('golden_resume_05_stuffed_skills.txt');
    const r6 = readGoldenFixture('golden_resume_06_weak_fresher.txt');
    const r7 = readGoldenFixture('golden_resume_07_strong_fresher.txt');

    const cases = [
      ['ats_single_backend', r1, jdB],
      ['ats_single_frontend', r1, jdF],
      ['ats_stuffed_backend', r5, jdB],
      ['ats_weak_backend', r6, jdB],
      ['ats_strong_backend', r7, jdB],
    ] as const;

    const changedPaths: string[] = [];
    for (const [k, r, j] of cases) {
      const cur: any = runAtsEngine(r, j, { targetTier: 'top_product', experienceLevel: '1-3', skipAi: true });
      const s: any = saved[k];
      if (cur?.result?.canonicalResult) delete cur.result.canonicalResult.timestamp;
      if (s?.result?.canonicalResult) delete s.result.canonicalResult.timestamp;

      expect(cur.result.score).toBe(s.result.score);
      expect(JSON.stringify(cur.result.skillResults)).toBe(JSON.stringify(s.result.skillResults));

      for (const key of new Set([...Object.keys(cur.result || {}), ...Object.keys(s.result || {})])) {
        if (JSON.stringify(cur.result[key]) !== JSON.stringify(s.result[key])) {
          changedPaths.push(`${k}.${key}`);
        }
      }
    }
    console.log('[GOLDEN_DIFF_KEYS]', JSON.stringify(changedPaths));
    expect(
      changedPaths.every(
        p => p.endsWith('.learningPath') || p.endsWith('.reportState')
      )
    ).toBe(true);
  });

  it('2. Multi-tier Performance & Memory Benchmark (small, medium, large, xlarge)', { timeout: 15000 }, () => {
    const jd = `Senior Platform Engineer
Required:
- Go AND PostgreSQL AND Docker AND Kubernetes
- Distributed systems, Redis caching, CI/CD, Terraform
Preferred:
- Kafka OR RabbitMQ`;

    const makeResume = (bullets: number) => {
      const lines = [
        'Priya Sharma',
        'priya@example.com | +91 9876543210 | github.com/priya-dev',
        '',
        'Summary',
        'Senior Backend Engineer with 5 years of experience in Go, PostgreSQL, Docker, and Kubernetes.',
        '',
        'Experience',
        'Senior Backend Engineer, CloudScale (Jan 2021 - Jan 2026)',
      ];
      const templates = [
        '- Architected Go and PostgreSQL microservices handling 5,000 req/s with 99.95% uptime.',
        '- Deployed Dockerized APIs on Kubernetes with Redis caching, reducing p95 latency by 42%.',
        '- Built Kafka event pipelines and Terraform modules with automated CI/CD integration tests.',
        '- Led incident response and observability dashboards across distributed backend clusters.',
      ];
      for (let i = 0; i < bullets; i++) {
        lines.push(templates[i % templates.length].replace('5,000', `${5000 + i}`));
      }
      lines.push('', 'Skills', 'Go, PostgreSQL, Docker, Kubernetes, Redis, Kafka, Terraform, CI/CD, Git');
      return lines.join('\n');
    };

    const tiers = [
      { name: 'small', bullets: 4, maxShadowMs: 1500 },
      { name: 'medium', bullets: 20, maxShadowMs: 2500 },
      { name: 'large', bullets: 60, maxShadowMs: 5000 },
      { name: 'xlarge', bullets: 140, maxShadowMs: 10000 },
    ];

    const results: Array<{
      tier: string;
      chars: number;
      v5Ms: number;
      totalBundleMs: number;
      v51OverheadMs: number;
      heapDeltaMb: number;
    }> = [];

    for (const t of tiers) {
      const resume = makeResume(t.bullets);
      const t0 = performance.now();
      const v5Only = runAtsEngine(resume, jd, { targetTier: 'top_product', experienceLevel: '3-5', skipAi: true });
      const v5Ms = Math.round((performance.now() - t0) * 100) / 100;

      const memBefore = process.memoryUsage().heapUsed;
      const t1 = performance.now();
      const bundle = runAtsWithShadowDiagnostics(resume, jd, {
        targetTier: 'top_product',
        experienceLevel: '3-5',
        skipAi: true,
      });
      const totalBundleMs = Math.round((performance.now() - t1) * 100) / 100;
      const memAfter = process.memoryUsage().heapUsed;

      expect(v5Only.success).toBe(true);
      expect(bundle.shadow.status).toBe('SUCCEEDED');
      if (bundle.shadow.status === 'SUCCEEDED') {
        expect(
          bundle.shadow.evaluation.shadowScore.score_trace.some(
            tr => tr.pillar_id === 'evidence_quality' && tr.formula_inputs.plan_applied === true
          )
        ).toBe(true);
      }

      results.push({
        tier: t.name,
        chars: resume.length,
        v5Ms,
        totalBundleMs,
        v51OverheadMs: Math.round((totalBundleMs - v5Ms) * 100) / 100,
        heapDeltaMb: Math.round(((memAfter - memBefore) / (1024 * 1024)) * 100) / 100,
      });
    }

    console.log('[PERF_BENCHMARK]', JSON.stringify(results));
    for (let i = 0; i < tiers.length; i++) {
      expect(results[i].totalBundleMs).toBeLessThan(tiers[i].maxShadowMs);
    }
  });

  it('3. Cross-domain E2E coverage across 12 job families and adversarial contexts', () => {
    const pad = (name: string, role: string, org: string, bullets: string[], skills: string) =>
      `${name}\n${name.toLowerCase().replace(/\s+/g, '.')}@example.com | +91 9876543210\n\nSummary\nExperienced ${role} delivering reliable, measurable systems and cross-functional outcomes in production.\n\nEducation\nB.Tech / B.S., State University, 2021\n\nExperience\n${role}, ${org} (Jan 2022 - Jan 2025)\n${bullets.join('\n')}\n\nSkills\n${skills}`;

    const domainCases = [
      {
        name: 'Software Backend',
        jd: 'Backend Engineer\nRequired:\n- Go\n- PostgreSQL\n- Docker',
        resume: pad('Asha Rao', 'Backend Engineer', 'Acme', ['- Built Go and PostgreSQL APIs in Docker handling 2,000 req/s with 99.9% uptime.', '- Reduced database query latency by 35% through index optimization.'], 'Go, PostgreSQL, Docker'),
      },
      {
        name: 'Frontend UI',
        jd: 'Frontend Engineer\nRequired:\n- React\n- TypeScript\n- Tailwind CSS',
        resume: pad('Kabir Mehta', 'Frontend Engineer', 'PixelCo', ['- Engineered React and TypeScript design system with Tailwind CSS reducing bundle size by 25%.', '- Built accessible component library used across 8 web apps.'], 'React, TypeScript, Tailwind CSS'),
      },
      {
        name: 'Data / ML',
        jd: 'Machine Learning Engineer\nRequired:\n- Python\n- PyTorch\n- SQL',
        resume: pad('Neha Verma', 'ML Engineer', 'DataLab', ['- Trained PyTorch NLP models in Python with SQL feature pipelines improving F1 by 12%.', '- Deployed batch inference jobs processing 1M records daily.'], 'Python, PyTorch, SQL'),
      },
      {
        name: 'Cybersecurity',
        jd: 'Security Engineer\nRequired:\n- SIEM\n- Vulnerability Management\n- Incident Response',
        resume: pad('Rohan Das', 'Security Engineer', 'SecOps', ['- Led SIEM alert triage, vulnerability management, and incident response playbooks reducing MTTR by 30%.', '- Automated security posture audits across cloud accounts.'], 'SIEM, Vulnerability Management, Incident Response'),
      },
      {
        name: 'Embedded Firmware',
        jd: 'Embedded Firmware Engineer\nRequired:\n- C\n- RTOS\n- SPI',
        resume: pad('Vikram Nair', 'Firmware Engineer', 'IoTWorks', ['- Developed C firmware on FreeRTOS with SPI sensor drivers for low-power telemetry.', '- Reduced sleep current draw by 40% via DMA scheduling.'], 'C, RTOS, SPI'),
      },
      {
        name: 'Mobile Engineering',
        jd: 'Mobile Engineer\nRequired:\n- Kotlin\n- Swift\n- Jetpack Compose',
        resume: pad('Ananya Sen', 'Mobile Engineer', 'AppCraft', ['- Built Android apps in Kotlin and Jetpack Compose plus iOS modules in Swift.', '- Improved crash-free sessions to 99.7% across 200k MAU.'], 'Kotlin, Swift, Jetpack Compose'),
      },
      {
        name: 'Finance & Accounting',
        jd: 'Financial Analyst\nRequired:\n- Financial Modeling\n- Valuation\n- GAAP',
        resume: pad('Siddharth Joshi', 'Financial Analyst', 'FinCorp', ['- Built DCF valuation and financial modeling workbooks compliant with GAAP.', '- Delivered quarterly variance reporting for $50M operating budgets.'], 'Financial Modeling, Valuation, GAAP'),
      },
      {
        name: 'Operations & Supply Chain',
        jd: 'Operations Manager\nRequired:\n- Supply Chain\n- Six Sigma\n- SLA Management',
        resume: pad('Meera Iyer', 'Operations Manager', 'LogiFlow', ['- Directed supply chain workflows using Six Sigma and SLA management reducing delays by 22%.', '- Coordinated 12 regional fulfillment hubs with 99.1% on-time delivery.'], 'Supply Chain, Six Sigma, SLA Management'),
      },
      {
        name: 'Product & Business',
        jd: 'Product Manager\nRequired:\n- Product Roadmap\n- Stakeholder Management\n- KPIs',
        resume: pad('Arjun Kapoor', 'Product Manager', 'SaaSHub', ['- Owned product roadmap, stakeholder management, and quarterly KPIs for 3 B2B lines.', '- Launched self-serve onboarding increasing activation by 18%.'], 'Product Roadmap, Stakeholder Management, KPIs'),
      },
      {
        name: 'UX & Research',
        jd: 'UX Researcher\nRequired:\n- Usability Testing\n- Figma\n- User Interviews',
        resume: pad('Diya Patel', 'UX Researcher', 'DesignStudio', ['- Conducted usability testing and user interviews, prototyping flows in Figma.', '- Synthesized 40+ customer sessions into actionable IA improvements.'], 'Usability Testing, Figma, User Interviews'),
      },
      {
        name: 'Leadership & People Management',
        jd: 'Engineering Manager\nRequired:\n- People Management\n- Hiring\n- Performance Reviews',
        resume: pad('Karan Malhotra', 'Engineering Manager', 'ScaleTech', ['- Led people management, hiring, and performance reviews for 14 engineers.', '- Retained 95% of senior staff across two annual review cycles.'], 'People Management, Hiring, Performance Reviews'),
      },
      {
        name: 'Redacted / Negated / Hypothetical',
        jd: 'Backend Engineer\nRequired:\n- Rust\n- Go',
        resume: pad('REDACTED', 'Software Intern', 'BetaCo', ['- Planning to learn Rust in the future; have not used Go in production.', '- Assisted team with documentation and local test scripts.'], 'Git'),
      },
    ];

    for (const c of domainCases) {
      const res = runAtsWithShadowDiagnostics(c.resume, c.jd, {
        targetTier: 'standard',
        experienceLevel: '1-3',
        skipAi: true,
      });
      expect(res.v5Response.success, `Failed domain ${c.name}`).toBe(true);
      expect(res.shadow.status, `Shadow failed domain ${c.name}`).toBe('SUCCEEDED');
      if (res.shadow.status === 'SUCCEEDED') {
        expect(res.shadow.evaluation.normalizedReport.schema_version).toBe(
          'v5.1.9-normalized-report'
        );
      }
    }
  });

  it('4. Verifies actual PDF, DOCX, and Markdown export content + Unicode + zero session leakage', async () => {
    const jd = 'Backend Engineer\nRequired:\n- Go\n- PostgreSQL';
    const resume = `José Álvarez-García\njose@example.com | +34 600123456\n\nSummary\nSenior backend engineer building distributed Go and PostgreSQL services.\n\nEducation\nB.S. Computer Science, Madrid Tech, 2020\n\nExperience\nBackend Engineer, Nimbus Systems (Jan 2022 - Jan 2025)\n- Engineered Go and PostgreSQL services handling 3,000 req/s with 99.9% uptime and very long architecture descriptions covering distributed consensus, observability, and zero-downtime schema migrations across multi-region clusters.\n\nSkills\nGo, PostgreSQL`;

    const bundle = runAtsWithShadowDiagnostics(resume, jd, {
      targetTier: 'top_product',
      experienceLevel: '1-3',
      skipAi: true,
    });
    expect(bundle.v5Response.success).toBe(true);
    expect(bundle.shadow.status).toBe('SUCCEEDED');
    if (!bundle.v5Response.success || bundle.shadow.status !== 'SUCCEEDED') return;

    const audit = makeAuditEntry({
      id: 'audit_hardening_unicode',
      resumeText: resume,
      jdText: jd,
      candidateName: 'José Álvarez-García',
      v5Result: bundle.v5Response.result,
      normalizedReport: bundle.shadow.evaluation.normalizedReport,
    });

    const dossier = buildDossierModel({
      entry: audit,
      baseline: null,
      resumeText: resume,
      jdText: jd,
    });
    expect(dossier.experimentalCompetencyIntelligence).toBeTruthy();

    const md = generateMarkdownDossier(dossier);
    expect(md).toContain('Experimental V5.1 Competency Intelligence');
    expect(md).toContain('HEURISTIC_EXPERIMENTAL');
    expect(md).toContain('José Álvarez-García');
    expect(md).not.toContain('session_user_id');

    const docxBytes = await generateDocxDossier(dossier);
    const zip = await JSZip.loadAsync(docxBytes);
    const docXml = await zip.file('word/document.xml')?.async('string');
    expect(docXml).toBeTruthy();
    expect(docXml).toContain('EXPERIMENTAL V5.1 COMPETENCY INTELLIGENCE');
    expect(docXml).toContain('José Álvarez-García (RESOLVED)');
    expect(docXml).toContain('HEURISTIC_EXPERIMENTAL');
    expect(docXml).not.toContain('session_user_id');

    const pdfBytes = await generatePdfDossier(dossier);
    const pdfTextRaw = Buffer.from(pdfBytes).toString('latin1');
    expect(pdfBytes.byteLength).toBeGreaterThan(1000);
    expect(pdfTextRaw.startsWith('%PDF-')).toBe(true);
    expect(pdfTextRaw).toContain('%%EOF');

    const pdfjsLib = await import('pdfjs-dist/legacy/build/pdf.mjs');
    const loadingTask = pdfjsLib.getDocument({ data: pdfBytes, disableWorker: true } as any);
    const pdfDoc = await loadingTask.promise;
    const pageTexts: string[] = [];
    for (let p = 1; p <= pdfDoc.numPages; p++) {
      const page = await pdfDoc.getPage(p);
      const content = await page.getTextContent();
      pageTexts.push(content.items.map((it: any) => it.str).join(' '));
    }
    const extractedPdfText = pageTexts.join('\n');
    expect(extractedPdfText.toUpperCase()).toContain('EXPERIMENTAL V5.1 COMPETENCY INTELLIGENCE');
    expect(extractedPdfText.toUpperCase()).toContain('NOT HUMAN-CALIBRATED');
    expect(extractedPdfText).toContain('HEURISTIC_EXPERIMENTAL');
    expect(extractedPdfText).toContain('José Álvarez-García');
    expect(extractedPdfText).toContain('PostgreSQL');
    expect(extractedPdfText).toContain('SATISFIED');
    expect(extractedPdfText).not.toContain('session_user_id');
  });

  it('5. Security & Untrusted Input Hardening (XSS/HTML, null bytes, malformed packs, ReDoS)', () => {
    const kb = new KnowledgeGovernanceRegistry();
    const badPack = kb.registerKnowledgePack({ packId: '', invalidField: true });
    expect(badPack.accepted).toBe(false);
    expect(badPack.errors.length).toBeGreaterThan(0);

    const adversarialResume = `Test\u0000User <script>alert(1)</script>\nExperience\nEngineer, Co (Jan 2023 - Jan 2025)\n- Built ${'Go '.repeat(120)}services.`;
    const adversarialJd = `Backend <img src=x onerror=alert(1)>\nRequired:\n- ${'PostgreSQL '.repeat(40)}`;
    const t0 = performance.now();
    const res = runAtsWithShadowDiagnostics(adversarialResume, adversarialJd, { skipAi: true });
    const elapsed = performance.now() - t0;
    expect(elapsed).toBeLessThan(2000);
    expect(res.shadow.status === 'SUCCEEDED' || res.shadow.status === 'NOT_EXECUTED').toBe(true);
  });

  it('6. Alias Matching Correctness Parity, Cache Invalidation & Controlled Benchmark', { timeout: 30000 }, () => {
    const referenceMatchAliasPairs = (text: string, kb: KnowledgeGovernanceRegistry) => {
      const out: Array<{ id: string; alias: string; matchedText: string }> = [];
      for (const entry of kb.getSortedAliasPairs()) {
        const escaped = entry.alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const pat = new RegExp(`(?<![A-Za-z0-9+#.])${escaped}(?![A-Za-z0-9+#]|\\.[A-Za-z0-9])`, 'i');
        const m = text.match(pat);
        if (m) out.push({ id: entry.id, alias: entry.alias, matchedText: m[0] });
      }
      return out;
    };

    const kb = new KnowledgeGovernanceRegistry();
    const edgeInputs = [
      'Built C++, C#, .NET, and Node.js services with PostgreSQL and SQL.',
      'Java vs JavaScript; Go vs Google; Rust vs Trusted; R vs React; Docker/Kubernetes.',
      'Case variations: POSTGRESQL, typescript, PyTorch, kubernetes, gRPC, CI/CD.',
      'Punctuation: (Python), [Redis], "GraphQL", Kafka; Terraform.',
      'Partial non-matches: golang_fake, reactivate, sqlserver_custom_nope, rustacean.',
    ];

    for (const input of edgeInputs) {
      const ref = referenceMatchAliasPairs(input, kb);
      const opt = kb.findMatchingAliasPairs(input).map(m => ({
        id: m.entry.id,
        alias: m.entry.alias,
        matchedText: m.matchedText,
      }));
      expect(opt).toEqual(ref);
    }

    // Cache invalidation check after registerKnowledgePack
    const customTerm = 'QuantumLedgerEngineX9';
    expect(kb.findMatchingAliasPairs(`Built ${customTerm} pipelines.`).some(m => m.entry.id === 'quantum_ledger_x9')).toBe(false);
    const regResult = kb.registerKnowledgePack({
      packId: 'test_pack_alias_invalidation',
      packVersion: '1.0.0',
      domain: 'databases',
      skills: [
        {
          id: 'quantum_ledger_x9',
          canonicalName: customTerm,
          domain: 'databases',
          skillFamily: 'databases',
          aliases: ['QLE-X9'],
          matchMode: 'exact-token',
        },
      ],
    });
    expect(regResult.accepted).toBe(true);
    const afterPackRef = referenceMatchAliasPairs(`Deployed ${customTerm} and QLE-X9.`, kb);
    const afterPackOpt = kb.findMatchingAliasPairs(`Deployed ${customTerm} and QLE-X9.`).map(m => ({
      id: m.entry.id,
      alias: m.entry.alias,
      matchedText: m.matchedText,
    }));
    expect(afterPackOpt).toEqual(afterPackRef);
    expect(afterPackOpt.some(m => m.id === 'quantum_ledger_x9')).toBe(true);

    // Controlled matcher-only benchmark: Cold + Warm (15 reps) across 4 tiers
    const aliasCount = kb.getSortedAliasPairs().length;
    const baseLine = '- Engineered Go, PostgreSQL, Docker, Kubernetes, Redis, Kafka, Terraform, TypeScript, React, and CI/CD pipelines reducing p95 latency by 35%.';
    const workloads = [
      { tier: 'small', text: baseLine },
      { tier: 'medium', text: Array.from({ length: 8 }, () => baseLine).join('\n') },
      { tier: 'large', text: Array.from({ length: 30 }, () => baseLine).join('\n') },
      { tier: 'xlarge', text: Array.from({ length: 80 }, () => baseLine).join('\n') },
    ];

    const percentile = (sorted: number[], p: number) => sorted[Math.min(sorted.length - 1, Math.floor((sorted.length - 1) * p))];
    const round3 = (n: number) => Math.round(n * 1000) / 1000;

    // Cold run on a fresh KnowledgeGovernanceRegistry
    const freshKb = new KnowledgeGovernanceRegistry();
    const coldRefStart = performance.now();
    const coldRefMatches = referenceMatchAliasPairs(workloads[0].text, freshKb).length;
    const coldRefMs = round3(performance.now() - coldRefStart);

    const freshKb2 = new KnowledgeGovernanceRegistry();
    const coldOptStart = performance.now();
    const coldOptMatches = freshKb2.findMatchingAliasPairs(workloads[0].text).length;
    const coldOptMs = round3(performance.now() - coldOptStart);
    expect(coldOptMatches).toBe(coldRefMatches);

    const benchRows: Array<Record<string, unknown>> = [];
    for (const w of workloads) {
      const refTimes: number[] = [];
      const optTimes: number[] = [];
      let matchCount = 0;
      const memBefore = process.memoryUsage().heapUsed;
      for (let r = 0; r < 15; r++) {
        const tRef = performance.now();
        const refRes = referenceMatchAliasPairs(w.text, kb);
        refTimes.push(performance.now() - tRef);

        const tOpt = performance.now();
        const optRes = kb.findMatchingAliasPairs(w.text);
        optTimes.push(performance.now() - tOpt);
        matchCount = optRes.length;
        expect(optRes.length).toBe(refRes.length);
      }
      const memAfter = process.memoryUsage().heapUsed;
      refTimes.sort((a, b) => a - b);
      optTimes.sort((a, b) => a - b);
      const refMedian = round3(percentile(refTimes, 0.5));
      const optMedian = round3(percentile(optTimes, 0.5));
      benchRows.push({
        tier: w.tier,
        chars: w.text.length,
        aliasCount,
        matchCount,
        refMedianMs: refMedian,
        refP95Ms: round3(percentile(refTimes, 0.95)),
        optMedianMs: optMedian,
        optP95Ms: round3(percentile(optTimes, 0.95)),
        speedupX: round3(refMedian / Math.max(0.001, optMedian)),
        heapDeltaKb: Math.round((memAfter - memBefore) / 1024),
      });
      expect(optMedian).toBeLessThan(refMedian);
    }
    console.log('[ALIAS_BENCHMARK]', JSON.stringify({ coldRefMs, coldOptMs, coldMatches: coldOptMatches, tiers: benchRows }));
  });
});
