import type { SkillCard } from '../schema';

export const systemDesignCard: SkillCard = {
  id: 'system_design',
  why: 'For a fresher this means clear basics: where data lives, what gets slow, what breaks. Seniors are asked to defend choices.',
  proof: 'A design you wrote and built part of, with the limits you worked out.',
  learnFirst: ['sql', 'rest_apis'],
  steps: [
    { learn: 'Load, latency and rough sums', read: { title: 'System Design Primer', url: 'https://github.com/donnemartin/system-design-primer' } },
    { learn: 'Caching, queues and database copies', read: { title: 'System Design Primer', url: 'https://github.com/donnemartin/system-design-primer' } },
    { learn: 'Failure and recovery', read: { title: 'Martin Fowler: Circuit breaker', url: 'https://martinfowler.com/bliki/CircuitBreaker.html' } },
    { learn: 'Writing a design others can question' },
  ],
  easy: {
    title: 'Design note for your own project',
    make: 'Two pages: users, data, calls, the first thing to break at ten times the load, and what you would do.',
    done: 'A friend can find a hole in it, and you answer it in the note.',
  },
  harder: {
    title: 'Build the risky part',
    make: 'Pick one part of your design, build it, and load test it to see if your sums were right.',
    done: 'The note is corrected with what you measured.',
  },
  certificate: { none: 'None is needed.' },
  openSource: {
    name: 'donnemartin/system-design-primer',
    url: 'https://github.com/donnemartin/system-design-primer',
    start: 'Fix or add an explanation; translations are welcome too.',
  },
  line: 'Designed [system] for [load] and built [part], tested at [load, only if measured]',
  evidence: ['The design note in a repository.', 'A load test with its numbers.'],
};
