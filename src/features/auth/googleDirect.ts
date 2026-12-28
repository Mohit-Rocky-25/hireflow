// Google sign-in that goes straight from HireFlow to Google and back, so Google's page names HireFlow's own
// address instead of the Supabase project's. Google returns a signed ID token in the address (after the #,
// which no server sees); Supabase checks it and starts the same session, for the same account, as before.
// Used only when VITE_GOOGLE_CLIENT_ID is set. That ID is public; the client secret never comes near the browser.

const PENDING = 'hireflow:googleSignIn';

export function googleClientId(): string {
  const id = import.meta.env.VITE_GOOGLE_CLIENT_ID;
  return typeof id === 'string' ? id.trim() : '';
}

const random = () => Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) => b.toString(16).padStart(2, '0')).join('');

async function sha256(text: string): Promise<string> {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, '0')).join('');
}

/** Google's address for one sign-in. What proves the answer belongs to it stays in this tab. */
export async function googleSignInUrl(clientId: string, redirectUri: string): Promise<string> {
  const nonce = random();
  const state = random();
  sessionStorage.setItem(PENDING, JSON.stringify({ nonce, state }));
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'id_token',
    scope: 'openid email profile',
    nonce: await sha256(nonce), // Supabase hashes the plain one and compares
    state,
    prompt: 'select_account',
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params}`;
}

export type GoogleReturn = { token: string; nonce: string } | { error: string };

/** Reads Google's answer from the address, once. Null when this return did not come from Google directly. */
export function readGoogleReturn(hash: string): GoogleReturn | null {
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  const token = params.get('id_token');
  const error = params.get('error');
  if (!token && !error) return null;
  let pending: { nonce?: string; state?: string } = {};
  try {
    pending = JSON.parse(sessionStorage.getItem(PENDING) ?? '{}') ?? {};
  } catch {
    // Treated below as an answer nobody asked for.
  }
  sessionStorage.removeItem(PENDING);
  if (error) return { error };
  if (!token || !pending.nonce || !pending.state || params.get('state') !== pending.state) return { error: 'expired_code' };
  return { token, nonce: pending.nonce };
}
