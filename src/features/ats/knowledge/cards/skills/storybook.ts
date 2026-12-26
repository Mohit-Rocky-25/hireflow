import type { SkillCard } from '../schema';

export const storybookCard: SkillCard = {
  id: 'storybook',
  why: 'Teams with a design system build and review parts in Storybook.',
  proof: 'Components you documented there and who used them.',
  learnFirst: ['react'],
  steps: [
    { learn: 'A story for each state', read: { title: 'Storybook documentation', url: 'https://storybook.js.org/docs' } },
    { learn: 'Controls and docs', read: { title: 'Storybook documentation', url: 'https://storybook.js.org/docs' } },
    { learn: 'Testing stories' },
  ],
  easy: {
    title: 'Document five components',
    make: 'Button, input, message, card and table with every state shown.',
    done: 'A new person can pick the right one without reading the code.',
  },
  harder: {
    title: 'Catch visual changes',
    make: 'Compare pictures of each story on every push.',
    done: 'A changed colour is reported before merge.',
  },
  certificate: { none: 'None is needed.' },
  openSource: {
    name: 'storybookjs/storybook',
    url: 'https://github.com/storybookjs/storybook',
    start: 'Large project; begin with the documentation.',
    later: true,
  },
  line: 'Documented [N] components in Storybook for [team or project]',
  evidence: ['The published Storybook.', 'A visual check that caught a change.'],
};
