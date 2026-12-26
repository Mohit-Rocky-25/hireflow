import type { SkillCard } from '../schema';

export const responsiveDesignCard: SkillCard = {
  id: 'responsive_design',
  why: 'Most people in India open sites on a phone, so posts ask for pages that fit every screen.',
  proof: 'A page you made work on phones, with what you changed.',
  learnFirst: ['css'],
  steps: [
    { learn: 'Start from the small screen', read: { title: 'web.dev: Learn Responsive Design', url: 'https://web.dev/learn/design' } },
    { learn: 'Fluid grids, images and type', read: { title: 'web.dev: Learn Responsive Design', url: 'https://web.dev/learn/design' } },
    { learn: 'Touch targets, keyboards and notches' },
    { learn: 'Testing on a real cheap phone' },
  ],
  easy: {
    title: 'Railway enquiry page',
    make: 'A page with a wide table of trains that stays readable on a narrow phone.',
    done: 'On a small phone nothing is cut off and no text needs zooming.',
  },
  harder: {
    title: 'Pictures that fit',
    make: 'Serve different picture sizes for different screens on a photo-heavy page.',
    done: 'The phone downloads clearly less than the laptop, shown with the network tab.',
  },
  certificate: { none: 'None is needed.' },
  openSource: {
    name: 'freeCodeCamp/freeCodeCamp',
    url: 'https://github.com/freeCodeCamp/freeCodeCamp',
    start: 'Read its contributing guide and pick an issue marked first timers only or help wanted.',
  },
  line: 'Made [page or app] work from [width] phones to desktop, [result, only if measured]',
  evidence: ['Screenshots at three widths.', 'A photo of it on a real phone.'],
};
