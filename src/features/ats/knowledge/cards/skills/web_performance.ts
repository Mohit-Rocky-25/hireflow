import type { SkillCard } from '../schema';

export const webPerformanceCard: SkillCard = {
  id: 'web_performance',
  why: 'Slow pages lose users on cheap phones and weak networks, so product teams ask for this.',
  proof: 'A page you made faster, with the numbers before and after.',
  learnFirst: ['html', 'javascript'],
  steps: [
    { learn: 'How a page loads', read: { title: 'web.dev: Learn Performance', url: 'https://web.dev/learn/performance' } },
    { learn: 'Images, fonts and script size', read: { title: 'web.dev: Learn Performance', url: 'https://web.dev/learn/performance' } },
    { learn: 'Measuring with Lighthouse and the network tab', read: { title: 'web.dev: Web Vitals', url: 'https://web.dev/articles/vitals' } },
    { learn: 'Keeping it fast on every push' },
  ],
  easy: {
    title: 'Halve one page',
    make: 'Take a slow page of yours, measure it on a slow phone setting, and fix the biggest causes one by one.',
    done: 'The README shows each change with its own before and after number.',
  },
  harder: {
    title: 'A size limit that holds',
    make: 'Fail the build when the page grows past a limit you choose.',
    done: 'A pull request that adds a heavy library is stopped.',
  },
  certificate: { none: 'None is needed.' },
  openSource: {
    name: 'GoogleChrome/lighthouse',
    url: 'https://github.com/GoogleChrome/lighthouse',
    start: 'Large project; begin with its documentation.',
    later: true,
  },
  line: 'Cut the load of [page] from [before] to [after] by [what you changed], [only if measured]',
  evidence: ['Reports before and after.', 'The list of changes in order of effect.'],
};
