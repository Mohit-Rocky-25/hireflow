import type { SkillCard } from '../schema';

export const graphqlCard: SkillCard = {
  id: 'graphql',
  why: 'GraphQL is asked for where many screens need different shapes of the same data.',
  proof: 'A schema or resolver you wrote and the screen it served.',
  learnFirst: ['rest_apis'],
  steps: [
    { learn: 'Types, queries and mutations', read: { title: 'Learn GraphQL', url: 'https://graphql.org/learn/' } },
    { learn: 'Resolvers and the N+1 problem', read: { title: 'Learn GraphQL', url: 'https://graphql.org/learn/' } },
    { learn: 'Errors, limits and access' },
  ],
  easy: {
    title: 'One query for one screen',
    make: 'Put a GraphQL layer over an API you have, so a screen that made several calls makes one.',
    done: 'The README shows the calls before and after.',
  },
  harder: {
    title: 'Batching and limits',
    make: 'Batch database reads per request and refuse queries that are too deep.',
    done: 'The log shows few queries for a long list, and a deep query is refused.',
  },
  certificate: { none: 'None is needed.' },
  openSource: {
    name: 'graphql/graphql-js',
    url: 'https://github.com/graphql/graphql-js',
    start: 'Start with the documentation or a small example.',
    later: true,
  },
  line: 'Built a GraphQL schema for [what] that cut [N] calls to [N], [only if measured]',
  evidence: ['The schema and a query collection.', 'The query log before and after batching.'],
};
