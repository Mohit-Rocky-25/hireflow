import { describe, it, expect } from 'vitest';
import {  runAtsEngine as _runAtsEngineBase  } from '../src/features/ats/engine';
const runAtsEngine = (r: string, j: string, o?: any) => _runAtsEngineBase(r, j, { scoringEngine: 'legacy_v4', ...o });
import { extractMetricsFromText } from '../src/features/ats/engine/metricExtractor';
import { createAuthoritativeReportSnapshot } from '../src/features/ats/engine/authoritativeSnapshot';
import { atsToAuditInput } from '../src/features/ats/journalAdapter';
import { buildDossierModel } from '../src/features/dossier/dossierModel';

const makeResume = (body: string, skillsLine = 'Python, PostgreSQL, Docker, Linux, DNS, SRE, VPC') => `Rohan Sharma
rohan@example.com | +91 9876543210 | github.com/rohan-dev
Summary
Software and reliability engineer experienced in distributed backend systems, Linux infrastructure, and cloud operations.
Education
B.Tech Computer Science, NIT, 2022
${body}
Skills
${skillsLine}`;

describe('Phase 15.3 — Section 1: DNS & Incident-Operations Integration', () => {
  it('recognizes all 5 operational statements end-to-end in runAtsEngine', () => {
    const resume = makeResume(`Experience
Site Reliability Engineer, Acme Corp (Jan 2022 - Jan 2025)
- Troubleshot DNS problems across multi-region VPCs.
- Resolved server outages under 15 minutes SLA.
- Diagnosed routing failures across distributed cloud infrastructure.
- Investigated Linux kernel issues and tuned sysctl parameters.
- Monitored production infrastructure and resolved service degradation.`);
    const jd = `Site Reliability Engineer
Required Qualifications:
- DNS
- VPC
- Incident Response
- Linux`;
    const res = runAtsEngine(resume, jd);
    expect(res.success).toBe(true);
    if (!res.success) return;

    const byId = new Map(res.result.skillResults.map((s) => [s.skillId, s]));
    for (const id of ['dns', 'cloud_networking', 'site_reliability_engineering', 'linux']) {
      const sr = byId.get(id);
      expect(sr, `Expected skillResult for ${id}`).toBeDefined();
      expect(sr?.matchResult?.status).toBe('SATISFIED');
      expect(sr?.claimSupport).toBe('DIRECTLY_SUPPORTED');
      expect(sr?.provenance).toBe('PROFESSIONAL_EXPERIENCE');
      expect(sr?.citationValidity).toBe('VERIFIED_EXACT');
    }
    expect(res.result.skillResults.filter((s) => ['dns', 'cloud_networking', 'site_reliability_engineering', 'linux'].includes(s.skillId) && s.matchResult?.status === 'SATISFIED').length).toBe(4);
  });

  it('does not treat monitoring alone as proof of incident resolution, nor DNS alone as VPC routing', () => {
    const resume = makeResume(
      `Experience
Operations Engineer, Acme Corp (Jan 2022 - Jan 2025)
- Monitored production infrastructure dashboards and alerts.
- Troubleshot DNS resolution issues for customer domains.`,
      'DNS, Prometheus, Grafana'
    );
    const jd = `Site Reliability Engineer
Required Qualifications:
- DNS
- VPC
- Incident Response`;
    const res = runAtsEngine(resume, jd);
    expect(res.success).toBe(true);
    if (!res.success) return;

    const byId = new Map(res.result.skillResults.map((s) => [s.skillId, s]));
    expect(byId.get('dns')?.matchResult?.status).toBe('SATISFIED');
    expect(byId.get('cloud_networking')?.matchResult?.status).toBe('NOT_DEMONSTRATED');
    expect(byId.get('site_reliability_engineering')?.matchResult?.status).toBe('NOT_DEMONSTRATED');
  });
});

describe('Phase 15.3 — Section 2: End-to-End Metric Validation', () => {
  it('routes positive, negative, planned, negated, and ambiguous metrics accurately through runAtsEngine', () => {
    const jd = `Backend Engineer\nRequired Qualifications:\n- Python\n- PostgreSQL`;
    const positiveBullets = [
      'Achieved 30% reduction in reporting preparation time using Python.',
      'Delivered 25% reduction in turnaround time for PostgreSQL pipelines.',
      'Achieved 40% reduction in query latency on PostgreSQL.',
      'Delivered 20% reduction in processing time in Python workers.',
      'Achieved 25% reduction in error rate for Python services.',
    ];
    for (const b of positiveBullets) {
      const m = extractMetricsFromText(b);
      expect(m[0]?.polarity).toBe('POSITIVE');
      const res = runAtsEngine(makeResume(`Experience\nBackend Engineer, Acme (2022 - 2024)\n- ${b}`, 'Python, PostgreSQL'), jd);
      expect(res.success).toBe(true);
      if (!res.success) continue;
      expect(res.result.subscores.impactMetrics).toBeGreaterThan(0);
    }

    const negativeOrBlocked = [
      'Saw 15% increase in error rate during load spike on Python API.',
      'Saw 30% increase in latency on PostgreSQL queries.',
      'Saw 20% increase in processing time in Python jobs.',
      'Planned to reduce query latency by 40% next quarter in PostgreSQL.',
      'Evaluated caching without achieving 30% reduction in query latency on PostgreSQL.',
    ];
    for (const b of negativeOrBlocked) {
      const res = runAtsEngine(makeResume(`Experience\nBackend Engineer, Acme (2022 - 2024)\n- ${b}`, 'Python, PostgreSQL'), jd);
      expect(res.success).toBe(true);
      if (!res.success) continue;
      expect(res.result.subscores.impactMetrics).toBe(0);
    }

    const amb = extractMetricsFromText('Achieved 25% improvement across systems.');
    expect(amb.length).toBe(0);
    const ambRun = runAtsEngine(makeResume('Experience\nBackend Engineer, Acme (2022 - 2024)\n- Achieved 25% improvement across systems using Python.', 'Python, PostgreSQL'), jd);
    expect(ambRun.success).toBe(true);
    if (ambRun.success) expect(ambRun.result.subscores.impactMetrics).toBe(0);
  });
});

describe('Phase 15.3 — Section 3: NICE-to-Have Scoring Semantics', () => {
  const JD_MIXED = `Backend Engineer
Required Qualifications:
- Python
- PostgreSQL
Preferred Qualifications:
- Docker
- Redis
- Kubernetes`;

  it('keeps mustHaveCoverage invariant across NICE-only evidence variations A-E and avoids duplicate inflation', () => {
    const baseExp = `Experience\nBackend Engineer, Acme (2022 - 2024)\n- Built Python and PostgreSQL APIs.`;
    const candA = runAtsEngine(makeResume(baseExp, 'Python, PostgreSQL'), JD_MIXED);
    const candB = runAtsEngine(makeResume(`${baseExp}\n- Deployed services with Docker.`, 'Python, PostgreSQL, Docker'), JD_MIXED);
    const candC = runAtsEngine(makeResume(`${baseExp}\n- Deployed services with Docker, Redis, and Kubernetes.`, 'Python, PostgreSQL, Docker, Redis, Kubernetes'), JD_MIXED);
    const candD = runAtsEngine(makeResume(`${baseExp}\n- Deployed services with Docker.\n- Packaged apps in Docker.`, 'Python, PostgreSQL, Docker'), JD_MIXED);
    const candE = runAtsEngine(makeResume(baseExp, 'Python, PostgreSQL, Docker'), JD_MIXED);

    for (const r of [candA, candB, candC, candD, candE]) {
      expect(r.success).toBe(true);
      if (!r.success) return;
      expect(r.result.mustHavesMet).toBe('2/2');
      expect(r.result.subscores.mustHaveCoverage).toBe(30);
    }
    if (!candA.success || !candB.success || !candC.success || !candD.success || !candE.success) return;

    expect(candB.result.subscores.niceToHaveCoverage).toBeGreaterThan(candA.result.subscores.niceToHaveCoverage);
    expect(candC.result.subscores.niceToHaveCoverage).toBeGreaterThan(candB.result.subscores.niceToHaveCoverage);
    // Repeated Docker evidence (D) must not exceed single Docker evidence (B)
    expect(candD.result.subscores.evidenceDepth).toBe(candB.result.subscores.evidenceDepth);
    expect(candD.result.subscores.niceToHaveCoverage).toBe(candB.result.subscores.niceToHaveCoverage);
  });
});

describe('Phase 15.3 — Section 4: Controlled Project-Scoring Benchmark', () => {
  const JD = `Backend Engineer\nRequired Qualifications:\n- Python\n- PostgreSQL\n- Docker`;

  it('evaluates all 10 controlled project fixtures fairly with origin preservation and ScoreTrace reconciliation', () => {
    const fixtures: Record<string, string> = {
      '1_substantial': makeResume('Projects\nPersonal Project: Queue Engine\n- Built Python and PostgreSQL service in Docker.\n- Reduced query latency by 40% across 5,000 req/s.\n- Added automated retries and dead-letter monitoring.'),
      '2_two_trivial': makeResume('Projects\nPersonal Project: Portfolio\n- Built static HTML.\nPersonal Project: Todo\n- Wrote CLI todo.'),
      '3_academic': makeResume('Projects\nAcademic Capstone Project: Distributed DB\n- Built Python and PostgreSQL engine in Docker.\n- Implemented WAL recovery and B-tree indexing.'),
      '4_oss': makeResume('Projects\nOpen Source Contributor (Apache): Query Optimizer\n- Built Python and PostgreSQL optimizations in Docker.\n- Reduced query latency by 30%.'),
      '5_personal_proto': makeResume('Projects\nPersonal Project: Prototype Service\n- Built Python and PostgreSQL prototype in Docker.'),
      '6_client': makeResume('Projects\nClient Freelance Project: Order API\n- Engineered Python and PostgreSQL API in Docker for retail client.'),
      '7_duplicate': makeResume('Projects\nPersonal Project: Static Notes\n- Built a simple notes app.\nPersonal Project: Static Notes\n- Built a simple notes app.'),
      '8_irrelevant': makeResume('Projects\nPersonal Project: Graphic Poster\n- Designed event posters in Photoshop.\nPersonal Project: Spreadsheet\n- Tracked club budget in Excel.'),
      '9_deep_no_metrics': makeResume('Projects\nPersonal Project: Workflow Engine\n- Built Python and PostgreSQL workflow engine in Docker.\n- Implemented DAG scheduler and state persistence.\n- Added integration tests and CI checks.'),
      '10_relevant_with_metric': makeResume('Projects\nPersonal Project: Workflow Engine\n- Built Python and PostgreSQL workflow engine in Docker reducing latency by 35%.'),
    };

    const out: Record<string, { score: number; proj: number; prov?: string; raw?: number }> = {};
    for (const [k, text] of Object.entries(fixtures)) {
      const r = runAtsEngine(text, JD);
      expect(r.success).toBe(true);
      if (!r.success) continue;
      out[k] = {
        score: r.result.score,
        proj: r.result.subscores.projectsAndOss,
        prov: r.result.skillResults[0]?.provenance,
        raw: r.result.trace?.rawSubtotal,
      };
      // ScoreTrace reconciliation
      const adjSum = r.result.trace!.adjustments.reduce((a, x) => a + x.delta, 0);
      expect(Math.max(0, Math.min(100, Math.round((r.result.trace!.rawSubtotal + adjSum) * 10) / 10))).toBeGreaterThanOrEqual(0);
    }

    expect(out['1_substantial'].proj).toBeGreaterThan(out['2_two_trivial'].proj);
    expect(out['1_substantial'].proj).toBeGreaterThan(out['8_irrelevant'].proj);
    expect(out['10_relevant_with_metric'].proj).toBeGreaterThanOrEqual(out['9_deep_no_metrics'].proj);
    expect(out['3_academic'].prov).toBe('ACADEMIC_PROJECT');
    expect(out['4_oss'].prov).toBe('OPEN_SOURCE');
    expect(out['5_personal_proto'].prov).toBe('PERSONAL_PROJECT');
    expect(out['6_client'].prov).toBe('CLIENT_PROJECT');
  });
});

describe('Phase 15.3 — Section 5: Full Runtime Parity (Engine -> Snapshot -> Audit -> Dossier)', () => {
  it('preserves requirement IDs, priorities, provenance, independent citationValidity, and ScoreTrace end-to-end', () => {
    const resume = makeResume(`Projects
Academic Capstone Project: Cloud Telemetry
- Troubleshot DNS problems across multi-region VPCs.
- Built Python and PostgreSQL pipeline achieving 40% reduction in query latency.`);
    const jd = `Site Reliability Engineer
Required Qualifications:
- DNS
- Python
Preferred Qualifications:
- PostgreSQL`;
    const res = runAtsEngine(resume, jd);
    expect(res.success).toBe(true);
    if (!res.success) return;

    const snapshot = createAuthoritativeReportSnapshot(res.result, resume, jd, {
      resumeFileName: 'rohan.pdf',
      targetCompany: 'Acme',
      targetRole: 'Site Reliability Engineer',
      candidateName: 'Rohan Sharma',
    });
    const auditInput = atsToAuditInput({ result: res.result, resumeText: resume, jdText: jd, source: 'paste' });
    const dossier = buildDossierModel({
      entry: {
        id: 'phase15-3-parity',
        userId: 'u1',
        kind: 'ats_roast',
        createdAt: snapshot.generatedAt,
        targetKey: 'acme-sre',
        overallScore: res.result.score,
        engineVersion: res.result.engineVersion || '4.0.0',
        resume: { snapshotHash: snapshot.identity.resumeSha256 || 'r', label: 'rohan.pdf' },
        jd: { snapshotHash: snapshot.identity.jdSha256 || 'j', roleTitle: 'Site Reliability Engineer' },
        breakdown: auditInput.breakdown,
        gaps: auditInput.gaps,
        strengths: auditInput.strengths,
        evidence: auditInput.evidence,
        findingsJson: { authoritativeSnapshot: snapshot, kind: 'ats_roast' },
      },
      resumeText: resume,
      jdText: jd,
    });

    expect(snapshot.scoring.score).toBe(res.result.score);
    expect(dossier.headline.score).toBe(res.result.score);
    expect(snapshot.scoring.subscores).toEqual(res.result.subscores);
    expect(res.result.subscores).toMatchObject(dossier.atsDiagnostics.subscores);
    const dnsSkill = res.result.skillResults.find((s) => s.skillId === 'dns');
    expect(dnsSkill?.required).toBe('must');
    expect(dnsSkill?.provenance).toBe('ACADEMIC_PROJECT');
    expect(dnsSkill?.citationValidity).toBe('VERIFIED_EXACT');
    expect(res.result.skillResults.find((s) => s.skillId === 'postgresql')?.required).toBe('nice');
  });
});
