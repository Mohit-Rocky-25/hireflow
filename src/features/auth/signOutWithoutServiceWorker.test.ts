import { afterEach, describe, expect, it, vi } from 'vitest';
import { useAuthStore } from './useAuthStore';

describe('signing out', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('finishes in a browser whose service worker never becomes ready', async () => {
    vi.stubGlobal('navigator', { serviceWorker: { controller: null, ready: new Promise(() => {}) } });
    useAuthStore.setState({ status: 'authenticated', userId: 'u1', isDemo: true });
    await useAuthStore.getState().signOut();
    expect(useAuthStore.getState().status).toBe('guest');
  }, 4000);
});
