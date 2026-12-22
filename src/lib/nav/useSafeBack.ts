import { useLocation, useNavigate } from 'react-router-dom';
import { PHONE_QUERY } from '../../features/mobile/useIsPhone';
import { upFrom } from '../../features/mobile/appNav';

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
  const NOT_A_PAGE = new Set(['/demo/company', '/tools/pathways/program']);
  let up = parts.slice(0, -1);
  while (up.length > 1 && NOT_A_PAGE.has('/' + up.join('/'))) up = up.slice(0, -1);
  return '/' + up.join('/');
}

/** True when an earlier HireFlow page is in this tab's history (React Router numbers its entries). */
export function hasEarlierPage(): boolean {
  const idx = typeof window !== 'undefined' ? window.history.state?.idx : undefined;
  return typeof idx === 'number' && idx > 0;
}

/**
 * Back to the previous HireFlow view (pages and in-page steps alike). On a direct visit, one level up;
 * that step replaces the entry, so the browser's own Back does not bring the visitor straight back here.
 */
export function useSafeBack(): () => void {
  const navigate = useNavigate();
  const location = useLocation();
  return () => {
    if (hasEarlierPage()) {
      navigate(-1);
      return;
    }
    const phone = typeof window !== 'undefined' && window.matchMedia?.(PHONE_QUERY).matches;
    navigate((phone ? upFrom : parentOf)(location.pathname, location.search), { replace: true });
  };
}
