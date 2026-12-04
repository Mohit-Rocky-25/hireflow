import { describe, it, expect } from 'vitest';
import { analyzeBullet, isWeakBulletWording } from '../../src/features/ats/engine/bulletAnalyzer';
import { extractMetricsFromText } from '../../src/features/ats/engine/metricExtractor';
import { analyzeJobDescription } from '../../src/features/ats/engine/jdAnalyzer';
import { extractSeniorityRequirements } from '../../src/features/ats/engine/seniorityMatcher';
import { runAtsEngine } from '../../src/features/ats/engine';
import { CORPUS_PAIRS } from './corpus/pairs';
import { BENCHMARK_B_V2_DATAFLOW_RESUME, BENCHMARK_B_JD } from '../../src/features/ats/fixtures/benchmarkFixtures';

describe('Phase 17.2 — Checks A, B, C, D Verification Suite', () => {
  it('CHECK A.1: weak bullet classification depends strictly on wording, decoupled from quantification', () => {
    const strongNoMetric = analyzeBullet('Implemented PostgreSQL partitioning and connection pooling.');
    expect(strongNoMetric.hasStrongVerb).toBe(true);
    expect(strongNoMetric.hasMetric).toBe(false);
    expect(isWeakBulletWording(strongNoMetric)).toBe(false);

    const weakWithMetric = analyzeBullet('Responsible for reducing API error rate by 45% across endpoints.');
    expect(weakWithMetric.hasWeakPhrase).toBe(true);
    expect(weakWithMetric.hasMetric).toBe(true);
    expect(isWeakBulletWording(weakWithMetric)).toBe(true);
    expect(weakWithMetric.score).toBeLessThan(60);

    for (const phrase of [
      'Contributed to backend API endpoints for payments.',
      'Participated in weekly sprint code reviews.',
      'Assisted with deploying containers to staging.',
      'Helped team troubleshoot database locks.',
      'Responsible for managing cloud deployments.',
      'Worked on microservices orchestration.',
      'No strong verb REST APIs and caching.',
    ]) {
      const ba = analyzeBullet(phrase);
      expect(isWeakBulletWording(ba), phrase).toBe(true);
    }
  });

  it('CHECK A.2: fixes p08 LCP & bundle size extraction and supports ms, s, min, hours, %, x, from-to, reduced-by', () => {
    const p08Bullet = 'Reduced Largest Contentful Paint (LCP) from 3.4s to 1.6s and cut JS bundle size by 38%.';
    const p08Metrics = extractMetricsFromText(p08Bullet);
    const rangeM = p08Metrics.find((m) => m.baselineValue === 3.4 && m.resultValue === 1.6);
    const deltaM = p08Metrics.find((m) => m.unit === '%' && m.value === 38);
    expect(rangeM).toBeDefined();
    expect(rangeM?.unit).toBe('seconds');
    expect(rangeM?.polarity).toBe('POSITIVE');
    expect(rangeM?.calculatedRelativeChange).toBeCloseTo(52.94, 1);
    expect(deltaM).toBeDefined();
    expect(deltaM?.polarity).toBe('POSITIVE');

    const p08Pair = CORPUS_PAIRS.find((p) => p.id.startsWith('p08_'))!;
    const p08Eng = runAtsEngine(p08Pair.resume.text, p08Pair.jd.text);
    expect(p08Eng.success).toBe(true);
    if (p08Eng.success) {
      expect(p08Eng.result.audit.metricsRatio).toBe(0.25);
    }

    const metricCases: Array<{ text: string; expectedUnit: string; expectedVal?: number }> = [
      { text: 'Reduced p95 latency from 420 ms to 280 ms in API gateway.', expectedUnit: 'ms' },
      { text: 'Cut cold start from 3.4s to 1.6s in serverless functions.', expectedUnit: 'seconds' },
      { text: 'Reduced batch runtime from 45 min to 12 min via indexing.', expectedUnit: 'minutes' },
      { text: 'Cut nightly ETL job from 4 hours to 38 minutes.', expectedUnit: 'minutes' },
      { text: 'Achieved 99.95% uptime across core payment endpoints.', expectedUnit: '%', expectedVal: 99.95 },
      { text: 'Improved throughput 3.5x speedup via lock-free ring buffer.', expectedUnit: 'x', expectedVal: 3.5 },
      { text: 'Reduced cloud spend by 32% using spot instances.', expectedUnit: '%', expectedVal: 32 },
      { text: 'Serving 2.5M daily active users on multi-region cluster.', expectedUnit: 'users', expectedVal: 2500000 },
    ];
    for (const mc of metricCases) {
      const m = extractMetricsFromText(mc.text);
      expect(m.length, mc.text).toBeGreaterThan(0);
      expect(m[0].unit, mc.text).toBe(mc.expectedUnit);
      if (mc.expectedVal !== undefined) {
        expect(m[0].value ?? m[0].resultValue, mc.text).toBe(mc.expectedVal);
      }
    }
  });

  it('CHECK B: enforces statement-level composite inference and rejects 12+ within-entry hard negatives', () => {
    // 1. Positive statement-level pairs p03, p18, p45 remain INFERRED; p11 monitoring+rollout no longer leaks INFERRED
    for (const [pref, skillId, expectInferred] of [
      ['p03_', 'distributed_systems', true],
      ['p11_', 'application_deployment', false],
      ['p18_', 'distributed_systems', true],
      ['p45_', 'application_deployment', true],
    ] as const) {
      const pair = CORPUS_PAIRS.find((p) => p.id.startsWith(pref))!;
      const res = runAtsEngine(pair.resume.text, pair.jd.text);
      expect(res.success).toBe(true);
      if (!res.success) continue;
      const sk = res.result.skillResults.find((s) => s.skillId === skillId);
      if (expectInferred) {
        expect(sk?.status, `${pref} ${skillId}`).toBe('inferred');
      } else {
        expect(sk?.status, `${pref} ${skillId}`).not.toBe('inferred');
      }
    }

    // 2. 12 within-entry hard negatives
    const withinEntryCases: Array<{ name: string; jdSkill: string; targetId: string; resume: string }> = [
      {
        name: 'B1. same-job different bullets: Kafka ingest + HTTP retry',
        jdSkill: 'Distributed Systems',
        targetId: 'distributed_systems',
        resume: `Candidate One\nc1@example.test\n\nSummary\nSoftware developer working on internal tools.\n\nExperience\nEngineer | Acme | 2022 - Present\n- Built telemetry exporter reading metrics from Kafka topics.\n- Added HTTP client retry configuration for billing form.\n\nSkills\nSQL, Python`,
      },
      {
        name: 'B2. same-job different bullets: Docker + rollout inside monitoring',
        jdSkill: 'Application Deployment',
        targetId: 'application_deployment',
        resume: `Candidate Two\nc2@example.test\n\nSummary\nML engineer evaluating offline ranking models.\n\nExperience\nML Engineer | VisionCo | 2022 - Present\n- Containerized local evaluation notebook using FastAPI and Docker.\n- Implemented feature-drift monitoring and automated model evaluation gates before rollout.\n\nSkills\nPython, Docker`,
      },
      {
        name: 'B3. same-job different bullets: Celery + async UI modal',
        jdSkill: 'Asynchronous Processing',
        targetId: 'async_processing',
        resume: `Candidate Three\nc3@example.test\n\nSummary\nDeveloper building internal portals.\n\nExperience\nDeveloper | Acme | 2022 - Present\n- Configured Celery dependencies in legacy repo maintenance.\n- Built asynchronous loading spinner state in React modal.\n\nSkills\nReact, Python`,
      },
      {
        name: 'B4. same-job different bullets: code splitting vs unrelated Lighthouse audit',
        jdSkill: 'Web Performance Optimization',
        targetId: 'web_performance',
        resume: `Candidate Four\nc4@example.test\n\nSummary\nFrontend engineer building dashboards.\n\nExperience\nDeveloper | WebCo | 2022 - Present\n- Enabled route code splitting template in Vite config.\n- Documented Lighthouse audit screenshots in Confluence.\n\nSkills\nReact, Vite`,
      },
      {
        name: 'B5. evaluated messaging tools with retries in same bullet',
        jdSkill: 'Distributed Systems',
        targetId: 'distributed_systems',
        resume: `Candidate Five\nc5@example.test\n\nSummary\nBackend engineer researching messaging systems.\n\nExperience\nDeveloper | Acme | 2022 - Present\n- Evaluated Kafka and RabbitMQ with exponential backoff retries and dead-letter queues for architecture RFC.\n\nSkills\nJava, SQL`,
      },
      {
        name: 'B6. considered async queue tools in same bullet',
        jdSkill: 'Asynchronous Processing',
        targetId: 'async_processing',
        resume: `Candidate Six\nc6@example.test\n\nSummary\nBackend engineer researching queues.\n\nExperience\nDeveloper | Acme | 2022 - Present\n- Considered SQS and background workers with non-blocking event consumers before keeping synchronous jobs.\n\nSkills\nPython`,
      },
      {
        name: 'B7. monitored rollout health on Kubernetes',
        jdSkill: 'Application Deployment',
        targetId: 'application_deployment',
        resume: `Candidate Seven\nc7@example.test\n\nSummary\nQA engineer monitoring staging clusters.\n\nExperience\nQA Engineer | CloudCo | 2022 - Present\n- Monitored Kubernetes canary rollout dashboards during release windows.\n\nSkills\nGrafana, Prometheus`,
      },
      {
        name: 'B8. wrote tests for deployment scripts on AWS',
        jdSkill: 'Application Deployment',
        targetId: 'application_deployment',
        resume: `Candidate Eight\nc8@example.test\n\nSummary\nQA engineer writing smoke tests.\n\nExperience\nQA Engineer | CloudCo | 2022 - Present\n- Wrote pytest smoke tests for AWS deployment verification checks.\n\nSkills\nPython, pytest`,
      },
      {
        name: 'B9. internal tutorial inside experience entry',
        jdSkill: 'Distributed Systems',
        targetId: 'distributed_systems',
        resume: `Candidate Nine\nc9@example.test\n\nSummary\nDeveloper upskilling in messaging.\n\nExperience\nJunior Dev | Acme | 2023 - Present\n- Built Kafka event consumers with exponential backoff retries in an internal engineering tutorial.\n\nSkills\nJava`,
      },
      {
        name: 'B10. workshop inside experience entry for ETL',
        jdSkill: 'ETL Pipelines',
        targetId: 'etl_pipelines',
        resume: `Candidate Ten\nc10@example.test\n\nSummary\nAnalyst attending internal workshops.\n\nExperience\nAnalyst | DataCo | 2023 - Present\n- Built Airflow DAGs with Snowflake schema validation during a company workshop.\n\nSkills\nSQL`,
      },
      {
        name: 'B11. keyword-stuffed bullet without engineering action verb',
        jdSkill: 'Distributed Systems',
        targetId: 'distributed_systems',
        resume: `Candidate Eleven\nc11@example.test | +91 90000 10021\n\nSummary\nSoftware trainee supporting enterprise documentation and agile sprint board administration.\n\nExperience\nTrainee | Acme Systems | 2023 - Present\n- Attended daily standup meetings and updated sprint tracking tickets in JIRA.\n- Kafka, RabbitMQ, SQS, exponential backoff, retries, idempotency, dead-letter queue, sharding.\n\nSkills\nJava, JIRA, Confluence`,
      },
      {
        name: 'B12. same-job different bullets for ETL: Spark vs BigQuery report',
        jdSkill: 'ETL Pipelines',
        targetId: 'etl_pipelines',
        resume: `Candidate Twelve\nc12@example.test\n\nSummary\nAnalyst running ad-hoc queries.\n\nExperience\nAnalyst | DataCo | 2023 - Present\n- Read legacy Apache Spark log exports for weekly audit.\n- Exported BigQuery invoice summaries to CSV.\n\nSkills\nSQL`,
      },
    ];

    expect(withinEntryCases.length).toBeGreaterThanOrEqual(12);
    for (const tc of withinEntryCases) {
      const res = runAtsEngine(tc.resume, `Engineer\nRequirements:\n- ${tc.jdSkill}`);
      expect(res.success, tc.name).toBe(true);
      if (!res.success) continue;
      const sk = res.result.skillResults.find((s) => s.skillId === tc.targetId);
      expect(sk?.status, tc.name).not.toBe('inferred');
      expect(sk?.matchResult?.matchMethod, tc.name).not.toBe('INFERRED');
    }
  });

  it('CHECK C: handles 25+ years/level phrasings and conflicts while preserving Benchmark B (score 88)', () => {
    const cases: Array<{ phrase: string; expectedLevel?: string; expectedRange?: { min: number; max?: number }; expectedSmYears?: number }> = [
      { phrase: '4-7 years', expectedLevel: 'senior', expectedRange: { min: 4, max: 7 }, expectedSmYears: 4 },
      { phrase: '4–7 years', expectedLevel: 'senior', expectedRange: { min: 4, max: 7 }, expectedSmYears: 4 },
      { phrase: '4 — 7 yrs', expectedLevel: 'senior', expectedRange: { min: 4, max: 7 }, expectedSmYears: 4 },
      { phrase: '4 to 7 years', expectedLevel: 'senior', expectedRange: { min: 4, max: 7 }, expectedSmYears: 4 },
      { phrase: '4+ years', expectedLevel: 'senior', expectedRange: { min: 4 }, expectedSmYears: 4 },
      { phrase: 'minimum 4 years', expectedLevel: 'senior', expectedRange: { min: 4 }, expectedSmYears: 4 },
      { phrase: 'at least 5 years', expectedLevel: 'senior', expectedRange: { min: 5 }, expectedSmYears: 5 },
      { phrase: '5-8 years of experience', expectedLevel: 'senior', expectedRange: { min: 5, max: 8 }, expectedSmYears: 5 },
      { phrase: '2 years', expectedLevel: 'mid', expectedRange: { min: 2 }, expectedSmYears: 2 },
      { phrase: '0-2 yrs', expectedLevel: 'entry', expectedRange: { min: 0, max: 2 }, expectedSmYears: 0 },
      { phrase: '2-5 years', expectedLevel: 'mid', expectedRange: { min: 2, max: 5 }, expectedSmYears: 2 },
      { phrase: 'Experience: 4–7 years', expectedLevel: 'senior', expectedRange: { min: 4, max: 7 }, expectedSmYears: 4 },
      { phrase: 'Experience: 5+ years', expectedLevel: 'senior', expectedRange: { min: 5 }, expectedSmYears: 5 },
      { phrase: '3+ years of professional data engineering experience', expectedLevel: 'mid', expectedRange: { min: 3 }, expectedSmYears: 3 },
      { phrase: '1-3 years of software engineering experience', expectedLevel: 'mid', expectedRange: { min: 1, max: 3 }, expectedSmYears: 1 },
      { phrase: '7-10 years experience', expectedLevel: 'lead', expectedRange: { min: 7, max: 10 }, expectedSmYears: 7 },
      { phrase: 'Minimum 6 yrs in distributed systems', expectedLevel: 'senior', expectedRange: { min: 6 }, expectedSmYears: 6 },
      { phrase: 'At least 3 yrs building APIs', expectedLevel: 'mid', expectedRange: { min: 3 }, expectedSmYears: 3 },
      { phrase: '2 - 4 years of backend experience', expectedLevel: 'mid', expectedRange: { min: 2, max: 4 }, expectedSmYears: 2 },
      { phrase: '1 to 2 years of experience', expectedLevel: 'mid', expectedRange: { min: 1, max: 2 }, expectedSmYears: 1 },
      { phrase: '8+ yrs of architecture experience', expectedLevel: 'lead', expectedRange: { min: 8 }, expectedSmYears: 8 },
      { phrase: 'Up to 1 year of experience', expectedLevel: 'entry', expectedRange: { min: 0, max: 1 }, expectedSmYears: 0 },
      { phrase: 'Less than 2 years of experience', expectedLevel: 'entry', expectedRange: { min: 0, max: 2 }, expectedSmYears: 0 },
      { phrase: 'Required: 4–6 years', expectedLevel: 'senior', expectedRange: { min: 4, max: 6 }, expectedSmYears: 4 },
      { phrase: 'Experience Required: 5+ Years', expectedLevel: 'senior', expectedRange: { min: 5 }, expectedSmYears: 5 },
      { phrase: '6 months of experience', expectedLevel: 'entry', expectedRange: { min: 0, max: 1 }, expectedSmYears: 0.5 },
    ];
    expect(cases.length).toBe(26);

    for (const c of cases) {
      const jd = `Backend Engineer\n${c.phrase}\nRequirements:\n- Java`;
      const ja = analyzeJobDescription(jd);
      if (c.expectedLevel) expect(ja.detectedLevel, c.phrase).toBe(c.expectedLevel);
      if (c.expectedRange) expect(ja.detectedYearsRange, c.phrase).toEqual(c.expectedRange);
      if (c.expectedSmYears !== undefined) {
        const sm = extractSeniorityRequirements(jd);
        expect(sm[0]?.requiredYears, c.phrase).toBe(c.expectedSmYears);
      }
    }

    // Title-vs-years conflicts: Level -> Title -> Years precedence
    expect(analyzeJobDescription('Senior Backend Engineer\nExperience: 2-4 years\nRequirements:\n- Java').detectedLevel).toBe('senior');
    expect(analyzeJobDescription('Junior Frontend Developer\nExperience: 5+ years\nRequirements:\n- React').detectedLevel).toBe('entry');
    expect(analyzeJobDescription('Lead Platform Engineer\n3-5 years\nRequirements:\n- Kubernetes').detectedLevel).toBe('lead');
    expect(analyzeJobDescription('Staff Distributed Systems Engineer\n8+ years\nRequirements:\n- Go').detectedLevel).toBe('lead');
    expect(analyzeJobDescription('Associate Software Engineer\n0-1 years\nRequirements:\n- Python').detectedLevel).toBe('entry');
    expect(analyzeJobDescription('Staff Software Engineer\nLevel: Mid\nExperience: 2-4 years\nRequirements:\n- Go').detectedLevel).toBe('mid');

    // Benchmark B preservation (legacy_v4 exact 88, v5 Strong band >= 80)
    const benchBLegacy = runAtsEngine(BENCHMARK_B_V2_DATAFLOW_RESUME, BENCHMARK_B_JD, { today: new Date(2024, 10, 24), scoringEngine: 'legacy_v4' });
    expect(benchBLegacy.success).toBe(true);
    if (benchBLegacy.success) {
      expect(benchBLegacy.result.score).toBe(88);
      expect(benchBLegacy.result.band).toBe('Strong');
      expect(benchBLegacy.result.seniorityFit.requiredYears).toBe(3);
    }
    const benchB = runAtsEngine(BENCHMARK_B_V2_DATAFLOW_RESUME, BENCHMARK_B_JD, { today: new Date(2024, 10, 24) });
    expect(benchB.success).toBe(true);
    if (benchB.success) {
      expect(benchB.result.score).toBeGreaterThanOrEqual(80);
      expect(benchB.result.band).toBe('Strong');
      expect(benchB.result.seniorityFit.requiredYears).toBe(3);
    }
  });

  it('CHECK D: Seniority dimension compares candidate tenure against JD requirement (not JD level against itself)', () => {
    const p03 = CORPUS_PAIRS.find((p) => p.id.startsWith('p03_'))!;
    const p61 = CORPUS_PAIRS.find((p) => p.id.startsWith('p61_'))!;
    const r03 = runAtsEngine(p03.resume.text, p03.jd.text);
    const r61 = runAtsEngine(p61.resume.text, p61.jd.text);
    expect(r03.success && r61.success).toBe(true);
    if (!r03.success || !r61.success) return;

    // p03: 4.8y mid candidate vs 5y senior JD -> 3m shortfall (0.95 * 15 = 14.3), NOT 15/15
    expect(r03.result.jobAnalysis?.detectedLevel).toBe('senior');
    expect(r03.result.seniorityMode?.detectedLevel).toBe('mid');
    expect(r03.result.subscores.experience_fit).toBe(14.3);

    // p61: 0y FTE + 6m internship vs 1y mid JD -> D21 credits 3m, still far below 15/15.
    // 2.4 -> 2.6 once "iOS SDK" stopped being counted as two requirements (ios_development + ios_dev);
    // the shortfall assertion below is unchanged.
    expect(r61.result.jobAnalysis?.detectedLevel).toBe('mid');
    expect(r61.result.seniorityMode?.detectedLevel).toBe('entry');
    expect(r61.result.subscores.experience_fit).toBe(2.6);
    expect(r61.result.seniorityFit.shortfallMonths).toBe(12);
  });

  it('STEP 2: split-evidence adjacent window infers Distributed Systems on shared head noun phrase and rejects 15+ hard negatives', () => {
    // Positive control: adjacent bullets sharing "transaction processing" in same entry
    const splitPositive = `Candidate Positive\ncp@example.test\n\nExperience\nSenior Backend Engineer | BluePeak | Jan 2022 - Present\n- Implemented asynchronous transaction processing using Apache Kafka handling 1.8M events daily.\n- Improved transaction processing reliability by introducing retry handling, dead-letter queues and idempotency checks.\n\nSkills\nJava, Spring Boot`;
    const posRes = runAtsEngine(splitPositive, 'Senior Backend Engineer\nRequirements:\n- Distributed Systems');
    expect(posRes.success).toBe(true);
    if (posRes.success) {
      const ds = posRes.result.skillResults.find((s) => s.skillId === 'distributed_systems');
      expect(ds?.status).toBe('inferred');
      expect(ds?.matchResult?.matchMethod).toBe('INFERRED');
    }

    const hardNegatives: Array<{ name: string; resume: string }> = [
      {
        name: 'HN01. adjacent unrelated topics (no shared head noun phrase)',
        resume: 'A\na@b.test\n\nExperience\nEng | Co | 2022 - Present\n- Built notification emails using Kafka.\n- Added retry logic for database backups.',
      },
      {
        name: 'HN02. messaging bullet next to tutorial bullet',
        resume: 'A\na@b.test\n\nExperience\nEng | Co | 2022 - Present\n- Built transaction processing pipelines using Kafka.\n- Completed online tutorial on transaction processing retry handling and dead-letter queues.',
      },
      {
        name: 'HN03. messaging bullet next to negated retry statement',
        resume: 'A\na@b.test\n\nExperience\nEng | Co | 2022 - Present\n- Built transaction processing pipelines using Kafka.\n- No production experience with transaction processing retry handling or dead-letter queues.',
      },
      {
        name: 'HN04. keyword-stuffed adjacent lines',
        resume: 'A\na@b.test\n\nExperience\nEng | Co | 2022 - Present\n- Kafka, RabbitMQ, SQS, transaction processing.\n- Retry handling, dead-letter queues, idempotency, transaction processing.',
      },
      {
        name: 'HN05. bullets in different job entries even with shared head noun phrase',
        resume: 'A\na@b.test\n\nExperience\nEng | JobOne | 2020 - 2022\n- Built transaction processing with Kafka.\n\nEng | JobTwo | 2022 - Present\n- Added transaction processing retry handling and dead-letter queues.',
      },
      {
        name: 'HN06. job bullet vs project bullet with shared head noun phrase',
        resume: 'A\na@b.test\n\nExperience\nEng | JobOne | 2022 - Present\n- Built transaction processing with Kafka.\n\nProjects\nSide | 2023\n- Added transaction processing retry handling and dead-letter queues.',
      },
      {
        name: 'HN07. non-adjacent bullets separated by unrelated bullet in same job',
        resume: 'A\na@b.test\n\nExperience\nEng | JobOne | 2022 - Present\n- Built transaction processing with Kafka.\n- Updated React CSS styling for admin dashboard.\n- Added transaction processing retry handling and dead-letter queues.',
      },
      {
        name: 'HN08. non-adjacent separated by negated bullet',
        resume: 'A\na@b.test\n\nExperience\nEng | JobOne | 2022 - Present\n- Built transaction processing with Kafka.\n- Never used Kubernetes in production.\n- Added transaction processing retry handling and dead-letter queues.',
      },
      {
        name: 'HN09. messaging bullet next to monitoring bullet',
        resume: 'A\na@b.test\n\nExperience\nEng | JobOne | 2022 - Present\n- Built transaction processing with Kafka.\n- Monitored transaction processing retry handling metrics in Grafana.',
      },
      {
        name: 'HN10. messaging bullet next to testing/QA bullet',
        resume: 'A\na@b.test\n\nExperience\nEng | JobOne | 2022 - Present\n- Built transaction processing with Kafka.\n- Wrote unit tests for transaction processing retry handling.',
      },
      {
        name: 'HN11. messaging bullet next to evaluation-only bullet',
        resume: 'A\na@b.test\n\nExperience\nEng | JobOne | 2022 - Present\n- Built transaction processing with Kafka.\n- Evaluated transaction processing dead-letter queue patterns.',
      },
      {
        name: 'HN12. coursework-only project with adjacent bullets',
        resume: 'A\na@b.test\n\nProjects\nCoursework Assignment | 2023\n- Built transaction processing with Kafka for university coursework.\n- Added transaction processing retry handling for class project.',
      },
      {
        name: 'HN13. skills section only listing both concepts',
        resume: 'A\na@b.test\n\nExperience\nEng | Co | 2022 - Present\n- Maintained legacy Java batch scripts.\n\nSkills\nKafka, transaction processing, retry handling, dead-letter queues, idempotency',
      },
      {
        name: 'HN14. familiarity-only phrasing in second bullet',
        resume: 'A\na@b.test\n\nExperience\nEng | Co | 2022 - Present\n- Built transaction processing with Kafka.\n- Familiar with transaction processing retry handling concepts.',
      },
      {
        name: 'HN15. assisted/participated passive adjacent bullet',
        resume: 'A\na@b.test\n\nExperience\nEng | Co | 2022 - Present\n- Built transaction processing with Kafka.\n- Assisted with transaction processing dead-letter queue meetings.',
      },
    ];

    expect(hardNegatives.length).toBeGreaterThanOrEqual(15);
    for (const tc of hardNegatives) {
      const fullResume = `${tc.resume}\n\nSummary\nSoftware engineer building backend applications and services.\n\nEducation\nB.Tech Computer Science, 2018 - 2022\n\nSkills\nJava, SQL, Git`;
      const res = runAtsEngine(fullResume, 'Senior Backend Engineer\n4+ years of experience\nRequirements:\n- Distributed Systems');
      expect(res.success, tc.name).toBe(true);
      if (!res.success) continue;
      const ds = res.result.skillResults.find((s) => s.skillId === 'distributed_systems');
      expect(ds?.status, tc.name).not.toBe('inferred');
      expect(ds?.matchResult?.matchMethod, tc.name).not.toBe('INFERRED');
    }
  });

  it('STEP 3: rejects 10+ non-requirement years false positives across 30+ phrasings while preserving real requirements', () => {
    const falsePositives = [
      'We have been in business for 12 years.',
      '5 years of warranty on all hardware.',
      '2-year contract with renewal option.',
      'Company founded 15 years ago in Bengaluru.',
      'Applicants must be 18 years or older.',
      'Annual revenue grew for 3 years consecutively.',
      'Offer valid for 2 years from issue date.',
      'Includes a 3 years service bond.',
      'Proud of 10 years of company history.',
      'In the last 5 years we shipped 40 products.',
      '2 years retention bonus upon joining.',
      '4-year vesting schedule for equity grants.',
      '3 years lock-in period applies.',
      'Graduated in 4 years with honors.',
      'B.Tech 4 years degree in Computer Science.',
    ];
    for (const phrase of falsePositives) {
      const jd = `Backend Engineer\n${phrase}\nRequirements:\n- Java`;
      expect(extractSeniorityRequirements(jd), phrase).toHaveLength(0);
      expect(analyzeJobDescription(jd).detectedYearsRange, phrase).toBeUndefined();
    }

    const positives: Array<[string, number]> = [
      ['4-7 years', 4],
      ['4–7 years', 4],
      ['4 to 7 years', 4],
      ['4+ years', 4],
      ['minimum 4 years', 4],
      ['5+ years of experience', 5],
      ['2 yrs building APIs', 2],
      ['2 years', 2],
      ['0-2 yrs', 0],
      ['at least 5 years', 5],
      ['Required: 4–6 years', 4],
      ['Experience: 3-5 years', 3],
      ['1-3 years of software engineering experience', 1],
      ['7-10 years experience', 7],
      ['8+ yrs of architecture experience', 8],
    ];
    expect(falsePositives.length + positives.length).toBeGreaterThanOrEqual(30);
    for (const [phrase, expectedMin] of positives) {
      const jd = `Backend Engineer\n${phrase}\nRequirements:\n- Java`;
      const sm = extractSeniorityRequirements(jd);
      expect(sm[0]?.requiredYears, phrase).toBe(expectedMin);
      expect(analyzeJobDescription(jd).detectedYearsRange?.min, phrase).toBe(expectedMin);
    }

    // Company history + experience line in same JD: experience line must win
    const combinedJd = `Backend Engineer\nWe have been in business for 12 years.\nExperience: 4-7 years\nRequirements:\n- Java`;
    expect(extractSeniorityRequirements(combinedJd)[0]?.requiredYears).toBe(4);
    expect(analyzeJobDescription(combinedJd).detectedYearsRange).toEqual({ min: 4, max: 7 });
    expect(analyzeJobDescription(combinedJd).detectedLevel).toBe('senior');
  });

  it('STEP 4: negated-ownership and familiarity-only statements must NOT grant Kubernetes weak credit', async () => {
    // Regression: "No claimed production ownership of Kubernetes clusters." and
    // "Basic familiarity with Kubernetes concepts through internal technical discussions."
    // lived under an ADDITIONAL EXPOSURE section.  The engine was granting status:"weak"
    // (PARTIALLY_SATISFIED) for Kubernetes, which is incorrect — both are explicit negation /
    // familiarity-only and must not credit the skill.
    const resume = [
      'Jane Smith',
      'jane@example.test',
      '',
      'Summary',
      'Senior backend engineer with 5 years building distributed Java microservices.',
      '',
      'Experience',
      'Senior Backend Engineer | Acme Corp | Jan 2022 - Present',
      '- Designed and implemented distributed microservices using Java and Spring Boot, deployed on AWS ECS.',
      '- Built asynchronous event processing pipelines using Apache Kafka for order fulfilment.',
      '- Led database migrations from MySQL to PostgreSQL, reducing query latency by 38%.',
      '',
      'Software Engineer | Beta Ltd | Jun 2019 - Dec 2021',
      '- Implemented REST APIs using Spring MVC serving 2 million requests per day with 99.95% uptime.',
      '- Integrated monitoring dashboards using Prometheus and Grafana to track p99 latency and error budgets.',
      '- Automated database schema migrations and rollback scripts in CI/CD pipelines using GitHub Actions.',
      '- Collaborated with product and QA teams to design integration test suites and reduce regression defects by 42%.',
      '',
      'Education',
      'B.Tech Computer Science | State University | 2015 - 2019',
      '',
      'Skills',
      'Java, Spring Boot, Kafka, PostgreSQL, AWS, Prometheus, Grafana',
      '',
      'Additional Exposure',
      '- No claimed production ownership of Kubernetes clusters.',
      '- Basic familiarity with Kubernetes concepts through internal technical discussions and local experimentation.',
      '- No professional Terraform implementation experience.',
    ].join('\n');

    const jd = [
      'Senior Backend Engineer — Java & Distributed Systems',
      '',
      'Requirements:',
      '- 4+ years of experience with Java microservices',
      '- Kubernetes (production cluster management)',
      '- Terraform (infrastructure as code)',
    ].join('\n');

    const result = await runAtsEngine(resume, jd);
    expect(result.success, `Engine error: ${(result as any).error} - ${(result as any).message}`).toBe(true);

    const skillResults = result.data?.skillResults ?? (result as any).result?.skillResults ?? [];

    // Kubernetes: negated ownership + familiarity-only → must NOT be 'weak' or 'inferred'
    const k8s = skillResults.find(
      (s) => s.canonical.toLowerCase().includes('kubernetes') || (s as any).requirementId?.toLowerCase().includes('kubernetes')
    );
    expect(
      k8s,
      `Kubernetes SkillResult should exist (skillResults=${skillResults.length}: ${skillResults.map((s) => s.canonical).join(', ')})`
    ).toBeDefined();
    expect(
      k8s?.status,
      `Kubernetes must not be "weak" (negated/familiarity-only). Got: ${k8s?.status}`
    ).not.toBe('weak');
    expect(
      k8s?.status,
      `Kubernetes must not be "inferred" (negated/familiarity-only). Got: ${k8s?.status}`
    ).not.toBe('inferred');

    // Terraform: "No professional Terraform implementation experience." → must NOT be 'weak'
    const tf = skillResults.find(
      (s) => s.canonical.toLowerCase().includes('terraform') || (s as any).requirementId?.toLowerCase().includes('terraform')
    );
    if (tf) {
      expect(
        tf.status,
        `Terraform must not be "weak" (negated). Got: ${tf.status}`
      ).not.toBe('weak');
    }
  });
});
