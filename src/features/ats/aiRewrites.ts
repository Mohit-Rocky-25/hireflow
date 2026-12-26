// The AI rewrites of a scan's weak lines: what is asked for, how the answer joins the report, and the words on screen.
import type { WeakBulletRewrite } from './engine/types';
import type { RoasterReportV6 } from './v6/types';

export type AiLine = NonNullable<WeakBulletRewrite['ai']> & { leave?: boolean };
/** Keyed by the line as the resume has it. */
export type AiLines = Record<string, AiLine>;

export interface RewriteState {
  status: 'idle' | 'loading' | 'ready' | 'failed';
  message?: string;
}

export const REWRITES_NOTE = 'Weakest first. AI wrote a clearer way to say each line for this job, and a second one where it helps, using only what your resume says. Use a line only if it is true for you, or change it.';
export const REWRITES_LOADING = 'AI is writing these lines for this job. Your score is ready and will not change.';
export const REWRITES_IDLE = 'AI can write each line more clearly for this job, using only what your resume says.';
export const GET_REWRITES = 'Get rewrites';
export const NO_VERSION = 'This line says too little to reword without adding something you did not write.';
export const TIP_LABEL = 'To make it stronger:';

/** The lines still waiting for an AI version, worst first. */
export const waitingLines = (report: Pick<RoasterReportV6, 'learning'>): WeakBulletRewrite[] =>
  [...(report.learning.rewrites ?? [])].filter((r) => !r.ai).sort((a, b) => a.score - b.score);

const TAG_RANK = { required: 0, preferred: 1, duties: 2 } as const;
/** What the post asks for, Required first. */
export const asksOf = (report: Pick<RoasterReportV6, 'requirements'>): string[] =>
  [...new Set([...report.requirements].filter((r) => !r.notScored).sort((a, b) => TAG_RANK[a.tag] - TAG_RANK[b.tag]).map((r) => r.label))];

/** The same report with the AI's versions on its lines. A line the AI says is not work is no longer listed. */
export function withAiLines<T extends { v6?: RoasterReportV6 | null }>(result: T, lines: AiLines): T {
  if (!result.v6 || Object.keys(lines).length === 0) return result;
  const rewrites = result.v6.learning.rewrites.flatMap((rw) => {
    const got = lines[rw.originalBullet];
    if (!got) return [rw];
    // A line with no version and no question has nothing to show.
    return got.leave || (got.versions.length === 0 && !got.tip) ? [] : [{ ...rw, ai: { versions: got.versions, tip: got.tip } }];
  });
  return { ...result, v6: { ...result.v6, learning: { ...result.v6.learning, rewrites } } };
}
