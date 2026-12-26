import type { SkillCard } from '../schema';

export const designPatternsCard: SkillCard = {
  id: 'design_patterns',
  why: 'Posts ask for patterns to see whether you can name and justify a structure, not recite a list.',
  proof: 'One pattern you used and the problem it solved.',
  learnFirst: ['oop'],
  steps: [
    { learn: 'Strategy, factory, observer and adapter', read: { title: 'Refactoring.Guru: Design patterns', url: 'https://refactoring.guru/design-patterns' } },
    { learn: 'When a pattern makes things worse', read: { title: 'Refactoring.Guru: Design patterns', url: 'https://refactoring.guru/design-patterns' } },
    { learn: 'Patterns already in your framework' },
  ],
  easy: {
    title: 'Replace a long if-else',
    make: 'Take a branchy function, such as payment types, and use strategy so each case stands alone.',
    done: 'Adding a case needs one new class and no edits.',
  },
  harder: {
    title: 'Find patterns in a real project',
    make: 'Pick a framework you use and point to three patterns in its code.',
    done: 'Each has a link to the line and what it buys them.',
  },
  certificate: { none: 'None is needed.' },
  openSource: {
    name: 'iluwatar/java-design-patterns',
    url: 'https://github.com/iluwatar/java-design-patterns',
    start: 'Improve one example or its explanation.',
  },
  line: 'Used the [pattern] pattern in [module] so [change] became [simpler how]',
  evidence: ['The code before and after.', 'A line on why this pattern and not another.'],
};
