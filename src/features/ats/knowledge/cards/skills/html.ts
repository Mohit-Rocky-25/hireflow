import type { SkillCard } from '../schema';

export const htmlCard: SkillCard = {
  id: 'html',
  why: 'Every web post assumes HTML, and good structure decides whether search engines and screen readers can use the page.',
  proof: 'Pages you marked up by meaning: headings, forms, tables, landmarks.',
  learnFirst: [],
  steps: [
    { learn: 'Headings, lists, links, images and landmarks', read: { title: 'web.dev: Learn HTML', url: 'https://web.dev/learn/html' } },
    { learn: 'Forms, labels and built-in checks', read: { title: 'web.dev: Learn Forms', url: 'https://web.dev/learn/forms' } },
    { learn: 'Tables for data, never for layout' },
    { learn: 'What a screen reader reads out', read: { title: 'web.dev: Learn Accessibility', url: 'https://web.dev/learn/accessibility' } },
  ],
  easy: {
    title: 'Admission form',
    make: 'One long form split into clear groups, with labels, the right input types and helpful error messages, before any JavaScript.',
    done: 'It can be filled in with the keyboard alone, and wrong entries say how to fix them.',
  },
  harder: {
    title: 'Exam notice archive',
    make: 'Turn a set of messy notices into pages with proper headings, tables and links between them.',
    done: 'An HTML checker finds no errors, and the outline of headings makes sense on its own.',
  },
  certificate: { id: 'freecodecamp-certifications', name: 'freeCodeCamp Certifications', url: 'https://www.freecodecamp.org/', when: 'Free, so fine as a study plan; a page people can open says more on a resume.' },
  openSource: {
    name: 'freeCodeCamp/freeCodeCamp',
    url: 'https://github.com/freeCodeCamp/freeCodeCamp',
    start: 'Read its contributing guide and pick an issue marked first timers only or help wanted.',
  },
  line: 'Built the pages for [what] in semantic HTML with [forms, tables] that work by keyboard',
  evidence: ['The page and a clean result from an HTML checker.', 'A screenshot of its heading outline.'],
};
