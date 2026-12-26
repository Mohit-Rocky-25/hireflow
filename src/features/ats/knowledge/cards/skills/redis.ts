import type { SkillCard } from '../schema';

export const redisCard: SkillCard = {
  id: 'redis',
  why: 'Redis is how teams keep hot data close, limit callers and share short-lived state.',
  proof: 'What you kept in Redis, for how long, and what got faster or safer.',
  learnFirst: ['sql'],
  steps: [
    { learn: 'Strings, hashes and expiry', read: { title: 'Redis: EXPIRE', url: 'https://redis.io/docs/latest/commands/expire/' } },
    { learn: 'Cache-aside and stale data', read: { title: 'Redis docs', url: 'https://redis.io/docs/latest/' } },
    { learn: 'Counters and rate limits', read: { title: 'Redis docs', url: 'https://redis.io/docs/latest/' } },
    { learn: 'What happens when Redis is down' },
  ],
  easy: {
    title: 'Cache one slow page',
    make: 'Put Redis in front of one slow query, with expiry and a clear when data changes.',
    done: 'You measured the page before and after, and stale data never stays past the limit you set.',
  },
  harder: {
    title: 'Shared rate limiter',
    make: 'Limit calls per user across several copies of an app.',
    done: 'Two copies together still allow only the set number.',
  },
  certificate: { none: 'None is needed.' },
  openSource: {
    name: 'valkey-io/valkey',
    url: 'https://github.com/valkey-io/valkey',
    start: 'The open source fork of Redis; begin with docs or a test.',
    later: true,
  },
  line: 'Added a Redis cache for [what], cutting [page or call] from [time] to [time], [only if measured]',
  evidence: ['The measurement before and after.', 'A test for the case when Redis is not reachable.'],
};
