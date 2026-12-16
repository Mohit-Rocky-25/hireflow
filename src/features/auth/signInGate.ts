// ============================================================
// Sign-in gate: one place that decides whether a guest may run a gated action, and opens the
// sign-in sheet when they may not. Gates are active only when Supabase is configured, so local
// builds and tests without auth keep working as before.
// ============================================================

import { create } from 'zustand';
import type { SignInReason } from '../../config/guestAccess';
import { getSupabaseConfigStatus } from '../../lib/supabase/env';
import { useAuthStore } from './useAuthStore';

interface SignInSheetState {
  open: boolean;
  reason: SignInReason | null;
  show: (reason: SignInReason) => void;
  close: () => void;
}

export const useSignInSheet = create<SignInSheetState>((set) => ({
  open: false,
  reason: null,
  show: (reason) => set({ open: true, reason }),
  close: () => set({ open: false }),
}));

export function gatesActive(): boolean {
  try {
    return getSupabaseConfigStatus().configured;
  } catch {
    return false;
  }
}

export function isSignedIn(): boolean {
  return useAuthStore.getState().status === 'authenticated';
}

/** True when the visitor may go ahead; otherwise opens the sign-in sheet and returns false. */
export function requireSignIn(reason: SignInReason): boolean {
  if (!gatesActive() || isSignedIn()) return true;
  useSignInSheet.getState().show(reason);
  return false;
}
