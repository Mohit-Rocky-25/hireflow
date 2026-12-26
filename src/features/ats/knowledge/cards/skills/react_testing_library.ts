import type { SkillCard } from '../schema';

export const reactTestingLibraryCard: SkillCard = {
  id: 'react_testing_library',
  why: 'React teams test screens the way a person uses them, and this is the usual tool.',
  proof: 'Screens you tested by what the user sees and does.',
  learnFirst: ['react', 'jest'],
  steps: [
    { learn: 'Finding things by role and label', read: { title: 'React Testing Library', url: 'https://testing-library.com/docs/react-testing-library/intro/' } },
    { learn: 'Typing, clicking and waiting', read: { title: 'React Testing Library', url: 'https://testing-library.com/docs/react-testing-library/intro/' } },
    { learn: 'Faking the server, not the component' },
  ],
  easy: {
    title: 'Test a sign-up form',
    make: 'Cover wrong email, slow server and success from the point of view of a user.',
    done: 'The tests still pass after you rename every class and component.',
  },
  harder: {
    title: 'Test a list with paging',
    make: 'Cover empty, loading, failed and full lists.',
    done: 'Each state has a test that fails when you remove that state.',
  },
  certificate: { none: 'None is needed.' },
  openSource: {
    name: 'testing-library/testing-library-docs',
    url: 'https://github.com/testing-library/testing-library-docs',
    start: 'The documentation takes small fixes and examples.',
  },
  line: 'Tested [screens] of [app] with React Testing Library, covering [empty, failed, slow] states',
  evidence: ['The test files.', 'A run on GitHub.'],
};
