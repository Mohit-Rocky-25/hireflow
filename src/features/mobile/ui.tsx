// Phone building blocks shared by the app's screens. Looks live in mobile.css.
import React, { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion, useDragControls, useReducedMotion } from 'motion/react';
import { Check, ChevronRight, ClipboardPaste, FileText, Upload, X } from 'lucide-react';

type Icon = React.ComponentType<{ className?: string; strokeWidth?: number }>;

export function Row({ icon: IconEl, logo, title, sub, end, to, onClick, plain }: {
  icon?: Icon;
  logo?: React.ReactNode;
  title: React.ReactNode;
  sub?: React.ReactNode;
  end?: React.ReactNode;
  to?: string;
  onClick?: () => void;
  /** No icon column. */
  plain?: boolean;
}) {
  const cls = `hm-row${plain ? ' hm-row--plain' : ''}`;
  const inner = (
    <>
      {IconEl && <span className="hm-row__icon" aria-hidden="true"><IconEl strokeWidth={1.8} /></span>}
      {logo && <span className="hm-row__logo" aria-hidden="true">{logo}</span>}
      <span className="hm-row__text">
        <span className="hm-row__title">{title}</span>
        {sub && <span className="hm-row__sub">{sub}</span>}
      </span>
      {end !== undefined && <span className="hm-row__end">{end}</span>}
      <ChevronRight className="hm-row__chev" aria-hidden="true" />
    </>
  );
  return to ? <Link to={to} className={cls} onClick={onClick}>{inner}</Link> : <button type="button" className={cls} onClick={onClick}>{inner}</button>;
}

/** A sheet from the bottom edge: tap outside, drag down, Escape or Android Back closes it. */
export function BottomSheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode }) {
  const reduce = useReducedMotion();
  const drag = useDragControls();
  const id = useId();
  useEscape(open, onClose);
  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="hm-sheet" role="dialog" aria-modal="true" aria-labelledby={id}>
          <motion.div className="hm-sheet__scrim" onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }} />
          <motion.div
            className="hm-sheet__body"
            initial={reduce ? { opacity: 0 } : { y: '100%' }}
            animate={reduce ? { opacity: 1 } : { y: 0 }}
            exit={reduce ? { opacity: 0 } : { y: '100%' }}
            transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 420, damping: 42 }}
            drag={reduce ? false : 'y'}
            dragListener={false}
            dragControls={drag}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.7 }}
            onDragEnd={(_, info) => (info.offset.y > 90 || info.velocity.y > 500) && onClose()}
          >
            <div className="hm-sheet__grab" onPointerDown={(e) => drag.start(e)} />
            <div className="hm-sheet__scroll">
              <h2 id={id} className="hm-h2" style={{ marginBottom: 12 }}>{title}</h2>
              {children}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}

function useEscape(open: boolean, onClose: () => void) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
}

const words = (t: string) => t.trim().split(/\s+/).filter(Boolean).length;

/** Full-screen text box for pasting or editing a long document. */
export function TextEditor({ open, title, value, placeholder, onChange, onClose, readOnly }: {
  open: boolean;
  readOnly?: boolean;
  title: string;
  value: string;
  placeholder: string;
  onChange: (text: string) => void;
  onClose: () => void;
}) {
  const box = useRef<HTMLTextAreaElement>(null);
  const id = useId();
  useEscape(open, onClose);
  useEffect(() => {
    if (open && !readOnly) box.current?.focus({ preventScroll: true });
  }, [open, readOnly]);
  if (!open) return null;
  const canPaste = typeof navigator !== 'undefined' && !!navigator.clipboard?.readText;
  return createPortal(
    <div className="hm-editor" role="dialog" aria-modal="true" aria-labelledby={id}>
      <div className="hm-editor__bar">
        <button type="button" className="hm-iconbtn" aria-label="Close" onClick={onClose}><X strokeWidth={2} /></button>
        <h2 id={id}>{title}</h2>
        <button type="button" className="hm-btn" style={{ minHeight: 40, background: 'var(--hm-ink)', color: '#12120e' }} onClick={onClose}>
          <span style={{ color: '#12120e' }}>Done</span>
        </button>
      </div>
      <textarea ref={box} readOnly={readOnly} value={value} placeholder={placeholder} aria-label={title} onChange={(e) => onChange(e.target.value)} />
      <div className="hm-editor__foot">
        <span>{words(value)} words</span>
        <span>
          {value && !readOnly && <button type="button" className="hm-btn hm-btn--text" onClick={() => onChange('')}>Clear</button>}
          {canPaste && !readOnly && (
            <button
              type="button"
              className="hm-btn hm-btn--text"
              onClick={() => void navigator.clipboard.readText().then((t) => t.trim() && onChange(t)).catch(() => box.current?.focus())}
            >
              <ClipboardPaste aria-hidden="true" /> Paste
            </button>
          )}
        </span>
      </div>
    </div>,
    document.body
  );
}

/** One document (resume or job post): add it by file or by text, then change or remove it. */
export function DocumentSlot({ title, emptyHint, text, fileName, ready, minWords, placeholder, accept, onText, onFile, onClear, error, samples }: {
  title: string;
  emptyHint: string;
  text: string;
  fileName: string | null;
  ready: boolean;
  minWords: number;
  placeholder: string;
  accept: string;
  onText: (text: string) => void;
  onFile: (file: File) => void;
  onClear: () => void;
  error?: string | null;
  samples?: { label: string; use: () => void }[];
}) {
  const [editing, setEditing] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const count = words(text);
  const filled = count > 0;
  return (
    <section className="hm-slot">
      <div className="hm-slot__head">
        <span className="hm-slot__icon" data-ready={ready || undefined} aria-hidden="true">{ready ? <Check strokeWidth={2.2} /> : <FileText strokeWidth={1.8} />}</span>
        <div style={{ minWidth: 0, flex: 1 }}>
          <h2>{title}</h2>
          <p className="hm-slot__sub" role="status">
            {!filled ? emptyHint : ready ? `${fileName || 'Pasted text'} · ${count} words` : `${count} words so far. Add at least ${Math.max(1, minWords - count)} more.`}
          </p>
        </div>
        {filled && (
          <button type="button" className="hm-iconbtn" aria-label={`Remove ${title.toLowerCase()}`} onClick={onClear}><X strokeWidth={1.9} /></button>
        )}
      </div>
      {error && <p role="alert" className="hm-note" style={{ marginTop: 12, color: '#ff9b9b' }}>{error}</p>}
      <div className="hm-slot__acts">
        <button type="button" className="hm-btn" onClick={() => file.current?.click()}><Upload aria-hidden="true" strokeWidth={1.9} />{filled ? 'New file' : 'Upload'}</button>
        <button type="button" className="hm-btn" onClick={() => setEditing(true)}><ClipboardPaste aria-hidden="true" strokeWidth={1.9} />{filled ? 'Edit text' : 'Paste text'}</button>
      </div>
      {!filled && samples && samples.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', marginTop: 6, marginBottom: -8 }}>
          <span className="hm-note">Just looking? Try</span>
          {samples.map((s) => <button key={s.label} type="button" className="hm-btn hm-btn--text" style={{ padding: '0 8px' }} onClick={s.use}>{s.label}</button>)}
        </div>
      )}
      <input
        ref={file}
        type="file"
        accept={accept}
        aria-label={`Upload ${title.toLowerCase()}`}
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onFile(f);
          e.target.value = '';
        }}
      />
      <TextEditor open={editing} title={title} value={text} placeholder={placeholder} onChange={onText} onClose={() => setEditing(false)} />
    </section>
  );
}

/** Full-width action that stays above the bottom bar. */
export function CtaBar({ children }: { children: React.ReactNode }) {
  return <div className="hm-ctabar">{children}</div>;
}

/** Longer detail, drawn only once someone opens it. */
export function More({ title, children }: { title: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button type="button" className="hm-more" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        {title}
        <ChevronRight aria-hidden="true" />
      </button>
      {open && <div className="hm-pane" style={{ marginTop: 16 }}>{children}</div>}
    </div>
  );
}
