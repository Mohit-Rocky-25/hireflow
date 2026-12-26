// AI rewrites for a report that is shown outside the Resume Checker (TalentLens). Same request, same checks, same words
// on screen; the score never changes.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { SignInReason } from '@/config/guestAccess';
import { requireSignIn } from '../../auth/signInGate';
import { asksOf, waitingLines, withAiLines, type AiLines, type RewriteState } from '../aiRewrites';
import type { Rewriting } from '../components/v6/V6Report';
import type { RoasterReportV6 } from '../v6/types';

interface Input {
  report: RoasterReportV6 | null | undefined;
  resumeText: string;
  role: string;
  /** Changes when another resume or role is on screen: its lines start again. */
  scan: string;
  signInFor: SignInReason;
}

export function useRewrites({ report, resumeText, role, scan, signInFor }: Input): { report: RoasterReportV6 | null; rewriting: Rewriting; ask: () => void } {
  const [state, setState] = useState<RewriteState>({ status: 'idle' });
  const [lines, setLines] = useState<AiLines>({});
  const current = useRef(scan);
  useEffect(() => {
    current.current = scan;
    setState({ status: 'idle' });
    setLines({});
  }, [scan]);
  const shown = useMemo(() => (report ? withAiLines({ v6: report }, lines).v6 ?? null : null), [report, lines]);

  const ask = async () => {
    if (!report || state.status === 'loading' || !requireSignIn(signInFor)) return;
    const waiting = waitingLines(shown ?? report);
    if (waiting.length === 0) return setState({ status: 'ready' });
    const asked = current.current;
    setState({ status: 'loading' });
    const { requestRewrites } = await import('@/lib/ai/rewriteClient');
    const out = await requestRewrites({ role, asks: asksOf(report), lines: waiting, resumeText });
    if (current.current !== asked) return;
    if (!out.ok) return setState({ status: 'failed', message: out.message });
    setLines((had) => ({ ...had, ...out.lines }));
    setState({ status: 'ready' });
  };
  return { report: shown, rewriting: { ...state, onGet: () => void ask() }, ask: () => void ask() };
}
