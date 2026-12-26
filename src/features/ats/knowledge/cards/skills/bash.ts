import type { SkillCard } from '../schema';

export const bashCard: SkillCard = {
  id: 'bash',
  why: 'Small Bash scripts save teams from doing the same steps by hand.',
  proof: 'A script you wrote and what it runs or checks.',
  learnFirst: ['linux'],
  steps: [
    { learn: 'Variables, loops and exit codes', read: { title: 'MIT Missing Semester (free)', url: 'https://missing.csail.mit.edu/' } },
    { learn: 'Text tools: grep, sed, awk', read: { title: 'MIT Missing Semester (free)', url: 'https://missing.csail.mit.edu/' } },
    { learn: 'Safe scripts: quoting and stopping on errors' },
  ],
  easy: {
    title: 'Backup you can trust',
    make: 'A script that backs up a folder, keeps the last few copies and tells you when it fails.',
    done: 'You restore from it once and write how.',
  },
  harder: {
    title: 'Release script',
    make: 'Build, test and publish your project with one script that stops at the first failure.',
    done: 'A failing test stops the release, and running it twice is safe.',
  },
  certificate: { none: 'None is needed.' },
  openSource: {
    name: 'tldr-pages/tldr',
    url: 'https://github.com/tldr-pages/tldr',
    start: 'Add an example to a command you use often.',
  },
  line: 'Wrote a Bash script that [what it does] for [who], replacing [what was done by hand]',
  evidence: ['The script with a README.', 'A run where it failed safely.'],
};
