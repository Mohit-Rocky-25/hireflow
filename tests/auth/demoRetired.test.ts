import { describe, it, expect, afterEach, vi } from 'vitest';
import { demoModeAvailable } from '../../src/features/auth/demoAvailability';

// Owner decision, 16 Dec 2026: Google sign-in is live, so Demo Mode is gone wherever Supabase is set up.
const jwt = `${Buffer.from('{"alg":"HS256"}').toString('base64url')}.${Buffer.from('{"role":"anon","iss":"supabase"}').toString('base64url')}.sig`;

describe('Demo Mode is retired', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('is unavailable whenever Supabase sign-in is configured', () => {
    vi.stubEnv('VITE_SUPABASE_URL', 'https://abcdefghijklmnopqrst.supabase.co');
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', jwt);
    expect(demoModeAvailable()).toBe(false);
  });

  it('is unavailable in production builds even without Supabase', () => {
    vi.stubEnv('PROD', true as unknown as string);
    vi.stubEnv('VITE_SUPABASE_URL', '');
    expect(demoModeAvailable()).toBe(false);
  });
});
