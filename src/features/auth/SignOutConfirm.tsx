// Every "Sign out" button asks first. Signing out by mistake is easy on a phone, and it drops the
// user out of My Space; the dialog says what stays saved and what signing in again gives back.

import React, { useEffect, useRef, useState } from 'react';
import { create } from 'zustand';
import { useAuthStore } from './useAuthStore';
import { UserAvatar } from '../../components/common/UserAvatar';

interface SignOutConfirmState {
  pending: (() => void | Promise<void>) | null;
  /** Opens the dialog; `onConfirm` runs only if the user confirms. */
  ask: (onConfirm: () => void | Promise<void>) => void;
  close: () => void;
}

export const useSignOutConfirm = create<SignOutConfirmState>((set) => ({
  pending: null,
  ask: (onConfirm) => set({ pending: onConfirm }),
  close: () => set({ pending: null }),
}));

export const SignOutConfirmDialog: React.FC = () => {
  const pending = useSignOutConfirm((s) => s.pending);
  const close = useSignOutConfirm((s) => s.close);
  const { displayName, email, isDemo } = useAuthStore();
  const [busy, setBusy] = useState(false);
  const stayRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!pending) return;
    stayRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) close();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [pending, busy, close]);

  if (!pending) return null;

  const confirm = async () => {
    setBusy(true);
    try {
      await pending();
    } finally {
      setBusy(false);
      close();
    }
  };

  return (
    <div className="fixed inset-0 z-[10000] flex items-end sm:items-center justify-center p-4" role="presentation">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-[2px]" onClick={() => !busy && close()} aria-hidden="true" />
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="signout-title"
        aria-describedby="signout-desc"
        className="relative w-full max-w-[400px] rounded-[22px] border border-[#2a2a22] bg-[#10100d] p-6 shadow-[0_30px_80px_-20px_rgba(0,0,0,0.9)] text-[#f1f1e8] mb-[env(safe-area-inset-bottom)]"
      >
        <div className="flex items-center gap-3">
          <UserAvatar name={displayName} email={email} size={44} />
          <div className="min-w-0">
            <h2 id="signout-title" className="text-[19px] font-bold tracking-[-0.01em] font-sans">
              Sign out of HireFlow?
            </h2>
            {email && <div className="text-[12.5px] text-[#9b9b8c] truncate">{email}</div>}
          </div>
        </div>
        <p id="signout-desc" className="mt-4 text-[14px] leading-relaxed text-[#b6b6a8]">
          {isDemo
            ? 'This demo session and everything in it will be cleared.'
            : 'Your scans, plan and saved jobs stay safe in your account. Sign in with Google again to check resumes and open My Space.'}
        </p>
        <div className="mt-6 grid grid-cols-2 gap-2.5">
          <button
            ref={stayRef}
            type="button"
            onClick={close}
            disabled={busy}
            className="h-11 rounded-full border border-[#34342a] text-[14px] font-semibold text-[#f1f1e8] hover:bg-[#16160f] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#faff69] cursor-pointer disabled:opacity-60"
          >
            Stay signed in
          </button>
          <button
            type="button"
            onClick={confirm}
            disabled={busy}
            className="h-11 rounded-full bg-black !text-white border border-white/25 shadow-[0_10px_30px_-14px_rgba(0,0,0,0.95)] hover:border-white/50 text-[14px] font-bold hover:bg-hover-gray focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#faff69] cursor-pointer disabled:opacity-60"
          >
            {busy ? 'Signing out…' : 'Sign out'}
          </button>
        </div>
      </div>
    </div>
  );
};
