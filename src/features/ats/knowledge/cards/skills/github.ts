import type { SkillCard } from '../schema';

export const githubCard: SkillCard = {
  id: 'github',
  why: 'A recruiter can open your GitHub in one click, so it should show finished work first.',
  proof: 'Pinned projects with a README, and pull requests that others reviewed.',
  notThis: 'Git is the tool; GitHub is the site.',
  learnFirst: ['git'],
  steps: [
    { learn: 'Issues, pull requests and reviews', read: { title: 'GitHub Skills (free courses)', url: 'https://skills.github.com/' } },
    { learn: 'A README that shows what, why and how to run', read: { title: 'GitHub Skills (free courses)', url: 'https://skills.github.com/' } },
    { learn: 'Checks on every pull request', read: { title: 'GitHub Actions docs', url: 'https://docs.github.com/en/actions' } },
  ],
  easy: {
    title: 'Three pinned projects',
    make: 'Give your best three projects a README with a picture, how to run it and one hard problem you solved.',
    done: 'A stranger can run each one from the README.',
  },
  harder: {
    title: 'First outside contribution',
    make: 'Get one change merged into a project you did not write.',
    done: 'The merged pull request is linked on your resume.',
  },
  certificate: { id: 'cert-gh900', name: 'GitHub Foundations (GH-900)', url: 'https://learn.microsoft.com/en-us/credentials/certifications/github-foundations', when: 'Optional and basic.' },
  openSource: {
    name: 'firstcontributions/first-contributions',
    url: 'https://github.com/firstcontributions/first-contributions',
    start: 'Follow its README to open your first pull request.',
  },
  line: 'Contributed [what] to [project] on GitHub, merged after review',
  evidence: ['Pinned projects with READMEs.', 'A merged pull request in someone else\'s project.'],
};
