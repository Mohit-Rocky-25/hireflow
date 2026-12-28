import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createHash } from 'node:crypto';
import { googleSignInUrl, readGoogleReturn } from '../../src/features/auth/googleDirect';

const back = 'https://hireflowco.vercel.app/auth/callback';

describe('direct Google sign-in', () => {
  beforeEach(() => {
    const kept = new Map<string, string>();
    vi.stubGlobal('sessionStorage', {
      getItem: (k: string) => kept.get(k) ?? null,
      setItem: (k: string, v: string) => void kept.set(k, v),
      removeItem: (k: string) => void kept.delete(k),
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('sends people to Google with HireFlow as the place to return to', async () => {
    const url = new URL(await googleSignInUrl('id.apps.googleusercontent.com', back));
    expect(url.origin).toBe('https://accounts.google.com');
    expect(url.searchParams.get('redirect_uri')).toBe(back);
    expect(url.searchParams.get('response_type')).toBe('id_token');
    expect(url.href).not.toContain('supabase');
  });

  it('accepts the answer to its own question, once', async () => {
    const url = new URL(await googleSignInUrl('id', back));
    const hash = `#id_token=T&state=${url.searchParams.get('state')}`;
    const got = readGoogleReturn(hash);
    if (!got || 'error' in got) throw new Error('expected a token');
    expect(got.token).toBe('T');
    expect(createHash('sha256').update(got.nonce).digest('hex')).toBe(url.searchParams.get('nonce'));
    expect(readGoogleReturn(hash)).toEqual({ error: 'expired_code' });
  });

  it('refuses an answer nobody asked for', async () => {
    expect(readGoogleReturn('#id_token=T&state=x')).toEqual({ error: 'expired_code' });
    await googleSignInUrl('id', back);
    expect(readGoogleReturn('#id_token=T&state=other')).toEqual({ error: 'expired_code' });
  });

  it('reports a cancelled sign-in, and leaves the older return alone', () => {
    expect(readGoogleReturn('#error=access_denied&state=x')).toEqual({ error: 'access_denied' });
    expect(readGoogleReturn('')).toBeNull();
  });
});
