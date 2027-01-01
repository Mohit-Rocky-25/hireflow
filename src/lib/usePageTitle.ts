import { useEffect } from 'react';

/** For pages whose title depends on what they show. Fixed titles live in ROUTE_TITLES in App.tsx. */
export function usePageTitle(title: string): void {
  useEffect(() => { document.title = `${title} | HireFlow`; }, [title]);
}
