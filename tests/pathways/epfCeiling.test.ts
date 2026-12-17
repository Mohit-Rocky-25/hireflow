// EPF wage ceiling ₹25,000 a month from 17 Sep 2026 (S.O. 5109(E)), so the statutory-ceiling
// contribution is capped at 12% of ₹25,000 = ₹3,000 a month, not the old ₹1,800.
import { describe, expect, it } from 'vitest';
import { evaluateOffer } from '../../src/pathways/engine/offer';
import { EPF_MONTHLY_CAP, EPF_WAGE_CEILING_MONTHLY } from '../../src/pathways/engine/statutoryConfig';

const base = { fixedAnnual: 12_00_000, variableAnnualTarget: 0, joiningBonus: 0, bondMonths: 0, bondAmount: 0 };

describe('EPF wage ceiling', () => {
  it('is ₹25,000 a month, giving a ₹3,000 cap', () => {
    expect(EPF_WAGE_CEILING_MONTHLY).toBe(25_000);
    expect(EPF_MONTHLY_CAP).toBe(3_000);
  });

  it('caps the statutory contribution at ₹3,000 a month for a high basic', () => {
    const r = evaluateOffer({ ...base, basicMonthly: 50_000, pfMode: 'statutory_ceiling' } as never);
    expect(r.employerBenefitsAnnual.employerPf).toBe(3_000 * 12);
  });

  it('charges the full 12% when basic is under the ceiling', () => {
    const r = evaluateOffer({ ...base, basicMonthly: 20_000, pfMode: 'statutory_ceiling' } as never);
    expect(r.employerBenefitsAnnual.employerPf).toBe(2_400 * 12);
  });

  it('uses actual basic, uncapped, in actual-basic mode', () => {
    const r = evaluateOffer({ ...base, basicMonthly: 50_000, pfMode: 'actual_basic' } as never);
    expect(r.employerBenefitsAnnual.employerPf).toBe(6_000 * 12);
  });
});
