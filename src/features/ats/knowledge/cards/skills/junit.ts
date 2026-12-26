import type { SkillCard } from '../schema';

export const junitCard: SkillCard = {
  id: 'junit',
  why: 'JUnit is how Java code is tested, so Java posts often list it.',
  proof: 'Java tests you wrote with JUnit and what they protect.',
  learnFirst: ['java'],
  steps: [
    { learn: 'Tests, assertions and setup', read: { title: 'JUnit user guide', url: 'https://docs.junit.org/snapshot/user-guide/index.html' } },
    { learn: 'One test, many inputs', read: { title: 'JUnit user guide', url: 'https://docs.junit.org/snapshot/user-guide/index.html' } },
    { learn: 'Mocks and test data' },
    { learn: 'Testing with a real database', read: { title: 'Testcontainers', url: 'https://testcontainers.com/' } },
  ],
  easy: {
    title: 'Rules worth testing',
    make: 'Test one set of rules, such as leave approval or fare calculation, with many inputs in one test.',
    done: 'Every rule has a passing case, a failing case and an edge.',
  },
  harder: {
    title: 'Test against the real database',
    make: 'Run tests against the same database you use in production, started fresh each time.',
    done: 'Tests pass on a clean machine with one command.',
  },
  certificate: { none: 'None is needed.' },
  openSource: {
    name: 'junit-team/junit-framework',
    url: 'https://github.com/junit-team/junit-framework',
    start: 'Read the contributing file; start with the user guide.',
    later: true,
  },
  line: 'Wrote [N] JUnit tests for [what], covering [edge cases], run on every change',
  evidence: ['The test classes in a public project.', 'A bug the tests caught.'],
};
