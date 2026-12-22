import React from 'react';

/** Scores the loaded resume against this role and opens the report on this page. */
export function EvaluateHereButton({ onEvaluate, analyzing, disabled = false }: { onEvaluate: () => void; analyzing: boolean; disabled?: boolean }) {
  return (
    <button
      type="button"
      data-evaluate
      disabled={analyzing || disabled}
      onClick={(e) => {
        e.stopPropagation();
        onEvaluate();
      }}
      className="px-3.5 py-1.5 rounded bg-black !text-white border border-white/25 hover:border-white/50 hover:bg-hover-gray text-xs font-bold transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
    >
      {analyzing ? 'Evaluating…' : 'Evaluate my resume'}
    </button>
  );
}
