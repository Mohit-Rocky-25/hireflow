// ============================================================
// Offer calculator (/tools/offer-calculator). Zero component arithmetic (Constitution E6).
// ============================================================

import { STATUTORY_RULES_NOTE, STATUTORY_RULES_VERIFIED } from '../dataStatus';
import { UnverifiedBanner } from '../components/UnverifiedBanner';
import React, { useState, useMemo } from 'react';
import { PhoneHead } from '../../features/mobile/PhoneHead';
import { PublicNavbar } from '../../components/common/PublicNavbar';
import { useSearchParams, Link } from 'react-router-dom';
import { Check, X } from 'lucide-react';
import { evaluateOffer, compareOffers } from '../engine/offer';
import type { OfferInput, TaxRegime, PfContributionMode } from '../schema/types';
import { formatRupees, formatLpa } from '../utils/money';
import { NonAffiliationFooter } from '../components/NonAffiliationFooter';

export const OfferEvaluatorPage: React.FC = () => {
  const [searchParams] = useSearchParams();

  // Primary Offer Inputs
  const [fixedAnnual, setFixedAnnual] = useState<number>(700000);
  const [variableAnnual, setVariableAnnual] = useState<number>(100000);
  const [joiningBonus, setJoiningBonus] = useState<number>(50000);

  // Step 2 & 3 Disclosures
  const [showAdvanced, setShowAdvanced] = useState<boolean>(false);
  const [basicMonthly, setBasicMonthly] = useState<number>(29167);
  const [employerPfInsideFixed, setEmployerPfInsideFixed] = useState<boolean>(true);
  const [gratuityInsideFixed, setGratuityInsideFixed] = useState<boolean>(true);
  const [insuranceAnnual, setInsuranceAnnual] = useState<number>(15000);

  // Contract Terms
  const [bondMonths, setBondMonths] = useState<number>(24);
  const [bondAmount, setBondAmount] = useState<number>(200000);
  const [bondProRata, setBondProRata] = useState<boolean>(true);
  const [clawbackMonths, setClawbackMonths] = useState<number>(12);
  const [clawbackPercent, setClawbackPercent] = useState<number>(100);
  const [joiningMonth, setJoiningMonth] = useState<number>(4); // July = 4th month of FY
  const [taxRegime, setTaxRegime] = useState<TaxRegime>('new');
  const [pfMode, setPfMode] = useState<PfContributionMode>('statutory_ceiling');

  // Compare Modal State
  const [showCompareModal, setShowCompareModal] = useState<boolean>(false);
  const [offerBFixed, setOfferBFixed] = useState<number>(650000);
  const [offerBVariable, setOfferBVariable] = useState<number>(50000);
  const [offerBBond, setOfferBBond] = useState<number>(0);

  // HR questions checkmark state
  const [checkedQuestions, setCheckedQuestions] = useState<Record<number, boolean>>({});

  const offerInput: OfferInput = useMemo(() => {
    return {
      fixedAnnual,
      variableAnnualTarget: variableAnnual,
      joiningBonus,
      basicMonthly,
      employerPfInsideFixed,
      gratuityInsideFixed,
      insuranceAnnual,
      bondMonths,
      bondAmount,
      bondProRata,
      clawbackMonths,
      clawbackPercent,
      joiningMonth,
      taxRegime,
      pfMode
    };
  }, [
    fixedAnnual,
    variableAnnual,
    joiningBonus,
    basicMonthly,
    employerPfInsideFixed,
    gratuityInsideFixed,
    insuranceAnnual,
    bondMonths,
    bondAmount,
    bondProRata,
    clawbackMonths,
    clawbackPercent,
    joiningMonth,
    taxRegime,
    pfMode
  ]);

  const result = useMemo(() => {
    return evaluateOffer(offerInput);
  }, [offerInput]);

  const comparisonResult = useMemo(() => {
    if (!showCompareModal) return null;
    const offerAInput = offerInput;
    const offerBInput: OfferInput = {
      fixedAnnual: offerBFixed,
      variableAnnualTarget: offerBVariable,
      joiningBonus: 0,
      bondMonths: 0,
      bondAmount: offerBBond,
      taxRegime: 'new',
      pfMode: 'statutory_ceiling'
    };
    return compareOffers([
      { name: 'Primary Offer (Offer A)', input: offerAInput },
      { name: 'Comparison Offer (Offer B)', input: offerBInput }
    ]);
  }, [showCompareModal, offerInput, offerBFixed, offerBVariable, offerBBond]);

  const toggleQuestion = (idx: number) => {
    setCheckedQuestions((prev) => ({
      ...prev,
      [idx]: !prev[idx]
    }));
  };

  return (
    <div className="min-h-screen pt-[76px] md:pt-[88px] bg-black text-foreground flex flex-col font-sans">
      <PublicNavbar />
      <main className="flex-1 max-w-4xl w-full mx-auto p-4 max-md:pt-0 sm:p-6 space-y-6">
        <PhoneHead title="Offer calculator" lead="Take-home pay from any CTC, with FY 2026-27 rules. It stays in this browser.">
          <button type="button" className="hm-chip" onClick={() => setShowCompareModal(true)}>Compare 2 offers</button>
        </PhoneHead>
        {!STATUTORY_RULES_VERIFIED && <UnverifiedBanner note={STATUTORY_RULES_NOTE} />}
        {/* Header */}
        <div className="max-md:hidden flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-charcoal pb-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded text-[11px] font-mono bg-volt/10 text-volt border border-volt/30 uppercase">
                Zero Bias Engine
              </span>
              <span className="text-silver text-xs font-mono">FY 2026-27 Statutory Rules</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-white mt-2 tracking-tight">
              Offer Evaluator & Take-Home Simulator
            </h1>
            <p className="text-xs sm:text-sm text-silver mt-1">
              Stays in your browser. Never uploaded. Uses income tax, EPF and labour rules for FY 2026-27.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Link
              to="/tools/cgpa-calculator"
              className="px-3 py-2 rounded-lg bg-near-black hover:bg-hover-gray border border-border-default text-xs font-mono text-foreground transition-colors"
            >
              CGPA calculator
            </Link>
            <button
              onClick={() => setShowCompareModal(true)}
              className="px-3 py-2 rounded-lg bg-black hover:bg-hover-gray border border-white/25 !text-white text-xs font-mono transition-colors font-bold"
            >
              Compare 2 Offers
            </button>
          </div>
        </div>

        {/* 3-Input Fast Estimate Card */}
        <div className="bg-near-black/60 border border-charcoal rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-mono uppercase tracking-wider text-silver font-semibold">
              <span className="max-md:hidden">Step 1: 3-Input Fast Estimate (Budget 3)</span>
              <span className="md:hidden">Quick estimate</span>
            </h2>
            <span className="text-[11px] font-mono text-silver">Live Simulation</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="offer-input-1" className="block text-xs font-mono text-silver mb-1">
                Annual Fixed Pay (₹)
              </label>
              <input
                id="offer-input-1"
                type="number"
                step="10000"
                value={fixedAnnual}
                onChange={(e) => setFixedAnnual(Number(e.target.value) || 0)}
                className="w-full bg-black border border-charcoal rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-volt font-mono"
              />
              <div className="text-[11px] text-silver mt-1 font-mono">{formatLpa(fixedAnnual)}</div>
            </div>

            <div>
              <label htmlFor="offer-input-2" className="block text-xs font-mono text-silver mb-1">
                Variable Pay Target (₹)
              </label>
              <input
                id="offer-input-2"
                type="number"
                step="5000"
                value={variableAnnual}
                onChange={(e) => setVariableAnnual(Number(e.target.value) || 0)}
                className="w-full bg-black border border-charcoal rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-volt font-mono"
              />
              <div className="text-[11px] text-silver mt-1 font-mono">{formatLpa(variableAnnual)}</div>
            </div>

            <div>
              <label htmlFor="offer-input-3" className="block text-xs font-mono text-silver mb-1">
                Joining Bonus (₹)
              </label>
              <input
                id="offer-input-3"
                type="number"
                step="5000"
                value={joiningBonus}
                onChange={(e) => setJoiningBonus(Number(e.target.value) || 0)}
                className="w-full bg-black border border-charcoal rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-volt font-mono"
              />
              <div className="text-[11px] text-silver mt-1 font-mono">{formatLpa(joiningBonus)}</div>
            </div>
          </div>
        </div>

        {/* Instant Monthly In-Hand Estimate Scenarios */}
        <div className="bg-near-black/40 border border-charcoal rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-charcoal pb-3">
            <div>
              <h2 className="text-sm font-bold text-white uppercase tracking-wider">
                Monthly In-Hand Scenarios
              </h2>
              <p className="text-xs text-silver mt-0.5">
                Fixed salary is received monthly. Variable pay varies by company and team performance.
              </p>
            </div>
            <span className="text-xs font-mono text-volt bg-volt/10 border border-volt/20 px-2 py-1 rounded">
              CTC: {formatRupees(result.totalCtcAnnual)}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {/* 100% Scenario */}
            <div className="p-4 bg-black/80 rounded-xl border border-success-text/30 space-y-2">
              <div className="text-xs font-mono text-success-text">100% Variable Paid</div>
              <div className="text-xl font-bold font-mono text-white">
                {formatRupees(result.scenarios.hundredVariable.netInHandMonthly)}
                <span className="text-xs text-silver font-normal"> / mo</span>
              </div>
              <div className="text-[11px] text-silver font-mono space-y-0.5 pt-1 border-t border-border-subtle">
                <div>Gross: {formatRupees(result.scenarios.hundredVariable.grossCashMonthly)}</div>
                <div>PF Saved: {formatRupees(result.scenarios.hundredVariable.employeePfMonthly)}</div>
                <div>Tax Est: {formatRupees(result.scenarios.hundredVariable.incomeTaxMonthly)}</div>
              </div>
            </div>

            {/* 50% Scenario */}
            <div className="p-4 bg-black/80 rounded-xl border border-warning-text/30 space-y-2">
              <div className="text-xs font-mono text-warning-text">50% Variable Paid</div>
              <div className="text-xl font-bold font-mono text-white">
                {formatRupees(result.scenarios.fiftyVariable.netInHandMonthly)}
                <span className="text-xs text-silver font-normal"> / mo</span>
              </div>
              <div className="text-[11px] text-silver font-mono space-y-0.5 pt-1 border-t border-border-subtle">
                <div>Gross: {formatRupees(result.scenarios.fiftyVariable.grossCashMonthly)}</div>
                <div>PF Saved: {formatRupees(result.scenarios.fiftyVariable.employeePfMonthly)}</div>
                <div>Tax Est: {formatRupees(result.scenarios.fiftyVariable.incomeTaxMonthly)}</div>
              </div>
            </div>

            {/* 0% Scenario */}
            <div className="p-4 bg-black/80 rounded-xl border border-border-default/60 space-y-2">
              <div className="text-xs font-mono text-silver">Baseline (0% Variable)</div>
              <div className="text-xl font-bold font-mono text-white">
                {formatRupees(result.scenarios.zeroVariable.netInHandMonthly)}
                <span className="text-xs text-silver font-normal"> / mo</span>
              </div>
              <div className="text-[11px] text-silver font-mono space-y-0.5 pt-1 border-t border-border-subtle">
                <div>Gross: {formatRupees(result.scenarios.zeroVariable.grossCashMonthly)}</div>
                <div>PF Saved: {formatRupees(result.scenarios.zeroVariable.employeePfMonthly)}</div>
                <div>Tax Est: {formatRupees(result.scenarios.zeroVariable.incomeTaxMonthly)}</div>
              </div>
            </div>
          </div>

          <div className="text-[11px] text-silver italic bg-black/40 p-2.5 rounded border border-charcoal">
            Estimate based on the numbers you entered and the rules shown. Not tax or legal advice. Employee PF is saved for you in EPFO, not lost.
          </div>
        </div>

        {/* Progressive Disclosure Toggle */}
        <div className="flex items-center justify-between">
          <button
            onClick={() => setShowAdvanced(!showAdvanced)}
            className="text-xs font-mono text-volt hover:underline flex items-center gap-1.5"
          >
            {showAdvanced ? '▼ Hide Step 2 & 3 Offer Details' : '▶ Show Step 2 & 3: Offer Letter & Contract Details'}
          </button>
        </div>

        {/* Step 2 & Step 3 Inputs */}
        {showAdvanced && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-near-black/40 border border-charcoal rounded-xl p-5">
            {/* Step 2: From Offer Letter */}
            <div className="space-y-3">
              <h3 className="text-xs font-mono uppercase tracking-wider text-foreground font-semibold border-b border-charcoal pb-2">
                Step 2: From Offer Letter
              </h3>

              <div>
                <label htmlFor="offer-input-4" className="block text-xs font-mono text-silver mb-1">
                  Basic Pay Monthly (₹)
                </label>
                <input
                  id="offer-input-4"
                  type="number"
                  step="1000"
                  value={basicMonthly}
                  onChange={(e) => setBasicMonthly(Number(e.target.value) || 0)}
                  className="w-full bg-black border border-charcoal rounded px-2.5 py-1.5 text-xs text-white font-mono"
                />
              </div>

              <div className="flex items-center justify-between text-xs pt-1">
                <span className="text-foreground">Employer PF Inside Fixed?</span>
                <input
                  aria-label="Employer PF Inside Fixed?"
                  type="checkbox"
                  checked={employerPfInsideFixed}
                  onChange={(e) => setEmployerPfInsideFixed(e.target.checked)}
                  className="accent-volt"
                />
              </div>

              <div className="flex items-center justify-between text-xs">
                <span className="text-foreground">Gratuity Inside Fixed?</span>
                <input
                  aria-label="Gratuity Inside Fixed?"
                  type="checkbox"
                  checked={gratuityInsideFixed}
                  onChange={(e) => setGratuityInsideFixed(e.target.checked)}
                  className="accent-volt"
                />
              </div>

              <div>
                <label htmlFor="offer-input-5" className="block text-xs font-mono text-silver mb-1">
                  Insurance Premium Provision (Annual ₹)
                </label>
                <input
                  id="offer-input-5"
                  type="number"
                  step="1000"
                  value={insuranceAnnual}
                  onChange={(e) => setInsuranceAnnual(Number(e.target.value) || 0)}
                  className="w-full bg-black border border-charcoal rounded px-2.5 py-1.5 text-xs text-white font-mono"
                />
              </div>
            </div>

            {/* Step 3: Contract & Exit Terms */}
            <div className="space-y-3">
              <h3 className="text-xs font-mono uppercase tracking-wider text-foreground font-semibold border-b border-charcoal pb-2">
                Step 3: Contract & Exit Terms
              </h3>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="offer-input-6" className="block text-xs font-mono text-silver mb-1">
                    Service Bond (₹)
                  </label>
                  <input
                    id="offer-input-6"
                    type="number"
                    step="25000"
                    value={bondAmount}
                    onChange={(e) => setBondAmount(Number(e.target.value) || 0)}
                    className="w-full bg-black border border-charcoal rounded px-2.5 py-1.5 text-xs text-white font-mono"
                  />
                </div>
                <div>
                  <label htmlFor="offer-input-7" className="block text-xs font-mono text-silver mb-1">
                    Bond Duration (Months)
                  </label>
                  <input
                    id="offer-input-7"
                    type="number"
                    value={bondMonths}
                    onChange={(e) => setBondMonths(Number(e.target.value) || 0)}
                    className="w-full bg-black border border-charcoal rounded px-2.5 py-1.5 text-xs text-white font-mono"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between text-xs pt-1">
                <span className="text-foreground">Pro-rata Bond Reduction?</span>
                <input
                  aria-label="Pro-rata Bond Reduction?"
                  type="checkbox"
                  checked={bondProRata}
                  onChange={(e) => setBondProRata(e.target.checked)}
                  className="accent-volt"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-mono text-silver mb-1">
                    Joining Month (FY)
                  </label>
                  <select
                    value={joiningMonth}
                    onChange={(e) => setJoiningMonth(Number(e.target.value))}
                    className="w-full bg-black border border-charcoal rounded px-2.5 py-1.5 text-xs text-white font-mono"
                  >
                    <option value={1}>April (Month 1)</option>
                    <option value={4}>July (Month 4)</option>
                    <option value={6}>September (Month 6)</option>
                    <option value={10}>January (Month 10)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-mono text-silver mb-1">
                    Tax Regime
                  </label>
                  <select
                    value={taxRegime}
                    onChange={(e) => setTaxRegime(e.target.value as TaxRegime)}
                    className="w-full bg-black border border-charcoal rounded px-2.5 py-1.5 text-xs text-white font-mono"
                  >
                    <option value="new">New Regime (FY 26-27)</option>
                    <option value="old">Old Regime</option>
                  </select>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* First Financial Year Partial Impact */}
        <div className="bg-near-black/40 border border-charcoal rounded-xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
          <div>
            <div className="font-mono text-silver uppercase">First Financial Year Outlook</div>
            <div className="text-white font-semibold mt-0.5">
              Employed for {result.firstFinancialYear.monthsInFirstFy} months in FY1 • Partial Gross: {formatRupees(result.firstFinancialYear.partialGrossEarned)}
            </div>
            {result.firstFinancialYear.taxReliefRuleApplied && (
              <div className="text-success-text mt-0.5 inline-flex items-center gap-1">
                <Check className="w-3.5 h-3.5 text-success-text" aria-hidden="true" />
                <span>{result.firstFinancialYear.taxReliefRuleApplied}</span>
              </div>
            )}
          </div>
          <div className="text-right font-mono">
            <div className="text-silver">First FY Tax Estimate</div>
            <div className="text-sm font-bold text-white">
              {formatRupees(result.firstFinancialYear.partialTaxEstimate)}
            </div>
          </div>
        </div>

        {/* Exit Exposure Timeline (Months 0–36) */}
        <div className="bg-near-black/40 border border-charcoal rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-charcoal pb-3">
            <div>
              <h2 className="text-sm font-bold text-white uppercase tracking-wider">
                Exit Exposure Timeline (Months 0–36)
              </h2>
              <p className="text-xs text-silver mt-0.5">
                Financial obligation if you resign or leave before bond / clawback maturity.
              </p>
            </div>
          </div>

          <div className="overflow-x-auto max-md:max-h-[420px] max-md:overflow-y-auto">
            <table className="w-full text-left text-xs font-mono">
              <thead className="bg-black border-b border-charcoal text-silver">
                <tr>
                  <th className="p-2.5">Exit Month</th>
                  <th className="p-2.5">Bond at Stake</th>
                  <th className="p-2.5">Clawback at Stake</th>
                  <th className="p-2.5">Total at Stake</th>
                  <th className="p-2.5">% Year 1 Cash</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/60 text-foreground">
                {result.exposureTimeline.map((item) => (
                  <tr key={item.month} className="hover:bg-black/40">
                    <td className="p-2.5 font-bold text-white">Month {item.month}</td>
                    <td className="p-2.5">{formatRupees(item.bondExposure)}</td>
                    <td className="p-2.5">{formatRupees(item.clawbackExposure)}</td>
                    <td className="p-2.5 font-bold text-volt">{formatRupees(item.totalAtStake)}</td>
                    <td className="p-2.5">{item.exposurePercentOfYearOneCash}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="p-3 bg-black/60 rounded border border-charcoal text-[11px] text-silver">
            Courts in India have treated reasonable service bonds as enforceable. Whether yours is reasonable is a legal question. This tool shows the money at stake, not legal advice.
          </div>
        </div>

        {/* Red Flags & HR Questions */}
        <div className="bg-near-black/40 border border-charcoal rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-charcoal pb-3">
            <div>
              <h2 className="text-sm font-bold text-white uppercase tracking-wider">
                Red Flags & Verification Checklist
              </h2>
              <p className="text-xs text-silver mt-0.5">
                Evaluated against statutory rules and standard compensation hygiene.
              </p>
            </div>
            <span className="text-xs font-mono text-silver">
              {result.redFlags.length} Flag(s) Identified
            </span>
          </div>

          {result.redFlags.length > 0 && (
            <div className="space-y-2">
              {result.redFlags.map((flag) => (
                <div
                  key={flag.id}
                  className="p-3 bg-warning-bg/20 border border-warning-text/30 rounded-lg space-y-1"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-warning-text">{flag.title}</span>
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-warning-text/20 text-warning-text">
                      {flag.severity}
                    </span>
                  </div>
                  <p className="text-xs text-foreground">{flag.description}</p>
                </div>
              ))}
            </div>
          )}

          {/* HR Questions Checklist */}
          <div className="space-y-2 pt-2">
            <h3 className="text-xs font-mono uppercase tracking-wider text-silver font-semibold">
              Questions to Ask HR Before Signing:
            </h3>

            {result.questionsForHr.map((q, idx) => (
              <div
                key={idx}
                onClick={() => toggleQuestion(idx)}
                className={`p-3 rounded-lg border text-xs cursor-pointer transition-colors flex items-start gap-3 ${
                  checkedQuestions[idx]
                    ? 'bg-black/40 border-charcoal/40 opacity-60'
                    : 'bg-black border-charcoal hover:border-border-default'
                }`}
              >
                <input
                  type="checkbox"
                  checked={!!checkedQuestions[idx]}
                  onChange={() => {}}
                  aria-label={q}
                  className="mt-0.5 accent-emerald-500"
                />
                <span className={checkedQuestions[idx] ? 'line-through text-silver' : 'text-foreground'}>
                  {q}
                </span>
              </div>
            ))}
          </div>
        </div>
      </main>

      {/* Side-by-Side Comparison Modal */}
      {showCompareModal && comparisonResult && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-near-black border border-border-default rounded-xl max-w-3xl w-full p-5 space-y-5 max-h-[90vh] overflow-y-auto font-sans">
            <div className="flex items-center justify-between border-b border-charcoal pb-3">
              <h3 className="text-sm font-bold text-white uppercase tracking-wider">
                Side-by-Side Offer Comparison
              </h3>
              <button
                onClick={() => setShowCompareModal(false)}
                className="text-silver hover:text-white text-xs font-mono inline-flex items-center gap-1 cursor-pointer"
                aria-label="Close comparison modal"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Close</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="p-3 bg-black rounded-lg border border-charcoal space-y-2">
                <div className="font-bold text-white text-xs">Primary Offer (Offer A)</div>
                <div className="text-xs font-mono text-silver">Fixed: {formatRupees(fixedAnnual)}</div>
                <div className="text-xs font-mono text-silver">Variable: {formatRupees(variableAnnual)}</div>
                <div className="text-xs font-mono text-silver">Bond: {formatRupees(bondAmount)}</div>
              </div>

              <div className="p-3 bg-black rounded-lg border border-charcoal space-y-2">
                <div className="font-bold text-white text-xs">Comparison Offer (Offer B)</div>
                <div>
                  <label htmlFor="offer-input-8" className="block text-[11px] font-mono text-silver">Fixed Annual</label>
                  <input
                    id="offer-input-8"
                    type="number"
                    value={offerBFixed}
                    onChange={(e) => setOfferBFixed(Number(e.target.value) || 0)}
                    className="w-full bg-near-black border border-border-default rounded px-2 py-1 text-xs text-white font-mono"
                  />
                </div>
                <div>
                  <label htmlFor="offer-input-9" className="block text-[11px] font-mono text-silver">Variable Annual</label>
                  <input
                    id="offer-input-9"
                    type="number"
                    value={offerBVariable}
                    onChange={(e) => setOfferBVariable(Number(e.target.value) || 0)}
                    className="w-full bg-near-black border border-border-default rounded px-2 py-1 text-xs text-white font-mono"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-2 text-xs">
              <div className="font-mono text-silver uppercase">Comparison Tradeoffs:</div>
              <ul className="list-disc pl-5 space-y-1 text-foreground">
                {comparisonResult.summaryTradeoffs.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      <NonAffiliationFooter />
    </div>
  );
};
