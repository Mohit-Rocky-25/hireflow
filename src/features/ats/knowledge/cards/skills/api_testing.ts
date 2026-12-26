import type { SkillCard } from '../schema';

export const apiTestingCard: SkillCard = {
  id: 'api_testing',
  why: 'Teams check APIs before the screen is ready, and testers and developers are both asked for it.',
  proof: 'The API you tested, how many cases, and what you found.',
  learnFirst: ['rest_apis'],
  steps: [
    { learn: 'Sending requests and reading replies', read: { title: 'Postman quick start', url: 'https://learning.postman.com/docs/getting-started/first-steps/overview/' } },
    { learn: 'Checks and saved collections', read: { title: 'Postman quick start', url: 'https://learning.postman.com/docs/getting-started/first-steps/overview/' } },
    { learn: 'Wrong input, missing login, limits' },
    { learn: 'Running checks by themselves', read: { title: 'GitHub Actions docs', url: 'https://docs.github.com/en/actions' } },
  ],
  easy: {
    title: 'Test a public API properly',
    make: 'Write a collection for one public API: good, wrong and missing input, each with a check.',
    done: 'Someone can run the whole set with one command.',
  },
  harder: {
    title: 'Contract check',
    make: 'Make a change in an API break a test before it reaches the app that uses it.',
    done: 'A renamed field fails the check.',
  },
  certificate: { id: 'postman-student-expert', name: 'Postman Student Programs (Postman API Fundamentals Student Expert)', url: 'https://www.postman.com/student-program', when: 'Free for students and quick to do.' },
  openSource: {
    name: 'public-apis/public-apis',
    url: 'https://github.com/public-apis/public-apis',
    start: 'Check an entry you use and fix what is out of date.',
  },
  line: 'Tested [N] endpoints of [API] with [tool], finding [N] faults such as [what]',
  evidence: ['The collection with its checks.', 'A short fault report.'],
};
