import type { SkillCard } from '../schema';

export const rxjsCard: SkillCard = {
  id: 'rxjs',
  why: 'Angular uses RxJS for events and server calls, so Angular interviews test it.',
  proof: 'A stream you handled with it: search, live data, cancelling old calls.',
  learnFirst: ['javascript'],
  steps: [
    { learn: 'Observables and subscriptions', read: { title: 'RxJS guide', url: 'https://rxjs.dev/guide/overview' } },
    { learn: 'map, filter, switchMap and debounceTime', read: { title: 'RxJS guide', url: 'https://rxjs.dev/guide/overview' } },
    { learn: 'Errors, retry and cleaning up' },
  ],
  easy: {
    title: 'Search as you type',
    make: 'A search box that waits for a pause and drops answers that arrive late.',
    done: 'Typing fast sends few calls, and an old answer never replaces a new one.',
  },
  harder: {
    title: 'Live score strip',
    make: 'Join two live streams into one view and reconnect when either drops.',
    done: 'No subscription stays open after leaving the page.',
  },
  certificate: { none: 'None is needed.' },
  openSource: {
    name: 'ReactiveX/rxjs',
    url: 'https://github.com/ReactiveX/rxjs',
    start: 'Documentation and marble diagrams are the easy way in.',
    later: true,
  },
  line: 'Built [live feature] with RxJS that [cancels, joins, retries] calls',
  evidence: ['The code with tests.', 'The network tab showing cancelled calls.'],
};
