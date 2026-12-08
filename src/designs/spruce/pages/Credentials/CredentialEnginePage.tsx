import React, { useState, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { SpruceShell } from '../../layout/SpruceShell';
import { PageHeader } from '../../layout/PageHeader';
import {
  Card,
  Button,
  Tabs,
  StatusChip,
  SpecGrid,
  SpecCell,
  CompareBadge,
  FieldShell,
  TextInput,
  Modal,
} from '../../ui';
import { ALL_OPPORTUNITIES } from '../../../../features/suite/credentials/data/opportunitiesData';
import { OpportunityRecord, USD_TO_INR_EXCHANGE_RATE, OPPORTUNITY_DOMAINS } from '../../../../features/suite/credentials/types';
import { getEffectiveTrustBadge, isVerified } from '../../../../features/suite/credentials/engine/trustBadge';
import { getVerifiedTimeline } from '../../../../features/suite/credentials/engine/timelineEngine';

/** Fee label: never invent "Free"; show what the record has or say it is not on file. */
function feeLabel(opp: OpportunityRecord): string {
  if (opp.cost && /not published/i.test(opp.cost)) return 'See official site';
  if (opp.cost) return opp.cost;
  if (opp.costInr) {
    const v = String(opp.costInr);
    return v.trim().startsWith('₹') ? v : `₹${v}`;
  }
  return 'Fee not on file';
}

/** Spruce chip for the effective trust badge (claimed trust capped by verificationStatus). */
function TrustChip({ opp }: { opp: OpportunityRecord }) {
  const badge = getEffectiveTrustBadge(opp);
  return (
    <StatusChip
      status={isVerified(opp) ? 'matched' : badge.tone === 'expired' || badge.tone === 'unverified' ? 'missing' : 'partial'}
      label={badge.label}
    />
  );
}
import {
  Award,
  Search,
  ExternalLink,
  ShieldCheck,
  Calendar,
  IndianRupee,
  Briefcase,
  Layers,
  Sparkles,
  Check,
} from 'lucide-react';

const CATEGORIES = ['All', ...OPPORTUNITY_DOMAINS];

export function SpruceCredentialEnginePage({ today: todayProp }: { today?: Date } = {}) {
  const today = useMemo(() => todayProp ?? new Date(), [todayProp]);
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [selectedKind, setSelectedKind] = useState<'all' | 'certification' | 'event' | 'open_source'>('all');
  const [searchParams] = useSearchParams();
  // Other tools hand off a skill or company with ?q= (also ?skill= / ?query= / ?search=).
  const [searchQuery, setSearchQuery] = useState<string>(
    () => searchParams.get('q') || searchParams.get('skill') || searchParams.get('query') || searchParams.get('search') || ''
  );
  const [activeOpportunity, setActiveOpportunity] = useState<OpportunityRecord | null>(null);

  const domainCounts = useMemo(() => {
    const m = new Map<string, number>();
    for (const o of ALL_OPPORTUNITIES) {
      if (selectedKind !== 'all' && o.kind !== selectedKind) continue;
      m.set('All', (m.get('All') ?? 0) + 1);
      for (const c of o.category) m.set(c, (m.get(c) ?? 0) + 1);
    }
    return m;
  }, [selectedKind]);
  const visibleCategories = CATEGORIES.filter((c) => (domainCounts.get(c) ?? 0) > 0);

  const filteredOpportunities = useMemo(() => {
    return ALL_OPPORTUNITIES.filter((opp) => {
      if (selectedCategory !== 'All' && !opp.category.includes(selectedCategory as any)) return false;
      if (selectedKind !== 'all' && opp.kind !== selectedKind) return false;
      const issuer = opp.organizer || opp.issuer || 'Enterprise';
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          opp.name.toLowerCase().includes(q) ||
          issuer.toLowerCase().includes(q) ||
          (opp.relatedSkills || []).some((s: string) => s.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [selectedCategory, selectedKind, searchQuery]);

  return (
    <SpruceShell>
      <PageHeader
        breadcrumbs={[
          { label: 'Home', href: '/' },
          { label: 'Tools', href: '/tools' },
          { label: 'Credentials & Opportunities' },
        ]}
        title="Credentials & Opportunities"
        subtitle="Certifications, contests and open-source programs, with fees and dates as last checked"
      />

      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 space-y-8">
        {/* Kind Tabs & Search Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-sp-hairline">
          <Tabs
            items={[
              { id: 'all', label: `All Evidence (${ALL_OPPORTUNITIES.length})` },
              { id: 'certification', label: 'Certifications' },
              { id: 'event', label: 'Hackathons & Contests' },
              { id: 'open_source', label: 'Open-Source Programs' },
            ]}
            activeId={selectedKind}
            onChange={(id) => setSelectedKind(id as any)}
          />

          <FieldShell className="max-w-xs">
            <TextInput
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by issuer, skill, name..."
            />
          </FieldShell>
        </div>

        {/* Filter Chips per Appendix 5.5: toggle buttons */}
        <div className="space-y-2">
          <span className="sp-caption text-sp-muted font-bold uppercase tracking-wider">Domain Category</span>
          <div className="flex flex-wrap gap-2">
            {visibleCategories.map((cat) => {
              const isSelected = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`h-9 px-3.5 rounded-sp-lg border text-xs font-bold transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-sp-primary text-sp-on-primary border-sp-primary shadow-sp-3'
                      : 'bg-sp-surface text-sp-body border-sp-hairline hover:bg-sp-mint-50/50'
                  }`}
                >
                  {cat} <span className="opacity-70">({domainCounts.get(cat) ?? 0})</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Credential Cards Grid per Appendix 5.5 */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredOpportunities.map((opp) => {
            const issuer = opp.organizer || opp.issuer || 'Enterprise';
            const costLabel = feeLabel(opp);
            const signalLabel = opp.resumeValue ? opp.resumeValue.toUpperCase() : 'Not rated';
            const scheduleText = getVerifiedTimeline(opp, today).currentStatusText;

            return (
              <Card
                key={opp.id}
                className="p-6 bg-sp-surface flex flex-col justify-between space-y-4 hover:border-sp-primary-text transition-colors cursor-pointer"
                onClick={() => setActiveOpportunity(opp)}
              >
                <div className="space-y-4">
                  {/* Top row: Monogram circle + StatusChip */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-full bg-sp-mint-100 text-sp-primary-text font-bold text-sm flex items-center justify-center shrink-0 border border-sp-mint-200">
                        {issuer.charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <span className="sp-caption text-sp-muted font-semibold truncate block">
                          {issuer}
                        </span>
                        <span className="sp-micro text-sp-body capitalize">
                          {opp.category?.[0] || 'Evidence'}
                        </span>
                      </div>
                    </div>

                    <div className="shrink-0 whitespace-nowrap">
                      <TrustChip opp={opp} />
                    </div>
                  </div>

                  {/* Title */}
                  <h3 className="sp-h3 text-sp-ink leading-snug line-clamp-2">
                    {opp.name}
                  </h3>

                  {/* SpecGrid (Cost, Level, Relevance) */}
                  <div className="pt-2">
                    <SpecGrid columns={3}>
                      <SpecCell
                        label="Fee"
                        value={costLabel}
                      />
                      <SpecCell
                        label="Level"
                        value={opp.level || 'Standard'}
                      />
                      <SpecCell
                        label="Signal (editorial)"
                        value={signalLabel}
                      />
                    </SpecGrid>
                  </div>

                  {/* Skills badges */}
                  <div className="flex flex-wrap gap-1">
                    {(opp.relatedSkills || []).slice(0, 3).map((skill: string) => (
                      <span
                        key={skill}
                        className="sp-micro px-2 py-0.5 rounded-sp-xs bg-sp-canvas-soft border border-sp-hairline text-sp-body"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Bottom Action */}
                <div className="pt-3 border-t border-sp-hairline flex items-center justify-between">
                  <span className="sp-micro text-sp-muted line-clamp-2 pr-2">
                    {scheduleText}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    className="shrink-0 whitespace-nowrap"
                    onClick={(e) => {
                      e.stopPropagation();
                      setActiveOpportunity(opp);
                    }}
                  >
                    View Details
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      </div>

      {/* Detail Modal */}
      {activeOpportunity && (
        <Modal
          isOpen={Boolean(activeOpportunity)}
          onClose={() => setActiveOpportunity(null)}
          title={activeOpportunity.name}
          className="max-w-[700px]"
        >
          <div className="space-y-6">
            <div className="flex flex-wrap items-center gap-3 pb-3 border-b border-sp-hairline">
              <span className="sp-caption font-bold text-sp-primary-text">{activeOpportunity.organizer || activeOpportunity.issuer || 'Enterprise'}</span>
              <span className="sp-caption text-sp-muted">•</span>
              <span className="sp-caption text-sp-muted">{activeOpportunity.category?.[0] || 'Program'}</span>
              <span className="sp-caption text-sp-muted">•</span>
              <TrustChip opp={activeOpportunity} />
            </div>

            <div className="space-y-2">
              <h4 className="sp-ui-label text-sp-ink font-bold uppercase tracking-wider">Eligibility</h4>
              <p className="sp-body text-sp-body leading-relaxed">
                {activeOpportunity.eligibilityNotes || activeOpportunity.eligibility || activeOpportunity.prerequisites || 'Eligibility not on file. Check the official page.'}
              </p>
            </div>

            <SpecGrid columns={3}>
              <SpecCell label="Fee" value={feeLabel(activeOpportunity)} />
              <SpecCell
                label="Resume value (HireFlow editorial rating)"
                value={activeOpportunity.resumeValue ? activeOpportunity.resumeValue.toUpperCase() : 'Not rated'}
              />
              <SpecCell label="Last checked" value={activeOpportunity.lastVerified || 'Not recorded'} />
            </SpecGrid>

            <div className="space-y-2">
              <h4 className="sp-ui-label text-sp-ink font-bold uppercase tracking-wider">Dates</h4>
              <p className="sp-body text-sp-body leading-relaxed">{getVerifiedTimeline(activeOpportunity, today).currentStatusText}</p>
            </div>

            <div className="space-y-2">
              <h4 className="sp-ui-label text-sp-ink font-bold uppercase tracking-wider">Target Skills Covered</h4>
              <div className="flex flex-wrap gap-1.5">
                {(activeOpportunity.relatedSkills || []).map((s: string) => (
                  <span
                    key={s}
                    className="sp-caption px-2.5 py-1 rounded-sp-xs bg-sp-mint-100 text-sp-primary-text font-semibold border border-sp-mint-200"
                  >
                    {s}
                  </span>
                ))}
              </div>
            </div>

            <div className="p-4 rounded-sp-lg bg-sp-canvas-soft border border-sp-hairline space-y-1.5">
              <span className="sp-caption text-sp-body font-bold">Official Page</span>
              <p className="sp-body-sm text-sp-muted leading-relaxed">
                {activeOpportunity.officialUrl ? (
                  <a
                    href={activeOpportunity.officialUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-sp-link underline hover:text-sp-primary-text inline-flex items-center gap-1 font-semibold"
                  >
                    <span>Visit Official Program Link</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                ) : (
                  <span>No official link on file.</span>
                )}
              </p>
            </div>

            <div className="flex items-center justify-end pt-4 border-t border-sp-hairline">
              <Button
                variant="primary"
                size="sm"
                onClick={() => setActiveOpportunity(null)}
              >
                Close
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </SpruceShell>
  );
}
