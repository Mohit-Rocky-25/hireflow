import type { SkillCard } from '../schema';

export const gitCard: SkillCard = {
  id: 'git',
  why: 'Everyone is expected to use Git; the proof is a history other people can follow.',
  proof: 'Work done with others through branches and pull requests, not the word Git under Skills.',
  notThis: 'GitHub is a site that hosts Git repositories.',
  learnFirst: [],
  steps: [
    { learn: 'Commits, branches and merging', read: { title: 'Pro Git book', url: 'https://git-scm.com/book/en/v2' } },
    { learn: 'Pull requests and reviews', read: { title: 'GitHub Skills (free courses)', url: 'https://skills.github.com/' } },
    { learn: 'Fixing conflicts and undoing safely', read: { title: 'Pro Git book', url: 'https://git-scm.com/book/en/v2' } },
    { learn: 'Finding a bad commit', read: { title: 'Pro Git book', url: 'https://git-scm.com/book/en/v2' } },
  ],
  easy: {
    title: 'One project, clean history',
    make: 'Work on a project only through branches and pull requests, with messages that say why.',
    done: 'Someone can read the pull requests in order and understand the project.',
  },
  harder: {
    title: 'Undo without losing work',
    make: 'Break a repository in three ways and recover each one.',
    done: 'You wrote the commands and what they did.',
  },
  certificate: { none: 'Not needed; your history is the proof.' },
  openSource: {
    name: 'firstcontributions/first-contributions',
    url: 'https://github.com/firstcontributions/first-contributions',
    start: 'Follow its README to open your first pull request.',
  },
  line: 'Worked through [N] pull requests with [who] on [project], reviewing and fixing conflicts',
  evidence: ['A public repository with real pull requests.', 'A review you gave or answered.'],
};
