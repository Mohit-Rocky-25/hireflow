import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { analyzeDistAssets, chunkBudget, DEFAULT_CHUNK_BUDGET } from '../../scripts/check-bundle-size';

describe('bundle budgets', () => {
  it('gives named data chunks their own budget and everything else the default', () => {
    expect(chunkBudget('talentLensData-abc.js')).toBeGreaterThan(DEFAULT_CHUNK_BUDGET);
    expect(chunkBudget('ResumeChecker-abc.js')).toBe(DEFAULT_CHUNK_BUDGET);
  });

  it('reports a route chunk over budget as violating', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hf-dist-'));
    fs.mkdirSync(path.join(dir, 'assets'));
    fs.writeFileSync(path.join(dir, 'assets', 'Huge-1.js'), 'x'.repeat(DEFAULT_CHUNK_BUDGET + 1));
    fs.writeFileSync(path.join(dir, 'assets', 'Small-1.js'), 'x');
    expect(analyzeDistAssets(dir).violatingChunks.map((c) => c.name)).toEqual(['Huge-1.js']);
  });
});
