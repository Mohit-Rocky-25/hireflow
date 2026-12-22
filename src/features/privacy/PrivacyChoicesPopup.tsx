// ============================================================
// First-visit privacy pop-up (lazy-loaded by PrivacyChoicesGate in App.tsx).
// Every switch here changes real behaviour; see ./privacyChoices.ts.
// ============================================================

import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { BarChart3, Lock, ShieldCheck, Sparkles } from 'lucide-react';
import { currentAiReading, loadPrivacyChoices, savePrivacyChoices } from './privacyChoices';

const EASE = [0.22, 1, 0.36, 1] as const;

function Switch({ on, onChange, label, disabled }: { on: boolean; onChange?: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange?.(!on)}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky ${
        on ? 'bg-sky/90 border-sky' : 'bg-charcoal border-white/15'
      } ${disabled ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'}`}
    >
      <span /* design-exception: switch knob is white, as on every toggle */ className={`inline-block h-[18px] w-[18px] rounded-full bg-white shadow transition-transform duration-200 ${on ? 'translate-x-[22px]' : 'translate-x-[3px]'}`} />
    </button>
  );
}

function Row({ icon, title, body, control }: { icon: React.ReactNode; title: string; body: string; control: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3 py-3 border-t border-white/10 first:border-t-0">
      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-silver">{icon}</span>
      <div className="min-w-0 flex-1">
        <p className="text-[13.5px] font-semibold text-white">{title}</p>
        <p className="mt-0.5 text-[12.5px] leading-relaxed text-silver">{body}</p>
      </div>
      <div className="pt-1">{control}</div>
    </div>
  );
}

const btn =
  'inline-flex h-11 items-center justify-center rounded-xl px-5 text-[14px] font-bold !text-white bg-black border transition-[background-color,border-color,transform] duration-200 hover:bg-hover-gray active:translate-y-[1px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky';

export default function PrivacyChoicesPopup({ onClose }: { onClose: () => void }) {
  const reduce = useReducedMotion();
  const saved = loadPrivacyChoices();
  const [managing, setManaging] = useState(Boolean(saved));
  const [aiReading, setAiReading] = useState(saved ? saved.aiReading : currentAiReading());
  const [analytics, setAnalytics] = useState(saved ? saved.analytics : true);
  const [open, setOpen] = useState(true);

  const finish = (choice: { analytics: boolean; aiReading: boolean }) => {
    savePrivacyChoices(choice);
    setOpen(false);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && saved) setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [saved]);

  return (
    <AnimatePresence onExitComplete={onClose}>
      {open && (
        <motion.section
          role="dialog"
          aria-modal="false"
          aria-labelledby="privacy-title"
          initial={reduce ? false : { opacity: 0, y: 40, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={reduce ? { opacity: 0 } : { opacity: 0, y: 24, scale: 0.98 }}
          transition={{ duration: 0.45, ease: EASE }}
          className="fixed z-[70] inset-x-3 bottom-3 max-md:bottom-[calc(var(--hm-nav)+var(--hm-bottom)+12px)] max-md:rounded-[28px] sm:inset-x-auto sm:left-6 md:bottom-6 sm:w-[420px] max-h-[calc(100dvh-24px)] max-md:max-h-[calc(100dvh-160px)] overflow-y-auto rounded-2xl border border-white/12 bg-[rgba(12,12,10,0.92)] backdrop-blur-xl shadow-[0_30px_80px_-20px_rgba(0,0,0,0.9),0_0_0_1px_rgba(255,255,255,0.04)_inset] text-left"
        >
          {/* A soft glow along the top edge */}
          <div aria-hidden="true" /* design-exception: glow line on the privacy card edge */ className="pointer-events-none absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent via-sky/70 to-transparent" />
          <div className="p-5 sm:p-6">
            <div className="flex items-center gap-3">
              <span className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-sky/30 bg-sky/10 text-sky">
                <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                {!reduce && <span aria-hidden="true" className="absolute inset-0 rounded-xl border border-sky/40 animate-ping opacity-30" />}
              </span>
              <div>
                <h2 id="privacy-title" className="text-[16px] font-bold text-white leading-tight">Your privacy, your call</h2>
                <p className="text-[12px] text-silver">No ad or tracking cookies. Ever.</p>
              </div>
            </div>

            <p className="mt-4 text-[13px] leading-relaxed text-silver">
              HireFlow can use AI to read your resume more closely, and counts page visits without identifying you. Choose
              what you are comfortable with; you can change it any time from <span className="text-white">Privacy choices</span> <span className="md:hidden">on the You tab.</span><span className="max-md:hidden">in the footer.</span>
            </p>

            <AnimatePresence initial={false}>
              {managing && (
                <motion.div
                  key="manage"
                  initial={reduce ? false : { height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.3, ease: EASE }}
                  className="overflow-hidden"
                >
                  <div className="mt-4 rounded-xl border border-white/10 bg-white/[0.02] px-3.5">
                    <Row
                      icon={<Lock className="h-4 w-4" aria-hidden="true" />}
                      title="Essential"
                      body="Keeps you signed in and saves your scans and settings in this browser."
                      control={<Switch on label="Essential storage, always on" disabled />}
                    />
                    <Row
                      icon={<Sparkles className="h-4 w-4" aria-hidden="true" />}
                      title="AI resume reading"
                      body="When you're signed in, a free AI service (Google Gemini by default) reads your resume, with your name, email, phone and links removed, to catch skills you describe in your own words. Every AI quote is checked against your resume. Off: scans use HireFlow's rules only and your resume stays in this browser."
                      control={<Switch on={aiReading} onChange={setAiReading} label="AI resume reading" />}
                    />
                    <Row
                      icon={<BarChart3 className="h-4 w-4" aria-hidden="true" />}
                      title="Usage statistics"
                      body="Anonymous page counts through Vercel Web Analytics. No cookies and nothing that identifies you."
                      control={<Switch on={analytics} onChange={setAnalytics} label="Usage statistics" />}
                    />
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {managing ? (
                <>
                  <button type="button" className={`${btn} border-white/25`} onClick={() => finish({ analytics: false, aiReading: false })}>
                    Essential only
                  </button>
                  <button type="button" className={`${btn} border-white/60 shadow-[0_0_0_1px_rgba(124,200,255,0.25)]`} onClick={() => finish({ analytics, aiReading })}>
                    Save choices
                  </button>
                </>
              ) : (
                <>
                  <button type="button" className={`${btn} border-white/25`} onClick={() => setManaging(true)}>
                    Manage choices
                  </button>
                  <button type="button" className={`${btn} border-white/60 shadow-[0_0_0_1px_rgba(124,200,255,0.25)]`} onClick={() => finish({ analytics: true, aiReading: true })}>
                    Accept all
                  </button>
                </>
              )}
            </div>
            {!managing && (
              <button type="button" onClick={() => finish({ analytics: false, aiReading: false })} className="mt-3 w-full text-center text-[12.5px] font-semibold text-silver hover:text-white underline-offset-4 hover:underline">
                Essential only
              </button>
            )}
            <p className="mt-3 text-center text-[11.5px] text-silver/80">
              Details in our <Link to="/privacy" className="text-sky hover:underline">privacy policy</Link>.
            </p>
          </div>
        </motion.section>
      )}
    </AnimatePresence>
  );
}
