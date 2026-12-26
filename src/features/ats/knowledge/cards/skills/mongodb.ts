import type { SkillCard } from '../schema';

export const mongodbCard: SkillCard = {
  id: 'mongodb',
  why: 'MongoDB comes with MERN posts and with products whose records do not all look alike.',
  proof: 'Collections you designed and the queries they serve.',
  notThis: 'It is a NoSQL database; SQL knowledge does not cover it.',
  learnFirst: [],
  steps: [
    { learn: 'Documents, queries and updates', read: { title: 'MongoDB: Getting started', url: 'https://www.mongodb.com/docs/manual/tutorial/getting-started/' } },
    { learn: 'Schema design: embed or reference', read: { title: 'MongoDB University (free)', url: 'https://learn.mongodb.com/' } },
    { learn: 'Indexes and explain', read: { title: 'MongoDB University (free)', url: 'https://learn.mongodb.com/' } },
    { learn: 'Aggregation', read: { title: 'MongoDB University (free)', url: 'https://learn.mongodb.com/' } },
  ],
  easy: {
    title: 'Recipe box',
    make: 'Store recipes with steps and ratings, and search by ingredient.',
    done: 'You can say why ratings are embedded or kept apart, and an index serves the search.',
  },
  harder: {
    title: 'Reports with aggregation',
    make: 'Build a monthly report from raw orders inside the database, not in your code.',
    done: 'The result equals a slow, simple version you also publish.',
  },
  certificate: { none: 'MongoDB University courses are free; its paid exam is optional.' },
  openSource: {
    name: 'mongodb/mongo-python-driver',
    url: 'https://github.com/mongodb/mongo-python-driver',
    start: 'Read its contributing file; docs are the easy way in.',
    later: true,
  },
  line: 'Designed MongoDB collections for [what] and indexed [query], [result, only if measured]',
  evidence: ['The schema notes with reasons.', 'Explain output for the main query.'],
};
