import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { allowRoasterScan, recordGuestRoasterScan, requireSignIn, useSignInSheet, gatesActive } from '../../src/features/auth/signInGate';
import { useAuthStore } from '../../src/features/auth/useAuthStore';
import { GUEST_ACCESS } from '../../src/config/guestAccess';
import { verifySupabaseUser, bearerToken } from '../../src/server/supabaseUser';
import { signInRequired } from '../../api/ats/extract';

// Owner decision, 16 Dec 2026: browse freely, one free rule-based Roaster scan, then Google sign-in;
// AI reading and TalentLens "Score my fit" need sign-in, enforced on the server for AI.

class MemoryStorage {
  private m = new Map<string, string>();
  getItem(k: string) { return this.m.has(k) ? this.m.get(k)! : null; }
  setItem(k: string, v: string) { this.m.set(k, String(v)); }
  removeItem(k: string) { this.m.delete(k); }
  clear() { this.m.clear(); }
  key(i: number) { return [...this.m.keys()][i] ?? null; }
  get length() { return this.m.size; }
}

const jwt = (role: string) =>
  `${Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url')}.${Buffer.from(JSON.stringify({ role, iss: 'supabase' })).toString('base64url')}.sig`;

describe('sign-in gates (browser)', () => {
  beforeEach(() => {
    (globalThis as any).localStorage = new MemoryStorage();
    useSignInSheet.setState({ open: false, reason: null });
  });
  afterEach(() => vi.unstubAllEnvs());

  it('are off when Supabase is not configured, so local builds keep working', () => {
    vi.stubEnv('VITE_SUPABASE_URL', '');
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', '');
    expect(gatesActive()).toBe(false);
    for (let i = 0; i < 5; i++) {
      expect(allowRoasterScan()).toBe(true);
      recordGuestRoasterScan();
    }
    expect(requireSignIn('ai_reading')).toBe(true);
    expect(useSignInSheet.getState().open).toBe(false);
  });

  describe('with Supabase configured', () => {
    beforeEach(() => {
      vi.stubEnv('VITE_SUPABASE_URL', 'https://abcdefghijklmnopqrst.supabase.co');
      vi.stubEnv('VITE_SUPABASE_ANON_KEY', jwt('anon'));
      useAuthStore.setState({ status: 'guest' } as any);
    });

    it('gives a guest the free scans, then opens the sign-in sheet', () => {
      for (let i = 0; i < GUEST_ACCESS.freeRoasterScans; i++) {
        expect(allowRoasterScan()).toBe(true);
        recordGuestRoasterScan();
      }
      expect(allowRoasterScan()).toBe(false);
      expect(useSignInSheet.getState()).toMatchObject({ open: true, reason: 'roaster_limit' });
    });

    it('asks a guest to sign in for AI reading and TalentLens scoring', () => {
      expect(requireSignIn('ai_reading')).toBe(false);
      expect(useSignInSheet.getState().reason).toBe('ai_reading');
      expect(requireSignIn('talentlens_score')).toBe(false);
      expect(useSignInSheet.getState().reason).toBe('talentlens_score');
    });

    it('lets a signed-in user through everything, without counting scans', () => {
      useAuthStore.setState({ status: 'authenticated' } as any);
      for (let i = 0; i < 5; i++) {
        expect(allowRoasterScan()).toBe(true);
        recordGuestRoasterScan();
      }
      expect(requireSignIn('ai_reading')).toBe(true);
      expect(requireSignIn('talentlens_score')).toBe(true);
      expect(localStorage.getItem(GUEST_ACCESS.scanCountKey)).toBeNull();
    });
  });
});

describe('AI reading on the server needs a signed-in user', () => {
  const env = { VITE_SUPABASE_URL: 'https://abcdefghijklmnopqrst.supabase.co', VITE_SUPABASE_ANON_KEY: 'anon-key' };
  // Built from parts: a fake token for the mock Supabase, not a credential.
  const token = ['header', 'payload', 'signature'].map((p) => `test-${p}-0123456789`).join('.');

  it('is required in production and can be switched explicitly', () => {
    expect(signInRequired({ VERCEL_ENV: 'production' })).toBe(true);
    expect(signInRequired({ VERCEL_ENV: 'preview' })).toBe(false);
    expect(signInRequired({ VERCEL_ENV: 'production', AI_REQUIRE_SIGN_IN: '0' })).toBe(false);
    expect(signInRequired({ AI_REQUIRE_SIGN_IN: '1' })).toBe(true);
  });

  it('reads only a well-formed bearer token', () => {
    expect(bearerToken(`Bearer ${token}`)).toBe(token);
    expect(bearerToken('Basic abc')).toBeNull();
    expect(bearerToken('')).toBeNull();
  });

  it('accepts a token Supabase confirms, and rejects everything else', async () => {
    const ok = vi.fn(async () => new Response(JSON.stringify({ id: 'user-1' }), { status: 200 }));
    expect(await verifySupabaseUser(`Bearer ${token}`, env, ok as any)).toEqual({ ok: true, userId: 'user-1' });
    expect(ok).toHaveBeenCalledWith('https://abcdefghijklmnopqrst.supabase.co/auth/v1/user', expect.anything());

    const denied = vi.fn(async () => new Response('{}', { status: 401 }));
    expect(await verifySupabaseUser(`Bearer ${token}`, env, denied as any)).toEqual({ ok: false, reason: 'sign_in_required' });
    expect(await verifySupabaseUser(null, env, ok as any)).toEqual({ ok: false, reason: 'sign_in_required' });
    const down = vi.fn(async () => { throw new Error('network'); });
    expect(await verifySupabaseUser(`Bearer ${token}`, env, down as any)).toEqual({ ok: false, reason: 'sign_in_required' });
    expect(await verifySupabaseUser(`Bearer ${token}`, {}, ok as any)).toEqual({ ok: false, reason: 'server_misconfigured' });
  });
});
