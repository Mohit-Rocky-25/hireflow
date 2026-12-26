import type { SkillCard } from '../schema';

export const unitTestingCard: SkillCard = {
  id: 'unit_testing',
  why: 'Tests are how a team trusts your change, and few freshers show any.',
  proof: 'Tests you wrote, what they cover, and a bug they caught.',
  notThis: 'Manual testing is a different skill.',
  learnFirst: [],
  steps: [
    { learn: 'What to test and what to leave', read: { title: 'pytest: Get started', url: 'https://docs.pytest.org/en/stable/getting-started.html' } },
    { learn: 'Arrange, act, assert and clear names', read: { title: 'JUnit user guide', url: 'https://docs.junit.org/snapshot/user-guide/index.html' } },
    { learn: 'Edge cases and failures' },
    { learn: 'Mocks, and when a real database is better', read: { title: 'Testcontainers', url: 'https://testcontainers.com/' } },
  ],
  easy: {
    title: 'Test your own old project',
    make: 'Add tests to a project that has none, starting with the part that would hurt most if wrong.',
    done: 'At least one test finds a real bug, and the README says which.',
  },
  harder: {
    title: 'Tests that never lie',
    make: 'Find a test that sometimes fails for no reason, and fix the cause.',
    done: 'It passes many runs in a row and you wrote why it failed.',
  },
  certificate: { none: 'None is needed.' },
  openSource: {
    name: 'pytest-dev/pytest',
    url: 'https://github.com/pytest-dev/pytest',
    start: 'Look for issues marked easy; docs are welcome.',
  },
  line: 'Wrote [N] unit tests for [what] that caught [bug], run on every change',
  evidence: ['A repository where tests run by themselves.', 'The bug a test found.'],
};
