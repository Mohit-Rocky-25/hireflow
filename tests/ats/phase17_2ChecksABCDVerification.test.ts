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

    // Benchmark B preservation
    const benchB = runAtsEngine(BENCHMARK_B_V2_DATAFLOW_RESUME, BENCHMARK_B_JD, { today: new Date(2024, 10, 24) });
    expect(benchB.success).toBe(true);
    if (benchB.success) {
      expect(benchB.result.score).toBe(88);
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

    // p03: 4.8y mid candidate vs 5y senior JD -> 3m shortfall (9.5/10), NOT 10/10
    expect(r03.result.jobAnalysis?.detectedLevel).toBe('senior');
    expect(r03.result.seniorityMode?.detectedLevel).toBe('mid');
    expect(r03.result.subscores.seniorityFit).toBe(9.5);

    // p61: 0y entry candidate vs 1y mid JD -> 12m shortfall (1/10), NOT 10/10
    expect(r61.result.jobAnalysis?.detectedLevel).toBe('mid');
    expect(r61.result.seniorityMode?.detectedLevel).toBe('entry');
    expect(r61.result.subscores.seniorityFit).toBe(1);
  });
});
