import type { SkillCard } from '../schema';

export const rabbitmqCard: SkillCard = {
  id: 'rabbitmq',
  why: 'RabbitMQ is the common choice for background work: mails, reports, image jobs.',
  proof: 'Work you moved to a RabbitMQ queue and what stopped waiting for it.',
  learnFirst: [],
  steps: [
    { learn: 'Queues, exchanges and routing', read: { title: 'RabbitMQ tutorials', url: 'https://www.rabbitmq.com/tutorials' } },
    { learn: 'Acknowledging and retrying', read: { title: 'RabbitMQ tutorials', url: 'https://www.rabbitmq.com/tutorials' } },
    { learn: 'Parking messages that keep failing' },
  ],
  easy: {
    title: 'Mail queue',
    make: 'Move mail sending out of a web request into a queue with a worker.',
    done: 'The page answers at once, and stopping the worker loses no mail.',
  },
  harder: {
    title: 'Fair workers',
    make: 'Run several workers with uneven jobs so a long one does not block the rest.',
    done: 'You show the finishing order before and after the change.',
  },
  certificate: { none: 'None is needed.' },
  openSource: {
    name: 'rabbitmq/rabbitmq-server',
    url: 'https://github.com/rabbitmq/rabbitmq-server',
    start: 'Start with the tutorials and their translations.',
    later: true,
  },
  line: 'Moved [work] to a RabbitMQ queue so [who] no longer waits, [result, only if measured]',
  evidence: ['The worker and its retry rule.', 'A test that kills the worker during a job.'],
};
