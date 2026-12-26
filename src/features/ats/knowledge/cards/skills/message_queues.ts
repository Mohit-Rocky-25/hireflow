import type { SkillCard } from '../schema';

export const messageQueuesCard: SkillCard = {
  id: 'message_queues',
  why: 'Posts say "message queues" when they want to know you can move slow work out of the request.',
  proof: 'A line naming the queue you used and the work it carried.',
  learnFirst: ['rest_apis'],
  steps: [
    { learn: 'Why a queue: slow work, spikes, retries', read: { title: 'RabbitMQ tutorials', url: 'https://www.rabbitmq.com/tutorials' } },
    { learn: 'Delivery: at most once, at least once', read: { title: 'RabbitMQ tutorials', url: 'https://www.rabbitmq.com/tutorials' } },
    { learn: 'Making a repeated message harmless' },
  ],
  easy: {
    title: 'Report on request',
    make: 'Ask for a report, get an answer at once, and receive it when a worker finishes.',
    done: 'A worker that dies mid-way does not lose the request.',
  },
  harder: {
    title: 'Two queues compared',
    make: 'Do the same job with RabbitMQ and Kafka and write when each fits.',
    done: 'The comparison rests on tests you ran, not on opinions.',
  },
  certificate: { none: 'None is needed.' },
  openSource: {
    name: 'celery/celery',
    url: 'https://github.com/celery/celery',
    start: 'Read its contributing guide; docs first.',
    later: true,
  },
  line: 'Moved [slow work] to [queue], so [who] no longer waits, [result, only if measured]',
  evidence: ['The worker code and its retry rule.', 'A test for repeated messages.'],
};
