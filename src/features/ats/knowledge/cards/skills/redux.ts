import type { SkillCard } from '../schema';

export const reduxCard: SkillCard = {
  id: 'redux',
  why: 'Large React apps, mostly in companies with older code, keep shared state in Redux.',
  proof: 'What you kept in Redux and why it needed to be shared.',
  learnFirst: ['react'],
  steps: [
    { learn: 'Store, actions and reducers', read: { title: 'Redux Essentials', url: 'https://redux.js.org/tutorials/essentials/part-1-overview-concepts' } },
    { learn: 'Redux Toolkit slices', read: { title: 'Redux Toolkit: Getting started', url: 'https://redux.js.org/toolkit/introduction/getting-started' } },
    { learn: 'Loading server data', read: { title: 'Redux Toolkit: Getting started', url: 'https://redux.js.org/toolkit/introduction/getting-started' } },
    { learn: 'What should not go in the store' },
  ],
  easy: {
    title: 'Cart that survives a reload',
    make: 'A shop page with a cart shared by the header, list and checkout.',
    done: 'Changing it in one place updates all three, and a reload keeps it.',
  },
  harder: {
    title: 'Undo anything',
    make: 'Add undo and redo to an editor by keeping past states.',
    done: 'Tests cover undo after several mixed changes.',
  },
  certificate: { none: 'None is needed.' },
  openSource: {
    name: 'reduxjs/redux',
    url: 'https://github.com/reduxjs/redux',
    start: 'Documentation fixes are welcome; read its contributing file first.',
    later: true,
  },
  line: 'Moved [shared state] of [app] into Redux Toolkit, so [screens] stay in step',
  evidence: ['The slices with tests.', 'A note on what you left out of the store.'],
};
