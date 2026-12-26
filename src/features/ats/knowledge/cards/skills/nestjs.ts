import type { SkillCard } from '../schema';

export const nestjsCard: SkillCard = {
  id: 'nestjs',
  why: 'NestJS gives a Node.js project a clear structure, so larger teams choose it.',
  proof: 'A module you built in NestJS and what it does.',
  learnFirst: ['node_js', 'typescript'],
  steps: [
    { learn: 'Modules, controllers and providers', read: { title: 'Node.js: Learn', url: 'https://nodejs.org/en/learn' } },
    { learn: 'Validation pipes and guards' },
    { learn: 'Database access and transactions' },
    { learn: 'Testing a module on its own' },
  ],
  easy: {
    title: 'Club events API in NestJS',
    make: 'Events, seats and sign-ups in separate modules, with a guard for organisers.',
    done: 'A member cannot edit an event, and each module has its own tests.',
  },
  harder: {
    title: 'Job queue inside NestJS',
    make: 'Send mails and reports through a queue, with retries and a dead-letter list you can replay.',
    done: 'A failed mail is retried, then parked, and can be sent again by hand.',
  },
  certificate: { none: 'None is needed.' },
  openSource: {
    name: 'nestjs/nest',
    url: 'https://github.com/nestjs/nest',
    start: 'Look for issues marked as good first issue, or fix an example in the docs.',
    later: true,
  },
  line: 'Built [module or service] in NestJS with [guards, queues, tests] for [who], [result, only if measured]',
  evidence: ['The repository with tests per module.', 'A README diagram of the modules.'],
};
