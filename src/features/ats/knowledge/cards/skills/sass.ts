import type { SkillCard } from '../schema';

export const sassCard: SkillCard = {
  id: 'sass',
  why: 'Sass still holds the styles of many large sites, so posts for existing products name it.',
  proof: 'Styles you organised in Sass: variables, files, mixins.',
  learnFirst: ['css'],
  steps: [
    { learn: 'Variables, nesting and partials', read: { title: 'Sass guide', url: 'https://sass-lang.com/guide/' } },
    { learn: 'Mixins and functions', read: { title: 'Sass guide', url: 'https://sass-lang.com/guide/' } },
    { learn: 'Keeping the output small' },
  ],
  easy: {
    title: 'Tidy one stylesheet',
    make: 'Take a long CSS file and split it into Sass parts with shared values.',
    done: 'The page looks the same, and one change updates every button.',
  },
  harder: {
    title: 'Two brands, one code',
    make: 'Build two looks from the same Sass files by changing one settings file.',
    done: 'No rule is copied between the two brands.',
  },
  certificate: { none: 'None is needed.' },
  openSource: {
    name: 'sass/sass-site',
    url: 'https://github.com/sass/sass-site',
    start: 'The documentation site takes small corrections.',
  },
  line: 'Organised the styles of [project] in Sass, so [change] needs one edit',
  evidence: ['The Sass folder.', 'Before and after size of the CSS.'],
};
