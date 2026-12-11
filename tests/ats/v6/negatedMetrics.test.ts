import { describe, it, expect } from 'vitest';
import { runAtsEngine } from '../../../src/features/ats/engine';
import { isMetricOutcomeNegated } from '../../../src/features/ats/engine/metricExtractor';

const head = `Riya Sharma\nriya@example.com | +91 9876543210\n\nEDUCATION\nB.Tech Computer Science, NIT Trichy, 2021\n\nSKILLS\nJava, Spring Boot, PostgreSQL, Docker, SQL\n\nEXPERIENCE\nSoftware Engineer | Acme Corp | Jan 2022 - Dec 2024\n`;
const JD = `Backend Engineer\nRequirements:\n- Java and Spring Boot\n- PostgreSQL and SQL\n- Docker`;

describe('negated metric outcomes earn no credit', () => {
  it('recognises outcomes that did not happen', () => {
    expect(isMetricOutcomeNegated('Built APIs; did not reduce latency by 40% as planned.', '40%')).toBe(true);
    expect(isMetricOutcomeNegated('Containerized services; no 30% improvement in deploy time was achieved.', '30%')).toBe(true);
    expect(isMetricOutcomeNegated('Failed to cut cloud costs by 20% this quarter.', '20%')).toBe(true);
    expect(isMetricOutcomeNegated('Cut p95 latency by 40% for 12,000 requests per minute.', '40%')).toBe(false);
    expect(isMetricOutcomeNegated('Built APIs without downtime and reduced latency by 40%.', '40%')).toBe(false);
  });

  it('gives a negated-metric resume no measured-results credit', () => {
    const negated = head + `- Built Java Spring Boot REST APIs on PostgreSQL; did not reduce latency by 40% as planned.\n- Containerized services with Docker; no 30% improvement in deploy time was achieved.\n- Wrote SQL reports used by the finance team every week.\n`;
    const res = runAtsEngine(negated, JD);
    expect(res.success).toBe(true);
    if (!res.success) return;
    expect(res.result.audit.metricsRatio).toBe(0);
  });
});
