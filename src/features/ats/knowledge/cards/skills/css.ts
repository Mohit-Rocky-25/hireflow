import type { SkillCard } from '../schema';

export const cssCard: SkillCard = {
  id: 'css',
  why: 'CSS is where frontend tests are often lost: layout, spacing and screens of every size.',
  proof: 'A layout you built yourself, and how it behaves on a small phone.',
  learnFirst: ['html'],
  steps: [
    { learn: 'Box model, cascade and specificity', read: { title: 'web.dev: Learn CSS', url: 'https://web.dev/learn/css' } },
    { learn: 'Flexbox and grid', read: { title: 'web.dev: Learn CSS', url: 'https://web.dev/learn/css' } },
    { learn: 'Sizes, units and media queries', read: { title: 'web.dev: Learn Responsive Design', url: 'https://web.dev/learn/design' } },
    { learn: 'Variables, dark mode and motion people can turn off' },
  ],
  easy: {
    title: 'Rebuild one page',
    make: 'Pick a public page you like and rebuild its layout with your own words and pictures, without a framework.',
    done: 'It holds from a small phone to a wide screen with no sideways scroll.',
  },
  harder: {
    title: 'Small theme kit',
    make: 'Buttons, inputs, cards and messages built from CSS variables, in light and dark, on one page.',
    done: 'Changing a few variables changes the whole look, and text stays readable in both themes.',
  },
  certificate: { id: 'freecodecamp-certifications', name: 'freeCodeCamp Certifications', url: 'https://www.freecodecamp.org/', when: 'Free, so fine as a study plan; a page people can open says more on a resume.' },
  openSource: {
    name: 'animate-css/animate.css',
    url: 'https://github.com/animate-css/animate.css',
    start: 'Read the contributing file and fix a small documentation or browser issue.',
  },
  line: 'Built the layout for [page or app] in CSS grid and flexbox, working from [smallest] to [largest] screens',
  evidence: ['The live page.', 'Screenshots at three widths.'],
};
