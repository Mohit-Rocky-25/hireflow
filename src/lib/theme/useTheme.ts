import { create } from 'zustand';

export type Mode = 'light' | 'dark' | 'system';
export type Design = 'spruce' | 'slush' | 'neon-volt';

interface ThemeState {
  mode: Mode;
  design: Design;
  resolvedTheme: 'light' | 'dark';
  setMode: (m: Mode) => void;
  setDesign: (d: Design) => void;
  toggleTheme: () => void;
  supportsThemeToggle: () => boolean;
}

export const THEME_KEY = 'hireflow:v4:theme-mode';
export const DESIGN_KEY = 'hireflow:v4:design';

export const DESIGN_REGISTRY = [
  { id: 'spruce', label: 'Design 3: Spruce', supportsModes: true },
  { id: 'slush', label: 'Design 2: Slush', supportsModes: true },
  { id: 'neon-volt', label: 'Design 1: Neon Volt', supportsModes: false },
] as const;

function getSystemTheme(): 'light' | 'dark' {
  if (typeof window === 'undefined') return 'light';
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function applyThemeAndDesign(mode: Mode, design: Design): 'light' | 'dark' {
  if (typeof document === 'undefined') return 'dark';

  let resolved: 'light' | 'dark' = 'dark';
  if (design === 'spruce') {
    resolved = mode === 'system' ? getSystemTheme() : mode;
  } else {
    // Design 1: Neon Volt is strictly dark-only (supportsModes: false)
    resolved = 'dark';
  }

  document.documentElement.setAttribute('data-theme', resolved);
  document.documentElement.setAttribute('data-design', design);
  // The phone's status bar takes the page's own top colour.
  const bar = design === 'spruce' ? (resolved === 'light' ? '#FFFFFF' : '#0B1410') : '#020617';
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', bar);
  return resolved;
}

/** Phones without a saved choice open in Spruce, which has the app-style phone layout. */
export const PHONE_MAX_WIDTH = 767;
export function defaultDesignForViewport(): Design {
  try {
    if (typeof window !== 'undefined' && window.matchMedia?.(`(max-width: ${PHONE_MAX_WIDTH}px)`).matches) return 'spruce';
  } catch {
    /* no matchMedia */
  }
  return 'neon-volt';
}

export const useTheme = create<ThemeState>((set, get) => {
  const initialMode =
    (typeof localStorage !== 'undefined'
      ? (localStorage.getItem(THEME_KEY) as Mode)
      : null) || 'dark';
  const initialDesign =
    (typeof localStorage !== 'undefined'
      ? (localStorage.getItem(DESIGN_KEY) as Design)
      : null) || defaultDesignForViewport();

  const resolved =
    typeof document !== 'undefined'
      ? applyThemeAndDesign(initialMode, initialDesign)
      : 'dark';

  if (typeof window !== 'undefined') {
    window
      .matchMedia('(prefers-color-scheme: dark)')
      .addEventListener('change', () => {
        if (get().mode === 'system') {
          const newResolved = applyThemeAndDesign('system', get().design);
          set({ resolvedTheme: newResolved });
        }
      });
  }

  return {
    mode: initialMode,
    design: initialDesign,
    resolvedTheme: resolved,
    supportsThemeToggle: () => {
      const current = DESIGN_REGISTRY.find((d) => d.id === get().design);
      return current ? current.supportsModes : false;
    },
    setMode: (mode: Mode) => {
      try {
        localStorage.setItem(THEME_KEY, mode);
      } catch {}
      const resolved = applyThemeAndDesign(mode, get().design);
      set({ mode, resolvedTheme: resolved });
    },
    setDesign: (design: Design) => {
      try {
        localStorage.setItem(DESIGN_KEY, design);
      } catch {}
      const resolved = applyThemeAndDesign(get().mode, design);
      set({ design, resolvedTheme: resolved });
    },
    toggleTheme: () => {
      const current = get().resolvedTheme;
      const nextMode: Mode = current === 'dark' ? 'light' : 'dark';
      get().setMode(nextMode);
    },
  };
});
