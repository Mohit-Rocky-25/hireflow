import type { SkillCard } from '../schema';

export const microfrontendsCard: SkillCard = {
  id: 'microfrontends',
  why: 'Large companies split one site between teams, so senior frontend posts ask for it.',
  proof: 'Which part your team owned and how it joined the rest.',
  learnFirst: ['react', 'webpack'],
  steps: [
    { learn: 'Why teams split, and what it costs', read: { title: 'Martin Fowler: Micro Frontends', url: 'https://martinfowler.com/articles/micro-frontends.html' } },
    { learn: 'Ways to join parts: routes, packages, module federation', read: { title: 'Martin Fowler: Micro Frontends', url: 'https://martinfowler.com/articles/micro-frontends.html' } },
    { learn: 'Shared styles and versions' },
  ],
  easy: {
    title: 'Two apps, one page',
    make: 'Join two small apps under one header and deploy them on their own.',
    done: 'Updating one does not need a build of the other.',
  },
  harder: {
    title: 'When one part fails',
    make: 'Keep the page useful when one part cannot load.',
    done: 'Stopping one app leaves the rest working with a clear message.',
  },
  certificate: { none: 'None is needed.' },
  openSource: {
    name: 'freeCodeCamp/freeCodeCamp',
    url: 'https://github.com/freeCodeCamp/freeCodeCamp',
    start: 'Read its contributing guide and pick an issue marked first timers only or help wanted.',
  },
  line: 'Split [part] of [site] into its own deploy, so [team] can ship alone',
  evidence: ['A diagram of the parts.', 'A recording of one part failing safely.'],
};
