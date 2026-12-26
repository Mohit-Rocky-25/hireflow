import type { SkillCard } from '../schema';

export const kafkaCard: SkillCard = {
  id: 'kafka',
  why: 'Kafka appears in posts where many services react to the same events: payments, orders, logs.',
  proof: 'Events you sent or read through Kafka, and what depended on them.',
  notThis: 'RabbitMQ is another message tool; knowing one helps with the other but is not the same claim.',
  learnFirst: ['message_queues'],
  steps: [
    { learn: 'Topics, partitions and consumer groups', read: { title: 'Apache Kafka quickstart', url: 'https://kafka.apache.org/quickstart' } },
    { learn: 'Producing and reading in your language', read: { title: 'Apache Kafka documentation', url: 'https://kafka.apache.org/documentation' } },
    { learn: 'Order, retries and repeated messages', read: { title: 'Apache Kafka documentation', url: 'https://kafka.apache.org/documentation' } },
    { learn: 'What to do with a message that keeps failing' },
  ],
  easy: {
    title: 'Canteen orders as events',
    make: 'Send each order as an event, and let a kitchen screen and a sales count read it on their own.',
    done: 'Stop one reader, start it again, and it catches up without losing or repeating an order.',
  },
  harder: {
    title: 'Survive repeats and bad messages',
    make: 'Make a reader that handles the same message twice safely and moves a broken one aside.',
    done: 'A test sends repeats and one broken message, and the totals stay right.',
  },
  certificate: { none: 'The vendor exam is not needed for a fresher.' },
  openSource: {
    name: 'apache/kafka',
    url: 'https://github.com/apache/kafka',
    start: 'Large and advanced. Read the docs folder first; a docs fix is realistic, core code is not a first step.',
    later: true,
  },
  line: 'Sent [what events] through Kafka to [N] services, handling [retries, repeats], [result, only if measured]',
  evidence: ['A one-command local setup.', 'A test that stops and restarts a reader.'],
};
