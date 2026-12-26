import type { SkillCard } from '../schema';

export const jestCard: SkillCard = {
  id: 'jest',
  why: 'JavaScript teams expect tests, and Jest is the name most posts use.',
  proof: 'Tests you wrote and a bug they caught.',
  learnFirst: ['javascript'],
  steps: [
    { learn: 'Tests, matchers and setup', read: { title: 'Jest: Getting started', url: 'https://jestjs.io/docs/getting-started' } },
    { learn: 'Async code and timers', read: { title: 'Jest: Getting started', url: 'https://jestjs.io/docs/getting-started' } },
    { learn: 'Replacing network calls' },
    { learn: 'What coverage does not tell you' },
  ],
  easy: {
    title: 'Test the money part',
    make: 'Take a bill or marks calculator of yours and test normal, edge and wrong input.',
    done: 'Breaking any rule on purpose makes a test fail.',
  },
  harder: {
    title: 'Tests on every push',
    make: 'Run tests on GitHub for each push and stop a merge when they fail.',
    done: 'A pull request with a bug is blocked, shown with a screenshot.',
  },
  certificate: { none: 'None is needed.' },
  openSource: {
    name: 'jestjs/jest',
    url: 'https://github.com/jestjs/jest',
    start: 'Large project; begin with the documentation.',
    later: true,
  },
  line: 'Wrote [N] Jest tests for [what], which caught [bug]',
  evidence: ['The test files.', 'A run on GitHub.'],
};
