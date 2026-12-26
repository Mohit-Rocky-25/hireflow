import type { SkillCard } from '../schema';

export const oopCard: SkillCard = {
  id: 'oop',
  why: 'OOP is asked in nearly every fresher interview, with examples from your own code.',
  proof: 'A class design in your project that you can defend.',
  learnFirst: [],
  steps: [
    { learn: 'Classes, objects and hiding data', read: { title: 'dev.java: Learn Java', url: 'https://dev.java/learn/' } },
    { learn: 'Inheritance and when to avoid it', read: { title: 'Refactoring.Guru: Design patterns', url: 'https://refactoring.guru/design-patterns' } },
    { learn: 'Interfaces and swapping parts', read: { title: 'Refactoring.Guru: Design patterns', url: 'https://refactoring.guru/design-patterns' } },
    { learn: 'SOLID, with your own code as the example' },
  ],
  easy: {
    title: 'Parking lot in code',
    make: 'Model a parking lot with vehicle types, slots and fees, so a new vehicle type needs no change in old code.',
    done: 'You add a type and touch only one new file.',
  },
  harder: {
    title: 'Tidy a messy class',
    make: 'Take the biggest class in an old project and split it without changing what it does.',
    done: 'Tests pass before and after.',
  },
  certificate: { none: 'None is needed.' },
  openSource: {
    name: 'iluwatar/java-design-patterns',
    url: 'https://github.com/iluwatar/java-design-patterns',
    start: 'Improve one example or its explanation.',
  },
  line: 'Designed [module] with [interfaces, classes] so [change] needed only [N] new files',
  evidence: ['The class diagram and code.', 'A change you made without touching old code.'],
};
