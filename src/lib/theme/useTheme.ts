import { create } from 'zustand';

export type Mode = 'light' | 'dark' | 'system';
// One design (owner decision, 17 Dec 2026): Neon Volt, dark only. Spruce and Slush were removed.
export type Design = 'neon-volt';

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

export const DESIGN_REGISTRY = [{ id: 'neon-volt', label: 'Neon Volt', supportsModes: false }] as const;

export function applyThemeAndDesign(_mode: Mode, _design: Design = 'neon-volt'): 'light' | 'dark' {
  if (typeof document === 'undefined') return 'dark';
  // Neon Volt is dark only; a design saved by an older version (spruce, slush) is ignored.
  document.documentElement.setAttribute('data-theme', 'dark');
  document.documentElement.setAttribute('data-design', 'neon-volt');
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', '#0e0e0b');
  return 'dark';
}

export const useTheme = create<ThemeState>((set, get) => {
  const initialMode =
    (typeof localStorage !== 'undefined'
      ? (localStorage.getItem(THEME_KEY) as Mode)
      : null) || 'dark';
  const initialDesign: Design = 'neon-volt';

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
