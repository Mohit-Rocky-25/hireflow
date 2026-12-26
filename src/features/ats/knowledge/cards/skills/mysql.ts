import type { SkillCard } from '../schema';

export const mysqlCard: SkillCard = {
  id: 'mysql',
  why: 'MySQL is behind a large share of Indian web products.',
  proof: 'Tables you designed or queries you fixed in MySQL.',
  learnFirst: ['sql'],
  steps: [
    { learn: 'Tables, keys and joins', read: { title: 'MySQL tutorial (official)', url: 'https://dev.mysql.com/doc/refman/8.0/en/tutorial.html' } },
    { learn: 'Indexes and EXPLAIN', read: { title: 'Use The Index, Luke', url: 'https://use-the-index-luke.com/' } },
    { learn: 'Transactions and locking' },
    { learn: 'Backup and restore' },
  ],
  easy: {
    title: 'Blood donor register',
    make: 'Design tables for donors, camps and donations so one person cannot be entered twice.',
    done: 'A second entry is refused by the database itself, not only by the form.',
  },
  harder: {
    title: 'Two clerks, one row',
    make: 'Show what happens when two people change the same row at once, then make it safe.',
    done: 'A script reproduces the problem and proves the fix.',
  },
  certificate: { none: 'None is needed for a developer role.' },
  openSource: {
    name: 'docker/awesome-compose',
    url: 'https://github.com/docker/awesome-compose',
    start: 'Run a sample that uses MySQL and improve its README.',
  },
  line: 'Designed [N] MySQL tables for [what] and indexed [query], [result, only if measured]',
  evidence: ['The schema file and sample data.', 'EXPLAIN output before and after an index.'],
};
