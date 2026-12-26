import type { SkillCard } from '../schema';

export const nodeJsCard: SkillCard = {
  id: 'node_js',
  why: 'Node.js lets one language cover the page and the server, which is why start-ups ask for it so often.',
  proof: 'A server or tool you built in Node.js, with what it handles and how it behaves when something fails.',
  learnFirst: ['javascript'],
  steps: [
    { learn: 'Modules, npm and the event loop', read: { title: 'Node.js: Learn', url: 'https://nodejs.org/en/learn' } },
    { learn: 'An HTTP server and Express', read: { title: 'Express: Getting started', url: 'https://expressjs.com/en/starter/installing.html' } },
    { learn: 'Errors, logging and configuration', read: { title: 'Express: best practices in production', url: 'https://expressjs.com/en/advanced/best-practice-performance.html' } },
    { learn: 'Streams and large files', read: { title: 'Node.js: Learn', url: 'https://nodejs.org/en/learn' } },
  ],
  easy: {
    title: 'Result page server',
    make: 'A Node.js server that loads marks from a CSV and serves one student at a time by roll number, with rate limiting.',
    done: 'Bad roll numbers get a clear message, and a burst of requests is slowed, not crashed.',
  },
  harder: {
    title: 'Large file import with progress',
    make: 'Import a file with a million rows through a stream, show progress, and carry on after a crash without repeating rows.',
    done: 'Memory stays flat during the import, and a restart continues where it stopped.',
  },
  certificate: { none: 'None is worth paying for; show a running service.' },
  openSource: {
    name: 'nestjs/nest',
    url: 'https://github.com/nestjs/nest',
    start: 'Read the docs repository issues; documentation is the easiest first contribution.',
    later: true,
  },
  line: 'Built [service] in Node.js that [what it does] for [who], [result, only if measured]',
  evidence: ['A deployed service or a one-command local run.', 'A test that shows what happens when a dependency fails.'],
};
