import type { SkillCard } from '../schema';

export const microservicesCard: SkillCard = {
  id: 'microservices',
  why: 'Posts ask for microservices to learn whether you have dealt with several services failing in different ways.',
  proof: 'Two or more services you built or changed, how they talk, and what happens when one is down.',
  notThis: 'A single app with several folders is not microservices.',
  learnFirst: ['rest_apis', 'docker'],
  steps: [
    { learn: 'When to split and when not to' },
    { learn: 'Calls, timeouts and circuit breakers', read: { title: 'Martin Fowler: Circuit breaker', url: 'https://martinfowler.com/bliki/CircuitBreaker.html' } },
    { learn: 'Keeping data right across services', read: { title: 'Microservices.io: Saga', url: 'https://microservices.io/patterns/data/saga.html' } },
    { learn: 'Events and the outbox', read: { title: 'Microservices.io: Transactional outbox', url: 'https://microservices.io/patterns/data/transactional-outbox.html' } },
  ],
  easy: {
    title: 'Split one feature out',
    make: 'Take a project you have and move one feature, such as mails, into its own service with its own data.',
    done: 'The main app keeps working while the new service is stopped.',
  },
  harder: {
    title: 'Order that spans two services',
    make: 'Take payment and reserve stock in different services, and undo cleanly when one fails.',
    done: 'Tests fail each step in turn and no order is left half done.',
  },
  certificate: { none: 'None is needed.' },
  openSource: {
    name: 'dotnet/eShop',
    url: 'https://github.com/dotnet/eShop',
    start: 'Run it, follow one order across services, and note where it retries.',
  },
  line: 'Split [feature] into its own service with [events or API], so [what] keeps working when [what] fails',
  evidence: ['A diagram and a one-command run.', 'A test that stops one service.'],
};
