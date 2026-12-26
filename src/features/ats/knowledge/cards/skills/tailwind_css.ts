import type { SkillCard } from '../schema';

export const tailwindCssCard: SkillCard = {
  id: 'tailwind_css',
  why: 'Many React and Next.js teams style with Tailwind, so posts name it next to them.',
  proof: 'A project styled with Tailwind, with your own colours and repeated parts pulled out.',
  notThis: 'It is a styling tool; it does not replace knowing CSS.',
  learnFirst: ['css'],
  steps: [
    { learn: 'Utility classes and the spacing scale', read: { title: 'Tailwind CSS documentation', url: 'https://tailwindcss.com/docs' } },
    { learn: 'Screen sizes and states', read: { title: 'Tailwind CSS: Responsive design', url: 'https://tailwindcss.com/docs/responsive-design' } },
    { learn: 'Your own colours and fonts' },
    { learn: 'Pulling repeated classes into components' },
  ],
  easy: {
    title: 'Club landing page',
    make: 'A one-page site for a college club with your own colours, not the default look.',
    done: 'It works on a phone, and no class list is copied more than twice.',
  },
  harder: {
    title: 'Themed dashboard',
    make: 'Tables, filters and empty screens in two themes from one set of design values.',
    done: 'Switching the theme needs no change in any component.',
  },
  certificate: { none: 'None is needed.' },
  openSource: {
    name: 'freeCodeCamp/freeCodeCamp',
    url: 'https://github.com/freeCodeCamp/freeCodeCamp',
    start: 'Read its contributing guide and pick an issue marked first timers only or help wanted.',
  },
  line: 'Styled [project] with Tailwind CSS, with a shared theme for [N] screens',
  evidence: ['The live page.', 'The theme file.'],
};
