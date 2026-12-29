// ============================================================
// HireFlow — Tools Hub (Classic). Left-aligned, plain words, every count from the data.
// ============================================================
import { PLATFORM_DATA_META } from '../../data/meta';
import React, { useState } from 'react';
import { MotionConfig } from 'motion/react';
import { CursorGlow, Reveal, Stagger, StaggerItem, trackCursor } from '../../features/landing/landingMotion';
import { Link } from 'react-router-dom';
import { TOOLS_HELD, heldToolAt } from '../../config/heldTools';
import { useIsPhone } from '../../features/mobile/useIsPhone';
import { ToolsScreen } from '../../features/mobile/screens/ToolsScreen';
import { PublicNavbar } from '../../components/common/PublicNavbar';
import { useAuthStore } from '../../features/auth/useAuthStore';
import { useAuditStore } from '../../features/journal/useAuditStore';
import { useMySpaceStore } from '../../features/my-space/useMySpaceStore';
import { formatDelta } from '../../features/journal/deltaEngine';


interface ToolItem {
  id: string;
  pill: string;
  title: string;
  badge: string;
  description: string;
  link: string;
  cta: string;
  tags: string[];
}

interface DecisionGroup {
  id: string;
  groupLetter: string;
  title: string;
  description: string;
  tools: ToolItem[];
}

export function ToolsHubPage() {
  const phone = useIsPhone();
  const [searchQuery, setSearchQuery] = useState('');

  const authStatus = useAuthStore((s) => s.status);
  const isAuthenticated = authStatus === 'authenticated';
  const audits = useAuditStore((s) => s.entries);
  const planItems = useMySpaceStore((s) => s.planItems);
  const watchlist = useMySpaceStore((s) => s.watchlist);

  const auditsList = Object.values(audits).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const latestAudit = auditsList[0];
  const planCount = Object.keys(planItems).length;
  const targetsCount = Object.values(watchlist).filter((t) => !t.archivedAt).length;

  const getCardStatus = (toolId: string) => {
    if (!isAuthenticated) return null;
    if (toolId === 'resume-checker' && latestAudit) {
      return `Last scan ${latestAudit.overallScore}`;
    }
    if ((toolId === 'credential-engine' || toolId === 'build-briefs') && planCount > 0) {
      return `${planCount} in your plan`;
    }
    if ((toolId === 'careers-explorer' || toolId === 'career-path') && targetsCount > 0) {
      return `${targetsCount} ${targetsCount === 1 ? 'target' : 'targets'}`;
    }
    return null;
  };

  const everyGroup: DecisionGroup[] = [
    {
      id: 'group-a',
      groupLetter: 'A',
      title: 'Check your resume',
      description: 'See how your resume reads against one real job, and what to fix first.',
      tools: [
        {
          id: 'resume-checker',
          pill: 'Audit',
          title: 'ATS Roaster',
          badge: '',
          description: 'Paste your resume and a job description. You get a score, the line that proves each requirement, and rewrites built only from your own facts.',
          link: '/tools/resume-checker',
          cta: 'Check my resume',
          tags: ['Proof quoted from your resume', 'Rewrites from your facts', 'Fix order'],
        },
      ],
    },
    {
      id: 'group-b',
      groupLetter: 'B',
      title: 'Build proof',
      description: 'Close a gap with a project you build or a course, competition or program you complete.',
      tools: [
        {
          id: 'credential-engine',
          pill: 'Credentials',
          title: 'Opportunities',
          badge: '',
          description: `${PLATFORM_DATA_META.catalogCounts.opportunities} certifications, competitions and open-source programs, filtered by skill and cost in INR.`,
          link: '/tools/credential-engine',
          cta: 'Find opportunities',
          tags: ['Certifications', 'Competitions and SIH', 'GSoC and LFX'],
        },
        {
          id: 'build-briefs',
          pill: 'Briefs',
          title: 'Build Briefs',
          badge: '',
          description: `${PLATFORM_DATA_META.catalogCounts.buildBriefs} project briefs with milestones, self-checks and a resume line, matched to the skills you are missing.`,
          link: '/tools/build-briefs',
          cta: 'Find a project',
          tags: ['Milestones', 'Self-checks', 'Interview points'],
        },
      ],
    },
    {
      id: 'group-c',
      groupLetter: 'C',
      title: 'Choose your direction',
      description: 'See what real roles expect and how careers move from campus onwards.',
      tools: [
        {
          id: 'talentlens',
          pill: 'Placement',
          title: 'TalentLens',
          badge: '',
          description: `See how your resume lines up with ${PLATFORM_DATA_META.companyCounts.totalRoles.toLocaleString('en-US')} roles across ${PLATFORM_DATA_META.companyCounts.totalPlatformListings} employers, and what each one expects.`,
          link: '/demo',
          cta: 'Open TalentLens',
          tags: ['Role by role', 'Gaps per company'],
        },
        {
          id: 'career-path',
          pill: 'Hiring now',
          title: 'Careers',
          badge: '',
          description: 'Open tech jobs in India from the companies’ own job pages, the skills and years they ask for, and the way in for freshers.',
          link: '/tools/career-path',
          cta: 'See who is hiring',
          tags: ['Companies', 'Roles', 'Fresher jobs'],
        },
        {
          id: 'offer-calculator',
          pill: 'Offers',
          title: 'Offer calculator',
          badge: '',
          description: 'Turn any CTC into an estimated monthly take-home, see what a bond could cost, and compare two offers.',
          link: '/tools/offer-calculator',
          cta: 'Work out take-home pay',
          tags: ['Take-home pay', 'Bonds', 'Compare offers'],
        },
        {
          id: 'cgpa-calculator',
          pill: 'College',
          title: 'CGPA calculator',
          badge: '',
          description: 'See what you need to average in the semesters left to reach a cut-off, or whether it is out of reach.',
          link: '/tools/cgpa-calculator',
          cta: 'Work out my CGPA',
          tags: ['Cut-offs', 'Semesters left'],
        },
        // Dev-only data explorer: never linked in production builds
        ...(import.meta.env.DEV
          ? [
            {
              id: 'careers-explorer',
              pill: 'Directory',
              title: 'Careers Data Platform Explorer',
              badge: 'Developer view',
              description: 'Developer view of the career-ladder data behind TalentLens: level ladders, eligibility cutoffs and audit ledgers.',
              link: '/dev/careers-data',
              cta: 'Explore Dataset',
              tags: ['Dev only', 'Level Ladders', 'Audit Ledgers'],
            },
            ]
          : []),
      ],
    },
  ];

  const isHeld = (t: { link: string }) => heldToolAt(t.link) !== null;
  const held = everyGroup.flatMap((g) => g.tools).filter(isHeld).map((t) => ({ ...t, pill: 'Coming soon', cta: 'See why', tags: [] }));
  const decisionGroups: DecisionGroup[] = held.length === 0 ? everyGroup : [
    ...everyGroup.map((g) => ({ ...g, tools: g.tools.filter((t) => !isHeld(t)) })),
    { id: 'group-soon', groupLetter: 'D', title: 'Coming soon', description: 'These two open when their results are good enough to trust.', tools: held },
  ];

  const filteredGroups = decisionGroups
    .map((group) => {
      const matchingTools = group.tools.filter(
        (t) =>
          t.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
          t.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
          t.tags.some((tag) => tag.toLowerCase().includes(searchQuery.toLowerCase()))
      );
      return { ...group, tools: matchingTools };
    })
    .filter((g) => g.tools.length > 0);

  const totalTools = decisionGroups.reduce((acc, g) => acc + g.tools.length, 0) - held.length;

  if (phone) return <ToolsScreen />;

  const cols = (n: number) => (n >= 3 ? 'md:grid-cols-2 lg:grid-cols-3' : n === 2 ? 'md:grid-cols-2' : 'md:grid-cols-1');

  return (
    <MotionConfig reducedMotion="user">
    <div className="min-h-screen bg-black text-white font-sans selection:bg-volt selection:text-black">
      <PublicNavbar />
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 pt-32 pb-20 space-y-16 relative">
        <div aria-hidden="true" className="pointer-events-none absolute -top-10 right-0 h-[320px] w-[420px] rounded-full bg-sky/[0.06] blur-[120px]" />
        {/* Header */}
        <Reveal className="relative max-w-3xl">
          <p className="text-[14px] font-medium text-sky">{totalTools} free tools</p>
          <h1 className="mt-3 text-[38px] sm:text-[52px] text-white leading-[1.06]">
            Everything you need for your next <span className="text-volt">tech role.</span>
          </h1>
          <p className="mt-5 text-[17px] text-silver max-w-2xl leading-relaxed">
            {TOOLS_HELD
              ? 'Build proof with a real project, find programs that fit, and see where each role leads.'
              : "Check your resume against real jobs, build proof for what is missing, and see where each role leads. Scores are HireFlow's estimates from fixed rules, not any company's ATS."}
          </p>
          <div className="mt-7 max-w-lg">
            <input
              type="search"
              aria-label="Search tools"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={TOOLS_HELD ? 'Search: projects, courses, salary…' : 'Search: resume, projects, salary…'}
              className="w-full px-4 py-3 rounded-xl bg-near-black border border-charcoal text-[15px] text-white placeholder:text-silver/50 focus:outline-none focus:border-sky/60 transition-colors"
            />
          </div>
        </Reveal>

        {/* Pick up where you left off (signed-in only with scan data) */}
        {!TOOLS_HELD && isAuthenticated && latestAudit && (
          <div className="p-4 rounded-xl border border-charcoal bg-near-black flex max-sm:flex-col sm:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-[13px] text-silver">Pick up where you left off</span>
              <span className="text-[15px] font-semibold text-white">
                {[latestAudit.jd.company, latestAudit.jd.roleTitle].filter(Boolean).join(', ')}, {latestAudit.overallScore} of 100
              </span>
              {latestAudit.delta?.overallDeltaPts !== undefined && latestAudit.delta?.overallDeltaPts !== null && (
                <span className="text-[12.5px] font-semibold text-sky px-2 py-0.5 rounded-full bg-sky/10">
                  {formatDelta(latestAudit.delta.overallDeltaPts)}
                </span>
              )}
            </div>
            <Link
              to={`/tools/resume-checker?company=${encodeURIComponent(latestAudit.jd.company || '')}`}
              className="px-4 py-2 rounded-xl bg-black !text-white border border-white/25 shadow-[0_10px_30px_-14px_rgba(0,0,0,0.95)] hover:border-white/50 font-bold text-[14px] hover:bg-hover-gray transition-colors shrink-0"
            >
              Continue
            </Link>
          </div>
        )}

        <div className="space-y-16">
          {filteredGroups.map((group) => (
            <section key={group.id} className="space-y-6">
              <Reveal className="pb-4 border-b border-charcoal flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h2 className="text-[28px] text-white">{group.title}</h2>
                  <p className="mt-1 text-[15px] text-silver">{group.description}</p>
                </div>
                <span className="text-[13px] text-silver">{group.tools.length} {group.tools.length === 1 ? 'tool' : 'tools'}</span>
              </Reveal>

              <Stagger className={`grid grid-cols-1 ${cols(group.tools.length)} gap-5`} gap={0.08}>
                {group.tools.map((tool) => (
                  <StaggerItem key={tool.id} className="h-full">
                    <Link
                      to={tool.link}
                      onMouseMove={trackCursor}
                      className="group relative overflow-hidden h-full bg-near-black rounded-2xl border border-charcoal p-7 flex flex-col justify-between hover:border-sky/40 hover:-translate-y-1 transition-all duration-300 cursor-pointer select-none"
                    >
                      <CursorGlow color="rgba(124,200,255,0.09)" />
                      <div className="relative">
                        <div className="flex items-center justify-between gap-3">
                          <span className="text-[13px] font-medium text-sky">{tool.pill}</span>
                          {getCardStatus(tool.id) && (
                            <span className="px-2 py-0.5 rounded-md text-[12px] font-semibold text-volt bg-volt/10 border border-volt/30">
                              {getCardStatus(tool.id)}
                            </span>
                          )}
                        </div>
                        <h3 className="mt-3 text-[24px] text-white leading-snug">{tool.title}</h3>
                        <p className="text-[15px] text-silver mt-2.5 leading-relaxed max-w-[560px]">{tool.description}</p>
                        <p className="mt-4 text-[13px] text-silver/70">{tool.tags.join(' · ')}</p>
                      </div>
                      <div className="relative mt-7 flex items-center gap-2 text-[15px] font-semibold text-white group-hover:text-volt transition-colors">
                        {tool.cta}
                        <span aria-hidden="true" className="transition-transform duration-300 group-hover:translate-x-1">→</span>
                      </div>
                    </Link>
                  </StaggerItem>
                ))}
              </Stagger>
            </section>
          ))}
        </div>
      </div>
    </div>
    </MotionConfig>
  );
}
