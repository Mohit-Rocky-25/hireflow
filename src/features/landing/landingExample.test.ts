import { describe, it, expect } from 'vitest';
import { LEDGER_ROWS, LEDGER_CREDIT, ledgerFit, ledgerGrade } from './EvidenceLedger';
import { fitFromLevels, gradeFor } from '../ats/v6/score';
import { V6_PARAMS } from '../ats/v6/params';

describe('Landing example scan', () => {
  it('shows the Fit score and grade the V6 engine gives for the same rows', () => {
    const rows = LEDGER_ROWS.map((r) => ({ tag: r.tag, level: r.level }));
    expect(ledgerFit(LEDGER_ROWS)).toBe(fitFromLevels(rows, V6_PARAMS));
    expect(ledgerGrade(ledgerFit(LEDGER_ROWS)).letter).toBe(gradeFor(ledgerFit(LEDGER_ROWS), false, V6_PARAMS));
  });

  it('uses V6 credits for each level', () => {
    expect(LEDGER_CREDIT.project).toBe(V6_PARAMS.thetaProject);
    expect(LEDGER_CREDIT.listed).toBe(V6_PARAMS.thetaListed);
  });
});
