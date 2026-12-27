// ============================================================
// "Report an error": writes an email to HireFlow that the person sends from their own email app.
// Shown only when there is an address to send it to (LEGAL.contactEmail).
// ============================================================

import React, { useEffect, useId, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Copy, Flag, Mail } from 'lucide-react';
import { DialogNav } from './DialogNav';
import { LEGAL } from '../../config/legal';
import { MAX_REPORT_CHARS, mailtoHref, reportEmail } from '../../lib/reportEmail';

type ReportKind = 'company' | 'result' | 'rules';

const CATEGORIES: Record<ReportKind, readonly string[]> = {
  company: ['Eligibility rules are wrong or old', 'Company details are wrong', 'A link is broken or goes to the wrong page', 'A role or its description is wrong or old', 'Something else'],
  result: ['It missed a skill I have', 'It asks for a skill the post does not', 'The score looks wrong', 'Something it says is not true', 'Something else'],
  rules: ['A tax or pay rule is wrong or old', 'A source link is broken', 'Something else'],
};

export interface ReportErrorModalProps {
  /** What the report is about, in words the person will recognise. */
  about: string;
  kind?: ReportKind;
  /** Extra lines for the email, e.g. the score. Never resume or job text. */
  facts?: string[];
  triggerButtonText?: string;
  triggerButtonClassName?: string;
  email?: string | null;
  defaultOpen?: boolean;
}

const LABEL = 'mb-1.5 block text-[14px] font-medium text-white';
const FIELD = 'w-full rounded-lg border border-charcoal bg-black px-3 py-2.5 text-[16px] text-white placeholder:text-silver focus:border-volt focus:outline-none md:text-[15px]';
const BUTTON = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border px-4 text-[14px] font-semibold transition-colors';

export function ReportErrorModal({
  about,
  kind = 'company',
  facts,
  triggerButtonText = 'Report an error',
  triggerButtonClassName = 'text-silver hover:text-white underline text-xs transition-colors cursor-pointer inline-flex items-center gap-1.5',
  email = LEGAL.contactEmail,
  defaultOpen = false,
}: ReportErrorModalProps) {
  const [open, setOpen] = useState(defaultOpen);
  // With no address, nobody would read the report, so the button is not offered.
  if (!email) return null;
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={triggerButtonClassName}>
        <Flag className="h-3 w-3 shrink-0 opacity-80" aria-hidden="true" />
        <span>{triggerButtonText}</span>
      </button>
      {open && createPortal(<ReportForm about={about} kind={kind} facts={facts} email={email} onClose={() => setOpen(false)} />, document.body)}
    </>
  );
}

export function ReportForm({ about, kind, facts, email, onClose }: { about: string; kind: ReportKind; facts?: string[]; email: string; onClose: () => void }) {
  const id = useId();
  const [category, setCategory] = useState(CATEGORIES[kind][0]);
  const [details, setDetails] = useState('');
  const [opened, setOpened] = useState(false);
  const [copied, setCopied] = useState<'yes' | 'failed' | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const page = typeof window === 'undefined' ? undefined : `${window.location.origin}${window.location.pathname}`;
  const mail = reportEmail({ about, category, details, facts, page });
  const ready = details.trim().length > 0;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`To: ${email}\nSubject: ${mail.subject}\n\n${mail.body}`);
      setCopied('yes');
    } catch {
      setCopied('failed');
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-end justify-center bg-black/80 md:items-center md:p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${id}-title`}
        onClick={(e) => e.stopPropagation()}
        className="max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-2xl border border-charcoal bg-near-black p-5 text-left md:rounded-2xl md:p-6"
      >
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <h2 id={`${id}-title`} className="text-[20px] font-semibold text-white">Report an error</h2>
            <p className="mt-1 text-[14px] text-silver">{about}</p>
          </div>
          <DialogNav onClose={onClose} showBack={false} />
        </div>

        <div className="space-y-4">
          <div>
            <label htmlFor={`${id}-what`} className={LABEL}>What is wrong?</label>
            <select id={`${id}-what`} value={category} onChange={(e) => setCategory(e.target.value)} className={FIELD}>
              {CATEGORIES[kind].map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor={`${id}-details`} className={LABEL}>Tell us more</label>
            <textarea
              id={`${id}-details`}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              maxLength={MAX_REPORT_CHARS}
              rows={4}
              placeholder={kind === 'result' ? 'Which skill or line, and what it should say' : 'What it should say, and a link to the official page if you have one'}
              className={`${FIELD} resize-none`}
            />
          </div>
          <p className="text-[14px] leading-relaxed text-silver">
            This opens your email app with the report written, addressed to {email}. You can read it before you send it.
            {kind === 'result' && ' Your resume and the job post are not added to it.'}
          </p>
          <div className="flex flex-col gap-3 md:flex-row md:justify-end">
            <button type="button" onClick={copy} disabled={!ready} className={`${BUTTON} border-charcoal bg-black text-white hover:border-silver disabled:opacity-50`}>
              {copied === 'yes' ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
              {copied === 'yes' ? 'Copied' : 'Copy the text'}
            </button>
            {ready ? (
              <a href={mailtoHref(email, mail)} onClick={() => setOpened(true)} className={`${BUTTON} border-white/60 bg-black !text-white hover:border-white hover:bg-hover-gray`}>
                <Mail className="h-4 w-4" aria-hidden="true" />
                Open the email
              </a>
            ) : (
              <button type="button" disabled className={`${BUTTON} border-charcoal bg-black text-silver opacity-60`}>
                <Mail className="h-4 w-4" aria-hidden="true" />
                Open the email
              </button>
            )}
          </div>
          <p role="status" className="text-[14px] text-silver empty:hidden">
            {copied === 'failed'
              ? `The text could not be copied. Please write to ${email}.`
              : opened
                ? `Press Send in your email app to finish. If no email app opened, copy the text and send it to ${email}.`
                : ''}
          </p>
        </div>
      </div>
    </div>
  );
}
