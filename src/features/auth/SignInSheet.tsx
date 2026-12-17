import React, { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { X } from 'lucide-react';
import { useSignInSheet } from './signInGate';
import { useAuthStore } from './useAuthStore';
import { SIGN_IN_BENEFITS, SIGN_IN_REASON_TEXT, SIGN_IN_REASON_TITLE } from '../../config/guestAccess';
import { HireFlowMark } from '../../components/brand/HireFlowLogo';

/** Google's four-colour mark, drawn inline so no external image is loaded. */
function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
      <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.7z" />
      <path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24z" />
      <path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6h-4a12 12 0 0 0 0 10.8l4-3.1z" />
      <path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1c.9-2.9 3.6-4.9 6.7-4.9z" />
    </svg>
  );
}

/**
 * The one sign-in prompt for gated actions: a bottom sheet on phones, a centred card on larger
 * screens. Google is the only way in.
 */
export function SignInSheet() {
  const { open, reason, close } = useSignInSheet();
  const signInWithGoogle = useAuthStore((s) => s.signInWithGoogle);
  const location = useLocation();
  const reduce = useReducedMotion();
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setBusy(false);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, close]);

  useEffect(() => close(), [location.pathname, close]);

  const go = async () => {
    setBusy(true);
    await signInWithGoogle(`${location.pathname}${location.search}`);
    setBusy(false);
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[60] flex items-end md:items-center justify-center" role="dialog" aria-modal="true" aria-labelledby="signin-title">
          <motion.div
            className="absolute inset-0 bg-[var(--app-scrim)]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduce ? 0 : 0.15 }}
            onClick={close}
          />
          <motion.div
            className="relative w-full md:max-w-[420px] rounded-t-[24px] md:rounded-[24px] border border-[var(--app-line)] bg-[var(--app-surface)] px-6 pt-6 pb-[calc(24px+env(safe-area-inset-bottom))] md:pb-6"
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, y: 24 }}
            transition={{ duration: reduce ? 0 : 0.2, ease: [0.22, 1, 0.36, 1] }}
          >
            <button
              type="button"
              onClick={close}
              aria-label="Close"
              className="absolute top-3 right-3 w-10 h-10 flex items-center justify-center rounded-full text-[var(--app-muted)] hover:text-[var(--app-ink)] focus-visible:outline-2 focus-visible:outline-[var(--app-accent-text)]"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2 pr-10">
              <HireFlowMark size={26} />
              <span className="text-[14px] font-bold tracking-tight text-[var(--app-ink)]">HireFlow</span>
            </div>

            <h2 id="signin-title" className="mt-5 font-sans text-[26px] sm:text-[28px] leading-[1.15] tracking-[-0.02em] font-bold text-[var(--app-ink)]">
              {reason ? SIGN_IN_REASON_TITLE[reason] : 'Sign in to HireFlow'}
            </h2>
            <p className="mt-2.5 text-[15.5px] leading-[1.55] text-[var(--app-ink)] opacity-80">
              {reason ? SIGN_IN_REASON_TEXT[reason] : 'Check resumes, score your fit for roles and keep your plan in one place.'}
            </p>

            <ul className="mt-5 space-y-2.5">
              {SIGN_IN_BENEFITS.map((line) => (
                <li key={line} className="flex items-start gap-3 text-[14.5px] leading-snug text-[var(--app-ink)]">
                  <span aria-hidden="true" className="mt-[7px] h-[7px] w-[7px] shrink-0 rounded-full bg-[var(--app-accent)]" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>

            <button
              type="button"
              onClick={go}
              disabled={busy}
              /* design-exception: Google sign-in button follows Google brand rules (white) */ className="mt-7 w-full h-[52px] inline-flex items-center justify-center gap-3 rounded-2xl bg-white text-[#1f1f1f] text-[16px] font-semibold border border-[#dadce0] hover:bg-[#f8f9fa] disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--app-accent-text)] cursor-pointer"
            >
              <GoogleMark />
              {busy ? 'Opening Google…' : 'Continue with Google'}
            </button>
            <p className="mt-3.5 text-center text-[13px] leading-relaxed text-[var(--app-ink)] opacity-60">
              Free, no password. We use only your Google name and email.
            </p>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
