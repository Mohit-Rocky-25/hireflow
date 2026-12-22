import { DialogNav } from './DialogNav';
import { PLATFORM_DATA_META, ATS_LABEL_TEXT } from '../../data/meta';
// ============================================================
// HireFlow — In-Product Data Provenance & Legal Disclosures Modal
// Provides transparent public sourcing proof for the employer catalogue,
// deterministic engine logic explanation, and Nominative Fair Use legal shields.
// ============================================================

import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  Building2,
  Cpu,
  Scale,
  ExternalLink,
  CheckCircle2,
  X,
  FileText,
  AlertCircle,
  HelpCircle,
  Lock,
  Layers,
} from 'lucide-react';

export interface DataProvenanceModalProps {
  isOpen?: boolean;
  onClose?: () => void;
  defaultTab?: 'company-sources' | 'engine-logic' | 'legal-shield';
  triggerButtonText?: string;
  triggerButtonClassName?: string;
}

export const DataProvenanceModal: React.FC<DataProvenanceModalProps> = ({
  isOpen: controlledIsOpen,
  onClose: controlledOnClose,
  defaultTab = 'company-sources',
  triggerButtonText = 'Data Sources & Disclosures',
  triggerButtonClassName,
}) => {
  const [internalOpen, setInternalOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'company-sources' | 'engine-logic' | 'legal-shield'>(defaultTab);

  const isControlled = controlledIsOpen !== undefined;
  const isModalOpen = isControlled ? controlledIsOpen : internalOpen;
  const handleClose = isControlled ? (controlledOnClose || (() => {})) : () => setInternalOpen(false);

  // Close on ESC
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isModalOpen) {
        handleClose();
      }
    };
    if (isModalOpen) {
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isModalOpen]);

  return (
    <>
      {!isControlled && (
        <button
          type="button"
          onClick={() => setInternalOpen(true)}
          className={
            triggerButtonClassName ||
            'inline-flex items-center px-3 py-1.5 rounded bg-black hover:bg-hover-gray border border-charcoal hover:border-volt text-silver hover:text-white text-xs font-semibold uppercase tracking-[1px] transition-colors cursor-pointer'
          }
          title="See where the data comes from and the legal notes"
        >
          <span>{triggerButtonText}</span>
        </button>
      )}

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/85 backdrop-blur-md animate-fade-in">
          <div
            className="relative w-full max-w-3xl bg-[#0c0c0c] border border-charcoal rounded-xl shadow-2xl p-6 sm:p-8 max-h-[90vh] overflow-y-auto text-left"
            role="dialog"
            aria-modal="true"
            aria-labelledby="provenance-modal-title"
          >
            {/* Close Button */}
            <DialogNav onClose={handleClose} closeLabel="Close provenance modal" className="absolute top-5 right-5" />

            {/* Header */}
            <div className="mb-6 pb-4 border-b border-charcoal">
              <div>
                <h2 id="provenance-modal-title" className="text-xl sm:text-2xl font-black text-white uppercase tracking-tight">
                  Data Provenance & Legal Disclosures
                </h2>
                <p className="text-xs text-silver mt-1">
                  Independent Candidate Tools | Static Catalog Snapshot (October 2026) | Local Client-Side Processing
                </p>
              </div>
            </div>

            {/* Navigation Tabs */}
            <div className="flex items-center gap-2 mb-6 border-b border-charcoal pb-3 flex-wrap">
              <button
                type="button"
                onClick={() => setActiveTab('company-sources')}
                className={`px-3.5 py-1.5 rounded text-xs font-semibold uppercase tracking-[1px] transition-colors cursor-pointer flex items-center gap-2 ${
                  activeTab === 'company-sources'
                    ? 'bg-near-black !text-white border border-white/25 font-bold'
                    : 'bg-black text-silver hover:text-white border border-charcoal'
                }`}
              >
                <Building2 className="w-3.5 h-3.5 stroke-[1.5px]" />
                <span>1. Company JDs & CTC Sourcing</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('engine-logic')}
                className={`px-3.5 py-1.5 rounded text-xs font-semibold uppercase tracking-[1px] transition-colors cursor-pointer flex items-center gap-2 ${
                  activeTab === 'engine-logic'
                    ? 'bg-near-black !text-white border border-white/25 font-bold'
                    : 'bg-black text-silver hover:text-white border border-charcoal'
                }`}
              >
                <Cpu className="w-3.5 h-3.5 stroke-[1.5px]" />
                <span>2. How the Engine Works</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('legal-shield')}
                className={`px-3.5 py-1.5 rounded text-xs font-semibold uppercase tracking-[1px] transition-colors cursor-pointer flex items-center gap-2 ${
                  activeTab === 'legal-shield'
                    ? 'bg-near-black !text-white border border-white/25 font-bold'
                    : 'bg-black text-silver hover:text-white border border-charcoal'
                }`}
              >
                <Scale className="w-3.5 h-3.5 stroke-[1.5px]" />
                <span>3. Disclosures & Privacy</span>
              </button>
            </div>

            {/* TAB 1: Company Sources */}
            {activeTab === 'company-sources' && (
              <div className="space-y-5 text-sm text-silver leading-relaxed">
                <div className="p-4 bg-near-black border border-charcoal rounded-lg">
                  <h3 className="font-bold text-white uppercase tracking-[1px] text-xs mb-2 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-volt stroke-[1.5px]" />
                    Where did we get the Company Roles and JDs in the Catalog?
                  </h3>
                  <p className="text-xs text-silver">
                    The catalogue covers {PLATFORM_DATA_META.companyCounts.fullProfiles} full employer profiles ({PLATFORM_DATA_META.companyCounts.totalPlatformListings} total listings). Some roles come straight from live company job boards; the rest are HireFlow&rsquo;s own summaries, written with reference to the public sources below and not checked line by line against them:
                  </p>
                </div>

                <div className="p-4 bg-success-bg/40 border border-success-text/50 rounded-lg space-y-2">
                  <div className="text-xs font-bold text-success-text uppercase tracking-[1px]">
                    Static ATS Employer Catalogue (Greenhouse, Lever, Workday)
                  </div>
                  <p className="text-xs text-foreground leading-relaxed">
                    For employers with public job boards (for example CRED, InMobi, GitLab, Rubrik, Elastic, Coinbase and Datadog), an automatic job reads their open roles from those boards every day and keeps roles posted in the last few days. Each of these roles links to its original posting.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div className="p-4 bg-black border border-charcoal rounded-lg space-y-2">
                    <div className="text-[11px] font-bold text-white uppercase tracking-[1px]">
                      1. Official Portals
                    </div>
                    <p className="text-[12px] text-silver leading-normal">
                      Campus criteria and role descriptions for other employers are summaries written with reference to public career pages such as:
                    </p>
                    <ul className="text-[11px] text-silver/80 space-y-1 list-disc pl-4">
                      <li><strong>TCS NextStep & Infosys</strong>: Published 60% aggregate criteria & NQT/Specialist Programmer tracks.</li>
                      <li><strong>Big Tech & Unicorns</strong>: Google, Microsoft, Amazon, Swiggy, Flipkart University Graduate specs.</li>
                      <li><strong>Enterprise GCCs & Tech Hubs</strong>: career pages of Barclays, Western Digital, BNY Mellon, State Street, Standard Chartered, Qualcomm, Persistent Systems, D.E. Shaw and other employers.</li>
                    </ul>
                  </div>

                  <div className="p-4 bg-black border border-charcoal rounded-lg space-y-2">
                    <div className="text-[11px] font-bold text-white uppercase tracking-[1px]">
                      2. Pay-sharing sites
                    </div>
                    <p className="text-[12px] text-silver leading-normal">
                      Pay bands (base, RSUs, bonus) are estimates informed by self-reported India pay on sites like these. Individual figures are not verified:
                    </p>
                    <ul className="text-[11px] text-silver/80 space-y-1 list-disc pl-4">
                      <li><strong>Levels.fyi (India)</strong>: self-reported offers across Bengaluru, Hyderabad, NCR, Pune.</li>
                      <li><strong>AmbitionBox</strong>: Employee disclosures for IT services, FinTech, and Indian GCCs.</li>
                    </ul>
                  </div>

                  <div className="p-4 bg-black border border-charcoal rounded-lg space-y-2">
                    <div className="text-[11px] font-bold text-white uppercase tracking-[1px]">
                      3. Placement Reports
                    </div>
                    <p className="text-[12px] text-silver leading-normal">
                      Campus context is written with public placement reports in mind; specific figures are not checked against them:
                    </p>
                    <ul className="text-[11px] text-silver/80 space-y-1 list-disc pl-4">
                      <li><strong>IIT Bombay, IIT Delhi</strong>: Day-1/Day-2 domestic CTC distributions.</li>
                      <li><strong>BITS Pilani, NIT Trichy</strong>: Tier-1 campus drive criteria.</li>
                    </ul>
                  </div>
                </div>

                <div className="p-3.5 bg-black border border-charcoal rounded-lg flex items-center justify-between text-xs font-mono">
                  <span className="text-silver">Employer catalogue:</span>
                  <span className="font-bold text-volt">{PLATFORM_DATA_META.companyCounts.fullProfiles} Full Profiles & {PLATFORM_DATA_META.companyCounts.basicListings} Directory Listings ({PLATFORM_DATA_META.companyCounts.totalPlatformListings} Total)</span>
                </div>
              </div>
            )}

            {/* TAB 2: Engine Logic */}
            {activeTab === 'engine-logic' && (
              <div className="space-y-5 text-sm text-silver leading-relaxed">
                <div className="p-4 bg-near-black border border-charcoal rounded-lg">
                  <h3 className="font-bold text-white uppercase tracking-[1px] text-xs mb-2 flex items-center gap-2">
                    <Cpu className="w-4 h-4 text-volt stroke-[1.5px]" />
                    How Does the Evaluation Engine Work?
                  </h3>
                  <p className="text-xs text-silver">
                    The score comes from HireFlow&rsquo;s fixed rules, which run in your browser and give the same result for the same resume and job. When you&rsquo;re signed in and AI reading is on (Privacy choices), an AI service also reads your resume with your name, email, phone and links removed. It can add credit for work you described in your own words and read requirements the rules have no entry for. Every line it points to must be in your resume, a tool you never name earns nothing, and anything it adds is marked unsure. The rules never invent criteria or guess grades:
                  </p>
                </div>

                <div className="space-y-3">
                  <div className="p-3.5 bg-black border border-charcoal rounded-lg flex items-start gap-3">
                    <div className="w-6 h-6 rounded bg-near-black border border-charcoal text-volt font-mono font-bold text-xs flex items-center justify-center shrink-0 mt-0.5">
                      1
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-white uppercase tracking-[1px]">Ingests Exact Public Job Spec</h4>
                      <p className="text-xs text-silver mt-0.5">
                        Reads the target company role's required qualifications, must-have technologies, and operational responsibilities.
                      </p>
                    </div>
                  </div>

                  <div className="p-3.5 bg-black border border-charcoal rounded-lg flex items-start gap-3">
                    <div className="w-6 h-6 rounded bg-near-black border border-charcoal text-volt font-mono font-bold text-xs flex items-center justify-center shrink-0 mt-0.5">
                      2
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-white uppercase tracking-[1px]">Verbatim Token & Evidence Boundary Matching</h4>
                      <p className="text-xs text-silver mt-0.5">
                        Scans your resume for verbatim text citations. When text is marked "Found in resume", it was detected with exact word boundaries.
                      </p>
                    </div>
                  </div>

                  <div className="p-3.5 bg-black border border-charcoal rounded-lg flex items-start gap-3">
                    <div className="w-6 h-6 rounded bg-near-black border border-charcoal text-volt font-mono font-bold text-xs flex items-center justify-center shrink-0 mt-0.5">
                      3
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-white uppercase tracking-[1px]">Evidence-based Fit score</h4>
                      <p className="text-xs text-silver mt-0.5">
                        Each requirement in the job post earns credit only for what your resume shows: a work line counts most, a project line less, a skill that is only listed counts a little (and only for a few skills). Required skills weigh 70%, preferred 20%, duties 10%. The score is provisional until it is checked against real screeners; the Methodology page shows the full rules.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: Disclosures & Privacy Notice */}
            {/* Not legal advice. Have this wording reviewed before public launch */}
            {activeTab === 'legal-shield' && (
              <div className="space-y-4 text-xs text-silver leading-relaxed">
                <div className="p-4 bg-near-black border border-charcoal rounded-lg space-y-2">
                  <div className="text-xs font-bold text-white uppercase tracking-[1px] flex items-center gap-2">
                    <Scale className="w-4 h-4 text-volt stroke-[1.5px]" />
                    Data Disclosures & Privacy Notice
                  </div>
                  <p className="text-silver text-[11px] leading-relaxed">
                    HireFlow is an independent student-built project for candidate career preparation. Please review these disclosures:
                  </p>
                </div>

                <div className="space-y-3 font-mono text-[11px]">
                  <div className="p-3.5 bg-black border border-charcoal rounded-lg space-y-1.5">
                    <span className="font-bold text-white uppercase tracking-wider block">1. Data Residency & Privacy Architecture</span>
                    <p className="text-silver/90">
                      Resume checks need a Google sign-in; parsing and scoring run in your browser. Once you are signed in with Google via Supabase Auth, your resumes, audits, targets, and uploaded files are stored privately under your authenticated account protected by Row Level Security.
                    </p>
                  </div>

                  <div className="p-3.5 bg-black border border-charcoal rounded-lg space-y-1.5">
                    <span className="font-bold text-white uppercase tracking-wider block">2. Estimated & Sample Information</span>
                    <p className="text-silver/90">
                      Salary compensation bands, interview stages, and skill requirements are representative estimates compiled from public recruitment benchmarks and community submissions. They do not constitute official corporate evaluation rubrics or compensation offers.
                    </p>
                  </div>

                  <div className="p-3.5 bg-black border border-charcoal rounded-lg space-y-1.5">
                    <span className="font-bold text-white uppercase tracking-wider block">3. Company Data May Be Outdated</span>
                    <p className="text-silver/90">
                      Company listings, ATS families, and eligibility rules are based on a static catalogue snapshot (October 2026). Hiring programs, deadlines, and technical requirements change frequently. Always verify current openings and apply directly on each employer's official career portal.
                    </p>
                  </div>

                  <div className="p-3.5 bg-black border border-charcoal rounded-lg space-y-1.5">
                    <span className="font-bold text-white uppercase tracking-wider block">4. No Affiliation & No Guarantee</span>
                    <p className="text-silver/90">
                      HireFlow is not affiliated with, sponsored by, or endorsed by any listed company or ATS provider. Company names and marks are used solely for candidate identification. Using HireFlow does not guarantee interviews, referrals, or job offers.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Footer */}
            <div className="mt-6 pt-4 border-t border-charcoal flex items-center justify-between flex-wrap gap-3">
              <span className="text-[11px] font-mono text-silver">
                HireFlow Integrity & Transparency Framework • v4.0.0
              </span>
              <button
                type="button"
                onClick={handleClose}
                className="px-4 py-2 bg-near-black hover:bg-hover-gray border border-charcoal hover:border-volt text-white font-semibold text-xs uppercase tracking-[1px] rounded transition-colors cursor-pointer"
              >
                Close & Return
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
