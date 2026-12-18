// @vitest-environment node
import React from 'react';
import { describe, expect, it } from 'vitest';
import { renderToString } from 'react-dom/server';
import confirmations from '../../src/pathways/facts/confirmations.generated.json';
import { PATHWAYS_STATUTORY_RULES } from '../../src/pathways/facts/rules.generated';
import { PATHWAYS_PROGRAMS } from '../../src/pathways/facts/programs.generated';
import { EvidenceChip } from '../../src/pathways/components/EvidenceChip';
import { confirmationFor, isEvidenceVerified } from '../../src/pathways/dataStatus';

const rows = (confirmations as { rows: Record<string, { status: string; quote?: string; url?: string }> }).rows;

describe('facts confirmed by the live check', () => {
  it('every confirmed fact carries a quote and an official https page', () => {
    const confirmed = Object.entries(rows).filter(([, r]) => r.status === 'confirmed');
    for (const [id, r] of confirmed) {
      expect(r.quote, id).toBeTruthy();
      expect(r.url, id).toMatch(/^https:\/\//);
    }
  });

  it('a confirmed rule counts as verified and its chip says Confirmed', () => {
    const rule = PATHWAYS_STATUTORY_RULES.find((r) => confirmationFor(r.rowId)?.status === 'confirmed');
    if (!rule) return; // nothing confirmed yet
    expect(isEvidenceVerified(rule.subjectId, rule.rowId)).toBe(true);
    const html = renderToString(<EvidenceChip evidence={rule} />);
    expect(html).toContain('Confirmed');
  });

  it('a fact the check did not confirm still says Not verified, whatever else the report found', () => {
    const facts = PATHWAYS_PROGRAMS.flatMap((p) => Object.values(p.evidence));
    const unconfirmed = facts.find((e) => confirmationFor(e.rowId)?.status !== 'confirmed');
    expect(unconfirmed).toBeTruthy();
    const html = renderToString(<EvidenceChip evidence={unconfirmed!} />);
    expect(html).toContain('Not verified');
    expect(html).not.toContain('Official page differs');
  });
});
