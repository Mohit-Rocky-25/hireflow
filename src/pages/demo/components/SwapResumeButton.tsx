import React, { useRef, useState } from 'react';
import { RESUME_FILE_TYPES, readResumeFile } from '../engine/readResumeFile';

/** Upload another resume without leaving the page; the chosen company and role stay as they are. */
export function SwapResumeButton({
  onResume,
  label = 'Change resume',
  className = 'text-xs font-bold underline text-silver hover:text-white cursor-pointer disabled:opacity-50',
}: {
  onResume: (text: string, fileName: string) => void;
  label?: string;
  className?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const take = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    setError('');
    const res = await readResumeFile(file);
    setBusy(false);
    if (input.current) input.current.value = '';
    if (res.ok) onResume(res.text, res.fileName);
    else setError(res.message);
  };

  return (
    <span className="inline-flex flex-col items-start gap-1">
      <button type="button" disabled={busy} onClick={() => input.current?.click()} className={className}>
        {busy ? 'Reading…' : label}
      </button>
      <input
        ref={input}
        type="file"
        accept={RESUME_FILE_TYPES}
        className="hidden"
        aria-label={label}
        onChange={(e) => void take(e.target.files?.[0])}
      />
      {error && (
        <span role="alert" className="max-w-[280px] text-left text-xs text-danger">
          {error}
        </span>
      )}
    </span>
  );
}
