import type { SkillCard } from '../schema';

export const cppCard: SkillCard = {
  id: 'cpp',
  why: 'C++ is checked for speed-critical work and is the language many students solve problems in.',
  proof: 'A program you built in C++ beyond contest answers, and what made it fast or safe.',
  notThis: 'C is a different language, though C++ grew out of it.',
  learnFirst: [],
  steps: [
    { learn: 'Language basics and the standard library', read: { title: 'LearnCpp (free)', url: 'https://www.learncpp.com/' } },
    { learn: 'Memory, references and smart pointers', read: { title: 'LearnCpp (free)', url: 'https://www.learncpp.com/' } },
    { learn: 'Classes, templates and move semantics', read: { title: 'LearnCpp (free)', url: 'https://www.learncpp.com/' } },
    { learn: 'Threads and measuring speed' },
  ],
  easy: {
    title: 'Small key-value store',
    make: 'A C++ program that stores keys on disk and finds them quickly after a restart.',
    done: 'It survives being killed during a write, and a test shows it.',
  },
  harder: {
    title: 'Cache simulator',
    make: 'Simulate a few cache replacement rules on the same trace and compare their miss rates.',
    done: 'The README has a table of results and explains why one wins.',
  },
  certificate: { none: 'None is needed.' },
  openSource: {
    name: 'TheAlgorithms/C-Plus-Plus',
    url: 'https://github.com/TheAlgorithms/C-Plus-Plus',
    start: 'Add tests or fix a warning in one algorithm.',
  },
  line: 'Built [what] in C++ using [technique], [result, only if measured]',
  evidence: ['The code with tests and measured results.', 'A note on memory safety checks you ran.'],
};
