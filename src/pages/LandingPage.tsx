// ============================================================
// HireFlow — Home / Landing Page (Classic: black + volt).
// The page body lives in features/landing/classic/ClassicLanding.
// ============================================================
import React from 'react';
import { Link } from 'react-router-dom';
import { PublicNavbar } from '../components/common/PublicNavbar';
import { DataProvenanceModal } from '../components/common/DataProvenanceModal';
import { ClassicLanding } from '../features/landing/classic/ClassicLanding';

export function LandingPage() {
  return (
    <div className="min-h-screen bg-black text-white font-sans overflow-x-clip selection:bg-volt selection:text-black">
      <PublicNavbar />

      <main id="main-content">
        <ClassicLanding />
      </main>

      {/* ── 7. Minimal Footer ── */}
      <footer className="py-12 border-t border-charcoal bg-black">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="flex items-center gap-3 select-none">
              <div className="w-7 h-7 rounded bg-near-black border border-charcoal flex items-center justify-center text-volt font-black text-xs">
                H
              </div>
              <span className="text-[18px] font-black text-white tracking-tight font-sans">
                HIRE<span className="text-volt">FLOW</span>
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-6 text-[14px] font-medium text-silver">
              <Link to="/tools" className="text-silver hover:text-volt transition-colors">Tools</Link>
              <Link to="/methodology" className="text-silver hover:text-volt transition-colors">Methodology</Link>
              <Link to="/data" className="text-silver hover:text-volt transition-colors">Your Data</Link>
              <Link to="/demo" className="text-silver hover:text-volt transition-colors">TalentLens</Link>
              <DataProvenanceModal triggerButtonText="Disclosures" />
            </div>

            <p className="text-[13px] text-silver/60">
              © 2026 HireFlow. Free career tools for candidates.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
