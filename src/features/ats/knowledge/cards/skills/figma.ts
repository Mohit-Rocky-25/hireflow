import type { SkillCard } from '../schema';

export const figmaCard: SkillCard = {
  id: 'figma',
  why: 'Frontend people read Figma files all the time, and UI posts expect you to design in it.',
  proof: 'Screens you designed in it, or a design you turned into a working page.',
  learnFirst: [],
  steps: [
    { learn: 'Frames, auto layout and constraints', read: { title: 'Figma: Design basics', url: 'https://www.figma.com/resource-library/design-basics/' } },
    { learn: 'Components, variants and shared colours' },
    { learn: 'Reading spacing and sizes to build the page' },
  ],
  easy: {
    title: 'Design, then build',
    make: 'Design three screens of a small app, then build one of them exactly.',
    done: 'Placing the picture over the page shows only small differences.',
  },
  harder: {
    title: 'Mini design system',
    make: 'Buttons, inputs and text styles with states, used in five screens.',
    done: 'Changing one main component updates every screen.',
  },
  certificate: { id: 'opp-google-ux', name: 'Google UX Design Certificate', url: 'https://www.coursera.org/professional-certificates/google-ux-design', when: 'Useful for UI and UX roles; a frontend role cares more about pages you built.', roles: 'ui|ux|design' },
  openSource: {
    name: 'tabler/tabler-icons',
    url: 'https://github.com/tabler/tabler-icons',
    start: 'An open icon set drawn on a fixed grid; its guide shows how to suggest or fix one.',
  },
  line: 'Designed [N] screens for [what] in Figma and built [which] in [tool]',
  evidence: ['The file, open to view.', 'The built page beside the design.'],
};
