import type { SkillCard } from '../schema';

export const postmanCard: SkillCard = {
  id: 'postman',
  why: 'Postman is the tool most teams use to try and check APIs.',
  proof: 'A collection you built, with checks, and who used it.',
  learnFirst: ['rest_apis'],
  steps: [
    { learn: 'First request and saved collection', read: { title: 'Postman quick start', url: 'https://learning.postman.com/docs/getting-started/first-steps/overview/' } },
    { learn: 'Variables and environments', read: { title: 'Postman quick start', url: 'https://learning.postman.com/docs/getting-started/first-steps/overview/' } },
    { learn: 'Checks in a collection', read: { title: 'Postman quick start', url: 'https://learning.postman.com/docs/getting-started/first-steps/overview/' } },
    { learn: 'Sharing it as documentation' },
  ],
  easy: {
    title: 'A collection others can use',
    make: 'Save every call of your own API with examples, checks and a login that refreshes by itself.',
    done: 'A friend imports it and everything passes.',
  },
  harder: {
    title: 'Run it on every change',
    make: 'Run the collection from a pipeline and fail when a check fails.',
    done: 'A broken endpoint blocks the change.',
  },
  certificate: { id: 'postman-student-expert', name: 'Postman Student Programs (Postman API Fundamentals Student Expert)', url: 'https://www.postman.com/student-program', when: 'Free for students and quick to do.' },
  openSource: {
    name: 'postmanlabs/newman',
    url: 'https://github.com/postmanlabs/newman',
    start: 'Read an issue about docs or examples first.',
  },
  line: 'Built a Postman collection of [N] checked requests for [API], used by [who]',
  evidence: ['The exported collection.', 'A run that caught a fault.'],
};
