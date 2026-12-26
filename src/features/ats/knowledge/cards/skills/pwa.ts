import type { SkillCard } from '../schema';

export const pwaCard: SkillCard = {
  id: 'pwa',
  why: 'Shops and news sites in India use installable web apps for people with little phone storage.',
  proof: 'An app people can install and use with a weak network.',
  learnFirst: ['javascript'],
  steps: [
    { learn: 'Manifest and install', read: { title: 'web.dev: Learn PWA', url: 'https://web.dev/learn/pwa' } },
    { learn: 'Service workers and caching', read: { title: 'web.dev: Learn PWA', url: 'https://web.dev/learn/pwa' } },
    { learn: 'Updating without breaking open tabs' },
  ],
  easy: {
    title: 'Offline bus times',
    make: 'A timetable that opens with no network after the first visit.',
    done: 'Flight mode still shows the last saved times and says how old they are.',
  },
  harder: {
    title: 'Send it later',
    make: 'Save a form offline and send it when the network returns, once only.',
    done: 'Turning the network off and on never sends it twice.',
  },
  certificate: { none: 'None is needed.' },
  openSource: {
    name: 'GoogleChrome/workbox',
    url: 'https://github.com/GoogleChrome/workbox',
    start: 'Begin with its documentation and examples.',
    later: true,
  },
  line: 'Made [app] installable and usable offline for [who]',
  evidence: ['The live app.', 'A recording in flight mode.'],
};
