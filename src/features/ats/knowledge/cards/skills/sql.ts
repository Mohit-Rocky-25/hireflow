import type { SkillCard } from '../schema';

export const sqlCard: SkillCard = {
  id: 'sql',
  why: 'Almost every backend and data post asks for SQL, and interviews test it live.',
  proof: 'A query, table design or fix you made, and what it was for.',
  notThis: 'NoSQL databases such as MongoDB use other query languages.',
  learnFirst: [],
  steps: [
    { learn: 'Select, filter, join and group', read: { title: 'SQLBolt interactive lessons', url: 'https://sqlbolt.com/' } },
    { learn: 'Practice on one real dataset', read: { title: 'PostgreSQL Exercises (free)', url: 'https://pgexercises.com/' } },
    { learn: 'Window functions and common table expressions', read: { title: 'PostgreSQL Exercises (free)', url: 'https://pgexercises.com/' } },
    { learn: 'Indexes and reading a query plan', read: { title: 'Use The Index, Luke', url: 'https://use-the-index-luke.com/' } },
  ],
  easy: {
    title: 'Cricket season questions',
    make: 'Load ball-by-ball data for one season and answer ten questions with SQL only.',
    done: 'Each answer has the query, the result and one line on how it works.',
  },
  harder: {
    title: 'Make a slow query fast',
    make: 'Fill a table with a few million rows, find a slow query, and fix it with the right index.',
    done: 'The README shows both query plans and what changed.',
  },
  certificate: { none: 'None is needed; a query you can explain beats a badge.' },
  openSource: {
    name: 'TheAlgorithms/Python',
    url: 'https://github.com/TheAlgorithms/Python',
    start: 'No SQL repository suits a first contribution well; start with a language you use beside it.',
  },
  line: 'Wrote [query, schema or report] in SQL for [what], [result, only if measured]',
  evidence: ['The queries with sample data.', 'A query plan before and after a fix.'],
};
