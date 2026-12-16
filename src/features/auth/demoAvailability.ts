// ============================================================
// Demo Mode is retired for users now that Google sign-in is live (owner decision, 16 Dec 2026).
// It survives only for local development and browser tests run without Supabase keys, where there
// is no other way to open My Space. A production build never offers it.
// ============================================================

import { isSupabaseRuntimeConfigured } from './supabaseClient';

export function demoModeAvailable(): boolean {
  if (import.meta.env.PROD) return false;
  try {
    return !isSupabaseRuntimeConfigured();
  } catch {
    return true;
  }
}
