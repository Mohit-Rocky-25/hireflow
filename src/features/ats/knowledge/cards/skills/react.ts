import type { SkillCard } from '../schema';

export const reactCard: SkillCard = {
  id: 'react',
  why: 'React is the most asked frontend skill, and interviews go to state, effects and why a screen renders again.',
  proof: 'A screen or app you built in React, with what the user can do on it. A library list is only a claim.',
  notThis: 'React Native is for phone apps; posts ask for it by its own name.',
  learnFirst: ['javascript', 'html', 'css'],
  steps: [
    { learn: 'Components, props and lists', read: { title: 'React: Learn', url: 'https://react.dev/learn' } },
    { learn: 'State and events: where each piece of state should live', read: { title: 'React: Managing state', url: 'https://react.dev/learn/managing-state' } },
    { learn: 'Effects, and when not to use one', read: { title: 'React: You might not need an effect', url: 'https://react.dev/learn/you-might-not-need-an-effect' } },
    { learn: 'Loading data with loading, empty and error screens' },
    { learn: 'Splitting a screen into parts you can test' },
  ],
  easy: {
    title: 'Canteen menu board',
    make: 'A React page that loads the menu from a file or API, filters veg and price, and keeps the chosen filters in the web address.',
    done: 'A shared link opens with the same filters, and slow, empty and failed loads each show their own message.',
  },
  harder: {
    title: 'Timetable planner',
    make: 'Drag classes onto a timetable, stop two from overlapping, undo and redo every step, and keep it all after a reload.',
    done: 'A list of several hundred classes stays smooth, and you can show with the React profiler what you fixed.',
  },
  certificate: { none: 'None is worth paying for. A live app with readable code is what people open.' },
  openSource: {
    name: 'reactjs/react.dev',
    url: 'https://github.com/reactjs/react.dev',
    start: 'The React documentation site takes small fixes and clearer examples.',
  },
  line: 'Built [screen or app] in React where [who] can [do what], [result, only if measured]',
  evidence: ['A live link and its code.', 'A short note on one render or state bug you fixed.'],
};
