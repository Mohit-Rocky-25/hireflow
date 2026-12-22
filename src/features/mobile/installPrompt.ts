import { create } from 'zustand';

interface InstallEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface InstallState {
  event: InstallEvent | null;
  install: () => Promise<void>;
}

/** Android offers to install HireFlow as an app; the offer is kept here until the You page uses it. */
export const useInstallPrompt = create<InstallState>((set, get) => ({
  event: null,
  install: async () => {
    const e = get().event;
    if (!e) return;
    await e.prompt();
    await e.userChoice;
    set({ event: null });
  },
}));

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    // Phones only: the browser keeps its own install button elsewhere.
    if (!window.matchMedia?.('(max-width: 767px)').matches) return;
    e.preventDefault();
    useInstallPrompt.setState({ event: e as InstallEvent });
  });
  window.addEventListener('appinstalled', () => useInstallPrompt.setState({ event: null }));
}
