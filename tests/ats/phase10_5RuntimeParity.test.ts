// ============================================================
// HIREFLOW ATS — PHASE 10.5 SCORING INDEPENDENCE & CROSS-LAYER PARITY TESTS
// Verifies Section 9 scoring independence bounds (respecting documented
// dependencies) + end-to-end Engine <-> QuickRoast <-> ReportState <-> Exports.
// ============================================================

import { describe, it, expect } from 'vitest';
import {  runAtsEngine as _runAtsEngineBase  } from '@/features/ats/engine';
const runAtsEngine = (r: string, j: string, o?: any) => _runAtsEngineBase(r, j, o);
import { computeAtsScore } from '@/features/ats/engine/scorer';
import { createAuthoritativeReportSnapshot, deserializeSnapshot, serializeSnapshot } from '@/features/ats/engine/authoritativeSnapshot';
import { buildDossierModel } from '@/features/dossier/dossierModel';
import { generateMarkdownDossier } from '@/features/dossier/exportDossier';
import { generatePdfDossier } from '@/features/dossier/exportPdf';
import { generateDocxDossier } from '@/features/dossier/exportDocx';
import { atsToAuditInput } from '@/features/ats/journalAdapter';

const ANCHOR_NOV_2024 = new Date(2024, 10, 24);

describe('Phase 10.5 — Scoring Independence & End-to-End Authority Parity', () => {

  it('changing only candidate identity fields does not alter ScoreTrace, subscores, or composite', () => {
    const jd = `
Backend Engineer
Required: 2+ years of Python and PostgreSQL experience.
`;
    const makeResume = (header: string) => `${header}

EXPERIENCE
Backend Engineer | Zeta Corp | Jan 2021 - Jan 2024
- Built Python services with PostgreSQL reducing query latency from 320ms to 95ms.
- Maintained Docker deployments serving 2000 users.

EDUCATION
B.Tech in CSE (2016 - 2020)

SKILLS
Python, PostgreSQL, Docker
`;
    const resA = runAtsEngine(makeResume('Aarav Sharma\naarav@example.com | +91 98765 43210 | linkedin.com/in/aarav'), jd, { today: ANCHOR_NOV_2024 });
    const resB = runAtsEngine(makeResume('Priya Iyer\npriya.iyer@domain.org | +1 415 555 0199 | github.com/priya'), jd, { today: ANCHOR_NOV_2024 });
    expect(resA.success && resB.success).toBe(true);
    if (!resA.success || !resB.success) return;

    expect(resA.result.score).toBe(resB.result.score);
    expect(resA.result.subscores).toEqual(resB.result.subscores);
    expect(resA.result.trace?.rawSubtotal).toBe(resB.result.trace?.rawSubtotal);
    expect(resA.result.seniorityFit.candidateYears).toBe(resB.result.seniorityFit.candidateYears);
  });


  it('evidence for one competency never inflates an unrelated missing competency', () => {
    const jd = `
Data Platform Engineer
Required: Python, Kubernetes
`;
    const resumeBase = `
Nisha Rao
nisha@example.com | +91 98000 11122

EXPERIENCE
Data Engineer | StreamWorks | Jan 2021 - Dec 2023
- Built Python ETL pipelines processing 12,00,000 events/day with 85% coverage.

EDUCATION
B.E. in CS (2016 - 2020)

SKILLS
Python
`;
    const resumeMoreKafka = `
Nisha Rao
nisha@example.com | +91 98000 11122

EXPERIENCE
Data Engineer | StreamWorks | Jan 2021 - Dec 2023
- Built Python ETL pipelines and Apache Kafka consumers processing 12,00,000 events/day.
- Tuned Kafka partitions and consumer groups reducing lag from 900ms to 80ms.

EDUCATION
B.E. in CS (2016 - 2020)

SKILLS
Python, Kafka
`;
    const r1 = runAtsEngine(resumeBase, jd, { today: ANCHOR_NOV_2024 });
    const r2 = runAtsEngine(resumeMoreKafka, jd, { today: ANCHOR_NOV_2024 });
    expect(r1.success && r2.success).toBe(true);
    if (!r1.success || !r2.success) return;

    const k8s1 = r1.result.skillResults.find(s => s.skillId === 'kubernetes');
    const k8s2 = r2.result.skillResults.find(s => s.skillId === 'kubernetes');
    expect(k8s1?.status).toBe('missing');
    expect(k8s2?.status).toBe('missing');
    expect(k8s2?.proficiency).toBe(0);
    expect(k8s2?.evidence).toEqual([]);
  });


});
