import type { SkillCard } from '../schema';

export const hibernateCard: SkillCard = {
  id: 'hibernate',
  why: 'Java teams reach the database through JPA and Hibernate, and slow pages often come from using it blindly.',
  proof: 'A line that names Hibernate or JPA with the entities you mapped or the slow query you fixed.',
  learnFirst: ['java', 'sql'],
  steps: [
    { learn: 'Entities, ids and relationships', read: { title: 'Spring guides', url: 'https://spring.io/guides' } },
    { learn: 'Lazy and eager loading, and the N+1 query problem' },
    { learn: 'Transactions and the persistence context' },
    { learn: 'Reading the SQL it writes', read: { title: 'Use The Index, Luke', url: 'https://use-the-index-luke.com/' } },
  ],
  easy: {
    title: 'Library catalogue with JPA',
    make: 'Map books, copies and loans with JPA, then list overdue books with one query.',
    done: 'The log shows one SQL query for the list, not one per book.',
  },
  harder: {
    title: 'Find and fix an N+1',
    make: 'Take any JPA project, turn on SQL logging, count the queries for one page, and fix it with a fetch join or an entity graph.',
    done: 'The README shows the query count before and after.',
  },
  certificate: { none: 'No certificate is needed; employers ask about it in the Java round.' },
  openSource: {
    name: 'hibernate/hibernate-orm',
    url: 'https://github.com/hibernate/hibernate-orm',
    start: 'Read the short guides first; a documentation fix is a realistic first contribution.',
    later: true,
  },
  line: 'Mapped [entities] with Hibernate and cut [page or query] from [N] queries to [N], [only if measured]',
  evidence: ['The before and after query log.', 'The mapped entities in a public repository.'],
};
