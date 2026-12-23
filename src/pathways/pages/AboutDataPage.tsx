// ============================================================
// Pathways Architecture — Route 5: About Data & Methodology
// Wireframe C13 Screen 5. Zero component arithmetic (Constitution E6).
// ============================================================

import { CAMPUS_FACTS_NOTE, CAMPUS_FACTS_VERIFIED, STATUTORY_RULES_NOTE, STATUTORY_RULES_VERIFIED } from '../dataStatus';
import { UnverifiedBanner } from '../components/UnverifiedBanner';
import React, { useState } from 'react';
import { PhoneHead } from '../../features/mobile/PhoneHead';
import { PublicNavbar } from '../../components/common/PublicNavbar';
import { Link } from 'react-router-dom';
import { PATHWAYS_MANIFEST } from '../facts/manifest.generated';
import { PATHWAYS_STATUTORY_RULES } from '../facts/rules.generated';
import { EDITORIAL_ASSUMPTIONS } from '../models/assumptions';
import { NonAffiliationFooter } from '../components/NonAffiliationFooter';
import { FeedbackModal } from '../components/FeedbackModal';
import { EvidenceChip } from '../components/EvidenceChip';
import { EPF_WAGE_CEILING_MONTHLY, EPF_WAGE_CEILING_EFFECTIVE } from '../engine/statutoryConfig';

export const AboutDataPage: React.FC = () => {
  const [feedbackOpen, setFeedbackOpen] = useState(false);

  return (
    <div className="min-h-screen pt-[76px] md:pt-[88px] bg-black text-foreground flex flex-col justify-between font-sans">
      <PublicNavbar />
      <main className="max-w-4xl mx-auto w-full p-4 max-md:pt-0 sm:p-6 space-y-6">
        <PhoneHead title="About this data" lead="Where campus and pay facts come from, and how HireFlow uses them." />
        {!CAMPUS_FACTS_VERIFIED && <UnverifiedBanner note={CAMPUS_FACTS_NOTE} />}
        {!STATUTORY_RULES_VERIFIED && <UnverifiedBanner note={STATUTORY_RULES_NOTE} />}
        {/* Navigation & Header */}
        <div className="flex items-center justify-between border-b border-charcoal pb-4">
          <Link
            to="/tools/pathways"
            className="max-md:hidden text-xs font-mono text-silver hover:text-white transition-colors"
          >
            Back to Radar
          </Link>
          <button
            onClick={() => setFeedbackOpen(true)}
            className="text-xs font-mono !text-white border border-white/25 bg-black hover:bg-hover-gray px-3 py-1.5 rounded transition-colors font-bold"
          >
            Submit Data Correction
          </button>
        </div>

        <div className="max-md:hidden">
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-1 rounded text-xs font-mono font-bold bg-hover-gray text-foreground uppercase tracking-wider">
              Provenance Ledger
            </span>
            <span className="text-silver text-xs font-mono font-medium">
              Build {PATHWAYS_MANIFEST.generatedAt.slice(0, 10)}
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-white mt-2 tracking-tight">
            Pathways: Data & Methodology
          </h1>
          <p className="text-sm text-foreground mt-1 max-w-2xl leading-relaxed font-medium">
            Campus program facts and compensation rules for Indian engineering graduates, and how HireFlow uses them.
          </p>
        </div>

        {/* Data Provenance Census */}
        <section className="bg-near-black/40 border border-charcoal rounded-xl p-5 space-y-4">
          <h2 className="text-xs font-mono uppercase tracking-wider text-foreground font-bold">
            Data Provenance Census
          </h2>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="p-3.5 bg-black rounded-lg border border-charcoal space-y-1">
              <div className="text-silver font-mono text-xs font-semibold">Programs</div>
              <div className="text-2xl font-black font-mono text-white">
                {PATHWAYS_MANIFEST.totalPrograms}
              </div>
              <div className="text-xs text-silver font-medium">{CAMPUS_FACTS_VERIFIED ? 'Campus tracks' : 'Not yet verified'}</div>
            </div>

            <div className="p-3.5 bg-black rounded-lg border border-charcoal space-y-1">
              <div className="text-silver font-mono text-xs font-semibold">Ledger Facts</div>
              <div className="text-2xl font-black font-mono text-volt">
                {PATHWAYS_MANIFEST.totalLedgerRows}
              </div>
              <div className="text-xs text-silver font-medium">Recorded facts</div>
            </div>

            <div className="p-3.5 bg-black rounded-lg border border-charcoal space-y-1">
              <div className="text-silver font-mono text-xs font-semibold">Statutory Rules</div>
              <div className="text-2xl font-black font-mono text-success-text">
                {PATHWAYS_MANIFEST.totalStatutoryRules}
              </div>
              <div className="text-xs text-silver font-medium">{STATUTORY_RULES_VERIFIED ? 'Govt notifications' : 'Being checked'}</div>
            </div>

            <div className="p-3.5 bg-black rounded-lg border border-charcoal space-y-1">
              <div className="text-silver font-mono text-xs font-semibold">Runtime Egress</div>
              <div className="text-2xl font-black font-mono text-white">
                0
              </div>
              <div className="text-xs text-silver font-medium">Pure Local Storage</div>
            </div>
          </div>

          <div className="p-3 bg-black/60 rounded border border-charcoal text-xs font-mono text-foreground space-y-1 font-medium">
            <div>Programs Hash: {PATHWAYS_MANIFEST.programsHash}</div>
            <div>Rules Hash: {PATHWAYS_MANIFEST.rulesHash}</div>
          </div>
        </section>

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
                  <div className="font-mono text-foreground font-medium">{rule.field}</div>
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

        {/* Editorial Assumptions Register */}
        <section className="bg-near-black/40 border border-charcoal rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-mono uppercase tracking-wider text-silver font-semibold">
              Editorial Assumptions Register (Constitution B5)
            </h2>
            <span className="text-[11px] font-mono text-warning-text">All Draft Until Reviewed</span>
          </div>

          <div className="space-y-3 text-xs">
            {Object.values(EDITORIAL_ASSUMPTIONS).map((assump) => (
              <div key={assump.id} className="p-3 bg-black rounded-lg border border-charcoal space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-volt font-semibold">{assump.id}</span>
                  <span className="px-1.5 py-0.5 rounded text-[10px] uppercase font-mono bg-warning-text/10 text-warning-text border border-warning-text/30">
                    {assump.status}
                  </span>
                </div>
                <p className="text-foreground">{assump.rationale}</p>
                <div className="text-[11px] text-silver">
                  Required Reviewer Category: {assump.reviewerCategory || 'Unassigned'}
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
              <strong>College Tier & Referrals:</strong> Campus criteria recorded here are baseline criteria and are not yet verified on official pages. Institute tier positioning, internal referrals, and specific drive adjustments are not modelled.
            </li>
            <li>
              <strong>Drive & Batch Changes:</strong> Companies may modify cutoff percentages, backlog rules, or test platforms between individual campus drives or batches.
            </li>
            <li>
              <strong>Tax & Statutory Updates:</strong> Tax slabs and EPFO contribution rules are governed by Finance Acts and Ministry of Labour gazettes. They reflect the FY 2026-27 regime.
            </li>
            <li>
              <strong>Not Legal or Financial Advice:</strong> All compensation evaluations and take-home estimates are computational simulations based on user input and recorded rules. They do not constitute financial or legal advice.
            </li>
            <li>
              <strong>Editorial Assumptions:</strong> Action planning timelines use draft assumptions pending review by academic and placement advisory panels.
            </li>
          </ul>
        </section>
      </main>

      {feedbackOpen && (
        <FeedbackModal
          isOpen={feedbackOpen}
          subjectId="methodology"
          onClose={() => setFeedbackOpen(false)}
        />
      )}

      <NonAffiliationFooter />
    </div>
  );
};
