// Pathways data honesty (owner decision, 17 Dec 2026): seeded data must never be shown as verified.
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { CAMPUS_FACTS_VERIFIED, STATUTORY_RULES_VERIFIED, isEvidenceVerified } from '../../src/pathways/dataStatus';
import { EvidenceChip } from '../../src/pathways/components/EvidenceChip';
import { PATHWAYS_PROGRAMS } from '../../src/pathways/facts/programs.generated';

const ROOT = path.resolve(__dirname, '../..');
const seededIds = (file: string) =>
  [...fs.readFileSync(path.join(ROOT, 'scripts/pathways', file), 'utf8').matchAll(/subjectId: '([^']+)'/g)].map((m) => m[1]);

describe('Pathways data status', () => {
  it('campus facts cannot be marked verified while any program still comes from a seed script', () => {
    const seeded = new Set([...seededIds('seed-pilot-data.mjs'), ...seededIds('seed-scale-data.mjs')]);
    const stillSeeded = PATHWAYS_PROGRAMS.filter((p) => seeded.has(p.id)).map((p) => p.id);
    if (CAMPUS_FACTS_VERIFIED) expect(stillSeeded).toEqual([]);
    else expect(stillSeeded.length).toBeGreaterThan(0);
  });

  it('statutory rules cannot be marked verified while they come from the seed script', () => {
    const seeded = seededIds('seed-govt-rules.mjs');
    if (STATUTORY_RULES_VERIFIED) expect(seeded).toEqual([]);
  });

  it('an unverified fact shows "Not verified" and never its seeded snippet or link', () => {
    const p = PATHWAYS_PROGRAMS[0];
    const ev = p.evidence['officialName'];
    expect(isEvidenceVerified(ev.subjectId)).toBe(CAMPUS_FACTS_VERIFIED);
    const html = renderToString(<EvidenceChip evidence={ev} />);
    if (!CAMPUS_FACTS_VERIFIED) {
      expect(html).toContain('Not verified');
      expect(html).not.toContain(ev.url);
      expect(html).not.toMatch(/Sourced|Primary Source/);
    }
  });
});
