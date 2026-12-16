// ============================================================
// HireFlow — server check that a request comes from a signed-in Supabase user.
// AI reading costs money per call, so /api/ats/extract answers only for a signed-in user
// (owner decision, 16 Dec 2026). The browser sends its Supabase access token; we ask Supabase
// who it belongs to. Nothing about the user is stored: only their id, hashed, keys the daily cap.
// ============================================================

export interface SupabaseUserEnv {
  SUPABASE_URL?: string;
  SUPABASE_ANON_KEY?: string;
  VITE_SUPABASE_URL?: string;
  VITE_SUPABASE_ANON_KEY?: string;
}

export type SignedInCheck =
  | { ok: true; userId: string }
  | { ok: false; reason: 'sign_in_required' | 'server_misconfigured' };

export function bearerToken(authorization: string | undefined | null): string | null {
  const m = /^Bearer\s+([A-Za-z0-9._~+/=-]{20,4096})$/.exec((authorization || '').trim());
  return m ? m[1] : null;
}

/** Asks Supabase whose access token this is. Any failure counts as "not signed in". */
export async function verifySupabaseUser(
  authorization: string | undefined | null,
  env: SupabaseUserEnv,
  fetchImpl: typeof fetch = fetch
): Promise<SignedInCheck> {
  const url = (env.SUPABASE_URL || env.VITE_SUPABASE_URL || '').replace(/\/+$/, '');
  const anon = env.SUPABASE_ANON_KEY || env.VITE_SUPABASE_ANON_KEY || '';
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url) || !anon) return { ok: false, reason: 'server_misconfigured' };
  const token = bearerToken(authorization);
  if (!token) return { ok: false, reason: 'sign_in_required' };
  try {
    const res = await fetchImpl(`${url}/auth/v1/user`, { headers: { Authorization: `Bearer ${token}`, apikey: anon } });
    if (!res.ok) return { ok: false, reason: 'sign_in_required' };
    const user = (await res.json()) as { id?: unknown };
    return typeof user.id === 'string' && user.id.length > 0 ? { ok: true, userId: user.id } : { ok: false, reason: 'sign_in_required' };
  } catch {
    return { ok: false, reason: 'sign_in_required' };
  }
}
