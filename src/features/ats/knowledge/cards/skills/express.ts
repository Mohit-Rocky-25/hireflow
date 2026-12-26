import type { SkillCard } from '../schema';

export const expressCard: SkillCard = {
  id: 'express',
  why: 'Express is the usual way to write a Node.js API, so posts often name both.',
  proof: 'Routes you built in Express, with validation, errors and a database.',
  learnFirst: ['node_js', 'rest_apis'],
  steps: [
    { learn: 'Routing and middleware', read: { title: 'Express: Getting started', url: 'https://expressjs.com/en/starter/installing.html' } },
    { learn: 'Validation and one error handler' },
    { learn: 'Production practices', read: { title: 'Express: best practices in production', url: 'https://expressjs.com/en/advanced/best-practice-performance.html' } },
    { learn: 'Testing routes without a browser' },
  ],
  easy: {
    title: 'Lost and found API',
    make: 'An Express API where students post lost items and claim them, with photo upload limits and an owner check.',
    done: 'Only the owner can close a post, and tests prove it.',
  },
  harder: {
    title: 'One middleware stack, three services',
    make: 'Pull logging, request ids and error handling into a small package and use it in three small Express apps.',
    done: 'One request can be followed across all three logs by its id.',
  },
  certificate: { none: 'None exists that employers look for.' },
  openSource: {
    name: 'expressjs/express',
    url: 'https://github.com/expressjs/express',
    start: 'Start with a documentation fix; the contributing guide lists what helps.',
  },
  line: 'Built an Express API with [N] routes for [what], with validation and role checks, used by [who]',
  evidence: ['The API with a request collection.', 'Tests for a refused request as well as a good one.'],
};
