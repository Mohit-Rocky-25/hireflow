import type { SkillCard } from '../schema';

export const springBootCard: SkillCard = {
  id: 'spring_boot',
  why: 'Most Java backend posts mean Spring Boot, so this is usually the first thing a reviewer looks for after Java.',
  proof: 'An API or service you built in Spring Boot, with what it stores and who calls it.',
  notThis: 'Spring Framework is the base; Spring Boot is the ready-to-run setup on top of it.',
  learnFirst: ['java', 'sql'],
  steps: [
    { learn: 'Create an app and a first endpoint', read: { title: 'Spring quickstart', url: 'https://spring.io/quickstart' } },
    { learn: 'Controllers, validation and error responses', read: { title: 'Spring guides', url: 'https://spring.io/guides' } },
    { learn: 'Data access with Spring Data JPA', read: { title: 'Spring guides', url: 'https://spring.io/guides' } },
    { learn: 'Tests: MockMvc and a real database in tests', read: { title: 'Testcontainers', url: 'https://testcontainers.com/' } },
    { learn: 'Security: login and roles', read: { title: 'Spring guides', url: 'https://spring.io/guides' } },
  ],
  easy: {
    title: 'Lab equipment booking API',
    make: 'A Spring Boot API where students book lab equipment for a slot, with validation, a clash check and MySQL or PostgreSQL behind it.',
    done: 'Two bookings for one slot are refused, errors return clear messages, and tests cover both.',
  },
  harder: {
    title: 'Fee receipts with safe retries',
    make: 'Extend an API so the same payment request sent twice creates one receipt, using an idempotency key and a database constraint.',
    done: 'A test sends the request ten times and finds one receipt.',
  },
  certificate: { none: 'No Spring certificate changes a fresher shortlist. A running project does.' },
  openSource: {
    name: 'spring-projects/spring-petclinic',
    url: 'https://github.com/spring-projects/spring-petclinic',
    start: 'Run it, read how one request travels from controller to database, then fix a small issue or a line of the docs.',
  },
  line: 'Built [what] with Spring Boot and [database], [N] endpoints used by [who], [result, only if measured]',
  evidence: ['The running API with its README and sample requests.', 'Tests that call the API and check the database.'],
};
