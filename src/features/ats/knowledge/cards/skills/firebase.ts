import type { SkillCard } from '../schema';

export const firebaseCard: SkillCard = {
  id: 'firebase',
  why: 'Student and start-up apps use Firebase for sign-in and data without running a server.',
  proof: 'What you used it for and the rules that protect the data.',
  learnFirst: ['javascript'],
  steps: [
    { learn: 'Setup and sign-in', read: { title: 'Firebase for web', url: 'https://firebase.google.com/docs/web/setup' } },
    { learn: 'Firestore: documents and queries' },
    { learn: 'Security rules', read: { title: 'Firebase Security Rules', url: 'https://firebase.google.com/docs/rules' } },
    { learn: 'Limits and cost of reads' },
  ],
  easy: {
    title: 'Study group board',
    make: 'Groups, posts and members, with sign-in.',
    done: 'Someone outside the group cannot read its posts, proved from another account.',
  },
  harder: {
    title: 'Rules with tests',
    make: 'Write tests for your security rules, with one that tries to break each.',
    done: 'Every blocked action has a test that fails if you loosen the rule.',
  },
  certificate: { none: 'None is needed.' },
  openSource: {
    name: 'firebase/quickstart-js',
    url: 'https://github.com/firebase/quickstart-js',
    start: 'Run a sample and improve its README.',
  },
  line: 'Built [app] on Firebase with sign-in and security rules for [who]',
  evidence: ['The rules file with tests.', 'The live app.'],
};
