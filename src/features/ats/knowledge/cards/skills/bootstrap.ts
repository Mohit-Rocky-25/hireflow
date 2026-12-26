import type { SkillCard } from '../schema';

export const bootstrapCard: SkillCard = {
  id: 'bootstrap',
  why: 'Bootstrap is still common in college, government and internal company sites.',
  proof: 'Pages you built with it and what you changed from the default.',
  learnFirst: ['css'],
  steps: [
    { learn: 'Grid and breakpoints', read: { title: 'Bootstrap: Get started', url: 'https://getbootstrap.com/docs/5.3/getting-started/introduction/' } },
    { learn: 'Components and forms', read: { title: 'Bootstrap: Get started', url: 'https://getbootstrap.com/docs/5.3/getting-started/introduction/' } },
    { learn: 'Changing colours and sizes with Sass variables' },
  ],
  easy: {
    title: 'Department website',
    make: 'Home, faculty, notices and contact pages on one Bootstrap layout.',
    done: 'It does not look like the default theme, and works on a phone.',
  },
  harder: {
    title: 'Staff leave screens',
    make: 'List, form and approval screens with filters and validation messages.',
    done: 'Every form shows what is wrong next to the field.',
  },
  certificate: { none: 'None is needed.' },
  openSource: {
    name: 'twbs/bootstrap',
    url: 'https://github.com/twbs/bootstrap',
    start: 'Documentation fixes are the easy way in; follow the contributing guide.',
  },
  line: 'Built [N] pages for [what] with Bootstrap, used by [who]',
  evidence: ['The live page.', 'The variables you changed.'],
};
