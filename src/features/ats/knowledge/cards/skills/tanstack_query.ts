import type { SkillCard } from '../schema';

export const tanstackQueryCard: SkillCard = {
  id: 'tanstack_query',
  why: 'Teams use it so screens stop writing the same loading, retry and refresh code.',
  proof: 'Which data you load with it and what got simpler or faster.',
  learnFirst: ['react', 'rest_apis'],
  steps: [
    { learn: 'Queries, keys and stale data', read: { title: 'TanStack Query: Overview', url: 'https://tanstack.com/query/latest/docs/framework/react/overview' } },
    { learn: 'Changing data and refreshing lists', read: { title: 'TanStack Query: Overview', url: 'https://tanstack.com/query/latest/docs/framework/react/overview' } },
    { learn: 'Paging and instant updates that can roll back' },
  ],
  easy: {
    title: 'Library search',
    make: 'Search books with paging, caching and a retry when the network drops.',
    done: 'Going back to a page shows it at once, and it refreshes behind the scenes.',
  },
  harder: {
    title: 'Likes that feel instant',
    make: 'Show a change before the server answers, and undo it if the server refuses.',
    done: 'A test forces a failure and the screen returns to the true value.',
  },
  certificate: { none: 'None is needed.' },
  openSource: {
    name: 'TanStack/query',
    url: 'https://github.com/TanStack/query',
    start: 'Start with the documentation or an example.',
    later: true,
  },
  line: 'Moved data loading of [app] to TanStack Query, removing [repeated calls or code]',
  evidence: ['The code.', 'The network tab before and after.'],
};
