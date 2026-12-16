import React, { useState, useEffect, useRef } from 'react';
import { useSignOutConfirm } from '../../features/auth/SignOutConfirm';
import { UserAvatar } from './UserAvatar';
import { demoModeAvailable } from '../../features/auth/demoAvailability';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { LogOut, ChevronDown, Menu, X, Trash2, Home, ArrowLeft } from 'lucide-react';
import { HireFlowMark } from '@/components/brand/HireFlowLogo';
import { PLATFORM_DATA_META } from '@/data/meta';
import { PATHWAYS_MANIFEST } from '@/pathways/facts/manifest.generated';

const K = PLATFORM_DATA_META.catalogCounts;
const C = PLATFORM_DATA_META.companyCounts;

/** Every tool, in the order a candidate meets them. Used by the Tools menu (desktop and mobile). */
const TOOL_MENU = [
  { to: '/tools/resume-checker', name: 'ATS Roaster', note: 'Check your resume against one job' },
  { to: '/demo', name: 'TalentLens', note: `How you fit ${C.totalPlatformListings} employers' roles` },
  { to: '/tools/build-briefs', name: 'Build Briefs', note: `${K.buildBriefs} projects that close a gap` },
  { to: '/tools/credential-engine', name: 'Opportunities', note: `${K.opportunities} courses and programs` },
  { to: '/tools/career-path', name: 'Career Path', note: `Levels, pay and ${PATHWAYS_MANIFEST.totalPrograms} campus programs` },
  { to: '/my-space', name: 'My Space', note: 'Your scans, library and plan' },
];

/**
 * Where Back goes when there is no earlier HireFlow page in this tab (a direct visit or a shared link):
 * one level up. A drilled-in view (`?…`) goes to the same page without it; a page goes to its parent.
 */
export function parentOf(pathname: string, search: string): string {
  if (search && search !== '?') return pathname;
  const parts = pathname.replace(/\/+$/, '').split('/').filter(Boolean);
  if (parts.length <= 1) return '/';
  // /tools/<tool> → /tools hub; deeper pages → their parent page. Some path segments are not pages
  // of their own (e.g. /demo/company/:slug), so skip past them.
  const NOT_A_PAGE = new Set(['/demo/company']);
  let up = parts.slice(0, -1);
  while (up.length > 1 && NOT_A_PAGE.has('/' + up.join('/'))) up = up.slice(0, -1);
  return '/' + up.join('/');
}

/** Back to the previous HireFlow view (pages and in-page steps alike); on a direct visit, one level up. */
export function useSafeBack() {
  const navigate = useNavigate();
  const location = useLocation();
  return () => {
    const idx = typeof window !== 'undefined' ? window.history.state?.idx : undefined;
    if (typeof idx === 'number' && idx > 0) navigate(-1);
    else navigate(parentOf(location.pathname, location.search));
  };
}
import { useAuthStore } from '@/features/auth/useAuthStore';
import { useResumeStore } from '@/features/resumes/useResumeStore';
import { useCloudSyncStore } from '@/lib/cloud/useCloudSyncStore';

export function PublicNavbar() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { status, email, displayName, isDemo, signOut, deleteAllCloudData, openSignIn } = useAuthStore();
  const { workspaces, activeWorkspaceId, setActive } = useResumeStore();
  const cloudSyncPhase = useCloudSyncStore((s) => s.phase);

  const [chipMenuOpen, setChipMenuOpen] = useState(false);
  const [compactLinksOpen, setCompactLinksOpen] = useState(false);
  const [toolsOpen, setToolsOpen] = useState(false);

  const chipRef = useRef<HTMLDivElement>(null);
  const compactRef = useRef<HTMLDivElement>(null);
  const toolsRef = useRef<HTMLDivElement>(null);
  const location = useLocation();
  const goBack = useSafeBack();
  const onHome = location.pathname === '/';

  useEffect(() => {
    setToolsOpen(false);
    setCompactLinksOpen(false);
  }, [location.pathname]);

  const isAuthenticated = status === 'authenticated';
  const isMySpaceOpen =
    Boolean(searchParams.get('my')) ||
    (typeof window !== 'undefined' && window.location.pathname.startsWith('/my-space'));

  const syncStatusText = !isAuthenticated
    ? 'Not signed in'
    : isDemo
    ? 'Demo Mode (in-session only, not cloud-backed)'
    : cloudSyncPhase === 'hydrating'
    ? 'Loading cloud account...'
    : cloudSyncPhase === 'saving'
    ? 'Saving to cloud...'
    : cloudSyncPhase === 'error'
    ? 'Cloud sync error — retry needed'
    : 'Synced to Supabase Cloud';

  // Click outside listeners
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (chipRef.current && !chipRef.current.contains(event.target as Node)) {
        setChipMenuOpen(false);
      }
      if (compactRef.current && !compactRef.current.contains(event.target as Node)) {
        setCompactLinksOpen(false);
      }
      if (toolsRef.current && !toolsRef.current.contains(event.target as Node)) {
        setToolsOpen(false);
      }
    }
    function handleKey(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setToolsOpen(false);
        setCompactLinksOpen(false);
        setChipMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, []);

  const toggleMySpace = (e?: React.MouseEvent) => {
    if (e) e.preventDefault();
    navigate('/my-space');
  };

  const handleSignOut = async () => {
    setChipMenuOpen(false);
    await signOut();
    if (isMySpaceOpen) {
      const next = new URLSearchParams(searchParams);
      next.delete('my');
      next.delete('audit');
      setSearchParams(next);
      if (typeof window !== 'undefined' && window.location.pathname.startsWith('/my-space')) {
        navigate('/');
      }
    }
  };

  const handleDeleteCloudData = async () => {
    if (window.confirm('Delete all your synced data from cloud storage?')) {
      setChipMenuOpen(false);
      await deleteAllCloudData();
    }
  };

  const firstName = (displayName || 'Candidate').split(' ')[0];
  const workspaceList = Object.values(workspaces);

  return (
    <header className="fixed top-3.5 left-1/2 -translate-x-1/2 z-50 w-[min(1240px,94vw)] max-w-full h-[60px] max-md:h-[54px] max-md:top-2 flex items-center justify-between gap-4 px-3 sm:px-4 rounded-full border border-[#24241c] bg-[#0e0e0b]/85 backdrop-blur-md text-[#f1f1e8] shadow-lg">
      {/* ── Left: Back and Home, then the logo ── */}
      <div className="flex items-center gap-2 sm:gap-3 min-w-0 shrink-0">
        <div className="flex items-center rounded-full border border-[#2a2a22] bg-[#16160f]/80 p-0.5">
          <button
            type="button"
            title="Back to the previous page"
            aria-label="Go back"
            onClick={goBack}
            className="h-8 pl-2.5 pr-3 max-sm:px-2 rounded-full flex items-center gap-1.5 text-[13px] font-medium text-[#d8d8cf] hover:text-white hover:bg-[#23231b] transition-colors focus-visible:outline-2 focus-visible:outline-sky cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="max-sm:hidden">Back</span>
          </button>
          {!onHome && (
            <>
              <span className="h-4 w-px bg-[#2a2a22]" aria-hidden="true" />
              <Link
                to="/"
                title="Go to the home page"
                aria-label="Go to home"
                className="h-8 pl-2.5 pr-3 max-sm:px-2 rounded-full flex items-center gap-1.5 text-[13px] font-medium text-[#d8d8cf] hover:text-white hover:bg-[#23231b] transition-colors focus-visible:outline-2 focus-visible:outline-sky"
              >
                <Home className="w-4 h-4" />
                <span className="max-sm:hidden">Home</span>
              </Link>
            </>
          )}
        </div>

        <Link to="/" aria-label="HireFlow home" className="flex items-center gap-2 hover:opacity-90 transition-opacity">
          <HireFlowMark size={30} />
          <span className="max-md:hidden font-serif text-[18px] font-semibold tracking-[-0.01em] text-white">
            Hire<span className="text-volt">Flow</span>
          </span>
        </Link>
      </div>

      {/* ── Center: Tools menu and the most-used tools (>= 1100px) ── */}
      <nav className="hidden min-[1100px]:flex items-center gap-1 text-[14px] font-medium text-[#f1f1e8]/85" aria-label="Main">
        <div className="relative" ref={toolsRef}>
          <button
            type="button"
            aria-expanded={toolsOpen}
            aria-haspopup="true"
            onClick={() => setToolsOpen((v) => !v)}
            className={`h-9 px-3.5 rounded-full flex items-center gap-1.5 transition-colors cursor-pointer ${toolsOpen ? 'bg-[#1d1d16] text-white' : 'hover:text-white hover:bg-[#16160f]'}`}
          >
            Tools
            <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${toolsOpen ? 'rotate-180 text-sky' : ''}`} />
          </button>
          <AnimatePresence>
            {toolsOpen && (
              <motion.div
                initial={{ opacity: 0, y: -6, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -6, scale: 0.98 }}
                transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                className="absolute left-1/2 top-12 -translate-x-1/2 w-[560px] p-2 rounded-2xl border border-[#2a2a22] bg-[#0f0f0c]/98 backdrop-blur-md shadow-2xl"
              >
                <div className="grid grid-cols-2 gap-1">
                  {TOOL_MENU.map((t) => {
                    const active = location.pathname.startsWith(t.to);
                    return (
                      <Link
                        key={t.to}
                        to={t.to}
                        className={`group rounded-xl px-4 py-3 transition-colors ${active ? 'bg-sky/10' : 'hover:bg-[#1a1a14]'}`}
                      >
                        <span className={`block text-[14.5px] font-semibold ${active ? 'text-sky' : 'text-white group-hover:text-volt'} transition-colors`}>{t.name}</span>
                        <span className="block mt-0.5 text-[12.5px] font-normal text-[#9b9b8c]">{t.note}</span>
                      </Link>
                    );
                  })}
                </div>
                <Link to="/tools" className="mt-1 flex items-center justify-between rounded-xl px-4 py-2.5 text-[13.5px] text-[#9b9b8c] hover:text-white hover:bg-[#1a1a14] transition-colors">
                  <span>See every tool on one page</span>
                  <span aria-hidden="true">→</span>
                </Link>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        {[
          ['/tools/resume-checker', 'ATS Roaster'],
          ['/demo', 'TalentLens'],
          ['/tools/build-briefs', 'Build Briefs'],
          ['/tools/career-path', 'Career Path'],
        ].map(([to, label]) => {
          const active = location.pathname.startsWith(to);
          return (
            <Link
              key={to}
              to={to}
              aria-current={active ? 'page' : undefined}
              className={`relative h-9 px-3.5 rounded-full flex items-center transition-colors ${active ? 'text-white' : 'hover:text-white hover:bg-[#16160f]'}`}
            >
              {label}
              {active && <span className="absolute left-3.5 right-3.5 -bottom-0.5 h-[2px] rounded-full bg-sky" aria-hidden="true" />}
            </Link>
          );
        })}
      </nav>

      {/* ── Right: Compact Nav Menu (under 1100px) + Sign In or My Space + Account Chip ── */}
      <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
        {/* Compact dropdown trigger below 1100px */}
        <div className="relative max-md:hidden min-[1100px]:hidden" ref={compactRef}>
          <button
            type="button"
            aria-label="Open the tools menu"
            onClick={() => setCompactLinksOpen(!compactLinksOpen)}
            className="w-9 h-9 rounded-full border border-[#24241c] flex items-center justify-center text-[#9b9b8c] hover:text-[#f1f1e8] hover:border-[var(--color-volt)]/40 transition-colors"
          >
            {compactLinksOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>

          {compactLinksOpen && (
            <div className="absolute right-0 top-12 w-72 p-2 rounded-2xl border border-[#2a2a22] bg-[#0f0f0c] shadow-2xl z-50">
              {TOOL_MENU.map((t) => (
                <Link
                  key={t.to}
                  to={t.to}
                  onClick={() => setCompactLinksOpen(false)}
                  className="block rounded-xl px-3.5 py-2.5 hover:bg-[#1a1a14] transition-colors"
                >
                  <span className="block text-[14px] font-semibold text-white">{t.name}</span>
                  <span className="block text-[12.5px] text-[#9b9b8c]">{t.note}</span>
                </Link>
              ))}
              <Link to="/tools" onClick={() => setCompactLinksOpen(false)} className="block rounded-xl px-3.5 py-2.5 text-[13.5px] text-sky hover:bg-[#1a1a14]">
                See every tool →
              </Link>
              {demoModeAvailable() && (
                <Link to="/register" onClick={() => setCompactLinksOpen(false)} className="sm:hidden block rounded-xl px-3.5 py-2.5 text-[13.5px] text-volt hover:bg-[#1a1a14]">
                  Try Demo Mode
                </Link>
              )}
            </div>
          )}
        </div>

        {!isAuthenticated ? (
          /* Case 1: Guest -> Sign in (Demo Mode only in local builds without Supabase) */
          <div className="flex items-center gap-2">
            {demoModeAvailable() && (
              <Link
                to="/register"
                className="max-sm:hidden h-[38px] px-3.5 rounded-full border border-[var(--color-volt)]/40 bg-[var(--color-volt)]/10 text-[var(--color-volt)] font-semibold text-[12px] flex items-center hover:bg-[var(--color-volt)]/20 transition-colors"
              >
                Demo Mode
              </Link>
            )}
            <button
              type="button"
              onClick={() => openSignIn()}
              className="h-[38px] px-4 rounded-full border border-[#24241c] bg-[#16160f] text-[#f1f1e8] font-semibold text-[13px] hover:border-[var(--color-volt)]/50 hover:text-[var(--color-volt)] transition-colors cursor-pointer"
            >
              Sign in
            </button>
          </div>
        ) : (
          /* Case 2: Signed in -> My Space button + Account Chip */
          <>
            <button
              type="button"
              onClick={toggleMySpace}
              aria-expanded={isMySpaceOpen}
              className={`h-[38px] px-3.5 sm:px-4 rounded-full border text-[13px] font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                isMySpaceOpen
                  ? 'border-[var(--color-volt)] text-[var(--color-volt)] bg-[#16160f]'
                  : 'border-[#24241c] bg-[#16160f] text-[#f1f1e8] hover:border-[var(--color-volt)]/50 hover:text-[var(--color-volt)]'
              }`}
            >
              <span>My Space</span>
              {isDemo && (
                <span className="px-1.5 py-0.5 rounded bg-[var(--color-volt)]/15 text-[var(--color-volt)] font-mono text-[9px] uppercase tracking-wider">
                  Demo
                </span>
              )}
            </button>

            {/* Account Chip */}
            <div className="relative" ref={chipRef}>
              <button
                type="button"
                onClick={() => setChipMenuOpen(!chipMenuOpen)}
                aria-expanded={chipMenuOpen}
                aria-label="Account menu"
                className="h-[38px] pl-1 pr-3 max-sm:pr-1 rounded-full border border-[#24241c] bg-[#10100d] hover:border-[var(--color-volt)]/40 flex items-center gap-2 transition-colors cursor-pointer"
              >
                <UserAvatar name={displayName} email={email} size={30} />
                <span className="text-[13px] font-semibold text-[#f1f1e8] max-sm:hidden">
                  {firstName}
                </span>
              </button>

              {/* Account Chip Menu */}
              {chipMenuOpen && (
                <div className="absolute right-0 top-12 w-64 p-3 rounded-2xl border border-[#24241c] bg-[#10100d] shadow-2xl text-xs z-50 animate-in fade-in zoom-in-95 duration-100">
                  <div className="pb-3 mb-2.5 border-b border-[#24241c] flex items-center gap-3">
                    <UserAvatar name={displayName} email={email} size={40} />
                    <div className="min-w-0">
                      <div className="font-semibold text-sm text-[#f1f1e8] truncate">{displayName || 'Candidate'}</div>
                      {email && <div className="text-[11px] text-[#9b9b8c] truncate mt-0.5">{email}</div>}
                    </div>
                  </div>

                  {/* Active Resume Track Select */}
                  {workspaceList.length > 0 && (
                    <div className="mb-3">
                      <label className="block text-[11px] font-mono uppercase text-[#6d6d61] mb-1.5">
                        Active Resume Track
                      </label>
                      <select
                        value={activeWorkspaceId || workspaceList[0]?.id}
                        onChange={(e) => setActive(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-lg bg-[#16160f] border border-[#24241c] text-[#f1f1e8] text-xs outline-none focus:border-[var(--color-volt)]"
                      >
                        {workspaceList.map((ws) => (
                          <option key={ws.id} value={ws.id}>
                            {ws.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {/* Sync Status in Plain Words */}
                  <div className="mb-3 px-2 py-1.5 rounded-lg bg-[#16160f] border border-[#24241c] text-[#9b9b8c] flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-[var(--color-volt)] shrink-0" />
                    <span className="text-[11.5px] leading-tight">{syncStatusText}</span>
                  </div>

                  {/* Actions */}
                  <div className="space-y-1 pt-1 border-t border-[#24241c]">
                    {isAuthenticated && !isDemo && (
                      <button
                        type="button"
                        onClick={handleDeleteCloudData}
                        className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-rose-400 hover:bg-rose-950/20 transition-colors text-left"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete my cloud data</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setChipMenuOpen(false);
                        useSignOutConfirm.getState().ask(handleSignOut);
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[#9b9b8c] hover:text-[#f1f1e8] hover:bg-[#16160f] transition-colors text-left"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Sign out</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </header>
  );
}
