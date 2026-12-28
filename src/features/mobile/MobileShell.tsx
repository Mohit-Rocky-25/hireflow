// ============================================================
// Phone app frame: one top bar and one bottom bar for every page, below 768 px.
//  - Top bar: the HireFlow mark on a tab's first page, a back arrow on every page under it. The page
//    name appears in the bar once the page's own heading has scrolled away.
//  - Bottom bar: the five places of the app.
// Tablets and desktops keep PublicNavbar. Looks live in mobile.css.
// ============================================================
import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowLeft, Building2, FileCheck2, GraduationCap, Hammer, Home, Route as RouteIcon, UserRound } from 'lucide-react';
import { HireFlowMark } from '../../components/brand/HireFlowLogo';
import { UserAvatar } from '../../components/common/UserAvatar';
import { useAuthStore } from '../auth/useAuthStore';
import { useSafeBack } from '../../lib/nav/useSafeBack';
import { APP_TABS, hidesTabBar, isTabRoot, tabFor, titleFor, type AppTab } from './appNav';
import { TOOLS_HELD } from '../../config/heldTools';
import { useAppBarStore } from './useAppBar';

const ICONS: Record<AppTab['id'], React.ComponentType<{ className?: string; strokeWidth?: number }>> = {
  home: Home,
  check: TOOLS_HELD ? Hammer : FileCheck2,
  companies: TOOLS_HELD ? GraduationCap : Building2,
  career: RouteIcon,
  you: UserRound,
};

/** True once the page's main heading has gone under the top bar. */
function useHeadingGone(key: string): { gone: boolean; scrolled: boolean } {
  const [state, setState] = useState({ gone: false, scrolled: false });
  useEffect(() => {
    let frame = 0;
    const read = () => {
      frame = 0;
      const h1 = [...document.querySelectorAll('#root h1')].find((h) => h.getClientRects().length > 0);
      const scrolled = window.scrollY > 4;
      const gone = h1 ? h1.getBoundingClientRect().bottom < 60 : true;
      setState((s) => (s.gone === gone && s.scrolled === scrolled ? s : { gone, scrolled }));
    };
    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(read);
    };
    read();
    // Pages load their code after the route changes, so look again once they have drawn.
    const timers = [120, 500, 1200].map((ms) => window.setTimeout(read, ms));
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.cancelAnimationFrame(frame);
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, [key]);
  return state;
}

export function MobileAppBar() {
  const { pathname } = useLocation();
  const { status, displayName, email, openSignIn } = useAuthStore();
  const override = useAppBarStore();
  const goBack = useSafeBack();
  const { gone, scrolled } = useHeadingGone(pathname + (override.title ?? ''));

  const root = isTabRoot(pathname) && !override.onBack;
  const title = override.title ?? titleFor(pathname);
  const signedIn = status === 'authenticated';

  return (
    <header className="hm-appbar" data-scrolled={scrolled || undefined}>
      {root ? (
        <Link to="/" className="hm-appbar__brand" aria-label="HireFlow home">
          <HireFlowMark size={30} />
        </Link>
      ) : (
        <button type="button" className="hm-iconbtn" aria-label="Go back" onClick={override.onBack ?? goBack}>
          <ArrowLeft strokeWidth={2} />
        </button>
      )}
      <span className="hm-appbar__title" data-show={(gone && pathname !== '/') || undefined} aria-hidden="true">
        {title}
      </span>
      {root &&
        pathname !== '/you' &&
        (signedIn ? (
          <Link to="/you" className="hm-appbar__avatar" aria-label="Your account">
            <UserAvatar name={displayName} email={email} size={32} />
          </Link>
        ) : (
          pathname !== '/login' &&
          status !== 'loading' && (
            <button type="button" className="hm-appbar__signin" onClick={() => openSignIn()}>
              Sign in
            </button>
          )
        ))}
    </header>
  );
}

export function MobileNavBar() {
  const { pathname } = useLocation();
  const active = tabFor(pathname);
  if (hidesTabBar(pathname)) return null;
  return (
    <nav aria-label="App navigation" className="hm-nav">
      <ul>
        {APP_TABS.map((t) => {
          const Icon = ICONS[t.id];
          const on = active === t.id;
          return (
            <li key={t.id}>
              <Link to={t.href} aria-current={on ? 'page' : undefined} data-active={on || undefined}>
                <span className="hm-nav__pill">
                  <Icon strokeWidth={on ? 2.2 : 1.8} />
                </span>
                <span className="hm-nav__label">{t.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export function MobileShell() {
  const { pathname } = useLocation();
  if (hidesTabBar(pathname)) return null;
  return (
    <>
      <MobileAppBar />
      <MobileNavBar />
    </>
  );
}
