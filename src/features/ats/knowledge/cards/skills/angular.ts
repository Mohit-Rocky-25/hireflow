import type { SkillCard } from '../schema';

export const angularCard: SkillCard = {
  id: 'angular',
  why: 'Service companies, banks and enterprise products in India hire for Angular by name.',
  proof: 'Components, services or modules you wrote in Angular and what they do.',
  notThis: 'AngularJS is the old version; Angular is what posts ask for now.',
  learnFirst: ['typescript', 'html', 'css'],
  steps: [
    { learn: 'Components, templates and signals', read: { title: 'Learn Angular tutorial', url: 'https://angular.dev/tutorials/learn-angular' } },
    { learn: 'Services and dependency injection', read: { title: 'Angular: Overview', url: 'https://angular.dev/overview' } },
    { learn: 'Routing, guards and forms', read: { title: 'Angular: Overview', url: 'https://angular.dev/overview' } },
    { learn: 'Calling an API with HttpClient' },
    { learn: 'Testing components' },
  ],
  easy: {
    title: 'Hostel complaint desk',
    make: 'List, detail and form screens where a warden changes the status of a complaint.',
    done: 'Each route loads on its own, and form errors show beside the field.',
  },
  harder: {
    title: 'Approval flow with roles',
    make: 'Forms built from settings, with route guards and different views for each role.',
    done: 'A user without the role cannot open the page or call the action.',
  },
  certificate: { none: 'None is needed; Angular has no official exam.' },
  openSource: {
    name: 'angular/angular',
    url: 'https://github.com/angular/angular',
    start: 'Very large; begin with the documentation.',
    later: true,
  },
  line: 'Built [feature] in Angular with [routing, forms, guards] for [who], [result, only if measured]',
  evidence: ['The live app and its code.', 'Component tests that pass.'],
};
