// Pathways data honesty (owner decision, 17 Dec 2026): seeded data must never be shown as verified.
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { confirmationFor, STATUTORY_RULES_VERIFIED, isEvidenceVerified } from '../../src/pathways/dataStatus';
import { EvidenceChip } from '../../src/pathways/components/EvidenceChip';
import { PATHWAYS_STATUTORY_RULES } from '../../src/pathways/facts/rules.generated';

const ROOT = path.resolve(__dirname, '../..');
const seededIds = (file: string) =>
  [...fs.readFileSync(path.join(ROOT, 'scripts/pathways', file), 'utf8').matchAll(/subjectId: '([^']+)'/g)].map((m) => m[1]);

describe('Pathways data status', () => {
  it('the unconfirmed campus programs are gone and no other subject counts as verified', () => {
    expect(fs.existsSync(path.join(ROOT, 'src/pathways/facts/programs.generated.ts'))).toBe(false);
    expect(fs.readdirSync(path.join(ROOT, 'docs/pathways/ledger')).filter((f) => !f.startsWith('govt-'))).toEqual([]);
    expect(isEvidenceVerified('tcs-ninja')).toBe(false);
  });

  it('statutory rules cannot be marked verified while they come from the seed script', () => {
    const seeded = seededIds('seed-govt-rules.mjs');
    if (STATUTORY_RULES_VERIFIED) expect(seeded).toEqual([]);
  });

  it('an unverified fact shows "Not verified" and never its seeded snippet or link', () => {
    const ev = PATHWAYS_STATUTORY_RULES.find((r) => confirmationFor(r.rowId)?.status !== 'confirmed')!;
    expect(isEvidenceVerified(ev.subjectId, ev.rowId)).toBe(false);
    const html = renderToString(<EvidenceChip evidence={ev} />);
    expect(html).toContain('Not verified');
    expect(html).not.toContain(ev.url);
    expect(html).not.toMatch(/Sourced|Primary Source/);
  });
});
