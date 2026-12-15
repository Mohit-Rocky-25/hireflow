// ============================================================
// HireFlow — My Space
// Five places instead of nine: Home, Scans, Library, Plan, Account.
// A top bar links every HireFlow tool; each section links back out to the tool that acts on it.
// Colours come from the workspace tokens (--ms-*), so the page follows Classic, Spruce Light and
// Spruce Dark.
// ============================================================

import React, { useEffect, useMemo, useState } from 'react';
import { Link, NavLink, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowUpRight,
  Award,
  Compass,
  FileSearch,
  FlaskConical,
  Hammer,
  Home,
  Layers,
  ListTodo,
  LogOut,
  Map as MapIcon,
  Menu,
  Moon,
  Sparkles,
  Sun,
  User,
  X,
} from 'lucide-react';
import { useAuthStore } from '@/features/auth/useAuthStore';
import { LocalSaveNotice } from './components/LocalSaveNotice';
import { useAuditStore } from '@/features/journal/useAuditStore';
import { useMySpaceStore } from './useMySpaceStore';
import { useResumeStore } from '@/features/resumes/useResumeStore';
import { useSavedJdStore } from '@/store/savedJdStore';
import { useSavedRoleStore } from '@/store/savedRoleStore';
import { loadDemoIntoStores } from '@/features/demo/demoImporter';
import { useTheme, DESIGN_REGISTRY } from '@/lib/theme/useTheme';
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

const SECTIONS: { id: WorkspaceSectionId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'overview', label: 'Home', icon: Home },
  { id: 'scans', label: 'Scans', icon: FileSearch },
  { id: 'library', label: 'Library', icon: Layers },
  { id: 'plan', label: 'Plan', icon: ListTodo },
  { id: 'account', label: 'Account', icon: User },
];

const TOOLS = [
  { label: 'ATS Roaster', to: '/tools/resume-checker', icon: FileSearch },
  { label: 'TalentLens', to: '/demo', icon: Compass },
  { label: 'Build Briefs', to: '/tools/build-briefs', icon: Hammer },
  { label: 'Opportunities', to: '/tools/credential-engine', icon: Award },
  { label: 'Career Path', to: '/tools/career-path', icon: MapIcon },
];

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
  const { design, resolvedTheme, setMode, setDesign, supportsThemeToggle } = useTheme();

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

  const initial = (displayName || 'C').charAt(0).toUpperCase();

  const designControls = (
    <div className="flex items-center gap-2">
      <select
        aria-label="Select design version"
        value={design}
        onChange={(e) => setDesign(e.target.value as (typeof DESIGN_REGISTRY)[number]['id'])}
        className="h-9 px-2 rounded-lg bg-[var(--ms-surface)] border border-[var(--ms-border)] text-[12px] font-medium text-[var(--ms-ink)] cursor-pointer"
      >
        {DESIGN_REGISTRY.map((d) => (
          <option key={d.id} value={d.id}>
            {d.label}
          </option>
        ))}
      </select>
      {supportsThemeToggle() && (
        <button
          type="button"
          aria-label="Toggle light or dark theme"
          onClick={() => setMode(resolvedTheme === 'dark' ? 'light' : 'dark')}
          className="w-9 h-9 rounded-lg border border-[var(--ms-border)] bg-[var(--ms-surface)] text-[var(--ms-ink)] flex items-center justify-center hover:text-[var(--ms-accent-text)] cursor-pointer"
        >
          {resolvedTheme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
      )}
    </div>
  );

  return (
    <div className="min-h-screen bg-[var(--ms-canvas)] text-[var(--ms-ink)] overflow-x-hidden selection:bg-[var(--ms-accent)] selection:text-[var(--ms-on-accent)]">
      {/* ── Top bar: brand, every HireFlow tool, account ─────────── */}
      <header className="sticky top-0 z-30 border-b border-[var(--ms-hairline)] bg-[var(--ms-canvas)]/95 backdrop-blur-md">
        <div className="max-w-[1240px] mx-auto h-16 px-4 sm:px-6 lg:px-8 flex items-center gap-4">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open workspace navigation"
            className="lg:hidden p-2 -ml-1 rounded-lg border border-[var(--ms-border)] text-[var(--ms-ink)]"
          >
            <Menu className="w-4 h-4" />
          </button>

          <Link to="/" className="flex items-center gap-2 shrink-0" aria-label="HireFlow home">
            <span className="w-8 h-8 rounded-lg bg-[var(--ms-accent)] text-[var(--ms-on-accent)] flex items-center justify-center font-black text-sm">
              H
            </span>
            <span className="hidden sm:inline text-[15px] font-bold tracking-tight text-[var(--ms-ink)]">HireFlow</span>
          </Link>

          <nav aria-label="HireFlow tools" className="hidden lg:flex items-center gap-1 ml-4">
            {TOOLS.map((t) => (
              <Link
                key={t.to}
                to={t.to}
                className="px-3 py-1.5 rounded-lg text-[13px] font-medium text-[var(--ms-body)] hover:text-[var(--ms-ink)] hover:bg-[var(--ms-surface-2)] transition-colors motion-reduce:transition-none"
              >
                {t.label}
              </Link>
            ))}
          </nav>

          <div className="ml-auto flex items-center gap-2.5">
            <div className="hidden xl:block">{designControls}</div>
            {!hasAnyAssets && (
              <button
                type="button"
                onClick={handleLoadSample}
                disabled={isLoadingSample}
                className="hidden sm:inline-flex items-center gap-1.5 h-9 px-3 rounded-full border border-[var(--ms-border)] text-[12.5px] font-semibold text-[var(--ms-body)] hover:text-[var(--ms-ink)] cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                {isLoadingSample ? 'Loading…' : 'Load Sample Workspace'}
              </button>
            )}
            <Link
              to="/tools/resume-checker"
              className="inline-flex items-center gap-1.5 h-9 px-4 rounded-full bg-[var(--ms-accent)] text-[var(--ms-on-accent)] font-semibold text-[13px] hover:bg-[var(--ms-accent-hover)] transition-colors motion-reduce:transition-none"
            >
              Run ATS Scan
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
            <div className="hidden lg:flex items-center gap-2 pl-2 ml-1 border-l border-[var(--ms-hairline)]">
              <span
                title={email || displayName || 'Candidate'}
                className="w-9 h-9 rounded-full bg-[var(--ms-surface-2)] border border-[var(--ms-border)] text-[var(--ms-ink)] flex items-center justify-center font-semibold text-[13px]"
              >
                {initial}
              </span>
              <button
                type="button"
                onClick={handleSignOut}
                aria-label="Sign out"
                title="Sign out"
                className="w-9 h-9 rounded-full text-[var(--ms-muted)] hover:text-[var(--ms-ink)] flex items-center justify-center cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Section tabs */}
        <div className="max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8">
          <nav aria-label="My Space navigation" className="flex gap-1 overflow-x-auto -mb-px [scrollbar-width:none]">
            {SECTIONS.map((s) => {
              const Icon = s.icon;
              const active = s.id === activeSection;
              const count = countFor(s.id);
              return (
                <NavLink
                  key={s.id}
                  to={sectionPath(s.id)}
                  end
                  aria-current={active ? 'page' : undefined}
                  className={`inline-flex items-center gap-2 px-3.5 py-3 text-[13.5px] font-medium border-b-2 whitespace-nowrap transition-colors motion-reduce:transition-none ${
                    active
                      ? 'border-[var(--ms-accent)] text-[var(--ms-ink)]'
                      : 'border-transparent text-[var(--ms-muted)] hover:text-[var(--ms-ink)]'
                  }`}
                >
                  <Icon className={`w-4 h-4 ${active ? 'text-[var(--ms-accent-text)]' : ''}`} />
                  {s.label}
                  {count !== undefined && count > 0 && (
                    <span className="text-[11px] tabular-nums px-1.5 py-px rounded-full bg-[var(--ms-surface-2)] text-[var(--ms-muted)]">
                      {count}
                    </span>
                  )}
                </NavLink>
              );
            })}
          </nav>
        </div>
      </header>

      {/* ── Mobile drawer ─────────────────────────────────────── */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex" role="dialog" aria-modal="true" aria-label="Workspace navigation drawer">
          <div className="fixed inset-0 bg-black/60" onClick={() => setMobileMenuOpen(false)} aria-hidden="true" />
          <div className="relative z-10 w-[300px] max-w-[85vw] h-full bg-[var(--ms-surface)] border-r border-[var(--ms-border)] flex flex-col">
            <div className="h-16 px-4 flex items-center justify-between border-b border-[var(--ms-hairline)]">
              <span className="font-bold text-[var(--ms-ink)]">My Space</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="p-2 rounded-lg border border-[var(--ms-border)] text-[var(--ms-ink)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-3 space-y-6">
              <div className="space-y-0.5">
                {SECTIONS.map((s) => {
                  const Icon = s.icon;
                  const active = s.id === activeSection;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => handleSelectSection(s.id)}
                      aria-current={active ? 'page' : undefined}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium cursor-pointer ${
                        active ? 'bg-[var(--ms-surface-2)] text-[var(--ms-ink)]' : 'text-[var(--ms-body)]'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      {s.label}
                    </button>
                  );
                })}
              </div>
              <div>
                <div className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--ms-muted)]">Tools</div>
                {TOOLS.map((t) => {
                  const Icon = t.icon;
                  return (
                    <Link
                      key={t.to}
                      to={t.to}
                      onClick={() => setMobileMenuOpen(false)}
                      className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-[var(--ms-body)] hover:text-[var(--ms-ink)]"
                    >
                      <Icon className="w-4 h-4" />
                      {t.label}
                    </Link>
                  );
                })}
              </div>
              <div className="px-3">{designControls}</div>
            </div>
            <div className="p-3 border-t border-[var(--ms-hairline)] space-y-2">
              <div className="px-1 text-xs text-[var(--ms-muted)] truncate">
                {displayName || 'Candidate'} · {email || 'In-session workspace'}
              </div>
              <button
                type="button"
                onClick={handleSignOut}
                className="w-full flex items-center justify-center gap-2 h-10 rounded-lg border border-[var(--ms-border)] text-sm font-semibold text-[var(--ms-body)] cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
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
          <div className="max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[12.5px]">
            <div className="flex items-center gap-2 text-[var(--ms-body)]">
              <FlaskConical className="w-4 h-4 text-[var(--ms-accent-text)] shrink-0" />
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
      <main id="main-content" className="max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 min-w-0">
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
              <p className="text-[14px] text-[var(--ms-body)] max-w-[60ch]">
                Turn each gap into proof: a project from Build Briefs, or a course or program from Opportunities. Mark it done, then re-scan to confirm.
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  to="/tools/build-briefs"
                  className="inline-flex items-center gap-1.5 h-9 px-4 rounded-full border border-[var(--ms-border)] text-[13px] font-semibold text-[var(--ms-ink)] hover:border-[var(--ms-accent)]/50"
                >
                  <Hammer className="w-3.5 h-3.5" /> Open Build Briefs
                </Link>
                <Link
                  to="/tools/credential-engine"
                  className="inline-flex items-center gap-1.5 h-9 px-4 rounded-full border border-[var(--ms-border)] text-[13px] font-semibold text-[var(--ms-ink)] hover:border-[var(--ms-accent)]/50"
                >
                  <Award className="w-3.5 h-3.5" /> Open Opportunities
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
