import type { SkillCard } from '../schema';

export const vueCard: SkillCard = {
  id: 'vue',
  why: 'Many product start-ups choose Vue for its gentle start and clear structure.',
  proof: 'A Vue app or component you built and who used it.',
  learnFirst: ['javascript', 'html', 'css'],
  steps: [
    { learn: 'Templates and reactivity', read: { title: 'Vue tutorial', url: 'https://vuejs.org/tutorial/' } },
    { learn: 'Components, props and events', read: { title: 'Vue guide', url: 'https://vuejs.org/guide/introduction.html' } },
    { learn: 'Composition API and composables', read: { title: 'Vue guide', url: 'https://vuejs.org/guide/introduction.html' } },
    { learn: 'Routing and shared state' },
  ],
  easy: {
    title: 'Expense splitter',
    make: 'Friends, bills and who owes whom, updated as you type.',
    done: 'The totals always add up, and a reload keeps the bills.',
  },
  harder: {
    title: 'Form builder',
    make: 'Let a user add fields, reorder them and preview the form.',
    done: 'The saved form can be reopened and edited without loss.',
  },
  certificate: { none: 'None is needed.' },
  openSource: {
    name: 'vuejs/docs',
    url: 'https://github.com/vuejs/docs',
    start: 'The Vue documentation takes small fixes and translations.',
  },
  line: 'Built [app or component] in Vue where [who] can [do what], [result, only if measured]',
  evidence: ['A live link and its code.', 'Tests for one composable.'],
};
