import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  Home,
  FileSearch,
  Building2,
  Route as RouteIcon,
  LayoutGrid,
  X,
  Hammer,
  Award,
  Radar,
  FolderOpen,
  BookOpen,
  Sun,
  Moon,
} from 'lucide-react';
import { useTheme, DESIGN_REGISTRY, type Design } from '../theme';

/**
 * Phone navigation for Spruce (below 768 px): an app-style tab bar fixed to the bottom of the
 * screen, plus a "More" sheet for everything else. Tablets and desktops keep the top navbar.
 */

export interface TabDef {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  /** Other paths that belong to this tab. */
  match?: RegExp;
}

export const PRIMARY_TABS: TabDef[] = [
  { label: 'Home', href: '/', icon: Home },
  { label: 'Roaster', href: '/tools/resume-checker', icon: FileSearch },
  { label: 'Companies', href: '/demo', icon: Building2, match: /^\/demo(\/|$)/ },
  { label: 'Career', href: '/tools/career-path', icon: RouteIcon, match: /^\/tools\/career-path(\/|$)/ },
];

export const MORE_LINKS: Array<{ label: string; hint: string; href: string; icon: TabDef['icon'] }> = [
  { label: 'My Space', hint: 'Your saved resumes and scans', href: '/my-space', icon: FolderOpen },
  { label: 'Campus programs', hint: 'Internships and hiring drives', href: '/tools/pathways', icon: Radar },
  { label: 'Build briefs', hint: 'Small projects that prove a skill', href: '/tools/build-briefs', icon: Hammer },
  { label: 'Credentials', hint: 'Certifications and exam dates', href: '/tools/credential-engine', icon: Award },
  { label: 'All tools', hint: 'Everything HireFlow does', href: '/tools', icon: LayoutGrid },
  { label: 'How scoring works', hint: 'The rules behind every score', href: '/methodology', icon: BookOpen },
];

export function activeTabHref(pathname: string): string | null {
  for (const t of PRIMARY_TABS) {
    if (t.href === '/' ? pathname === '/' : t.match ? t.match.test(pathname) : pathname === t.href || pathname.startsWith(`${t.href}/`)) {
      return t.href;
    }
  }
  return null;
}

/** Routes where the bar would cover a full-screen task. */
const HIDDEN_ON = [/^\/auth\//, /^\/__spruce/];

export function MobileTabBar() {
  const { pathname } = useLocation();
  const [moreOpen, setMoreOpen] = useState(false);
  const reduce = useReducedMotion();
  const active = activeTabHref(pathname);

  useEffect(() => setMoreOpen(false), [pathname]);

  if (HIDDEN_ON.some((r) => r.test(pathname))) return null;

  return (
    <>
      <nav
        aria-label="App navigation"
        className="sp-tabbar md:hidden fixed inset-x-0 bottom-0 z-40 bg-sp-surface/95 backdrop-blur border-t border-sp-hairline"
      >
        <ul className="grid grid-cols-5 h-16 max-w-lg mx-auto">
          {PRIMARY_TABS.map((t) => {
            const isActive = active === t.href && !moreOpen;
            const Icon = t.icon;
            return (
              <li key={t.href} className="relative">
                <Link
                  to={t.href}
                  aria-current={isActive ? 'page' : undefined}
                  className={`h-full flex flex-col items-center justify-center gap-1 select-none focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-sp-primary-text ${
                    isActive ? 'text-sp-primary-text' : 'text-sp-muted'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="sp-tab-pill"
                      className="absolute top-2 h-8 w-14 rounded-full bg-sp-mint-100"
                      transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 520, damping: 38 }}
                      aria-hidden="true"
                    />
                  )}
                  <Icon className="relative w-[22px] h-[22px]" strokeWidth={isActive ? 2.4 : 1.8} />
                  <span className={`relative text-[11px] leading-none ${isActive ? 'font-bold' : 'font-medium'}`}>{t.label}</span>
                </Link>
              </li>
            );
          })}
          <li className="relative">
            <button
              type="button"
              aria-haspopup="dialog"
              aria-expanded={moreOpen}
              onClick={() => setMoreOpen((o) => !o)}
              className={`w-full h-full flex flex-col items-center justify-center gap-1 select-none focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-sp-primary-text ${
                moreOpen || active === null ? 'text-sp-primary-text' : 'text-sp-muted'
              }`}
            >
              {(moreOpen || active === null) && (
                <motion.span
                  layoutId="sp-tab-pill"
                  className="absolute top-2 h-8 w-14 rounded-full bg-sp-mint-100"
                  transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 520, damping: 38 }}
                  aria-hidden="true"
                />
              )}
              <LayoutGrid className="relative w-[22px] h-[22px]" strokeWidth={moreOpen || active === null ? 2.4 : 1.8} />
              <span className="relative text-[11px] leading-none font-medium">More</span>
            </button>
          </li>
        </ul>
      </nav>
      <MoreSheet open={moreOpen} onClose={() => setMoreOpen(false)} />
    </>
  );
}

function MoreSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { pathname } = useLocation();
  const reduce = useReducedMotion();
  const { design, setDesign, resolvedTheme, setMode } = useTheme();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div className="md:hidden fixed inset-0 z-30" role="dialog" aria-modal="true" aria-label="More">
          <motion.div
            className="absolute inset-0 bg-[var(--sp-scrim)]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduce ? 0 : 0.18 }}
            onClick={onClose}
          />
          <motion.div
            className="sp-sheet absolute inset-x-0 bottom-0 rounded-t-sp-2xl bg-sp-surface border-t border-sp-hairline px-4 pt-3"
            initial={reduce ? { opacity: 0 } : { y: '100%' }}
            animate={reduce ? { opacity: 1 } : { y: 0 }}
            exit={reduce ? { opacity: 0 } : { y: '100%' }}
            transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 420, damping: 40 }}
            drag={reduce ? false : 'y'}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.6 }}
            onDragEnd={(_, info) => {
              if (info.offset.y > 80 || info.velocity.y > 500) onClose();
            }}
          >
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-sp-hairline-strong" aria-hidden="true" />
            <div className="flex items-center justify-between mb-2">
              <h2 className="sp-h3 text-sp-ink">More</h2>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="w-10 h-10 -mr-2 flex items-center justify-center rounded-full text-sp-muted hover:text-sp-ink focus-visible:outline-2 focus-visible:outline-sp-primary-text"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <ul className="divide-y divide-sp-hairline">
              {MORE_LINKS.map((l) => {
                const Icon = l.icon;
                const isActive = pathname === l.href || pathname.startsWith(`${l.href}/`);
                return (
                  <li key={l.href}>
                    <Link
                      to={l.href}
                      onClick={onClose}
                      aria-current={isActive ? 'page' : undefined}
                      className="flex items-center gap-3 py-3 min-h-[56px] focus-visible:outline-2 focus-visible:outline-sp-primary-text rounded-sp-sm"
                    >
                      <span
                        className={`w-10 h-10 shrink-0 rounded-sp-lg flex items-center justify-center ${
                          isActive ? 'bg-sp-primary text-sp-on-primary' : 'bg-sp-mint-50 text-sp-primary-text'
                        }`}
                      >
                        <Icon className="w-5 h-5" />
                      </span>
                      <span className="min-w-0">
                        <span className="block sp-ui-label text-sp-ink">{l.label}</span>
                        <span className="block sp-caption text-sp-muted truncate">{l.hint}</span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
            <div className="flex items-center gap-2 py-4 mt-1 border-t border-sp-hairline">
              <button
                type="button"
                onClick={() => setMode(resolvedTheme === 'dark' ? 'light' : 'dark')}
                className="h-11 px-4 inline-flex items-center gap-2 rounded-full border border-sp-hairline-strong text-sp-ink sp-ui-sm focus-visible:outline-2 focus-visible:outline-sp-primary-text"
              >
                {resolvedTheme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                {resolvedTheme === 'dark' ? 'Light mode' : 'Dark mode'}
              </button>
              <label className="sr-only" htmlFor="sp-sheet-design">
                Design
              </label>
              <select
                id="sp-sheet-design"
                value={design}
                onChange={(e) => setDesign(e.target.value as Design)}
                className="h-11 flex-1 min-w-0 px-3 rounded-full border border-sp-hairline-strong bg-sp-surface text-sp-ink sp-ui-sm"
              >
                {DESIGN_REGISTRY.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.label}
                  </option>
                ))}
              </select>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
