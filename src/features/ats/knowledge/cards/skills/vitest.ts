import type { SkillCard } from '../schema';

export const vitestCard: SkillCard = {
  id: 'vitest',
  why: 'Projects built with Vite mostly test with Vitest.',
  proof: 'Tests you wrote with it and what they protect.',
  learnFirst: ['javascript'],
  steps: [
    { learn: 'First tests and watch mode', read: { title: 'Vitest guide', url: 'https://vitest.dev/guide/' } },
    { learn: 'Fakes, timers and browser code', read: { title: 'Vitest guide', url: 'https://vitest.dev/guide/' } },
    { learn: 'Coverage and running on every push' },
  ],
  easy: {
    title: 'Test your date and money code',
    make: 'Cover the small functions other screens depend on.',
    done: 'Each function has a normal, an edge and a wrong input test.',
  },
  harder: {
    title: 'Move from Jest',
    make: 'Move an existing test suite to Vitest and compare speed.',
    done: 'All tests pass in both, and the README shows both run times.',
  },
  certificate: { none: 'None is needed.' },
  openSource: {
    name: 'vitest-dev/vitest',
    url: 'https://github.com/vitest-dev/vitest',
    start: 'Large project; begin with the documentation.',
    later: true,
  },
  line: 'Wrote [N] Vitest tests for [what], run on every push',
  evidence: ['The test files.', 'A run on GitHub.'],
};
