// ============================================================
// Sign-in gate: one place that decides whether a guest may run a gated action, and opens the
// sign-in sheet when they may not. Gates are active only when Supabase is configured, so local
// builds and tests without auth keep working as before.
// ============================================================

import { create } from 'zustand';
import { GUEST_ACCESS, type SignInReason } from '../../config/guestAccess';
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

function readCount(): number {
  try {
    return Number(localStorage.getItem(GUEST_ACCESS.scanCountKey) || '0') || 0;
  } catch {
    return 0;
  }
}

/** True when a guest still has a free Roaster scan (always true for signed-in users). */
export function allowRoasterScan(): boolean {
  if (!gatesActive() || isSignedIn()) return true;
  if (readCount() < GUEST_ACCESS.freeRoasterScans) return true;
  useSignInSheet.getState().show('roaster_limit');
  return false;
}

export function recordGuestRoasterScan(): void {
  if (!gatesActive() || isSignedIn()) return;
  try {
    localStorage.setItem(GUEST_ACCESS.scanCountKey, String(readCount() + 1));
  } catch {
    /* storage unavailable: the limit applies per page load */
  }
}

export function guestScansLeft(): number {
  return Math.max(0, GUEST_ACCESS.freeRoasterScans - readCount());
}
