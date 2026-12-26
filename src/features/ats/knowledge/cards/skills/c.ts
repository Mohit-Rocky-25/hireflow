import type { SkillCard } from '../schema';

export const cCard: SkillCard = {
  id: 'c',
  why: 'C shows that you understand memory and how programs really run; it matters most for systems work.',
  proof: 'A C program with real use of pointers, files or processes.',
  notThis: 'C++ and C# are different languages.',
  learnFirst: [],
  steps: [
    { learn: 'Language basics', read: { title: 'CS50x (free)', url: 'https://cs50.harvard.edu/x/' } },
    { learn: 'Pointers, arrays and memory', read: { title: 'CS50x (free)', url: 'https://cs50.harvard.edu/x/' } },
    { learn: 'Files, processes and sockets', read: { title: 'Beej\'s Guides (free)', url: 'https://beej.us/guide/' } },
  ],
  easy: {
    title: 'Your own word counter',
    make: 'Write a tool that counts lines, words and bytes, matches the system one, and reads huge files.',
    done: 'Your output equals the system tool on every sample, and a memory checker finds no leak.',
  },
  harder: {
    title: 'A small shell',
    make: 'Run commands with pipes, redirection and background jobs.',
    done: 'Pipes of three commands work and no finished process is left behind.',
  },
  certificate: { none: 'None is needed.' },
  openSource: {
    name: 'TheAlgorithms/C',
    url: 'https://github.com/TheAlgorithms/C',
    start: 'Add a test or fix a memory leak in one program.',
  },
  line: 'Built [tool] in C handling [pipes, files, memory], checked with [tool]',
  evidence: ['The code and a memory check report.', 'A README with a sample run.'],
};
