import type { SkillCard } from '../schema';

export const websocketsCard: SkillCard = {
  id: 'websockets',
  why: 'Chat, live scores and dashboards need the server to speak first.',
  proof: 'A live feature you built and how it recovers from a lost connection.',
  learnFirst: ['javascript'],
  steps: [
    { learn: 'Opening, sending and closing', read: { title: 'MDN: WebSockets API', url: 'https://developer.mozilla.org/en-US/docs/Web/API/WebSockets_API' } },
    { learn: 'Reconnecting and missed messages' },
    { learn: 'Rooms, sign-in and many servers' },
  ],
  easy: {
    title: 'Live poll',
    make: 'Votes appear on every open screen at once.',
    done: 'Closing a laptop lid and opening it again shows the right count.',
  },
  harder: {
    title: 'Chat that loses nothing',
    make: 'Messages keep their order and arrive once, even after a drop.',
    done: 'A test cuts the connection and every message still appears once.',
  },
  certificate: { none: 'None is needed.' },
  openSource: {
    name: 'websockets/ws',
    url: 'https://github.com/websockets/ws',
    start: 'A small Node.js library; read it, then improve its examples.',
  },
  line: 'Built live [feature] with WebSockets for [who], with reconnect and [ordering, rooms]',
  evidence: ['A recording with two screens.', 'A test that cuts the connection.'],
};
