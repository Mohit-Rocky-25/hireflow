import type { SkillCard } from '../schema';

export const webAccessibilityCard: SkillCard = {
  id: 'web_accessibility',
  why: 'Public and global products must work for people who use a keyboard or a screen reader, and few freshers can show it.',
  proof: 'A page you checked and fixed, with what was wrong.',
  learnFirst: ['html', 'css'],
  steps: [
    { learn: 'Structure, labels and focus', read: { title: 'web.dev: Learn Accessibility', url: 'https://web.dev/learn/accessibility' } },
    { learn: 'Colour contrast and motion', read: { title: 'web.dev: Learn Accessibility', url: 'https://web.dev/learn/accessibility' } },
    { learn: 'Using your page by keyboard and screen reader' },
    { learn: 'The rules behind it', read: { title: 'WCAG 2.2 quick reference', url: 'https://www.w3.org/WAI/WCAG22/quickref/' } },
  ],
  easy: {
    title: 'Fix one public form',
    make: 'Check a form with a keyboard and a screen reader, list what blocks people, and build a version that works.',
    done: 'You can complete it without a mouse, and the README lists each problem and fix.',
  },
  harder: {
    title: 'Accessible menu and dialog',
    make: 'Build a menu, a dialog and tabs that behave as the web standards describe.',
    done: 'Focus goes in, stays in and comes back, shown in a short recording with a screen reader.',
  },
  certificate: { none: 'None is needed for a developer role.' },
  openSource: {
    name: 'a11yproject/a11yproject.com',
    url: 'https://github.com/a11yproject/a11yproject.com',
    start: 'Written for newcomers; add or correct a short article or checklist item.',
  },
  line: 'Fixed [N] accessibility problems on [page], so it works by keyboard and screen reader',
  evidence: ['The list of problems and fixes.', 'A recording of the page used without a mouse.'],
};
