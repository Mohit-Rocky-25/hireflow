import type { SkillCard } from '../schema';

export const serverSideRenderingCard: SkillCard = {
  id: 'server_side_rendering',
  why: 'Teams render on the server so first load is quick and search engines can read the page.',
  proof: 'A page you rendered on the server and why it needed it.',
  learnFirst: ['react', 'node_js'],
  steps: [
    { learn: 'Server, static and browser rendering', read: { title: 'Next.js: App Router', url: 'https://nextjs.org/docs/app' } },
    { learn: 'Making the page interactive after it loads' },
    { learn: 'Caching and private data' },
  ],
  easy: {
    title: 'Same page, three ways',
    make: 'Render one page in the browser, on the server and at build time, and compare.',
    done: 'A table shows first text and script size for each.',
  },
  harder: {
    title: 'Personal and cached',
    make: 'Serve a cached page with a personal part that never leaks to another user.',
    done: 'Two users open the same page and see only their own part.',
  },
  certificate: { none: 'None is needed.' },
  openSource: {
    name: 'reactjs/react.dev',
    url: 'https://github.com/reactjs/react.dev',
    start: 'The React documentation site takes small fixes and clearer examples.',
  },
  line: 'Rendered [page] on the server in [tool], so [result, only if measured]',
  evidence: ['The live page.', 'The comparison table.'],
};
