/**
 * HireFlow v4: Saved Job Description Library Page (A4.2, A4.3)
 * Full candidate JD library management, cross-JD demand aggregation,
 * and quick-launch into the ATS Resume Roaster.
 */

import React, { useState, useMemo } from 'react';
import { TOOLS_HELD } from '../../config/heldTools';
import { useNavigate } from 'react-router-dom';
import { PhoneHead } from '../../features/mobile/PhoneHead';
import { PublicNavbar } from '../../components/common/PublicNavbar';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { Metric } from '../../components/common/Metric';
import { Tag } from '../../components/common/Tag';
import { CompanyLogo } from '../../components/common/CompanyLogo';
import { useSavedJdStore } from '../../store/savedJdStore';
import { useProfileStore } from '../../store/profileStore';
import { aggregateDemandedSkills } from '../../lib/jds/demandAggregation';
import {
  Briefcase,
  Search,
  Trash2,
  FileSearch,
  ArrowRight,
  TrendingUp,
  Tag as TagIcon,
  Layers,
  AlertCircle,
} from 'lucide-react';
import { toast } from '../../components/ui/Toast';

export function SavedJdLibraryPage() {
  const navigate = useNavigate();
  const { jds, deleteJd } = useSavedJdStore();
  const { activeResume, setLastTarget } = useProfileStore();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTag, setSelectedTag] = useState<string>('all');
  const [jdToDelete, setJdToDelete] = useState<string | null>(null);

  // Collect all unique tags
  const allTags = useMemo(() => {
    const tags = new Set<string>();
    jds.forEach((j) => j.tags.forEach((t) => tags.add(t)));
    return Array.from(tags);
  }, [jds]);

  // Filter JDs
  const filteredJds = useMemo(() => {
    return jds.filter((j) => {
      const matchesSearch =
        j.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (j.company && j.company.toLowerCase().includes(searchQuery.toLowerCase())) ||
        j.text.toLowerCase().includes(searchQuery.toLowerCase());

      const matchesTag = selectedTag === 'all' || j.tags.includes(selectedTag);

      return matchesSearch && matchesTag;
    });
  }, [jds, searchQuery, selectedTag]);

  // Aggregate demanded skills across saved JDs
  const demandResult = useMemo(() => {
    return aggregateDemandedSkills(jds, activeResume);
  }, [jds, activeResume]);

  const handleScanWithJd = (jdId: string) => {
    const targetJd = jds.find((j) => j.id === jdId);
    if (!targetJd) return;

    setLastTarget({
      jdId: targetJd.id,
      company: targetJd.company || undefined,
      role: targetJd.title,
    });

    toast('info', `Loaded "${targetJd.title}" into ATS Resume Roaster.`);
    navigate('/tools/resume-checker', {
      state: { prefillJdText: targetJd.text, prefillJdTitle: targetJd.title },
    });
  };

  return (
    <div className="min-h-screen bg-black text-white pt-24 pb-16">
      <PublicNavbar />

      <div className="md:hidden px-4"><PhoneHead title="Saved jobs" lead="Job posts you kept, and the skills they share." /></div>
      <header className="max-md:hidden max-w-5xl mx-auto px-4 pt-4 pb-4 text-center sm:text-left">
        <h1 className="text-2xl font-mono font-bold tracking-tight text-white flex items-center gap-2 uppercase">
          <Briefcase className="h-6 w-6 text-volt" />
          <span>Saved job posts</span>
        </h1>
        <p className="mt-1 text-sm font-mono text-silver">
          The job posts you kept, and the skills they share.
        </p>
      </header>

      <main className="max-w-5xl mx-auto px-4 pt-6 space-y-8">
        {/* Cross-JD Demand Aggregation Section */}
        <div className="rounded border border-charcoal bg-surface p-6 space-y-4">
          <div className="flex max-md:flex-col max-md:items-start max-md:gap-1 items-center justify-between border-b border-charcoal pb-3">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-volt" />
              <h2 className="text-sm font-mono font-semibold text-white uppercase tracking-wider">
                Skills your saved posts ask for
              </h2>
            </div>
            <span className="text-xs text-silver font-mono">
              Based on {jds.length} saved post{jds.length === 1 ? '' : 's'}
            </span>
          </div>

          {!demandResult.eligible ? (
            <div className="rounded border border-charcoal bg-surface-elevated p-4 text-xs text-silver flex items-center gap-3">
              <AlertCircle className="h-5 w-5 text-warning-text shrink-0" />
              <div>
                <p className="text-foreground font-medium font-mono">{demandResult.message}</p>
                <p className="mt-0.5 text-silver font-mono text-[11px]">
                  With 3 or more, you can see which skills come up most and which your resume is missing.
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-4 overflow-x-auto">
              <p className="text-xs font-mono text-silver">
                Most asked first. A must-have skill counts three times. Open the info icon to see how a number is worked out.
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                {demandResult.skills.slice(0, 8).map((skill) => (
                  <div
                    key={skill.skillName}
                    className="rounded border border-charcoal bg-black p-3 flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="font-mono font-semibold text-white text-xs">{skill.skillName}</span>
                        {skill.currentEvidenceLevel ? (
                          <Tag variant="verified" size="sm">Shown</Tag>
                        ) : (
                          <Tag variant="danger" size="sm">Gap</Tag>
                        )}
                      </div>
                      <span className="text-[11px] text-silver font-mono block mt-1">
                        In {skill.jdCount} JD{skill.jdCount === 1 ? '' : 's'}
                      </span>
                    </div>

                    <div className="mt-2 pt-2 border-t border-charcoal">
                      <Metric
                        label="Demand Score"
                        value={skill.weightedScore}
                        unit="pts"
                        explain={skill.explain}
                        size="sm"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Filter and Search Controls */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="relative w-full sm:w-72">
            <Search className="h-4 w-4 text-silver absolute left-3 top-2.5" />
            <input
              type="text"
              aria-label="Search saved job posts"
              placeholder="Search title, company, skills..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded border border-charcoal bg-surface pl-9 pr-3 py-2 text-xs font-mono text-white placeholder-neutral-500 focus:border-volt focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto justify-between sm:justify-end">
            {allTags.length > 0 && (
              <select
                aria-label="Filter by tag"
                value={selectedTag}
                onChange={(e) => setSelectedTag(e.target.value)}
                className="rounded border border-charcoal bg-surface px-3 py-2 text-xs font-mono text-white focus:border-volt focus:outline-none"
              >
                <option value="all">All Tags ({jds.length})</option>
                {allTags.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            )}

          </div>
        </div>

        {/* JD Cards List */}
        {filteredJds.length === 0 ? (
          <div className="rounded border border-charcoal bg-surface p-8 text-center space-y-2">
            <Briefcase className="h-8 w-8 text-silver mx-auto" />
            <h3 className="text-sm font-mono font-semibold text-white uppercase tracking-wider">{jds.length === 0 ? 'No saved job posts yet' : 'No saved post matches'}</h3>
            <p className="text-xs font-mono text-silver">
              {TOOLS_HELD
                ? 'Saving new job posts opens with the resume check, which is coming soon.'
                : 'Posts you check your resume against can be saved here.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredJds.map((jd) => {
              return (
                <div
                  key={jd.id}
                  className="rounded border p-5 flex flex-col justify-between space-y-4 transition-all border-charcoal bg-surface hover:border-mid-gray"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-mono font-semibold text-white tracking-tight">{jd.title}</h3>
                        {jd.company && (
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <CompanyLogo company={jd.company} size="xs" showBorder={false} interactive={false} />
                            <p className="text-xs text-volt font-mono font-medium">{jd.company}</p>
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setJdToDelete(jd.id)}
                          aria-label="Delete JD"
                          className="rounded p-1 text-silver hover:text-danger-text hover:bg-surface-elevated transition-colors"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    <p className="mt-2 text-xs text-silver line-clamp-3 leading-relaxed">
                      {jd.text}
                    </p>

                    {jd.tags.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-3">
                        {jd.tags.map((tag) => (
                          <span
                            key={tag}
                            className="inline-flex items-center gap-1 rounded bg-surface-elevated px-2 py-0.5 text-[10px] text-foreground font-mono border border-charcoal"
                          >
                            <TagIcon className="h-2.5 w-2.5 text-silver" />
                            <span>{tag}</span>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="pt-3 border-t border-charcoal flex items-center justify-between text-xs">
                    <span className="text-[11px] text-silver font-mono">
                      Added: {jd.addedAt.slice(0, 10)}
                    </span>
                    {!TOOLS_HELD && <button
                      type="button"
                      onClick={() => handleScanWithJd(jd.id)}
                      className="inline-flex items-center gap-1 font-mono font-semibold text-volt hover:text-volt-hover hover:underline text-xs uppercase tracking-wider"
                    >
                      <span>Scan with this JD</span>
                      <ArrowRight className="h-3.5 w-3.5 text-volt" />
                    </button>}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* Delete Confirmation */}
      <ConfirmDialog
        isOpen={Boolean(jdToDelete)}
        onCancel={() => setJdToDelete(null)}
        onConfirm={() => {
          if (jdToDelete) {
            deleteJd(jdToDelete);
            setJdToDelete(null);
          }
        }}
        title="Delete Job Description?"
        message="This job description will be removed from your local library. Any previous scan records that used it will remain in your history."
        confirmText="Delete JD"
        isDestructive={true}
      />
    </div>
  );
}
