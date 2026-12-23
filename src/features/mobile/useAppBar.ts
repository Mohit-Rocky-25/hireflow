import { useEffect } from 'react';
import { create } from 'zustand';

interface AppBarState {
  /** Replaces the page name (a company's name, "Your report"). */
  title: string | null;
  /** Replaces what the back arrow does; also shows the arrow on a tab's first page. */
  onBack: (() => void) | null;
  set: (next: { title?: string | null; onBack?: (() => void) | null }) => void;
}

export const useAppBarStore = create<AppBarState>((set) => ({
  title: null,
  onBack: null,
  set: (next) => set({ title: next.title ?? null, onBack: next.onBack ?? null }),
}));

/** Lets a page rename the phone's top bar, or take over its back arrow, while it is on screen. */
export function useAppBar(title: string | null | undefined, onBack?: (() => void) | null): void {
  const set = useAppBarStore((s) => s.set);
  useEffect(() => {
    if (!title && !onBack) return;
    set({ title, onBack });
    return () => set({});
  }, [title, onBack, set]);
}
