// ============================================================
// HireFlow — Google OAuth PKCE Callback Page
// Exchanges authorization code, binds verified Supabase UUID,
// hydrates Postgres user data BEFORE navigating, and clears transient URL state.
// ============================================================

import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getSupabase, isSupabaseRuntimeConfigured } from './supabaseClient';
import { useAuthStore } from './useAuthStore';
import { readGoogleReturn, type GoogleReturn } from './googleDirect';
import { explainAuthError, validateReturnToPath, type AuthProblem } from './authErrors';

// Read once and kept, because React may run the effect twice and the answer is only good once.
let answer: GoogleReturn | null = null;
function takeGoogleReturn(): GoogleReturn | null {
  const found = readGoogleReturn(window.location.hash);
  if (found) {
    answer = found;
    // The token must not stay in the address bar or the browser history.
    window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
  }
  return answer;
}

export const AuthCallbackPage: React.FC = () => {
  const navigate = useNavigate();
  const [errorInfo, setErrorInfo] = useState<{
    problem: AuthProblem;
    title: string;
    detail: string;
    recoverable: boolean;
  } | null>(null);

  useEffect(() => {
    let active = true;

    const handleCallback = async () => {
      const params = new URLSearchParams(window.location.search);
      const errorParam = params.get('error');
      const errorDesc = params.get('error_description');
      const codeParam = params.get('code');
      const google = takeGoogleReturn();

      if (google && 'error' in google) {
        if (!active) return;
        setErrorInfo(explainAuthError(google.error));
        return;
      }

      if (errorParam) {
        if (!active) return;
        setErrorInfo(explainAuthError(errorParam, errorDesc));
        return;
      }

      if (!isSupabaseRuntimeConfigured()) {
        if (!active) return;
        setErrorInfo(explainAuthError('AUTH_NOT_CONFIGURED'));
        return;
      }

      try {
        const supabase = await getSupabase();
        // Supabase client enables detectSessionInUrl: true, so inspect existing session first
        // before attempting manual PKCE code exchange to avoid double-exchanging single-use codes.
        let {
          data: { session },
          error,
        } = google
          ? await supabase.auth.signInWithIdToken({ provider: 'google', token: google.token, nonce: google.nonce })
          : await supabase.auth.getSession();

        if (!session && !error && codeParam) {
          const exchanged = await supabase.auth.exchangeCodeForSession(codeParam);
          session = exchanged.data.session;
          error = exchanged.error;
        }

        if (error) {
          if (!active) return;
          setErrorInfo(explainAuthError(error.message));
          return;
        }

        if (!session?.user?.id) {
          if (!active) return;
          setErrorInfo(explainAuthError('expired_code'));
          return;
        }

        // Hydrate cloud account BEFORE navigating into authenticated views
        await useAuthStore.getState().resolveSession(session);

        const rawReturnTo =
          typeof sessionStorage !== 'undefined' ? sessionStorage.getItem('hireflow:returnTo') : null;
        if (typeof sessionStorage !== 'undefined') {
          sessionStorage.removeItem('hireflow:returnTo');
        }

        const safeTarget = validateReturnToPath(rawReturnTo) || '/portal';
        if (active) {
          navigate(safeTarget, { replace: true });
        }
      } catch (err) {
        if (!active) return;
        setErrorInfo(explainAuthError(err instanceof Error ? err.message : 'Callback failed'));
      }
    };

    void handleCallback();
    return () => {
      active = false;
    };
  }, [navigate]);

  const handleRetryGoogle = () => {
    const rawReturnTo =
      typeof sessionStorage !== 'undefined' ? sessionStorage.getItem('hireflow:returnTo') : null;
    void useAuthStore.getState().signInWithGoogle(validateReturnToPath(rawReturnTo) || '/portal');
  };

  if (errorInfo) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#09090b] text-white p-6">
        <div className="max-w-md w-full rounded-xl border border-white/10 bg-[#121216] p-6 space-y-4">
          <div className="text-xs font-mono uppercase tracking-wider text-danger-text">
            Authentication Notice
          </div>
          <h1 className="text-lg font-semibold">{errorInfo.title}</h1>
          <p className="text-sm text-foreground leading-relaxed">{errorInfo.detail}</p>
          <div className="flex flex-wrap items-center gap-2 pt-2">
            {errorInfo.recoverable && (
              <button
                type="button"
                onClick={handleRetryGoogle}
                className="px-4 py-2 rounded-lg bg-black !text-white border border-white/25 shadow-[0_10px_30px_-14px_rgba(0,0,0,0.95)] hover:border-white/50 text-xs font-bold hover:bg-hover-gray transition-colors cursor-pointer"
              >
                Try Google sign-in again
              </button>
            )}
            <button
              type="button"
              onClick={() => navigate('/')}
              className="px-4 py-2 rounded-lg border border-white/15 bg-white/5 text-white text-xs font-semibold hover:bg-white/10 transition-colors cursor-pointer"
            >
              Back to home
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#09090b] text-white p-6">
      <div className="text-center space-y-3">
        <div className="w-8 h-8 rounded-full border-2 border-volt border-t-transparent animate-spin mx-auto" />
        <p className="text-sm text-foreground">Verifying Google session &amp; syncing cloud data...</p>
      </div>
    </div>
  );
};
