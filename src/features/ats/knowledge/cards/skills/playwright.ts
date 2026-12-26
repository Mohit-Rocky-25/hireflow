import type { SkillCard } from '../schema';

export const playwrightCard: SkillCard = {
  id: 'playwright',
  why: 'New test projects often start with Playwright because it covers every main browser.',
  proof: 'Journeys you automated and where they run.',
  learnFirst: ['javascript'],
  steps: [
    { learn: 'First test and locators', read: { title: 'Playwright: Installation', url: 'https://playwright.dev/docs/intro' } },
    { learn: 'Signing in once for many tests' },
    { learn: 'Traces, retries and fixing flaky tests', read: { title: 'Playwright: Best practices', url: 'https://playwright.dev/docs/best-practices' } },
    { learn: 'Running on every push' },
  ],
  easy: {
    title: 'Ticket booking journey',
    make: 'Automate search, choose and book on a demo site in three browsers.',
    done: 'One command runs it in all three, and a failure leaves a trace you can open.',
  },
  harder: {
    title: 'Tests that share nothing',
    make: 'Make a suite run in parallel with its own data for each test.',
    done: 'Running it in any order gives the same result.',
  },
  certificate: { none: 'None is needed.' },
  openSource: {
    name: 'microsoft/playwright',
    url: 'https://github.com/microsoft/playwright',
    start: 'Large project; begin with the documentation.',
    later: true,
  },
  line: 'Automated [N] journeys of [app] in Playwright across [browsers], run on every push',
  evidence: ['The test files and one trace.', 'A run on GitHub.'],
};
