import type { SkillCard } from '../schema';

export const viteCard: SkillCard = {
  id: 'vite',
  why: 'Most new React and Vue projects are built with Vite.',
  proof: 'A project you set up or moved to it, and what changed.',
  learnFirst: ['javascript'],
  steps: [
    { learn: 'Dev server and build', read: { title: 'Vite guide', url: 'https://vite.dev/guide/' } },
    { learn: 'Environment values that are safe to ship', read: { title: 'Vite guide', url: 'https://vite.dev/guide/' } },
    { learn: 'Splitting code and reading the output size' },
  ],
  easy: {
    title: 'Start clean',
    make: 'Set up a project with TypeScript, linting, tests and a deploy step, without a starter kit.',
    done: 'A new person can run it from the README in one command.',
  },
  harder: {
    title: 'Move an old project',
    make: 'Move a webpack or Create React App project to Vite and compare.',
    done: 'Everything still works, and the README shows build times and sizes.',
  },
  certificate: { none: 'None is needed.' },
  openSource: {
    name: 'vitejs/vite',
    url: 'https://github.com/vitejs/vite',
    start: 'Large project; begin with the documentation.',
    later: true,
  },
  line: 'Moved [project] to Vite, cutting the build from [before] to [after], [only if measured]',
  evidence: ['The config file with notes.', 'Build output before and after.'],
};
