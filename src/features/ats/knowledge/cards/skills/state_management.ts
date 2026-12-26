import type { SkillCard } from '../schema';

export const stateManagementCard: SkillCard = {
  id: 'state_management',
  why: 'Posts ask for it because most frontend bugs come from the same fact kept in two places.',
  proof: 'A case where you chose where state lives, and what it fixed.',
  learnFirst: ['react'],
  steps: [
    { learn: 'Local, shared, server and address bar state', read: { title: 'React: Managing state', url: 'https://react.dev/learn/managing-state' } },
    { learn: 'Lifting state and context', read: { title: 'React: Managing state', url: 'https://react.dev/learn/managing-state' } },
    { learn: 'A store: Redux Toolkit or Zustand', read: { title: 'Redux Toolkit: Getting started', url: 'https://redux.js.org/toolkit/introduction/getting-started' } },
    { learn: 'Server data with a query library', read: { title: 'TanStack Query: Overview', url: 'https://tanstack.com/query/latest/docs/framework/react/overview' } },
  ],
  easy: {
    title: 'One filter, three views',
    make: 'A list, a map and a count that all follow the same filters, kept in the web address.',
    done: 'No filter value is stored twice anywhere in the code.',
  },
  harder: {
    title: 'Form across many steps',
    make: 'A long form that keeps its answers while people move back and forth or reload.',
    done: 'Going back never loses an answer, and the final check runs on all of them.',
  },
  certificate: { none: 'None is needed.' },
  openSource: {
    name: 'pmndrs/zustand',
    url: 'https://github.com/pmndrs/zustand',
    start: 'A small codebase; read it, then improve an example or the docs.',
  },
  line: 'Moved [state] of [app] to [place], which removed [bug or repeated loading]',
  evidence: ['The code before and after.', 'A small diagram of what lives where.'],
};
