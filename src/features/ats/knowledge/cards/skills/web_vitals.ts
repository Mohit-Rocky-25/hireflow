import type { SkillCard } from '../schema';

export const webVitalsCard: SkillCard = {
  id: 'web_vitals',
  why: 'Search ranking and product dashboards use these three numbers, so frontend posts name them.',
  proof: 'Which number was poor, what caused it and what it became.',
  learnFirst: ['web_performance'],
  steps: [
    { learn: 'Loading, response and layout shift', read: { title: 'web.dev: Web Vitals', url: 'https://web.dev/articles/vitals' } },
    { learn: 'Finding the cause', read: { title: 'web.dev: Learn Performance', url: 'https://web.dev/learn/performance' } },
    { learn: 'Measuring real visitors, not only your laptop', read: { title: 'web.dev: Web Vitals', url: 'https://web.dev/articles/vitals' } },
  ],
  easy: {
    title: 'Stop the jumping page',
    make: 'Find and fix every layout shift on a page with ads, images or late fonts.',
    done: 'The shift score is in the good range on a slow phone setting.',
  },
  harder: {
    title: 'Collect your own numbers',
    make: 'Record the three numbers from real visits and show them by page.',
    done: 'You can name the slowest page and its cause from the data.',
  },
  certificate: { none: 'None is needed.' },
  openSource: {
    name: 'GoogleChrome/web-vitals',
    url: 'https://github.com/GoogleChrome/web-vitals',
    start: 'A small library; read it, then improve its README or an example.',
  },
  line: 'Brought [metric] of [page] from [before] to [after] by [cause fixed], [only if measured]',
  evidence: ['Reports before and after.', 'A chart of real visits.'],
};
