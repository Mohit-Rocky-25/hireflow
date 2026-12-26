import type { SkillCard } from '../schema';

export const nuxtjsCard: SkillCard = {
  id: 'nuxtjs',
  why: 'Nuxt does for Vue what Next.js does for React: fast first load and pages search engines can read.',
  proof: 'A Nuxt site you deployed and what renders on the server.',
  learnFirst: ['vue'],
  steps: [
    { learn: 'Pages, layouts and components', read: { title: 'Nuxt: Introduction', url: 'https://nuxt.com/docs/getting-started/introduction' } },
    { learn: 'Loading data on the server', read: { title: 'Nuxt: Introduction', url: 'https://nuxt.com/docs/getting-started/introduction' } },
    { learn: 'Titles, sitemaps and deployment' },
  ],
  easy: {
    title: 'Town food guide',
    make: 'List and detail pages with a title and picture for each place.',
    done: 'The text is there with JavaScript turned off.',
  },
  harder: {
    title: 'Members area',
    make: 'Public pages plus a signed-in part that never leaks into the public ones.',
    done: 'Opening a private page without signing in sends you to the login page.',
  },
  certificate: { none: 'None is needed.' },
  openSource: {
    name: 'nuxt/nuxt',
    url: 'https://github.com/nuxt/nuxt',
    start: 'Large project; begin with the documentation.',
    later: true,
  },
  line: 'Built and deployed [site] in Nuxt with server rendering for [who]',
  evidence: ['The live site.', 'A note on which pages render where.'],
};
