import type { SkillCard } from '../schema';

export const flaskCard: SkillCard = {
  id: 'flask',
  why: 'Flask is small, so it is common for internal tools and for serving models.',
  proof: 'A Flask app that people used, and what it did for them.',
  learnFirst: ['python'],
  steps: [
    { learn: 'Routes, templates and forms', read: { title: 'Flask tutorial', url: 'https://flask.palletsprojects.com/en/stable/tutorial/' } },
    { learn: 'Blueprints and configuration', read: { title: 'Flask tutorial', url: 'https://flask.palletsprojects.com/en/stable/tutorial/' } },
    { learn: 'A database and migrations' },
    { learn: 'Running it for real, not with the debug server' },
  ],
  easy: {
    title: 'Shop stock page',
    make: 'A Flask page for a small shop: items, stock in and out, and a low stock list.',
    done: 'Two people can use it at once and the numbers stay right.',
  },
  harder: {
    title: 'Model behind an API',
    make: 'Serve a small model through Flask with input checks, a health page and a log of requests that failed.',
    done: 'Bad input returns a clear message, never a crash page.',
  },
  certificate: { none: 'None is needed.' },
  openSource: {
    name: 'pallets/flask',
    url: 'https://github.com/pallets/flask',
    start: 'Read the contributing guide; start with docs or a reproducible bug report.',
  },
  line: 'Built [app] in Flask for [who], handling [what], [result, only if measured]',
  evidence: ['The app running outside debug mode.', 'A screenshot or link and the code.'],
};
