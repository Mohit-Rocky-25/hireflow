import type { SkillCard } from '../schema';

export const nextJsCard: SkillCard = {
  id: 'next_js',
  why: 'Next.js is how many companies ship React, because pages load fast and search engines can read them.',
  proof: 'A Next.js site you deployed, with which pages render on the server and why.',
  learnFirst: ['react'],
  steps: [
    { learn: 'Pages, layouts and links', read: { title: 'Learn Next.js', url: 'https://nextjs.org/learn' } },
    { learn: 'Server and client components', read: { title: 'Next.js: App Router', url: 'https://nextjs.org/docs/app' } },
    { learn: 'Loading data, caching and refreshing it', read: { title: 'Next.js: App Router', url: 'https://nextjs.org/docs/app' } },
    { learn: 'Forms, errors and deployment' },
  ],
  easy: {
    title: 'Local events site',
    make: 'List and detail pages for events in your town, rendered on the server, with a page title for each event.',
    done: 'Turning JavaScript off still shows the event text, and shared links show the right title.',
  },
  harder: {
    title: 'Shop with stock that changes',
    make: 'Product pages that load instantly but never show old stock at checkout.',
    done: 'You can explain which parts are cached, for how long, and how they refresh.',
  },
  certificate: { none: 'None is needed.' },
  openSource: {
    name: 'vercel/next.js',
    url: 'https://github.com/vercel/next.js',
    start: 'Very large; begin with an example or the documentation.',
    later: true,
  },
  line: 'Built and deployed [site] in Next.js with [server rendering, caching] for [who], [result, only if measured]',
  evidence: ['The live site.', 'A note on what is cached and why.'],
};
