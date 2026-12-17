// ============================================================
// HireFlow — Compact Sign-In Button
// Triggers Google OAuth sign-in modal cleanly.
// ============================================================

import React from 'react';
import { useAuthStore } from './useAuthStore';

interface SignInButtonProps {
  returnTo?: string;
  className?: string;
  label?: string;
}

export const SignInButton: React.FC<SignInButtonProps> = ({
  returnTo,
  className = '',
  label = 'Sign in with Google',
}) => {
  const openSignIn = useAuthStore((s) => s.openSignIn);

  return (
    <button
      type="button"
      onClick={() => openSignIn(undefined, returnTo)}
      className={`px-3 py-1.5 rounded-lg bg-black !text-white border border-white/25 shadow-[0_10px_30px_-14px_rgba(0,0,0,0.95)] hover:border-white/50 hover:bg-hover-gray text-xs font-bold transition-colors cursor-pointer ${className}`}
    >
      {label}
    </button>
  );
};
