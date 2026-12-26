import type { SkillCard } from '../schema';

export const postgresqlCard: SkillCard = {
  id: 'postgresql',
  why: 'PostgreSQL is the default choice for new products, and it rewards people who read its plans.',
  proof: 'A schema, query or migration you did in PostgreSQL.',
  learnFirst: ['sql'],
  steps: [
    { learn: 'Tables, types and constraints', read: { title: 'PostgreSQL tutorial (official)', url: 'https://www.postgresql.org/docs/current/tutorial.html' } },
    { learn: 'Practice queries', read: { title: 'PostgreSQL Exercises (free)', url: 'https://pgexercises.com/' } },
    { learn: 'Isolation and locks', read: { title: 'PostgreSQL: transaction isolation', url: 'https://www.postgresql.org/docs/current/mvcc-intro.html' } },
    { learn: 'Indexes and query plans', read: { title: 'Use The Index, Luke', url: 'https://use-the-index-luke.com/' } },
  ],
  easy: {
    title: 'Room booking without clashes',
    make: 'Let the database itself refuse two bookings that overlap for one room.',
    done: 'Two bookings sent at the same moment leave one booking.',
  },
  harder: {
    title: 'Search inside notes',
    make: 'Add full text search with ranking to a notes table and compare it with a plain search.',
    done: 'The README shows speed and result quality for both.',
  },
  certificate: { none: 'None is needed for a developer role.' },
  openSource: {
    name: 'sqlfluff/sqlfluff',
    url: 'https://github.com/sqlfluff/sqlfluff',
    start: 'Issues marked good first issue are kept for newcomers.',
  },
  line: 'Built [what] on PostgreSQL with [constraint, index, search], [result, only if measured]',
  evidence: ['The migration files.', 'A test that sends two clashing requests.'],
};
