// @vitest-environment node
import { beforeEach, describe, expect, it } from 'vitest';

// Minimal browser stand-ins: an in-memory localStorage and a window that can carry events.
const store = new Map<string, string>();
Object.assign(globalThis, {
  localStorage: {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, String(v)),
    removeItem: (k: string) => void store.delete(k),
    clear: () => store.clear(),
  },
  window: new EventTarget(),
});
import {
  AI_READING_KEY,
  PRIVACY_EVENT,
  PRIVACY_KEY,
  analyticsAllowed,
  currentAiReading,
  loadPrivacyChoices,
  savePrivacyChoices,
} from '../../src/features/privacy/privacyChoices';

describe('privacy choices', () => {
  beforeEach(() => localStorage.clear());

  it('starts undecided: analytics allowed, AI reading at the Roaster default (on)', () => {
    expect(loadPrivacyChoices()).toBeNull();
    expect(analyticsAllowed()).toBe(true);
    expect(currentAiReading()).toBe(true);
  });

  it('"Essential only" turns both off, including the key the ATS Roaster reads', () => {
    savePrivacyChoices({ analytics: false, aiReading: false });
    expect(analyticsAllowed()).toBe(false);
    expect(localStorage.getItem(AI_READING_KEY)).toBe('off');
    expect(currentAiReading()).toBe(false);
  });

  it('saves a custom choice and tells the page it changed', () => {
    let detail: unknown = null;
    window.addEventListener(PRIVACY_EVENT, (e) => (detail = (e as CustomEvent).detail), { once: true });
    const v = savePrivacyChoices({ analytics: false, aiReading: true });
    expect(loadPrivacyChoices()).toMatchObject({ analytics: false, aiReading: true, version: 1 });
    expect(localStorage.getItem(AI_READING_KEY)).toBe('on');
    expect(detail).toEqual(v);
  });

  it('ignores a damaged or old-version record', () => {
    localStorage.setItem(PRIVACY_KEY, '{"analytics":"yes"}');
    expect(loadPrivacyChoices()).toBeNull();
    localStorage.setItem(PRIVACY_KEY, JSON.stringify({ analytics: false, aiReading: false, version: 0 }));
    expect(loadPrivacyChoices()).toBeNull();
  });
});
