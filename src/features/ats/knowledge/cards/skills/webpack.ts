import type { SkillCard } from '../schema';

export const webpackCard: SkillCard = {
  id: 'webpack',
  why: 'Large and older frontends still build with webpack, so product companies ask for it.',
  proof: 'A build you set up, fixed or made smaller.',
  learnFirst: ['javascript'],
  steps: [
    { learn: 'Entry, output and loaders', read: { title: 'webpack: Getting started', url: 'https://webpack.js.org/guides/getting-started/' } },
    { learn: 'Splitting code', read: { title: 'webpack: Getting started', url: 'https://webpack.js.org/guides/getting-started/' } },
    { learn: 'Finding what makes the bundle big' },
  ],
  easy: {
    title: 'Build without a kit',
    make: 'Set up webpack for a small React project by hand.',
    done: 'You can explain every line of the config.',
  },
  harder: {
    title: 'Smaller bundle',
    make: 'Find the heaviest parts of a bundle and split or remove them.',
    done: 'The report shows sizes before and after, and nothing broke.',
  },
  certificate: { none: 'None is needed.' },
  openSource: {
    name: 'webpack/webpack.js.org',
    url: 'https://github.com/webpack/webpack.js.org',
    start: 'The documentation site takes small fixes.',
  },
  line: 'Cut the webpack bundle of [app] from [before] to [after] by [change], [only if measured]',
  evidence: ['The config file.', 'Bundle reports before and after.'],
};
