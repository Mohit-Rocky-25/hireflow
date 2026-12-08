import React, { useState, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { SpruceShell } from '../../layout/SpruceShell';
import { PageHeader } from '../../layout/PageHeader';
import {
  Card,
  Button,
  Tabs,
  StatusChip,
  Tile,
  MintPanel,
  CompareBadge,
  FieldShell,
  TextInput,
  Modal,
} from '../../ui';
import {
  bundleBriefsForGaps,
  ALL_PROJECT_BRIEFS,
  asList,
  ProjectBrief,
  BriefDifficulty,
  getBriefHoursRange,
} from '../../../../features/suite/briefs/bundleBriefs';
import { useProfile } from '../../../../features/suite/profile/ProfileContext';
import {
  Search,
  Filter,
  Copy,
  Check,
  Download,
  Bookmark,
  BookmarkCheck,
  Layers,
  Sparkles,
  Target,
  ExternalLink,
  Code2,
  X,
  Clock,
  CheckCircle2,
} from 'lucide-react';
import { useRevealOnChange } from '../../../../lib/useRevealOnChange';

const TRACK_OPTIONS = [
  { id: 'fullstack', title: 'Full-Stack & Cloud', desc: 'React, Node.js, Go, Distributed APIs & PostgreSQL' },
  { id: 'data', title: 'Data & Distributed Infra', desc: 'Kafka, Spark, ClickHouse, Docker & Systems' },
  { id: 'ai', title: 'Applied AI & LLM Systems', desc: 'Vector DBs, Python, Embeddings, RAG & Evaluation' },
];

export function SpruceBuildBriefsPage() {
  const { profile } = useProfile();

  const [activeTab, setActiveTab] = useState<'bundle' | 'library'>('bundle');
  const sectionSwitcherRef = useRevealOnChange(activeTab);
  const [selectedTrack, setSelectedTrack] = useState<string>('fullstack');
  const [searchParams] = useSearchParams();
  // Other tools hand off a skill or company with ?q= (also ?skill= / ?query= / ?search=).
  const [searchQuery, setSearchQuery] = useState<string>(
    () =>
      searchParams.get('q') || searchParams.get('skill') || searchParams.get('query') || searchParams.get('search') ||
      // ?brief=<id> (from My Space "Continue") filters to that brief by its title.
      (searchParams.get('brief') ? ALL_PROJECT_BRIEFS.find((b) => b.id === searchParams.get('brief'))?.title || '' : '')
  );
  const [selectedDomain, setSelectedDomain] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'default' | 'title' | 'difficulty' | 'hours'>('default');
  const [activeBrief, setActiveBrief] = useState<ProjectBrief | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Active gaps from candidate profile or track
  const activeGaps = useMemo<string[]>(() => {
    if (profile?.skills && profile.skills.length > 0) {
      const low = profile.skills.filter((s) => s.evidenceLevel < 2).map((s) => s.displayName);
      if (low.length > 0) return low;
      return profile.skills.map((s) => s.displayName);
    }
    if (selectedTrack === 'fullstack') return ['React', 'TypeScript', 'Node.js', 'PostgreSQL', 'Docker', 'Go'];
    if (selectedTrack === 'data') return ['Kafka', 'Python', 'DuckDB', 'Docker', 'PostgreSQL', 'System Design'];
    return ['Python', 'FastAPI', 'Vector DB', 'Docker', 'PostgreSQL', 'LangChain'];
  }, [profile, selectedTrack]);

  const bundleResult = useMemo(() => {
    return bundleBriefsForGaps(activeGaps, ALL_PROJECT_BRIEFS, 4);
  }, [activeGaps]);

  const allDomains = useMemo(() => {
    const set = new Set<string>();
    ALL_PROJECT_BRIEFS.forEach((b) => set.add(b.domain));
    return ['all', ...Array.from(set).sort()];
  }, []);

  const filteredLibrary = useMemo(() => {
    const list = ALL_PROJECT_BRIEFS.filter((b) => {
      if (selectedDomain !== 'all' && b.domain !== selectedDomain) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          b.title.toLowerCase().includes(q) ||
          b.domain.toLowerCase().includes(q) ||
          b.techStack.some((t) => t.toLowerCase().includes(q)) ||
          b.coveredSkills.some((s) => s.toLowerCase().includes(q))
        );
      }
      return true;
    });

    if (sortBy === 'title') {
      return [...list].sort((a, b) => a.title.localeCompare(b.title));
    }
    if (sortBy === 'difficulty') {
      const diffOrder: Record<string, number> = { beginner: 1, intermediate: 2, advanced: 3 };
      return [...list].sort((a, b) => (diffOrder[a.difficulty] || 0) - (diffOrder[b.difficulty] || 0));
    }
    if (sortBy === 'hours') {
      return [...list].sort((a, b) => a.estimatedHours - b.estimatedHours);
    }
    return list;
  }, [selectedDomain, searchQuery, sortBy]);

  const handleCopyBrief = (brief: ProjectBrief) => {
    const text = `PROJECT BRIEF: ${brief.title}\nDomain: ${brief.domain}\nDifficulty: ${brief.difficulty}\nEst. Hours: ${brief.estimatedHours}\nTech Stack: ${brief.techStack.join(', ')}\n\nProblem Statement:\n${brief.problemStatement}\n\nWhat recruiters see:\n${asList(brief.recruiterSignal).join('\n')}\n\nSuggested targets:\n${asList(brief.scaleTargets).join('\n')}`;
    navigator.clipboard.writeText(text);
    setCopiedId(brief.id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  const handleDownloadBrief = (brief: ProjectBrief) => {
    const text = `PROJECT BRIEF: ${brief.title}\nDomain: ${brief.domain}\nDifficulty: ${brief.difficulty}\nEst. Hours: ${brief.estimatedHours}\nTech Stack: ${brief.techStack.join(', ')}\n\nProblem Statement:\n${brief.problemStatement}\n\nArchitecture:\n${brief.architecture}\n\nSuggested targets:\n${asList(brief.scaleTargets).join('\n')}\n\nWhat recruiters see:\n${asList(brief.recruiterSignal).join('\n')}`;
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `brief-${brief.id}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <SpruceShell>
      <PageHeader
        breadcrumbs={[
          { label: 'Home', href: '/' },
          { label: 'Tools', href: '/tools' },
          { label: 'Project Build Briefs' },
        ]}
        title="Project Build Briefs"
        subtitle={`${ALL_PROJECT_BRIEFS.length} reviewed project briefs, each with milestones, an architecture, self-checks and a resume bullet. Pick the ones that cover the skills your target jobs ask for.`}
      />

      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 space-y-8">
        {/* Track Selector Tiles */}
        <div className="space-y-3">
          <span className="sp-eyebrow text-sp-muted">Target Career Track</span>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {TRACK_OPTIONS.map((track) => {
              const isSelected = selectedTrack === track.id;
              return (
                <div
                  key={track.id}
                  onClick={() => setSelectedTrack(track.id)}
                  className={`p-5 rounded-sp-xl border transition-colors cursor-pointer ${
                    isSelected
                      ? 'border-2 border-sp-primary bg-sp-mint-50 shadow-sp-3'
                      : 'border-sp-hairline-strong bg-sp-surface hover:bg-sp-mint-50/40'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <h3 className="sp-h3 text-sp-ink">{track.title}</h3>
                    <StatusChip
                      status={isSelected ? 'matched' : 'partial'}
                      label={isSelected ? 'Active Track' : 'Select'}
                    />
                  </div>
                  <p className="sp-body-sm text-sp-muted mt-2 leading-relaxed">
                    {track.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Tab Switcher: Bundler vs Library */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-sp-hairline">
          <div ref={sectionSwitcherRef} className="scroll-mt-28">
          <Tabs
            items={[
              { id: 'bundle', label: `Suggested Bundle (${bundleResult.recommendedBriefs.length})` },
              { id: 'library', label: `Complete Library (${ALL_PROJECT_BRIEFS.length})` },
            ]}
            activeId={activeTab}
            onChange={(id) => setActiveTab(id as any)}
          />
          </div>

          {activeTab === 'library' && (
            <div className="flex items-center gap-3 flex-wrap">
              <FieldShell className="max-w-xs">
                <TextInput
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter by skill, tech, or title..."
                />
              </FieldShell>

              <select
                value={selectedDomain}
                onChange={(e) => setSelectedDomain(e.target.value)}
                className="bg-sp-surface border border-sp-hairline text-sp-ink rounded-sp-md px-3 py-1.5 sp-caption font-bold focus:outline-none focus:border-sp-primary cursor-pointer"
              >
                <option value="all">All Domains ({allDomains.length - 1})</option>
                {allDomains.filter((d) => d !== 'all').map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>

              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
                className="bg-sp-surface border border-sp-hairline text-sp-ink rounded-sp-md px-3 py-1.5 sp-caption font-bold focus:outline-none focus:border-sp-primary cursor-pointer"
              >
                <option value="default">Sort: Recommended</option>
                <option value="title">Sort: Title (A-Z)</option>
                <option value="difficulty">Sort: Difficulty</option>
                <option value="hours">Sort: Duration</option>
              </select>

              {(selectedDomain !== 'all' || searchQuery || sortBy !== 'default') && (
                <button
                  onClick={() => { setSelectedDomain('all'); setSearchQuery(''); setSortBy('default'); }}
                  className="sp-caption text-sp-primary-text font-bold hover:underline cursor-pointer"
                >
                  Clear Filters
                </button>
              )}
            </div>
          )}
        </div>

        {/* Tab 1: Suggested Bundle View */}
        {activeTab === 'bundle' && (
          <div className="space-y-6">
            {/* Set-Cover Coverage Metric Banner */}
            <MintPanel className="p-6">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div>
                  <span className="sp-eyebrow text-sp-primary-text font-bold">Greedy Set-Cover Synthesis</span>
                  <h3 className="sp-h2 text-sp-ink mt-0.5">
                    {bundleResult.recommendedBriefs.length} Projects Cover {bundleResult.coveredSkills.length} of {activeGaps.length} Target Skills
                  </h3>
                  <p className="sp-body-sm text-sp-muted mt-1">
                    Minimal set algorithm selected projects with high coverage density to optimize your portfolio development timeline.
                  </p>
                </div>

                <div className="flex items-center gap-4 shrink-0">
                  <div className="px-5 py-3 rounded-sp-lg bg-sp-surface border border-sp-hairline text-center">
                    <span className="sp-h2 text-sp-primary-text font-bold tabular-nums">
                      {bundleResult.coveragePercentage}%
                    </span>
                    <p className="sp-caption text-sp-muted">Gap Coverage</p>
                  </div>
                  <div className="px-5 py-3 rounded-sp-lg bg-sp-surface border border-sp-hairline text-center">
                    <span className="sp-h2 text-sp-ink font-bold tabular-nums">
                      {bundleResult.totalEstimatedHours}h
                    </span>
                    <p className="sp-caption text-sp-muted">Estimated Time</p>
                  </div>
                </div>
              </div>

              {/* Active Skills List */}
              <div className="mt-4 pt-4 border-t border-sp-hairline flex flex-wrap gap-1.5 items-center">
                <span className="sp-caption text-sp-body font-bold mr-2">Target Skills:</span>
                {activeGaps.map((skill) => {
                  const isCovered = bundleResult.coveredSkills.includes(skill);
                  return (
                    <StatusChip
                      key={skill}
                      status={isCovered ? 'matched' : 'missing'}
                      label={skill}
                    />
                  );
                })}
              </div>
            </MintPanel>

            {/* Grid of Recommended Project Brief Cards (2x2 Grid) */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {bundleResult.recommendedBriefs.map((brief, idx) => (
                <Card
                  key={brief.id}
                  className="p-5 bg-sp-surface flex flex-col justify-between space-y-4 hover:border-sp-primary-text transition-colors cursor-pointer"
                  onClick={() => setActiveBrief(brief)}
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <span className="sp-eyebrow text-sp-primary-text font-bold">
                        #{idx + 1} {brief.domain}
                      </span>
                      <StatusChip
                        status={brief.difficulty === 'advanced' ? 'missing' : brief.difficulty === 'intermediate' ? 'partial' : 'matched'}
                        label={brief.difficulty}
                      />
                    </div>

                    <h3 className="sp-h3 text-sp-ink leading-snug line-clamp-2">
                      {brief.title}
                    </h3>

                    <p className="sp-body-sm text-sp-muted line-clamp-2 leading-relaxed">
                      {brief.problemStatement}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-sp-hairline grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <span className="sp-caption text-sp-body font-bold block">Skills Addressed:</span>
                      <div className="flex flex-wrap gap-1">
                        {brief.coveredSkills.slice(0, 4).map((s) => (
                          <span
                            key={s}
                            className="sp-micro px-2 py-0.5 rounded-sp-xs bg-sp-mint-100 text-sp-primary-text font-semibold"
                          >
                            {s}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-1">
                      <span className="sp-caption text-sp-body font-bold block">Tech Stack:</span>
                      <div className="flex flex-wrap gap-1">
                        {brief.techStack.slice(0, 4).map((t) => (
                          <span
                            key={t}
                            className="sp-micro px-2 py-0.5 rounded-sp-xs bg-sp-canvas-soft border border-sp-hairline text-sp-body font-medium"
                          >
                            {t}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  {brief.scaleTargets && (
                    <div className="p-2.5 rounded-sp-md bg-sp-canvas-soft border border-sp-hairline text-sp-body sp-caption leading-snug line-clamp-2">
                      <strong className="text-sp-ink font-bold">Suggested target: </strong>
                      {(brief.suggestedTargets ?? asList(brief.scaleTargets))[0]}
                    </div>
                  )}

                  <div className="flex items-center gap-2 pt-2 border-t border-sp-hairline">
                    <Button
                      variant="primary"
                      size="sm"
                      className="flex-1 justify-center"
                      onClick={(e) => {
                        e.stopPropagation();
                        setActiveBrief(brief);
                      }}
                    >
                      View Full Brief
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleCopyBrief(brief);
                      }}
                      title="Copy brief details"
                    >
                      {copiedId === brief.id ? <Check className="w-4 h-4 text-sp-primary-text" /> : <Copy className="w-4 h-4" />}
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDownloadBrief(brief);
                      }}
                      title="Download brief text"
                    >
                      <Download className="w-4 h-4" />
                    </Button>
                  </div>
                </Card>
              ))}
            </div>
          </div>
        )}

        {/* Tab 2: Complete Library View */}
        {activeTab === 'library' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredLibrary.map((brief) => (
                <Card
                  key={brief.id}
                  className="p-5 bg-sp-surface flex flex-col justify-between space-y-4 hover:border-sp-primary-text transition-colors cursor-pointer"
                  onClick={() => setActiveBrief(brief)}
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <span className="sp-eyebrow text-sp-muted font-bold truncate">
                        {brief.domain}
                      </span>
                      <StatusChip
                        status={brief.difficulty === 'advanced' ? 'missing' : brief.difficulty === 'intermediate' ? 'partial' : 'matched'}
                        label={brief.difficulty}
                      />
                    </div>

                    <h3 className="sp-h3 text-sp-ink leading-snug line-clamp-2">
                      {brief.title}
                    </h3>

                    <p className="sp-body-sm text-sp-muted line-clamp-3 leading-relaxed">
                      {brief.problemStatement}
                    </p>
                  </div>

                  <div className="space-y-3 pt-3 border-t border-sp-hairline">
                    <div className="flex flex-wrap gap-1">
                      {brief.techStack.slice(0, 4).map((tech) => (
                        <span
                          key={tech}
                          className="sp-micro px-2 py-0.5 rounded-sp-xs bg-sp-canvas-soft border border-sp-hairline text-sp-body"
                        >
                          {tech}
                        </span>
                      ))}
                    </div>

                    <div className="flex items-center justify-between pt-2">
                      <Button
                        variant="outline"
                        size="sm"
                        className="w-full justify-center"
                        onClick={(e) => {
                          e.stopPropagation();
                          setActiveBrief(brief);
                        }}
                      >
                        Inspect Specifications
                      </Button>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Brief Detail Modal per Appendix 5.4 */}
      {activeBrief && (
        <Modal
          isOpen={Boolean(activeBrief)}
          onClose={() => setActiveBrief(null)}
          title={activeBrief.title}
          className="max-w-[850px]"
        >
          <div className="space-y-6">
            <div className="flex flex-wrap items-center gap-3 pb-3 border-b border-sp-hairline">
              <span className="sp-caption font-bold text-sp-primary-text">{activeBrief.domain}</span>
              <span className="sp-caption text-sp-muted">•</span>
              <span className="sp-caption text-sp-muted">{activeBrief.estimatedHours} Hours Required</span>
              <span className="sp-caption text-sp-muted">•</span>
              <StatusChip
                status={activeBrief.difficulty === 'advanced' ? 'missing' : activeBrief.difficulty === 'intermediate' ? 'partial' : 'matched'}
                label={activeBrief.difficulty}
              />
            </div>

            {activeBrief.summary && <p className="sp-body text-sp-ink leading-relaxed">{activeBrief.summary}</p>}

            <div className="space-y-2">
              <h4 className="sp-ui-label text-sp-ink font-bold uppercase tracking-wider">The problem</h4>
              <p className="sp-body text-sp-body leading-relaxed">{activeBrief.problemStatement}</p>
            </div>

            <SpruceList title="The hard parts" items={activeBrief.hardParts ?? asList(activeBrief.problemItSolves)} />

            <div className="space-y-2">
              <h4 className="sp-ui-label text-sp-ink font-bold uppercase tracking-wider">Architecture</h4>
              <p className="sp-body text-sp-body leading-relaxed">{activeBrief.architectureDetail?.overview ?? activeBrief.architecture}</p>
              {activeBrief.architectureDetail && (
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {activeBrief.architectureDetail.components.map((c) => (
                    <li key={c.name} className="p-2.5 rounded-sp-xs bg-sp-canvas-soft border border-sp-hairline">
                      <p className="sp-body-sm text-sp-ink font-bold">{c.name}</p>
                      <p className="sp-caption text-sp-body">{c.responsibility}</p>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {activeBrief.milestones && activeBrief.milestones.length > 0 && (
              <div className="space-y-2">
                <h4 className="sp-ui-label text-sp-ink font-bold uppercase tracking-wider">Milestones</h4>
                <ol className="space-y-2">
                  {activeBrief.milestones.map((m, i) => (
                    <li key={i} className="p-3 rounded-sp-xs bg-sp-canvas-soft border border-sp-hairline">
                      <p className="sp-body-sm text-sp-ink font-bold">{m.stepNumber || i + 1}. {m.title}</p>
                      {m.description && <p className="sp-caption text-sp-body">{m.description}</p>}
                      <p className="sp-caption text-sp-primary-text"><strong>Done when:</strong> {m.doneWhen}</p>
                    </li>
                  ))}
                </ol>
              </div>
            )}

            {activeBrief.selfChecks && activeBrief.selfChecks.length > 0 && (
              <div className="space-y-2">
                <h4 className="sp-ui-label text-sp-ink font-bold uppercase tracking-wider">Check your own work</h4>
                <ul className="space-y-2">
                  {activeBrief.selfChecks.map((c, i) => (
                    <li key={i} className="p-3 rounded-sp-xs bg-sp-canvas-soft border border-sp-hairline">
                      <p className="sp-body-sm text-sp-ink font-bold">{c.check}</p>
                      <p className="sp-caption text-sp-body"><strong>How:</strong> {c.howToVerify}</p>
                      <p className="sp-caption text-sp-body"><strong>Pass when:</strong> {c.passWhen}</p>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <SpruceList title="Suggested targets (adjust to your hardware)" items={activeBrief.suggestedTargets ?? asList(activeBrief.scaleTargets)} />
            <SpruceList title="Stretch goals" items={activeBrief.stretchGoals} />

            <MintPanel className="p-5">
              <span className="sp-eyebrow text-sp-primary-text font-bold">Be ready to explain</span>
              <ul className="mt-1.5 space-y-1">
                {(activeBrief.interviewTalkingPoints ?? asList(activeBrief.recruiterSignal)).map((t, i) => (
                  <li key={i} className="sp-body-sm text-sp-body leading-relaxed">• {t}</li>
                ))}
              </ul>
            </MintPanel>

            <div className="flex items-center justify-between pt-4 border-t border-sp-hairline">
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleCopyBrief(activeBrief)}
                >
                  {copiedId === activeBrief.id ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-sp-primary-text" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy Brief</span>
                    </>
                  )}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleDownloadBrief(activeBrief)}
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download .txt</span>
                </Button>
              </div>

              <Button
                variant="primary"
                size="sm"
                onClick={() => setActiveBrief(null)}
              >
                Done
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </SpruceShell>
  );
}

function SpruceList({ title, items }: { title: string; items?: string[] }) {
  if (!items || items.length === 0) return null;
  return (
    <div className="space-y-2">
      <h4 className="sp-ui-label text-sp-ink font-bold uppercase tracking-wider">{title}</h4>
      <ul className="space-y-1">
        {items.map((it, i) => (
          <li key={i} className="sp-body-sm text-sp-body leading-relaxed">• {it}</li>
        ))}
      </ul>
    </div>
  );
}
