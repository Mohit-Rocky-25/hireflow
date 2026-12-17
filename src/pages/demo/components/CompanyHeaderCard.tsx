import React from 'react';
import { Link } from 'react-router-dom';
import type { Company } from '../talentLensData';
import { CompanyLogo } from '../../../components/common/CompanyLogo';
import { DataProvenanceModal } from '../../../components/common/DataProvenanceModal';
import { getVerifiedCompanyUrl } from '../../../data/market/verifiedCompanyUrls';
import { SourceChip } from '../../../components/common/SourceChip';
import { ReportErrorModal } from '../../../components/common/ReportErrorModal';

export interface CompanyHeaderCardProps {
  company: Company;
  onChangeCompany: () => void;
}

export function CompanyHeaderCard({ company, onChangeCompany }: CompanyHeaderCardProps) {
  return (
    <div className="shiny-edge-card bg-near-black border border-charcoal rounded-xl p-6 sm:p-7 mb-6 shadow-level-1">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
        <div className="flex items-center gap-4">
          <CompanyLogo company={company} size="lg" />
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight">{company.name}</h2>
              <span className="text-xs font-semibold uppercase tracking-wider px-2.5 py-0.5 rounded bg-black text-neutral-300 border border-charcoal">
                {company.tier}
              </span>

              {/* Depth Chip */}
              {company.depth && (
                <span className={`text-xs font-semibold uppercase tracking-wider px-2.5 py-0.5 rounded border ${
                  company.depth === 'deep' ? 'bg-near-black text-volt border-volt/50' :
                  company.depth === 'standard' ? 'bg-black text-neutral-300 border-charcoal' :
                  'bg-black text-neutral-400 border-charcoal'
                }`}>
                  Depth: {company.depth}
                </span>
              )}

              {/* Live ATS Feed Badge */}
              {company.isLiveFeedActive && (
                <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-emerald-950/80 text-emerald-400 border border-emerald-500/60 shadow-[0_0_12px_rgba(16,185,129,0.15)]">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                  {(company as any).liveRoleCount ?? 0} live job-board roles
                  {(company as any).liveSyncedAt ? ` · synced ${String((company as any).liveSyncedAt).slice(0, 10)}` : ''}
                </span>
              )}
              {(company as any).campusProgramsCount > 0 && (
                <span className="text-xs font-semibold uppercase tracking-wider px-2.5 py-0.5 rounded bg-near-black text-sky-300 border border-sky-500/40">
                  {(company as any).campusProgramsCount} campus program{(company as any).campusProgramsCount === 1 ? '' : 's'}
                </span>
              )}

              {/* Data Status Chip */}
              {(!company.dataStatus || company.dataStatus === 'legacy_unaudited') ? (
                <span className="text-xs font-semibold uppercase tracking-wider px-2.5 py-0.5 rounded bg-black text-neutral-400 border border-charcoal">
                  Not yet source-audited
                </span>
              ) : company.dataStatus === 'sourced' ? (
                <span className="text-xs font-semibold uppercase tracking-wider px-2.5 py-0.5 rounded bg-near-black text-volt border border-volt/50">
                  Sourced
                </span>
              ) : company.dataStatus === 'quarantined' ? (
                <span className="text-xs font-semibold uppercase tracking-wider px-2.5 py-0.5 rounded bg-red-950/60 text-red-400 border border-red-800">
                  Quarantined
                </span>
              ) : null}
            </div>
            <div className="text-sm text-neutral-300 mt-1.5 flex items-center gap-2.5 flex-wrap">
              <span>{company.hq || 'Not available'}</span>
              <span>•</span>
              <span>{company.industry || 'Not available'}</span>
              <span>•</span>
              <span className="font-bold text-white" title="Estimated range based on public community reports; not verified with employer">{company.avgPackage || 'Not available'} (est.)</span>
              {(() => {
                const officialUrl = company.officialSiteUrl || getVerifiedCompanyUrl(company.id) || getVerifiedCompanyUrl(company.name);
                if (!officialUrl) return null;
                return (
                  <>
                    <span>•</span>
                    <a
                      href={officialUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-volt hover:underline font-semibold"
                    >
                      Official Careers Site
                    </a>
                  </>
                );
              })()}
            </div>

            {/* Hiring status honesty notice */}
            <div className="mt-2 text-xs flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded text-[11px] font-mono text-neutral-300 bg-black border border-charcoal">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                <span>Hiring status unverified; check official careers portal</span>
              </span>
            </div>

            {/* Sourced evidence chips if present */}
            {company.sources && company.sources.length > 0 && (
              <div className="flex items-center gap-2 flex-wrap mt-2.5">
                {company.sources.slice(0, 3).map((src, i) => (
                  <SourceChip
                    key={i}
                    kind={src.sourceKind}
                    sourceUrl={src.url}
                    lastReviewed={src.lastCheckedAt}
                    sourceName={src.field}
                  />
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          {/* Mini Stats (Null safe: prints 'Not available' / '—' instead of undefined/NaN). Three equal columns on phones. */}
          <div className="grid grid-cols-3 w-full sm:w-auto sm:flex sm:items-center gap-2">
            <div className="min-w-0 bg-black rounded-lg px-2 sm:px-3.5 py-2 text-center border border-charcoal">
              <div className="text-sm sm:text-base font-bold text-white">
                {company.hiring2024 != null ? company.hiring2024.toLocaleString() : 'Not available'}
              </div>
              <div className="text-xs text-neutral-400 uppercase tracking-wider flex items-center justify-center gap-1 mt-0.5">
                Hires &lsquo;24 {company.trend ? <span className="font-bold text-volt uppercase">({company.trend})</span> : null}
              </div>
            </div>
            <div className="min-w-0 bg-black rounded-lg px-2 sm:px-3.5 py-2 text-center border border-charcoal">
              <div className="text-sm sm:text-base font-bold text-white">
                {company.openRoles != null ? `${company.openRoles}+` : 'Not available'}
              </div>
              <div className="text-xs text-neutral-400 uppercase tracking-wider mt-0.5">Role Catalog</div>
            </div>
            <div className="min-w-0 bg-black rounded-lg px-2 sm:px-3.5 py-2 text-center border border-charcoal">
              <div className="text-sm sm:text-base font-bold text-white">
                {company.glassdoor != null ? `${company.glassdoor} / 5` : 'Not available'}
              </div>
              <div className="text-xs text-neutral-400 uppercase tracking-wider mt-0.5">Glassdoor</div>
            </div>
          </div>

          {/* Open this company's roles in the opportunities directory */}
          <Link
            to={`/tools/credential-engine?q=${encodeURIComponent(company.name)}`}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-black hover:bg-hover-gray border border-charcoal hover:border-volt text-white font-semibold text-xs uppercase tracking-wider transition-colors"
          >
            <span className="text-volt text-sm font-bold">→</span>
            <span>Opportunities</span>
          </Link>

          {/* Decode offer link */}
          <Link
            to={`/tools/career-path/company-levels?company=${company.id}`}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-black hover:bg-hover-gray border border-charcoal hover:border-volt text-white font-semibold text-xs uppercase tracking-wider transition-colors"
          >
            <span className="text-volt text-sm font-bold">₹</span>
            <span>Decode Offer</span>
          </Link>

          {/* Report an Error Modal */}
          <ReportErrorModal
            entityId={company.id}
            entityName={company.name}
            entityType="company"
            triggerButtonText="Report Error"
            triggerButtonClassName="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-black hover:bg-hover-gray border border-charcoal hover:border-volt text-neutral-400 hover:text-white font-semibold text-xs uppercase tracking-wider transition-colors cursor-pointer"
          />

          {/* Sourcing & Legal Provenance Modal */}
          <DataProvenanceModal
            triggerButtonText="Data Sources & Disclosures"
            triggerButtonClassName="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-black hover:bg-hover-gray border border-charcoal hover:border-white/50 !text-white font-bold text-xs uppercase tracking-wider transition-colors cursor-pointer"
          />

          {/* Back to Companies Button */}
          <button
            onClick={onChangeCompany}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-black hover:bg-hover-gray border border-charcoal hover:border-volt text-neutral-400 hover:text-white font-semibold text-xs uppercase tracking-wider transition-colors cursor-pointer"
          >
            <span>Change Company</span>
          </button>
        </div>
      </div>
    </div>
  );
}
