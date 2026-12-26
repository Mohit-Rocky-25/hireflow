import type { SkillCard } from '../schema';

export const dbmsFundamentalsCard: SkillCard = {
  id: 'dbms_fundamentals',
  why: 'Interviews for freshers ask DBMS theory, then check you can use it.',
  proof: 'A schema you designed, with its keys and reasons, and the terms used correctly.',
  notThis: 'Knowing SQL syntax is not the same as DBMS theory; interviews ask both.',
  learnFirst: [],
  steps: [
    { learn: 'Keys, normal forms and relationships', read: { title: 'CMU 15-445 lectures and notes (free)', url: 'https://15445.courses.cs.cmu.edu/fall2025/schedule.html' } },
    { learn: 'Transactions and isolation', read: { title: 'PostgreSQL: transaction isolation', url: 'https://www.postgresql.org/docs/current/mvcc-intro.html' } },
    { learn: 'Indexes: how a B-tree helps', read: { title: 'Use The Index, Luke', url: 'https://use-the-index-luke.com/' } },
    { learn: 'Joins and query plans', read: { title: 'CMU 15-445 lectures and notes (free)', url: 'https://15445.courses.cs.cmu.edu/fall2025/schedule.html' } },
  ],
  easy: {
    title: 'Schema with reasons',
    make: 'Design tables for a clinic or a bus service and write one line on why each table and key exists.',
    done: 'You can say which rule each table follows and one you broke on purpose.',
  },
  harder: {
    title: 'See isolation go wrong',
    make: 'Show two transactions giving a wrong total, then fix it with the right level or lock.',
    done: 'A script repeats the fault and the fix.',
  },
  certificate: { id: 'cert-nptel', name: 'NPTEL / SWAYAM Certification (IIT & IISc courses)', url: 'https://nptel.ac.in/', when: 'An NPTEL course with a proctored exam is recognised by colleges and some recruiters.' },
  openSource: {
    name: 'TheAlgorithms/Python',
    url: 'https://github.com/TheAlgorithms/Python',
    start: 'Few database projects suit a first contribution; begin with a language project.',
  },
  line: 'Designed a [N]-table schema for [what] with [constraints], [result, only if measured]',
  evidence: ['A diagram and the schema file.', 'A script that shows a transaction fault and fix.'],
};
