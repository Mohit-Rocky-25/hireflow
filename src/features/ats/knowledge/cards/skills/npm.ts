import type { SkillCard } from '../schema';

export const npmCard: SkillCard = {
  id: 'npm',
  why: 'Every JavaScript project depends on npm, and teams want people who keep it healthy.',
  proof: 'A package you published or a set of dependencies you cleaned up.',
  learnFirst: ['javascript'],
  steps: [
    { learn: 'package.json, versions and the lock file', read: { title: 'npm documentation', url: 'https://docs.npmjs.com/about-npm' } },
    { learn: 'Scripts and workspaces' },
    { learn: 'Checking for unsafe packages' },
  ],
  easy: {
    title: 'Publish a tiny package',
    make: 'One useful function with types, tests and a README.',
    done: 'A fresh project can install and use it.',
  },
  harder: {
    title: 'Dependency clean-up',
    make: 'Remove unused packages from a project and fix known unsafe ones.',
    done: 'The README lists what went and the size saved.',
  },
  certificate: { none: 'None is needed.' },
  openSource: {
    name: 'freeCodeCamp/freeCodeCamp',
    url: 'https://github.com/freeCodeCamp/freeCodeCamp',
    start: 'Read its contributing guide and pick an issue marked first timers only or help wanted.',
  },
  line: 'Published [package] on npm that [does what], used by [who]',
  evidence: ['The package page.', 'Its tests on GitHub.'],
};
