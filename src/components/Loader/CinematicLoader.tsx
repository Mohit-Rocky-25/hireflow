// ============================================================
// HireFlow opening screen (shown once per browser session).
// The mark builds itself (stems rise, the crossbar flows from volt to sky), the name follows,
// and the line underneath fills only when the app reports it is ready. It never shows a made-up
// percentage. It leaves after at least MIN_MS and at most MAX_MS, and can be skipped.
// ============================================================
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { BRAND } from '../brand/HireFlowLogo';
import './CinematicLoader.css';

const MIN_MS = 950;
const MAX_MS = 2000;
const LEAVE_MS = 280;

export interface CinematicLoaderProps {
  onFinish: () => void;
  isAppReady?: boolean;
}

export const CinematicLoader: React.FC<CinematicLoaderProps> = ({ onFinish, isAppReady = true }) => {
  const [leaving, setLeaving] = useState(false);
  const [minDone, setMinDone] = useState(false);
  const done = useRef(false);

  const finish = useCallback(() => {
    if (done.current) return;
    done.current = true;
    try {
      window.sessionStorage.setItem('hf_seen_cinematic', 'true');
    } catch {
      /* private mode: show again next time, harmless */
    }
    setLeaving(true);
    // Lets the landing hero start its entrance while this screen fades out.
    window.dispatchEvent(new Event('hf:intro-done'));
    window.setTimeout(onFinish, LEAVE_MS);
  }, [onFinish]);

  useEffect(() => {
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const min = window.setTimeout(() => setMinDone(true), reduce ? 300 : MIN_MS);
    const max = window.setTimeout(finish, MAX_MS);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') finish();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(min);
      window.clearTimeout(max);
      window.removeEventListener('keydown', onKey);
    };
  }, [finish]);

  useEffect(() => {
    if (minDone && isAppReady) {
      const t = window.setTimeout(finish, 120);
      return () => window.clearTimeout(t);
    }
  }, [minDone, isAppReady, finish]);

  return (
    <div
      className={`hf-loader ${isAppReady && minDone ? 'is-ready' : ''} ${leaving ? 'is-leaving' : ''}`}
      role="status"
      aria-live="polite"
      aria-label="Opening HireFlow"
    >
      <div className="hf-loader__glow" aria-hidden="true" />
      <svg className="hf-loader__mark" viewBox="0 0 64 64" aria-hidden="true">
        <defs>
          <linearGradient id="hf-loader-bar" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor={BRAND.volt} />
            <stop offset="1" stopColor={BRAND.sky} />
          </linearGradient>
        </defs>
        <rect className="hf-loader__tile" width="64" height="64" rx="16" fill={BRAND.ink} stroke="#ffffff" strokeOpacity="0.1" strokeWidth="1" />
        <rect className="hf-loader__stem" x="15" y="14" width="10" height="36" rx="5" fill={BRAND.volt} />
        <rect className="hf-loader__stem hf-loader__stem--right" x="39" y="14" width="10" height="36" rx="5" fill={BRAND.sky} />
        <path className="hf-loader__bar" d="M21 37.5 L43 28.5" stroke="url(#hf-loader-bar)" strokeWidth="8" strokeLinecap="round" fill="none" />
      </svg>
      <div className="hf-loader__word">
        Hire<span>Flow</span>
      </div>
      <p className="hf-loader__tag">Free career tools for candidates</p>
      <div className="hf-loader__track" aria-hidden="true">
        <div className="hf-loader__fill" />
      </div>
      <button type="button" className="hf-loader__skip" onClick={finish}>
        Skip
      </button>
    </div>
  );
};
