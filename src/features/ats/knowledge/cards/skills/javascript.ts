import type { SkillCard } from '../schema';

export const javascriptCard: SkillCard = {
  id: 'javascript',
  why: 'JavaScript is the language of the browser and of Node.js, so web posts check it even when they name only React or Express.',
  proof: 'A page or service you wrote where JavaScript does real work: state, events, network calls.',
  notThis: 'Java is a different language.',
  learnFirst: [],
  steps: [
    { learn: 'Language basics, arrays and objects', read: { title: 'The Modern JavaScript Tutorial', url: 'https://javascript.info/' } },
    { learn: 'Closures, this and prototypes', read: { title: 'The Modern JavaScript Tutorial', url: 'https://javascript.info/' } },
    { learn: 'Promises, async and await' },
    { learn: 'The DOM, events and fetch' },
  ],
  easy: {
    title: 'Bus pass fare helper',
    make: 'A page in plain JavaScript that picks the cheapest pass for the trips a person enters, with saved entries.',
    done: 'It works without a framework, handles empty input, and keeps entries after a reload.',
  },
  harder: {
    title: 'Offline-first notes',
    make: 'A notes page that works without network and syncs when it returns, with a clear rule for clashing edits.',
    done: 'You can turn the network off, edit on two tabs, and explain what happens.',
  },
  certificate: { none: 'freeCodeCamp gives a free one; it helps you practise more than it helps a shortlist.' },
  openSource: {
    name: 'TheAlgorithms/JavaScript',
    url: 'https://github.com/TheAlgorithms/JavaScript',
    start: 'Add a test or a clearer comment to one algorithm.',
  },
  line: 'Built [what] in JavaScript [how: async calls, state, storage] for [who], [result, only if measured]',
  evidence: ['A live page and its code.', 'A short note on one bug you found and fixed.'],
};
