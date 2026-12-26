// The learning path's stages and wording, shared by the Learning tab and the downloaded report.
import type { AtsEngineResult } from '../engine/types';

type Path = AtsEngineResult['learningPath'];

export function learningStages(lp: Path): { title: string; desc: string; items: Path['items'] }[] {
  return [
    { title: 'Stage 1: Foundation', items: lp.byStage.foundation, desc: 'Prerequisite fundamentals that unlock subsequent competencies.' },
    { title: 'Stage 2: Core Role Skills', items: lp.byStage.core, desc: 'Primary mandatory competencies targeted by hiring managers.' },
    { title: 'Stage 3: Differentiators', items: lp.byStage.differentiators, desc: 'Advanced architecture & cloud capabilities that elevate ranking.' },
  ];
}

export const learningIntro = (v6: boolean): string =>
  v6
    ? 'Ordered by prerequisites, then by the job post: Required gaps first, then Preferred, then Duties.'
    : 'Topological progression ordered by prerequisite dependencies and recruiter scoring weight.';

export const LEARNING_TITLE = 'Prerequisite-Ordered Learning Path';
export const EXAMPLE_LINE_NOTE = 'Use this only after you have done the work. Fill every [bracket] with real details.';
export const importanceText = (required: string) => (required === 'must' ? 'Must-Have' : 'Differentiator');
export const learnStatusText = (status: string, inProgress?: boolean) => (inProgress ? 'Learning' : status === 'missing' ? 'Not found' : 'Weak Evidence');
