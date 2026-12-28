// ============================================================
// HireFlow — My Space
// Five places instead of nine: Home, Scans, Library, Plan, Account.
// A top bar links every HireFlow tool; each section links back out to the tool that acts on it.
// One design: Neon Volt with a sky accent, pinned by the .ms-root tokens whatever the site design is.
// ============================================================

import { useSignOutConfirm } from '@/features/auth/SignOutConfirm';
import { heldToolAt } from '../../config/heldTools';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { NavLink, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { OpenLink as Link } from '../held/OpenLink';
import { HireFlowMark } from '@/components/brand/HireFlowLogo';
import { UserAvatar } from '@/components/common/UserAvatar';
import { AccountMenu } from './components/AccountMenu';
import { useAuthStore } from '@/features/auth/useAuthStore';
import { LocalSaveNotice } from './components/LocalSaveNotice';
import { useAuditStore } from '@/features/journal/useAuditStore';
import { useMySpaceStore } from './useMySpaceStore';
import { useResumeStore } from '@/features/resumes/useResumeStore';
import { useSavedJdStore } from '@/store/savedJdStore';
import { useSavedRoleStore } from '@/store/savedRoleStore';
import { loadDemoIntoStores } from '@/features/demo/demoImporter';
import { OverviewSection } from './OverviewSection';
import { ScansSection } from './ScansSection';
import { PlanSection } from './PlanSection';
import { ProfileSection } from './ProfileSection';
import { LibrarySection, type LibraryTab } from './LibrarySection';
import { DataSessionSection } from './components/DataSessionSection';
import { toast } from '@/components/ui/Toast';

export type WorkspaceSectionId = 'overview' | 'scans' | 'library' | 'plan' | 'account';

/** Old section URLs keep working: they open the section that now holds that content. */
const LEGACY_SECTIONS: Record<string, { section: WorkspaceSectionId; tab?: LibraryTab }> = {
  history: { section: 'scans' },
  resumes: { section: 'library', tab: 'resumes' },
  jds: { section: 'library', tab: 'jds' },
  targets: { section: 'library', tab: 'targets' },
  profile: { section: 'account' },
  data: { section: 'account' },
};

const SECTIONS: { id: WorkspaceSectionId; label: string }[] = [
  { id: 'overview', label: 'Home' },
  { id: 'scans', label: 'Scans' },
  { id: 'library', label: 'Library' },
  { id: 'plan', label: 'Plan' },
  { id: 'account', label: 'Account' },
];

const TOOLS = [
  { label: 'ATS Roaster', to: '/tools/resume-checker' },
  { label: 'TalentLens', to: '/demo' },
  { label: 'Build Briefs', to: '/tools/build-briefs' },
  { label: 'Opportunities', to: '/tools/credential-engine' },
  { label: 'Career Path', to: '/tools/career-path' },
].filter((t) => heldToolAt(t.to) === null);

const sectionPath = (id: WorkspaceSectionId) => (id === 'overview' ? '/my-space' : `/my-space/${id}`);

export const MySpaceWorkspacePage: React.FC = () => {
  const navigate = useNavigate();
  const { section: routeSection } = useParams<{ section?: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const auditId = searchParams.get('audit');

  const { displayName, email, isDemo, signOut, userId } = useAuthStore();
  const entries = useAuditStore((s) => s.entries);
  const watchlist = useMySpaceStore((s) => s.watchlist);
  const planItems = useMySpaceStore((s) => s.planItems);
  const workspaces = useResumeStore((s) => s.workspaces);
  const versions = useResumeStore((s) => s.versions);
  const savedJds = useSavedJdStore((s) => s.jds);
  const savedRoles = useSavedRoleStore((s) => s.roles);

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isLoadingSample, setIsLoadingSample] = useState(false);

  // Redirect old section URLs (/my-space/history, /my-space/jds, ...) to their new home.
  const legacy = routeSection ? LEGACY_SECTIONS[routeSection] : undefined;
  useEffect(() => {
    if (!legacy) return;
    const next = new URLSearchParams(searchParams);
    if (legacy.tab) next.set('tab', legacy.tab);
    const qs = next.toString();
    navigate(`${sectionPath(legacy.section)}${qs ? `?${qs}` : ''}`, { replace: true });
  }, [legacy, navigate, searchParams]);

  const activeSection: WorkspaceSectionId = legacy
    ? legacy.section
    : SECTIONS.some((s) => s.id === routeSection)
      ? (routeSection as WorkspaceSectionId)
      : 'overview';

  const libraryTabParam = (legacy?.tab || searchParams.get('tab')) as LibraryTab | null;
  const libraryTab: LibraryTab =
    libraryTabParam && ['resumes', 'jds', 'targets'].includes(libraryTabParam) ? libraryTabParam : 'resumes';

  const counts = useMemo(() => {
    const activeResumes = Object.values(workspaces).filter((w) => !w.archivedAt).length;
    const activeTargets = Object.values(watchlist).filter((t) => !t.archivedAt).length;
    return {
      scans: Object.keys(entries).length,
      library: activeResumes + savedJds.length + savedRoles.length + activeTargets,
      plan: Object.values(planItems).filter((p) => p.status !== 'done').length,
      libraryTabs: { resumes: activeResumes, jds: savedJds.length + savedRoles.length, targets: activeTargets },
    };
  }, [entries, workspaces, watchlist, savedJds.length, savedRoles.length, planItems]);

  const countFor = (id: WorkspaceSectionId): number | undefined =>
    id === 'scans' ? counts.scans : id === 'library' ? counts.library : id === 'plan' ? counts.plan : undefined;

  // On a phone the row of tabs is wider than the screen: keep the open one in view.
  const tabsRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const row = tabsRef.current;
    const tab = row?.querySelector<HTMLElement>('[aria-current="page"]');
    if (row && tab) row.scrollLeft = tab.offsetLeft - (row.clientWidth - tab.clientWidth) / 2;
  }, [activeSection]);

  const handleSelectSection = (id: string) => {
    setMobileMenuOpen(false);
    const mapped = LEGACY_SECTIONS[id];
    if (mapped) {
      navigate(`${sectionPath(mapped.section)}${mapped.tab ? `?tab=${mapped.tab}` : ''}`);
      return;
    }
    const target = SECTIONS.find((s) => s.id === id)?.id ?? 'overview';
    navigate(sectionPath(target));
  };

  const handleSelectAudit = (id: string | null) => {
    if (id) {
      navigate(`/my-space/scans?audit=${encodeURIComponent(id)}`);
    } else {
      const next = new URLSearchParams(searchParams);
      next.delete('audit');
      setSearchParams(next);
    }
  };

  const handleLibraryTab = (tab: LibraryTab) => {
    const next = new URLSearchParams(searchParams);
    next.set('tab', tab);
    setSearchParams(next);
  };

  const handleLoadSample = async () => {
    setIsLoadingSample(true);
    try {
      await loadDemoIntoStores(displayName || undefined);
      toast('success', 'Loaded a sample workspace into this session.');
    } finally {
      setIsLoadingSample(false);
    }
  };

  const handleSignOut = async () => {
    setMobileMenuOpen(false);
    navigate('/', { replace: true });
    await signOut();
    toast('info', 'Signed out. Protected workspace cleared.');
  };

  const hasAnyAssets =
    Object.keys(entries).length > 0 || Object.keys(workspaces).length > 0 || Object.keys(watchlist).length > 0;

  return (
    <div className="ms-root min-h-screen bg-[var(--ms-canvas)] text-[var(--ms-ink)] overflow-x-hidden selection:bg-black selection:!text-white border border-white/25 max-md:border-0">
      {/* ── Top bar: brand, every HireFlow tool, account ─────────── */}
      <header className="hm-space-tabs sticky top-0 z-30 border-b border-[var(--ms-hairline)] bg-[var(--ms-canvas)]/90 backdrop-blur-md">
        <div className="max-md:hidden max-w-[1200px] mx-auto h-16 px-4 sm:px-6 lg:px-8 flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open workspace navigation"
            className="lg:hidden h-10 px-3 -ml-1 rounded-full border border-[var(--ms-border)] text-[12.5px] font-semibold text-[var(--ms-ink)] cursor-pointer"
          >
            Menu
          </button>

          <Link to="/" className="flex items-center gap-2 shrink-0" aria-label="HireFlow home">
            <HireFlowMark size={30} />
            <span className="hidden sm:inline text-[15px] font-bold tracking-tight text-[var(--ms-ink)]">HireFlow</span>
          </Link>

          <nav aria-label="HireFlow tools" className="hidden lg:flex items-center gap-0.5 ml-4">
            {TOOLS.map((t) => (
              <Link
                key={t.to}
                to={t.to}
                className="px-3 py-1.5 rounded-full text-[13px] font-medium text-[var(--ms-muted)] hover:text-[var(--ms-ink)] hover:bg-[var(--ms-surface-2)] transition-colors motion-reduce:transition-none"
              >
                {t.label}
              </Link>
            ))}
          </nav>

          <div className="ml-auto flex items-center gap-2">
            {isDemo && !hasAnyAssets && (
              <button
                type="button"
                onClick={handleLoadSample}
                disabled={isLoadingSample}
                className="hidden sm:inline-flex items-center h-9 px-3.5 rounded-full border border-[var(--ms-border)] text-[12.5px] font-semibold text-[var(--ms-body)] hover:text-[var(--ms-ink)] cursor-pointer"
              >
                {isLoadingSample ? 'Loading…' : 'Load Sample Workspace'}
              </button>
            )}
            <Link
              to="/tools/resume-checker"
              className="inline-flex items-center h-9 px-3.5 sm:px-4 rounded-full bg-black !text-white font-semibold text-[13px] hover:border-white/50 transition-colors motion-reduce:transition-none border border-white/25"
            >
              Run ATS scan
            </Link>
            <AccountMenu displayName={displayName} email={email} isDemo={isDemo} onAccount={() => handleSelectSection('account')} onSignOut={() => useSignOutConfirm.getState().ask(handleSignOut)} />
          </div>
        </div>

        {/* Section tabs: a pill row that scrolls sideways on narrow screens, with room at both ends. */}
        <div className="max-w-[1200px] mx-auto">
          <nav
            ref={tabsRef}
            aria-label="My Space navigation"
            className="flex gap-1.5 overflow-x-auto px-4 sm:px-6 lg:px-8 pb-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {SECTIONS.map((s) => {
              const active = s.id === activeSection;
              const count = countFor(s.id);
              return (
                <NavLink
                  key={s.id}
                  to={sectionPath(s.id)}
                  end
                  aria-current={active ? 'page' : undefined}
                  className={`shrink-0 inline-flex items-center gap-2 h-9 px-4 rounded-full text-[13px] font-semibold whitespace-nowrap border transition-colors motion-reduce:transition-none ${
                    active
                      ? 'bg-[var(--ms-ink)] text-[var(--ms-canvas)] border-[var(--ms-ink)]'
                      : 'border-[var(--ms-border)] text-[var(--ms-muted)] hover:text-[var(--ms-ink)] hover:border-[var(--ms-border-strong)]'
                  }`}
                >
                  {s.label}
                  {count !== undefined && count > 0 && (
                    <span
                      className={`text-[11px] tabular-nums min-w-[20px] text-center px-1.5 py-px rounded-full ${
                        active ? 'bg-[var(--ms-canvas)]/15 text-[var(--ms-canvas)]' : 'bg-[var(--ms-surface-2)] text-[var(--ms-muted)]'
                      }`}
                    >
                      {count}
                    </span>
                  )}
                </NavLink>
              );
            })}
          </nav>
        </div>
      </header>

      {/* ── Phone and tablet drawer ───────────────────────────── */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex" role="dialog" aria-modal="true" aria-label="Workspace navigation drawer">
          <div className="fixed inset-0 bg-black/70" onClick={() => setMobileMenuOpen(false)} aria-hidden="true" />
          <div className="relative z-10 w-[300px] max-w-[86vw] h-full bg-[var(--ms-surface)] border-r border-[var(--ms-border)] flex flex-col">
            <div className="px-5 pt-5 pb-4 flex items-center gap-3 border-b border-[var(--ms-hairline)]">
              <UserAvatar name={displayName} email={email} size={40} />
              <div className="min-w-0 flex-1">
                <div className="font-semibold text-[var(--ms-ink)] truncate">{displayName || 'Candidate'}</div>
                <div className="text-xs text-[var(--ms-muted)] truncate">{email || 'This browser only'}</div>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="h-9 px-3 rounded-full border border-[var(--ms-border)] text-[12px] font-semibold text-[var(--ms-ink)] cursor-pointer"
              >
                Close
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
              <div className="space-y-0.5">
                {SECTIONS.map((s) => {
                  const active = s.id === activeSection;
                  const count = countFor(s.id);
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => handleSelectSection(s.id)}
                      aria-current={active ? 'page' : undefined}
                      className={`w-full flex items-center justify-between px-3 py-3 rounded-xl text-[15px] font-semibold cursor-pointer ${
                        active ? 'bg-[var(--ms-surface-2)] text-[var(--ms-ink)] shadow-[inset_3px_0_0_var(--ms-accent)]' : 'text-[var(--ms-body)]'
                      }`}
                    >
                      {s.label}
                      {count !== undefined && count > 0 && <span aria-hidden="true" className="text-[12px] tabular-nums text-[var(--ms-muted)]">{count}</span>}
                    </button>
                  );
                })}
              </div>
              <div>
                <div className="px-3 pb-2 text-[12px] font-semibold text-[var(--ms-muted)]">Tools</div>
                {TOOLS.map((t) => (
                  <Link
                    key={t.to}
                    to={t.to}
                    onClick={() => setMobileMenuOpen(false)}
                    className="block px-3 py-2.5 rounded-xl text-[14px] text-[var(--ms-body)] hover:text-[var(--ms-ink)] hover:bg-[var(--ms-surface-2)]"
                  >
                    {t.label}
                  </Link>
                ))}
              </div>
            </div>
            <div className="p-4 border-t border-[var(--ms-hairline)]">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  useSignOutConfirm.getState().ask(handleSignOut);
                }}
                className="w-full h-11 rounded-full border border-[var(--ms-border)] text-sm font-semibold text-[var(--ms-body)] hover:text-[var(--ms-ink)] cursor-pointer"
              >
                Sign out
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Guests: saves stay in this browser ───────────────── */}
      <LocalSaveNotice isGuest={!userId && !isDemo} />

      {/* ── Demo notice ───────────────────────────────────────── */}
      {isDemo && (
        <div className="border-b border-[var(--ms-hairline)] bg-[var(--ms-surface)]">
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[12.5px]">
            <div className="text-[var(--ms-body)]">
              <span>
                <strong className="text-[var(--ms-ink)]">Demo Mode Active:</strong> signed in as {displayName}
                {email ? ` (${email})` : ''}. Everything here lives in this browser session only, and sample records are labelled Sample / Demo.
              </span>
            </div>
            <Link to="/register" className="font-semibold text-[var(--ms-accent-text)] hover:underline">
              Switch demo profile
            </Link>
          </div>
        </div>
      )}

      {/* ── Section body ──────────────────────────────────────── */}
      <main id="main-content" className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 min-w-0">
        {activeSection === 'overview' && (
          <OverviewSection onNavigateSection={handleSelectSection} onSelectAudit={handleSelectAudit} />
        )}

        {activeSection === 'scans' && (
          <ScansSection selectedAuditId={auditId} onSelectAudit={handleSelectAudit} />
        )}

        {activeSection === 'library' && (
          <LibrarySection
            tab={libraryTab}
            counts={counts.libraryTabs}
            onTabChange={handleLibraryTab}
            onSelectAudit={handleSelectAudit}
          />
        )}

        {activeSection === 'plan' && (
          <div className="space-y-6">
            <div className="rounded-2xl border border-[var(--ms-border)] bg-[var(--ms-surface)] p-5 flex flex-wrap items-center justify-between gap-3">
              <p className="text-[14px] leading-relaxed text-[var(--ms-body)] max-w-[60ch]">
                Turn each gap into proof: a project from Build Briefs, or a course or program from Opportunities. Mark it done, then re-scan to confirm.
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  to="/tools/build-briefs"
                  className="inline-flex items-center gap-1.5 h-9 px-4 rounded-full border border-[var(--ms-border)] text-[13px] font-semibold text-[var(--ms-ink)] hover:border-[var(--ms-accent)]/50"
                >
                  Open Build Briefs
                </Link>
                <Link
                  to="/tools/credential-engine"
                  className="inline-flex items-center gap-1.5 h-9 px-4 rounded-full border border-[var(--ms-border)] text-[13px] font-semibold text-[var(--ms-ink)] hover:border-[var(--ms-accent)]/50"
                >
                  Open Opportunities
                </Link>
              </div>
            </div>
            <PlanSection />
          </div>
        )}

        {activeSection === 'account' && (
          <div className="space-y-14">
            <ProfileSection />
            <DataSessionSection
              workspacesCount={Object.keys(workspaces).length}
              versionsCount={Object.keys(versions).length}
              auditsCount={Object.keys(entries).length}
              savedJdsCount={savedJds.length}
              planItemsCount={Object.keys(planItems).length}
            />
          </div>
        )}
      </main>
    </div>
  );
};
