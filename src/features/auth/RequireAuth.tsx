// ============================================================
// HireFlow — Route Guard for Authenticated Cloud Account Views
// ============================================================

import React from 'react';
import { demoModeAvailable } from './demoAvailability';
import { Link, useLocation } from 'react-router-dom';
import { useAuthStore } from './useAuthStore';
import { SignInButton } from './SignInButton';
import { isSupabaseRuntimeConfigured } from './supabaseClient';
import { Lock, ArrowRight } from 'lucide-react';

interface RequireAuthProps {
  children: React.ReactNode;
  title?: string;
  description?: string;
  returnTo?: string;
}

export const RequireAuth: React.FC<RequireAuthProps> = ({
  children,
  title = 'Sign in to open My Space',
  description = 'Your plan, saved projects and saved work are kept in your own account.',
  returnTo,
}) => {
  const status = useAuthStore((s) => s.status);
  const cloudConfigured = isSupabaseRuntimeConfigured();
  const location = useLocation();
  // Send the user back to the exact page they asked for (e.g. /my-space/scans), falling back to returnTo.
  const requestedPath = `${location.pathname}${location.search}`;
  const effectiveReturnTo = location.pathname && location.pathname !== '/' ? requestedPath : returnTo;

  if (status === 'loading') {
    return (
      <div className="flex items-center justify-center min-h-[220px]">
        <div className="w-6 h-6 rounded-full border-2 border-volt border-t-transparent animate-spin" />
      </div>
    );
  }

  if (status !== 'authenticated') {
    const registerUrl = effectiveReturnTo
      ? `/register?returnTo=${encodeURIComponent(effectiveReturnTo)}`
      : '/register';
    return (
      <div className="rounded-2xl border border-[#24241c] bg-[#10100d] p-7 max-w-md mx-auto my-12 space-y-4 text-[#f1f1e8]">
        <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border border-[#faff69]/30 bg-[#faff69]/10 text-[#faff69] font-mono text-[10px] font-bold uppercase tracking-wider">
          <Lock className="w-3 h-3" />
          Private to you
        </div>
        <h1 className="text-lg font-bold text-[#f1f1e8]">{title}</h1>
        <p className="text-xs text-[#9b9b8c] leading-relaxed">{description}</p>
        <div className="flex flex-col gap-2.5 pt-1">
          {demoModeAvailable() && (
            <Link
              to={registerUrl}
              className="w-full py-2.5 px-4 rounded-full bg-black !text-white border border-white/25 shadow-[0_10px_30px_-14px_rgba(0,0,0,0.95)] hover:border-white/50 hover:bg-hover-gray font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-colors"
            >
              <span>Register Demo Session</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          )}
          {cloudConfigured && <SignInButton returnTo={effectiveReturnTo} />}
          <Link to="/tools" className="inline-flex min-h-11 items-center justify-center text-sm font-semibold !text-sky hover:underline">See the open tools</Link>
        </div>
      </div>
    );
  }

  return <>{children}</>;
};
