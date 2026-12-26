// ============================================================
// One line to improve. After an AI scan: two ways to say it for this job, made only of what the resume says.
// Reports without AI rewrites keep the older card: the person's own words, one question, and their answer joined to it.
// ============================================================

import React from 'react';
import type { WeakBulletRewrite } from '../engine/types';
import { fillDraft, withAnswer } from '../v6/joinAnswer';
import { MAX_ANSWER_CHARS } from '@/lib/ai/improveLineContract';
import { NO_VERSION, TIP_LABEL } from '../aiRewrites';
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

const inputClass =
  'w-full rounded border border-charcoal bg-near-black px-3 py-2 text-sm text-white placeholder:text-silver/70 focus:border-volt focus:outline-none';

export const RewriteCard: React.FC<{ rewrite: WeakBulletRewrite; role?: string | null; waiting?: 'loading' | 'stopped' }> = ({ rewrite: rw, role, waiting }) =>
  rw.ai || waiting ? <AiRewriteCard rewrite={rw} role={role} loading={waiting === 'loading'} /> : rw.draft && rw.draft.slots.length > 0 ? <DraftCard rewrite={rw} role={role} /> : <OneQuestionCard rewrite={rw} role={role} />;

function useImprove(line: string, role?: string | null) {
  const [versions, setVersions] = React.useState<string[]>([]);
  const [note, setNote] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const reset = () => {
    setVersions([]);
    setNote('');
  };
  const improve = async (answer: string) => {
    setBusy(true);
    reset();
    const { improveLine } = await import('@/lib/ai/improveLineClient');
    const out = await improveLine({ line, answer, role: role ?? undefined });
    if (out.ok) setVersions(out.versions);
    else setNote(out.message);
    setBusy(false);
  };
  return { versions, note, busy, reset, improve };
}

function Issues({ rw }: { rw: WeakBulletRewrite }) {
  const issues = (rw.issues?.length ? rw.issues : [rw.weakness]).filter(Boolean).slice(0, 2);
  return (
    <div>
      <span className={s.eyebrow}>Your line</span>
      <p className={s.quote}>&ldquo;{rw.originalBullet}&rdquo;</p>
      <ul className={`${s.muted} list-disc pl-5 mt-1 space-y-0.5`}>
        {issues.map((x) => (
          <li key={x}>{x}</li>
        ))}
      </ul>
    </div>
  );
}

function Improved({ ai, answer }: { ai: ReturnType<typeof useImprove>; answer: string }) {
  return (
    <>
      {answer.trim().length > 2 && (
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" className={s.quiet} disabled={ai.busy} onClick={() => void ai.improve(answer)}>
            {ai.busy ? 'Improving...' : 'Improve with AI'}
          </button>
          <span className={s.muted}>Sends only this line, your answers and the job title, without your name or contact details.</span>
        </div>
      )}
      {ai.versions.map((v) => (
        <div key={v} className="flex items-start justify-between gap-2">
          <p className={s.body}>{v}</p>
          <CopyLine text={v} />
        </div>
      ))}
      {ai.note && <p className={s.muted} role="status">{ai.note}</p>}
    </>
  );
}

/** Two ways to say the line, each with what to confirm first, and one question about what only the person knows. */
function AiRewriteCard({ rewrite: rw, role, loading }: { rewrite: WeakBulletRewrite; role?: string | null; loading: boolean }) {
  const [answer, setAnswer] = React.useState('');
  const ai = useImprove(rw.originalBullet, role);
  const id = React.useId();
  const got = rw.ai;
  return (
    <div className={`${s.inset} space-y-3`} data-testid="v6-change-rewrite">
      <div>
        <span className={s.eyebrow}>Your line</span>
        <p className={s.quote}>&ldquo;{rw.originalBullet}&rdquo;</p>
      </div>
      {!got && loading && (
        <div className="space-y-2 motion-safe:animate-pulse" aria-hidden="true" data-testid="v6-rewrite-loading">
          <div className="h-3 w-11/12 rounded bg-charcoal" />
          <div className="h-3 w-2/3 rounded bg-charcoal" />
        </div>
      )}
      {got?.versions.map((v, i) => (
        <div key={v.text} className="space-y-1" data-testid="v6-rewrite-version">
          <div className="flex items-center justify-between gap-2">
            <span className={s.eyebrow}>{got.versions.length > 1 ? `Way ${i + 1}` : 'New line'}</span>
            <CopyLine text={v.text} />
          </div>
          <p className={s.heading}>{v.text}</p>
          {v.checks.map((c) => (
            <p key={c} className={s.muted}>{c}</p>
          ))}
        </div>
      ))}
      {got && got.versions.length === 0 && <p className={s.muted}>{NO_VERSION}</p>}
      {got?.tip && (
        <div className="space-y-1.5">
          <label htmlFor={id} className={`${s.body} block`}>
            {TIP_LABEL} {got.tip}
          </label>
          <input
            id={id}
            type="text"
            value={answer}
            maxLength={MAX_ANSWER_CHARS}
            placeholder="Your answer, only if it is true"
            onChange={(e) => {
              setAnswer(e.target.value);
              ai.reset();
            }}
            className={inputClass}
          />
          <Improved ai={ai} answer={answer} />
        </div>
      )}
    </div>
  );
}

/** The person's line with a blank for each missing part. Each box fills its blank; an empty blank drops out. */
function DraftCard({ rewrite: rw, role }: { rewrite: WeakBulletRewrite; role?: string | null }) {
  const draft = rw.draft!;
  const [answers, setAnswers] = React.useState<string[]>(() => draft.slots.map(() => ''));
  const ai = useImprove(rw.originalBullet, role);
  const id = React.useId();
  const any = answers.some((a) => a.trim());
  const shown = fillDraft(draft, answers, 'show');
  const finished = fillDraft(draft, answers, 'drop');
  return (
    <div className={`${s.inset} space-y-3`} data-testid="v6-change-rewrite">
      <Issues rw={rw} />
      <div className="space-y-1" data-testid="v6-rewrite-draft">
        <span className={s.eyebrow}>{any ? 'Your new line so far' : 'The shape it can take'}</span>
        <p className={s.heading}>{shown}</p>
      </div>
      {draft.slots.map((slot, i) => (
        <div key={`${slot.part}-${i}`} className="space-y-1.5">
          <label htmlFor={`${id}-${i}`} className={s.heading}>{slot.ask}</label>
          <input
            id={`${id}-${i}`}
            type="text"
            value={answers[i]}
            maxLength={MAX_ANSWER_CHARS}
            placeholder={`For example: ${slot.hint}`}
            onChange={(e) => {
              const next = [...answers];
              next[i] = e.target.value;
              setAnswers(next);
              ai.reset();
            }}
            className={inputClass}
          />
        </div>
      ))}
      <p className={s.muted}>Leave a box empty if you did not do that part: its blank drops out. Nothing is filled in for you.</p>
      {any && (
        <div className="space-y-1.5" data-testid="v6-rewrite-result">
          <div className="flex items-center justify-between gap-2">
            <span className={s.eyebrow}>New line, your words only</span>
            <CopyLine text={finished} />
          </div>
          <p className={s.heading}>{finished}</p>
        </div>
      )}
      <Improved ai={ai} answer={answers.filter((a) => a.trim()).join('; ')} />
      {rw.keywordSwaps && rw.keywordSwaps.length > 0 && (
        <p className={s.muted}>The post says {rw.keywordSwaps.map((k) => `${k.to} (you wrote ${k.from})`).join(', ')}.</p>
      )}
    </div>
  );
}

/** Scans saved before drafts: one question, and the answer joined to the line. */
function OneQuestionCard({ rewrite: rw, role }: { rewrite: WeakBulletRewrite; role?: string | null }) {
  const [answer, setAnswer] = React.useState('');
  const ai = useImprove(rw.originalBullet, role);
  const id = React.useId();
  const base = rw.structuredRewrite || rw.templateRewrite;
  const changed = base !== rw.originalBullet;
  const joined = withAnswer(base, rw.questionLead ?? '', answer);
  return (
    <div className={`${s.inset} space-y-3`} data-testid="v6-change-rewrite">
      <Issues rw={rw} />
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
              ai.reset();
            }}
            className={inputClass}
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
      <Improved ai={ai} answer={answer} />
      {rw.keywordSwaps && rw.keywordSwaps.length > 0 && (
        <p className={s.muted}>The post says {rw.keywordSwaps.map((k) => `${k.to} (you wrote ${k.from})`).join(', ')}.</p>
      )}
    </div>
  );
}
