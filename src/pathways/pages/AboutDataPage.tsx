// ============================================================
// Pathways Architecture — Route 5: About Data & Methodology
// Wireframe C13 Screen 5. Zero component arithmetic (Constitution E6).
// ============================================================

import { STATUTORY_RULES_NOTE, STATUTORY_RULES_VERIFIED } from '../dataStatus';
import { UnverifiedBanner } from '../components/UnverifiedBanner';
import React from 'react';
import { PhoneHead } from '../../features/mobile/PhoneHead';
import { PublicNavbar } from '../../components/common/PublicNavbar';
import { Link } from 'react-router-dom';
import { PATHWAYS_STATUTORY_RULES } from '../facts/rules.generated';
import { NonAffiliationFooter } from '../components/NonAffiliationFooter';
import { ReportErrorModal } from '../../components/common/ReportErrorModal';
import { EvidenceChip } from '../components/EvidenceChip';
import { EPF_WAGE_CEILING_MONTHLY, EPF_WAGE_CEILING_EFFECTIVE } from '../engine/statutoryConfig';

const RULE_NAMES: Record<string, string> = {
  'epf.employeeRate': 'EPF: employee share of basic pay',
  'epf.wageCeiling': 'EPF: monthly wage ceiling',
  'tax.standardDeduction': 'Standard deduction',
  'tax.rebate87A.threshold': 'Section 87A rebate: income limit',
  'tax.rebate87A.maxRebate': 'Section 87A rebate: most it can be',
  'tax.cessRate': 'Health and education cess',
  'labour.wageDefinition.minRatio': 'Wages: least share of total pay',
  'labour.wageDefinition.gratuityDays': 'Gratuity: days of pay per year',
  'labour.wageDefinition.gratuityDivisor': 'Gratuity: days counted in a month',
  'labour.wageDefinition.gratuityVestingYears': 'Gratuity: years of service needed',
};

/** Plain name for a stored rule; the raw key is only a fallback. */
function ruleName(field: string): string {
  const slab = /^tax\.newRegime\.slab(\d+)(Max|Rate)$/.exec(field);
  if (slab) return `New tax regime, slab ${slab[1]}: ${slab[2] === 'Max' ? 'upper limit' : 'tax rate'}`;
  return RULE_NAMES[field] ?? field;
}

export const AboutDataPage: React.FC = () => {
  return (
    <div className="min-h-screen pt-[76px] md:pt-[88px] bg-black text-foreground flex flex-col justify-between font-sans">
      <PublicNavbar />
      <main className="max-w-4xl mx-auto w-full p-4 max-md:pt-0 sm:p-6 space-y-6">
        <PhoneHead title="Rules used" lead="The tax and pay rules behind the offer calculator, and how far each one is checked." />
        {!STATUTORY_RULES_VERIFIED && <UnverifiedBanner note={STATUTORY_RULES_NOTE} />}
        {/* Navigation & Header */}
        <div className="flex items-center justify-between border-b border-charcoal pb-4">
          <Link
            to="/tools/offer-calculator"
            className="max-md:hidden text-xs font-mono text-silver hover:text-white transition-colors"
          >
            Back to the offer calculator
          </Link>
          <ReportErrorModal
            about="Tax and pay rules"
            kind="rules"
            triggerButtonClassName="inline-flex items-center gap-1.5 text-xs font-semibold !text-white border border-white/25 bg-black hover:bg-hover-gray px-3 py-1.5 rounded transition-colors"
          />
        </div>

        <div className="max-md:hidden">
          <h1 className="text-2xl sm:text-3xl font-black text-white mt-2 tracking-tight">
            Rules the offer calculator uses
          </h1>
          <p className="text-sm text-foreground mt-1 max-w-2xl leading-relaxed font-medium">
            Income tax, EPF and gratuity rules for FY 2026-27, and how far each one is checked against its official source.
          </p>
        </div>

        {/* Statutory Rules Used */}
        <section className="bg-near-black/40 border border-charcoal rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-mono uppercase tracking-wider text-silver font-semibold">
              Statutory Government Rules Used in Evaluator
            </h2>
            <span className="text-[11px] font-mono text-silver">{STATUTORY_RULES_VERIFIED ? 'Government Gazette' : 'Being checked against official sources'}</span>
          </div>

          <div className="space-y-2 text-xs">
            {PATHWAYS_STATUTORY_RULES.map((rule) => (
              <div
                key={rule.rowId}
                className="p-3 bg-black/60 rounded-lg border border-charcoal/80 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2"
              >
                <div>
                  <div className="text-foreground font-medium">{ruleName(rule.field)}</div>
                  {STATUTORY_RULES_VERIFIED && (
                    <div className="text-silver text-[11px] italic">
                      &quot;{rule.snippet}&quot;
                    </div>
                  )}
                </div>
                <div className="text-right shrink-0 flex items-center gap-2">
                  {/* The evaluator uses the ceiling raised from ₹15,000 to ₹25,000 (statutoryConfig.ts); show that, not the older stored row. */}
                  <span className="font-mono text-volt bg-volt/10 border border-volt/20 px-2 py-0.5 rounded text-[11px]">
                    {rule.field === 'epf.wageCeiling'
                      ? `${EPF_WAGE_CEILING_MONTHLY} (from ${EPF_WAGE_CEILING_EFFECTIVE})`
                      : `${String(rule.value)} ${rule.unit || ''}`}
                  </span>
                  {rule.field === 'epf.wageCeiling' ? (
                    <EvidenceChip label="Not verified" />
                  ) : (
                    <EvidenceChip evidence={rule} />
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Known Limitations (Always Shown per Spec C8) */}
        <section className="bg-near-black/40 border border-charcoal rounded-xl p-5 space-y-3">
          <h2 className="text-xs font-mono uppercase tracking-wider text-danger-text font-semibold">
            Known Limitations (Always Stated)
          </h2>

          <ul className="list-disc pl-5 space-y-1.5 text-xs text-foreground">
            <li>
              <strong>Tax & Statutory Updates:</strong> Tax slabs and EPFO contribution rules are governed by Finance Acts and Ministry of Labour gazettes. They reflect the FY 2026-27 regime.
            </li>
            <li>
              <strong>Not Legal or Financial Advice:</strong> All compensation evaluations and take-home estimates are computational simulations based on user input and recorded rules. They do not constitute financial or legal advice.
            </li>
          </ul>
        </section>
      </main>

      <NonAffiliationFooter />
    </div>
  );
};
