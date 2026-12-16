import React from 'react';
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { runAtsEngine } from '../../../src/features/ats/engine';
import { SAMPLE_FIT, SAMPLE_GRADE, SAMPLE_SUMMARY, SAMPLE_REQUIREMENTS } from '../../../src/features/landing/premium/sampleScan';
import {
  V6ChangesPanel,
  V6FitHeader,
  V6FixFirst,
  V6LevelBreakdown,
  V6QualityChecks,
  V6RequirementTable,
} from '../../../src/features/ats/components/v6/V6Report';
import { V6_STYLES } from '../../../src/features/ats/components/v6/styles';
import { v6AuditParts } from '../../../src/features/ats/v6/auditParts';
import { v6DocSections, v6Markdown } from '../../../src/features/dossier/v6Content';
import { buildDossierModel } from '../../../src/features/dossier/dossierModel';
import { generateMarkdownDossier } from '../../../src/features/dossier/exportDossier';
import type { AuditEntry } from '../../../src/domain/types';
import type { RoasterReportV6 } from '../../../src/features/ats/v6/types';

const PAIRS = path.resolve(__dirname, '../../../src/features/ats/__tests__/fixtures/eval-pairs');
function pair(prefix: string): { resume: string; jd: string } {
  const files = fs.readdirSync(PAIRS).filter((f) => f.startsWith(prefix));
  return {
    resume: fs.readFileSync(path.join(PAIRS, files.find((f) => /Resume/.test(f))!), 'utf8'),
    jd: fs.readFileSync(path.join(PAIRS, files.find((f) => /JD/i.test(f))!), 'utf8'),
  };
}
function v6For(prefix: string): RoasterReportV6 {
  const { resume, jd } = pair(prefix);
  const res = runAtsEngine(resume, jd);
  if (!res.success) throw new Error(res.message);
  return res.result.v6!;
}
const html = (el: React.ReactElement) => renderToString(<MemoryRouter>{el}</MemoryRouter>).replace(/<!-- -->/g, '');

describe('V6 report screens', () => {
  const v6 = v6For('01');

  it.each(['classic', 'spruce'] as const)('%s: header shows the Fit score, range, grade and quality score from the report', (variant) => {
    const out = html(<V6FitHeader report={v6} variant={variant} />);
    expect(out).toContain('data-testid="v6-fit-score"');
    expect(out).toMatch(new RegExp(`>${v6.fit.value}<`));
    expect(out).toContain(`Grade ${v6.fit.grade}`);
    expect(out).toContain('Provisional');
    expect(out).toMatch(new RegExp(`>${v6.quality.value} ?<`));
    expect(out).not.toMatch(/pts|Band:|Strong match|Competitive|Needs work/);
  });

  // D6: Project Brief links come back, but only as new-tab links so the report is never lost.
  const allBriefLinksOpenInNewTab = (out: string) => {
    const links = out.match(/<a[^>]*\/tools\/build-briefs[^>]*>/g) || [];
    for (const a of links) {
      expect(a).toContain('target="_blank"');
      expect(a).toContain('rel="noopener noreferrer"');
      expect(a).toMatch(/\?skill=/);
    }
    return links.length;
  };

  it.each(['classic', 'spruce'] as const)('%s: requirement table lists every row and its brief links open in a new tab', (variant) => {
    const out = html(<V6RequirementTable report={v6} variant={variant} />);
    expect((out.match(/data-testid="v6-requirement-row"/g) || []).length).toBe(v6.requirements.length);
    expect(v6.requirements.some((r) => ['missing', 'listed', 'contradicted'].includes(r.level))).toBe(true);
    expect(allBriefLinksOpenInNewTab(out)).toBeGreaterThan(0);
  });

  it('gives no advice that points to a Project Brief the report cannot open', () => {
    const texts = [...v6.fixFirst.map((f) => f.text), ...v6.requirements.map((r) => r.fix ?? '')];
    for (const t of texts) expect(t).not.toMatch(/Project Brief/);
    expect(v6Markdown(v6).join('\n')).not.toMatch(/Project Brief/);
  });

  it.each(['classic', 'spruce'] as const)('%s: Fix first and the Overview changes list never navigate away in the same tab', (variant) => {
    expect(v6.fixFirst.length).toBeGreaterThan(0);
    const out = html(<V6FixFirst report={v6} variant={variant} />) + html(<V6ChangesPanel report={v6} variant={variant} />);
    expect(out).toContain('data-testid="v6-change-skill"');
    allBriefLinksOpenInNewTab(out);
  });

  it('breakdown, fix first and quality render without V5 points', () => {
    for (const variant of ['classic', 'spruce'] as const) {
      const out =
        html(<V6LevelBreakdown report={v6} variant={variant} />) +
        html(<V6FixFirst report={v6} variant={variant} />) +
        html(<V6QualityChecks report={v6} variant={variant} />);
      expect(out).not.toMatch(/\bpts\b|pillar/i);
    }
  });

  it.each(['classic', 'spruce'] as const)('%s: Overview lists the concrete changes: rewrites, skills to show, format fixes', (variant) => {
    const out = html(<V6ChangesPanel report={v6} variant={variant} />);
    const rewrites = v6.learning.rewrites;
    const gaps = v6.requirements.filter((r) => ['missing', 'listed', 'contradicted'].includes(r.level) || r.advice.length > 0);
    expect(out).toContain('What to change in your resume');
    expect((out.match(/data-testid="v6-change-rewrite"/g) || []).length).toBe(Math.min(3, rewrites.length));
    expect((out.match(/data-testid="v6-change-skill"/g) || []).length).toBe(Math.min(6, gaps.length));
    if (rewrites.length > 0) {
      const worst = [...rewrites].sort((a, b) => a.score - b.score)[0];
      const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#x27;');
      expect(out).toContain(esc(worst.originalBullet));
      expect(out).toContain(esc(worst.structuredRewrite || worst.templateRewrite));
    }
    const listed = v6.requirements.find((r) => r.level === 'listed' && r.resumeQuote);
    if (listed) expect(out).toContain('Your resume only says');
    expect(out).not.toMatch(/\bpts\b/);
  });

  it('Spruce classes use theme tokens only and never pair bg-white with sp-* ink', () => {
    const all = JSON.stringify(V6_STYLES.spruce);
    expect(all).not.toMatch(/bg-white|text-white|volt|charcoal|#[0-9a-f]{3,6}/i);
    expect(all).toMatch(/sp-/);
  });
});

describe('V6 numbers are the same on screen, in saved scans and in downloads', () => {
  const { resume, jd } = pair('06');
  const res = runAtsEngine(resume, jd);
  if (!res.success) throw new Error('engine failed');
  const result = res.result;
  const v6 = result.v6!;

  it('the saved scan carries the Fit score and per-group breakdown', () => {
    const parts = v6AuditParts(v6);
    expect(parts.overallScore).toBe(v6.fit.value);
    expect(parts.breakdown.map((b) => b.key)).toContain('v6_required');
    expect(parts.gaps.every((g) => !/pts/.test(g.detail ?? ''))).toBe(true);
  });

  it('the download model and Markdown use the V6 headline and four sections', () => {
    const entry = {
      schemaVersion: 1,
      id: 'a1',
      kind: 'ats_roast',
      createdAt: '2026-12-11T00:00:00.000Z',
      engineVersion: '5.0.0+v6.0.0-start',
      runKey: 'r',
      targetKey: 't',
      resume: { workspaceId: null, versionId: null, snapshotHash: 'res-snapshot-local', label: 'Resume' },
      jd: { snapshotHash: 'jd-snapshot-local', origin: 'pasted' },
      overallScore: v6.fit.value,
      breakdown: v6AuditParts(v6).breakdown,
      gaps: v6AuditParts(v6).gaps,
      strengths: [],
      evidence: [],
      findingsJson: JSON.parse(JSON.stringify(result)),
      delta: null,
    } as unknown as AuditEntry;
    const model = buildDossierModel({ entry, resumeText: resume, jdText: jd, baseline: null, generatedAt: '2026-12-11T00:00:00.000Z' } as never);
    expect(model.headline.score).toBe(v6.fit.value);
    expect(model.headline.scoreBand).toBe(`Grade ${v6.fit.grade}`);
    expect(model.headline.guidance).toBe(v6.guidance);
    const md = generateMarkdownDossier(model);
    expect(md).toContain(`Fit score: ${v6.fit.value} / 100`);
    expect(md).toContain('### Skills: requirements from the job post');
    expect(md).toContain('### What to change in your resume');
    expect(md).toContain(`Resume quality score ${v6.quality.value} / 100`);
    expect(md).not.toContain('5-Pillar Weighted Subscores');
    expect(md).not.toMatch(/Deductions & Scoring Penalties/);
    expect(v6DocSections(v6).map((s) => s.id)).toEqual(['fit', 'fix_first', 'changes', 'requirements', 'quality', 'method']);
    expect(v6Markdown(v6).join('\n')).toContain(String(v6.fit.value));
  });
});

describe('landing page sample report', () => {
  it('matches real V6 output for eval pair 07 (rules only)', () => {
    const v6 = v6For('07');
    expect(v6.fit.value).toBe(41);
    expect(v6.fit.grade).toBe('C');
    expect(v6.summary).toMatch(/^Shows 4 of 6 Required items/);
    const level = (id: string) => v6.requirements.find((r) => r.skillIds.includes(id))?.level;
    expect(level('python')).toBe('work');
    expect(level('a_b_testing')).toBe('missing');
    expect(v6.requirements.find((r) => r.skillIds.includes('tableau') || r.skillIds.includes('power_bi'))?.level).toBe('listed');
    // The landing page's worked example is this pair; its numbers and levels must match the engine.
    expect(SAMPLE_FIT).toBe(v6.fit.value);
    expect(SAMPLE_GRADE).toBe(v6.fit.grade);
    expect(SAMPLE_SUMMARY).toBe(v6.summary);
    const bySkill = Object.fromEntries(SAMPLE_REQUIREMENTS.map((r) => [r.skill, r.level]));
    expect(bySkill['Python']).toBe(level('python'));
    expect(bySkill['A/B Testing']).toBe(level('a_b_testing'));
    expect(bySkill['SQL']).toBe(level('sql'));
    expect(bySkill['Pandas']).toBe(level('pandas'));
    expect(bySkill['Machine Learning']).toBe(level('machine_learning'));
  });
});

import { RoasterNotices } from '../../../src/features/ats/components/v6/RoasterNotices';

describe('AI fallback notice', () => {
  it.each(['classic', 'spruce'] as const)('%s: shows next to the score when AI reading fell back to rules', (variant) => {
    const result: any = { confidence: 'High', evidencePipeline: { mode: 'rules', reason: 'the AI service is busy right now' } };
    const out = renderToString(<RoasterNotices result={result} variant={variant} />);
    expect(out).toContain('Rule engine only for this scan');
    expect(out).toContain('the AI service is busy right now');
  });

  it('stays hidden when AI reading ran', () => {
    const result: any = { confidence: 'High', evidencePipeline: { mode: 'ai+rules' } };
    expect(renderToString(<RoasterNotices result={result} variant="classic" />)).toBe('');
  });
});
