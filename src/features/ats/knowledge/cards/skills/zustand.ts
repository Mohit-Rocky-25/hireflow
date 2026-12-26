import type { SkillCard } from '../schema';

export const zustandCard: SkillCard = {
  id: 'zustand',
  why: 'Newer React projects pick Zustand when Redux feels too heavy.',
  proof: 'The store you made and which screens share it.',
  learnFirst: ['react'],
  steps: [
    { learn: 'A store and selectors', read: { title: 'Zustand README', url: 'https://github.com/pmndrs/zustand' } },
    { learn: 'Saving to the browser', read: { title: 'Zustand README', url: 'https://github.com/pmndrs/zustand' } },
    { learn: 'Testing a store without a screen' },
  ],
  easy: {
    title: 'Quiz with a shared timer',
    make: 'Questions, score and timer in one store, read by separate parts of the page.',
    done: 'Only the timer renders again on each tick, shown with the React profiler.',
  },
  harder: {
    title: 'Offline drafts',
    make: 'A notes store saved in the browser, with a version so old saved data still opens.',
    done: 'Data saved by the old version opens in the new one.',
  },
  certificate: { none: 'None is needed.' },
  openSource: {
    name: 'pmndrs/zustand',
    url: 'https://github.com/pmndrs/zustand',
    start: 'A small codebase; read it, then improve an example or the docs.',
  },
  line: 'Built the shared state of [app] with Zustand for [N] screens',
  evidence: ['The store with tests.', 'A profiler picture of what renders.'],
};
