import type { SkillCard } from '../schema';

export const cypressCard: SkillCard = {
  id: 'cypress',
  why: 'Frontend and QA posts ask for it to test whole journeys in a real browser.',
  proof: 'A journey you automated and a bug it found.',
  learnFirst: ['javascript'],
  steps: [
    { learn: 'Visiting, finding and checking', read: { title: 'Cypress: Why Cypress', url: 'https://docs.cypress.io/app/get-started/why-cypress' } },
    { learn: 'Waiting the right way' },
    { learn: 'Faking or watching network calls' },
    { learn: 'Running on every push' },
  ],
  easy: {
    title: 'Order from start to finish',
    make: 'Automate sign in, add to cart and checkout on a demo shop.',
    done: 'It passes ten runs in a row without a fixed wait.',
  },
  harder: {
    title: 'Find the flaky test',
    make: 'Take tests that sometimes fail, find the cause and fix it.',
    done: 'The README shows the cause and repeated clean runs.',
  },
  certificate: { none: 'None is needed.' },
  openSource: {
    name: 'cypress-io/cypress-documentation',
    url: 'https://github.com/cypress-io/cypress-documentation',
    start: 'The documentation takes small fixes.',
  },
  line: 'Automated [N] user journeys of [app] in Cypress, which caught [bug]',
  evidence: ['The test files and a video of a run.', 'A run on GitHub.'],
};
