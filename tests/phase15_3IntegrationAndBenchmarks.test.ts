import { describe, it, expect } from 'vitest';
import {  runAtsEngine as _runAtsEngineBase  } from '../src/features/ats/engine';
const runAtsEngine = (r: string, j: string, o?: any) => _runAtsEngineBase(r, j, o);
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
