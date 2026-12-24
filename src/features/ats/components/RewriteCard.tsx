// ============================================================
// One line to improve: the person's own words, one question from their field, and their answer joined to it.
// AI runs only when they press "Improve with AI", and may only rearrange what they wrote.
// ============================================================

import React from 'react';
import type { WeakBulletRewrite } from '../engine/types';
import { withAnswer } from '../v6/joinAnswer';
import { MAX_ANSWER_CHARS } from '@/lib/ai/improveLineContract';
import { V6_STYLES } from './v6/styles';

const s = V6_STYLES.classic;

export function CopyLine({ text }: { text: string }) {
  const [done, setDone] = React.useState(false);
  return (
    <button
      type="button"
      className={s.chip}
      onClick={() => {
        void navigator.clipboard?.writeText(text).then(
          () => {
            setDone(true);
            setTimeout(() => setDone(false), 1500);
          },
          () => undefined
        );
      }}
    >
      {done ? 'Copied' : 'Copy'}
    </button>
  );
}

export const RewriteCard: React.FC<{ rewrite: WeakBulletRewrite; role?: string | null }> = ({ rewrite: rw, role }) => {
  const [answer, setAnswer] = React.useState('');
  const [versions, setVersions] = React.useState<string[]>([]);
  const [note, setNote] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const id = React.useId();
  const base = rw.structuredRewrite || rw.templateRewrite;
  const changed = base !== rw.originalBullet;
  const joined = withAnswer(base, rw.questionLead ?? '', answer);
  const issues = (rw.issues?.length ? rw.issues : [rw.weakness]).filter(Boolean).slice(0, 2);

  const improve = async () => {
    setBusy(true);
    setNote('');
    setVersions([]);
    const { improveLine } = await import('@/lib/ai/improveLineClient');
    const out = await improveLine({ line: rw.originalBullet, answer, role: role ?? undefined });
    if (out.ok) setVersions(out.versions);
    else setNote(out.message);
    setBusy(false);
  };

  return (
    <div className={`${s.inset} space-y-3`} data-testid="v6-change-rewrite">
      <div>
        <span className={s.eyebrow}>Your line</span>
        <p className={s.quote}>&ldquo;{rw.originalBullet}&rdquo;</p>
        <ul className={`${s.muted} list-disc pl-5 mt-1 space-y-0.5`}>
          {issues.map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ul>
      </div>
      {rw.question && (
        <div className="space-y-1.5">
          <label htmlFor={id} className={s.heading}>{rw.question}</label>
          <input
            id={id}
            type="text"
            value={answer}
            maxLength={MAX_ANSWER_CHARS}
            placeholder={`For example: ${rw.questionHint ?? ''}`}
            onChange={(e) => {
              setAnswer(e.target.value);
              setVersions([]);
              setNote('');
            }}
            className="w-full rounded border border-charcoal bg-near-black px-3 py-2 text-sm text-white placeholder:text-silver/70 focus:border-volt focus:outline-none"
          />
        </div>
      )}
      {(answer.trim() || changed) && (
        <div className="space-y-1.5" data-testid="v6-rewrite-result">
          <div className="flex items-center justify-between gap-2">
            <span className={s.eyebrow}>New line, your words only</span>
            <CopyLine text={joined} />
          </div>
          <p className={s.heading}>{joined}</p>
        </div>
      )}
      {answer.trim().length > 2 && (
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" className={s.quiet} disabled={busy} onClick={() => void improve()}>
            {busy ? 'Improving...' : 'Improve with AI'}
          </button>
          <span className={s.muted}>Sends only this line, your answer and the job title, without your name or contact details.</span>
        </div>
      )}
      {versions.map((v) => (
        <div key={v} className="flex items-start justify-between gap-2">
          <p className={s.body}>{v}</p>
          <CopyLine text={v} />
        </div>
      ))}
      {note && <p className={s.muted} role="status">{note}</p>}
      {rw.keywordSwaps && rw.keywordSwaps.length > 0 && (
        <p className={s.muted}>The post says {rw.keywordSwaps.map((k) => `${k.to} (you wrote ${k.from})`).join(', ')}.</p>
      )}
    </div>
  );
};
