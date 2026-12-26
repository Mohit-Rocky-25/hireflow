import type { SkillCard } from '../schema';

export const ciCdCard: SkillCard = {
  id: 'ci_cd',
  why: 'Teams want changes tested and shipped the same way every time.',
  proof: 'A pipeline you set up and what it runs before a release.',
  learnFirst: ['git'],
  steps: [
    { learn: 'Run tests on every pull request', read: { title: 'GitHub Actions docs', url: 'https://docs.github.com/en/actions' } },
    { learn: 'Build once, release that build', read: { title: 'GitHub Actions docs', url: 'https://docs.github.com/en/actions' } },
    { learn: 'Secrets and permissions in a pipeline', read: { title: 'GitHub Actions docs', url: 'https://docs.github.com/en/actions' } },
    { learn: 'Going back after a bad release' },
  ],
  easy: {
    title: 'Tests before merge',
    make: 'Add a pipeline to a project so a failing test blocks a merge.',
    done: 'A pull request with a broken test cannot be merged.',
  },
  harder: {
    title: 'Ship and undo',
    make: 'Release on merge, check health after, and go back by itself when the check fails.',
    done: 'You ship a broken version on purpose and the old one returns.',
  },
  certificate: { id: 'github-actions-gh-200', name: 'GitHub Actions Certification (GH-200)', url: 'https://learn.microsoft.com/credentials/certifications/github-actions', when: 'Optional; useful for DevOps roles.', roles: 'devops|platform|sre|cloud|release|infrastructure' },
  openSource: {
    name: 'actions/starter-workflows',
    url: 'https://github.com/actions/starter-workflows',
    start: 'Read how a template works, then suggest a small fix.',
  },
  line: 'Set up CI/CD for [project] with [tool], running [N] tests before each release, [result, only if measured]',
  evidence: ['The pipeline file and a blocked pull request.', 'A note on a release you rolled back.'],
};
