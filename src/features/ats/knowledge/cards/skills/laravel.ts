import type { SkillCard } from '../schema';

export const laravelCard: SkillCard = {
  id: 'laravel',
  why: 'Laravel is what most PHP posts mean today.',
  proof: 'A Laravel app or feature with what it does and who uses it.',
  learnFirst: ['php', 'sql'],
  steps: [
    { learn: 'Routes, controllers and Blade', read: { title: 'Laravel installation and first app', url: 'https://laravel.com/php/docs/installation' } },
    { learn: 'Eloquent models and migrations' },
    { learn: 'Queues, jobs and scheduled work' },
    { learn: 'Authentication, policies and tests' },
  ],
  easy: {
    title: 'Clinic queue board',
    make: 'A Laravel app where a clinic adds patients and a screen shows the current token.',
    done: 'Two staff can add patients at once without a repeated token.',
  },
  harder: {
    title: 'Invoices through a queue',
    make: 'Create invoices and mail them through a queue, with retries and a page that lists failures.',
    done: 'Sending a large batch does not slow the site, and failed mails can be sent again.',
  },
  certificate: { none: 'None changes a shortlist.' },
  openSource: {
    name: 'laravel/framework',
    url: 'https://github.com/laravel/framework',
    start: 'Read closed pull requests first; start with the docs repository.',
    later: true,
  },
  line: 'Built [app] in Laravel with [queues, policies, tests] for [who], [result, only if measured]',
  evidence: ['The running app with a demo login.', 'Tests for permissions.'],
};
