// Spruce: bullet rewrites and learning plan for the Resume Roaster "Actionability Plan" tab.
// Uses Spruce theme tokens only (works in Spruce Light and Dark).
import React, { useState } from 'react';
import type { LearningPathResult } from '@/features/ats/engine/types';
import { sanitizeAndGuardRewrite } from '@/lib/ats/noNewFactsGuard';

export function SpruceRewrites({ lp, resumeText = '' }: { lp: LearningPathResult; resumeText?: string }) {
  const [copied, setCopied] = useState<string | null>(null);
  const copy = (t: string, k: string) => {
    try {
      void navigator.clipboard?.writeText(t);
    } catch {
      /* clipboard unavailable */
    }
    setCopied(k);
    setTimeout(() => setCopied(null), 1500);
  };
  if (!lp.rewrites.length) return null;
  return (
    <div className="space-y-3">
      <h3 className="sp-h3 text-sp-ink">Bullet rewrites</h3>
      <p className="sp-body-sm text-sp-muted">
        Your own facts, restructured as action, what, how and result. Nothing is added that you did not write: fill every [bracket] truthfully or delete it.
      </p>
      {lp.rewrites.map((rw, i) => {
        const after = sanitizeAndGuardRewrite(rw.structuredRewrite || rw.templateRewrite, rw.originalBullet, resumeText).guardedRewrite;
        const issues = rw.issues?.length ? rw.issues : [rw.weakness];
        return (
          <div key={i} className="p-4 rounded-sp-xs bg-sp-canvas-soft border border-sp-hairline space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="sp-ui-label text-sp-muted">Bullet {i + 1} · quality {rw.score}/100</span>
              <button type="button" className="sp-ui-label text-sp-primary-text hover:underline" onClick={() => copy(after, `r${i}`)}>
                {copied === `r${i}` ? 'Copied' : 'Copy rewrite'}
              </button>
            </div>
            <p className="sp-body-sm text-sp-muted"><span className="text-sp-ink font-semibold">Before: </span>{rw.originalBullet}</p>
            <p className="sp-body-sm text-sp-ink font-semibold">After: {after}</p>
            {rw.rewriteIfTrue && (
              <p className="sp-body-sm text-sp-body"><span className="font-semibold">Stronger, only if you did this yourself: </span>{rw.rewriteIfTrue}</p>
            )}
            <ul className="list-disc pl-5 sp-body-sm text-sp-muted space-y-0.5">
              {issues.map((s, j) => <li key={j}>{s}</li>)}
            </ul>
            {rw.keywordSwaps && rw.keywordSwaps.length > 0 && (
              <p className="sp-body-sm text-sp-primary-text">Use the job's wording: {rw.keywordSwaps.map((k) => `${k.from} → ${k.to}`).join(', ')}</p>
            )}
          </div>
        );
      })}
    </div>
  );
}

export function SpruceLearningPlan({ lp }: { lp: LearningPathResult }) {
  const [open, setOpen] = useState<string | null>(lp.items[0]?.skillId ?? null);
  if (!lp.items.length) return null;
  return (
    <div className="space-y-3">
      <h3 className="sp-h3 text-sp-ink">Learning plan ({lp.items.length} skills)</h3>
      <p className="sp-body-sm text-sp-muted">
        Prerequisites first. {lp.mustHaveCount} must-have, {lp.niceToHaveCount} preferred. Add a skill to your resume only after the proof work is done.
      </p>
      {lp.items.map((it) => {
        const isOpen = open === it.skillId;
        return (
          <div key={it.skillId} className="rounded-sp-xs bg-sp-canvas-soft border border-sp-hairline">
            <button type="button" className="w-full text-left p-4 flex items-center justify-between gap-3" onClick={() => setOpen(isOpen ? null : it.skillId)}>
              <span className="sp-ui-label text-sp-ink">{it.stageOrder}. {it.canonical}</span>
              <span className="sp-body-sm text-sp-muted">
                {it.required === 'must' ? 'Must-have' : 'Preferred'} · {it.status === 'missing' ? 'Not found' : 'Weak evidence'}{it.effort ? ` · Effort: ${it.effort}` : ''}
              </span>
            </button>
            {isOpen && (
              <div className="px-4 pb-4 space-y-2 sp-body-sm text-sp-body">
                <p>{it.whyItMatters}</p>
                <p className="text-sp-muted">{it.orderRationale}</p>
                {it.topics && it.topics.length > 0 && (
                  <div>
                    <p className="font-semibold text-sp-ink">Learn, in order</p>
                    <ol className="list-decimal pl-5 space-y-0.5">{it.topics.map((t, j) => <li key={j}>{t}</li>)}</ol>
                  </div>
                )}
                {it.steps.filter((s) => s.stepNumber < 3).map((s) => (
                  <p key={s.stepNumber}><span className="font-semibold text-sp-ink">{s.title}: </span>{s.action}</p>
                ))}
                <p><span className="font-semibold text-sp-ink">Resume line once true: </span><span className="italic">{it.exampleBullet}</span></p>
                <p className="text-sp-muted"><span className="font-semibold">Done when you can show: </span>{it.evidenceOfDone.join(' ')}</p>
                {it.resources && it.resources.length > 0 && (
                  <p>
                    <span className="font-semibold text-sp-ink">Free resources: </span>
                    {it.resources.map((r, j) => (
                      <a key={j} href={r.url} target="_blank" rel="noopener noreferrer" className="text-sp-primary-text hover:underline mr-3">{r.title}</a>
                    ))}
                  </p>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
