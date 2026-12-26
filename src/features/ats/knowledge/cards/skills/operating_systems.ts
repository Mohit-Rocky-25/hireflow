import type { SkillCard } from '../schema';

export const operatingSystemsCard: SkillCard = {
  id: 'operating_systems',
  why: 'Processes, threads and memory are standard fresher interview questions.',
  proof: 'A program where you used processes, threads or files on purpose.',
  notThis: 'Using Windows or Linux is not the subject Operating Systems.',
  learnFirst: [],
  steps: [
    { learn: 'Processes, scheduling and memory', read: { title: 'Operating Systems: Three Easy Pieces (free book)', url: 'https://pages.cs.wisc.edu/~remzi/OSTEP/' } },
    { learn: 'Threads, locks and deadlock', read: { title: 'Operating Systems: Three Easy Pieces (free book)', url: 'https://pages.cs.wisc.edu/~remzi/OSTEP/' } },
    { learn: 'Files and crashes', read: { title: 'Operating Systems: Three Easy Pieces (free book)', url: 'https://pages.cs.wisc.edu/~remzi/OSTEP/' } },
  ],
  easy: {
    title: 'Make a deadlock, then remove it',
    make: 'Write two threads that lock each other out, then fix the order.',
    done: 'A run shows the stuck state and the fixed one.',
  },
  harder: {
    title: 'A small shell',
    make: 'Run commands with pipes and background jobs.',
    done: 'Pipes of three commands work and no finished process is left behind.',
  },
  certificate: { id: 'cert-nptel', name: 'NPTEL / SWAYAM Certification (IIT & IISc courses)', url: 'https://nptel.ac.in/', when: 'An NPTEL course with a proctored exam is recognised by colleges and some recruiters.' },
  openSource: {
    name: 'TheAlgorithms/C',
    url: 'https://github.com/TheAlgorithms/C',
    start: 'Add a test or explanation to one program.',
  },
  line: 'Built [program] using [threads, processes, locks] to [what], [result, only if measured]',
  evidence: ['The program and a short explanation.', 'Answers in your own words to common questions.'],
};
