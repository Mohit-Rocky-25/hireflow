import type { SkillCard } from '../schema';

export const communicationSkillsCard: SkillCard = {
  id: 'communication_skills',
  why: 'Interviewers judge this from how you explain your own work, never from the phrase on a resume.',
  proof: 'Something you explained, wrote or taught, and to whom.',
  learnFirst: [],
  steps: [
    { learn: 'Explaining one project simply' },
    { learn: 'Writing a clear message: what, why, what next' },
    { learn: 'Asking a good question' },
    { learn: 'Listening and repeating back what was agreed' },
  ],
  easy: {
    title: 'Explain it to an outsider',
    make: 'Record a short talk on one project for someone outside your field, then ask them to repeat the point.',
    done: 'They get the main point without help.',
  },
  harder: {
    title: 'Teach it',
    make: 'Run one session for juniors on something you know, and keep your notes.',
    done: 'You changed the notes after their questions.',
  },
  certificate: { none: 'None is needed.' },
  openSource: {
    name: 'firstcontributions/first-contributions',
    url: 'https://github.com/firstcontributions/first-contributions',
    start: 'Follow its README to open your first pull request.',
  },
  line: 'Explained [what] to [who] through [talk, document, session], [result, only if measured]',
  evidence: ['The notes or recording.', 'A line naming who you explained it to.'],
};
