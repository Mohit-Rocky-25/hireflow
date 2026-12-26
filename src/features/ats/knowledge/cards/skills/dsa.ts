import type { SkillCard } from '../schema';

export const dsaCard: SkillCard = {
  id: 'dsa',
  why: 'Campus and product company interviews start here, before anyone reads your projects.',
  proof: 'A profile with your solved count, plus a place where a structure you chose made real code better.',
  learnFirst: [],
  steps: [
    { learn: 'Arrays, strings, hashing and two pointers', read: { title: 'NeetCode roadmap', url: 'https://neetcode.io/roadmap' } },
    { learn: 'Stacks, queues, trees and heaps, seen moving', read: { title: 'VisuAlgo', url: 'https://visualgo.net/en' } },
    { learn: 'Graphs and dynamic programming', read: { title: 'NeetCode roadmap', url: 'https://neetcode.io/roadmap' } },
    { learn: 'Practice without hints', read: { title: 'CSES Problem Set', url: 'https://cses.fi/problemset/' } },
  ],
  easy: {
    title: 'Pattern notebook',
    make: 'Solve problems by pattern and write one line for each: how you recognised it and where you slipped.',
    done: 'You can explain any solved problem aloud without the code.',
  },
  harder: {
    title: 'Right structure, real program',
    make: 'Take a slow part of your own project and make it fast by changing the data structure.',
    done: 'You measured both versions on large input.',
  },
  certificate: { none: 'None is needed; your profile link does the job.' },
  openSource: {
    name: 'TheAlgorithms/Java',
    url: 'https://github.com/TheAlgorithms/Java',
    start: 'Add a missing test or a clearer explanation to one algorithm you already know.',
  },
  line: 'Solved [N] problems on [site], strongest in [topics]; profile: [link]',
  evidence: ['The profile link on your resume.', 'A before and after from your own project.'],
};
