import type { SkillCard } from '../schema';

export const jqueryCard: SkillCard = {
  id: 'jquery',
  why: 'Older sites, WordPress themes and government portals still run on jQuery.',
  proof: 'What you built or fixed with it on a real page.',
  notThis: 'It is a library for JavaScript, not a language.',
  learnFirst: ['javascript'],
  steps: [
    { learn: 'Selecting, changing and listening', read: { title: 'jQuery Learning Center', url: 'https://learn.jquery.com/' } },
    { learn: 'Loading data without a page reload', read: { title: 'jQuery Learning Center', url: 'https://learn.jquery.com/' } },
    { learn: 'Replacing jQuery with plain JavaScript' },
  ],
  easy: {
    title: 'Notice board filter',
    make: 'Filter and sort a long list of notices without a reload.',
    done: 'It still works as a plain list when the script fails to load.',
  },
  harder: {
    title: 'Move one page off jQuery',
    make: 'Rewrite one jQuery page in plain JavaScript and compare.',
    done: 'Behaviour is the same, and the README shows the size saved.',
  },
  certificate: { none: 'None is needed.' },
  openSource: {
    name: 'jquery/jquery',
    url: 'https://github.com/jquery/jquery',
    start: 'A mature project; begin with its documentation.',
    later: true,
  },
  line: 'Fixed or built [feature] in jQuery on [site], used by [who]',
  evidence: ['The page before and after.', 'The list of browsers you checked.'],
};
