import type { SkillCard } from '../schema';

export const fastapiCard: SkillCard = {
  id: 'fastapi',
  why: 'FastAPI is now the common choice for Python APIs, mostly around data and AI work.',
  proof: 'Endpoints you wrote in FastAPI and what calls them.',
  learnFirst: ['python', 'rest_apis'],
  steps: [
    { learn: 'Path, query and body with type hints', read: { title: 'FastAPI tutorial', url: 'https://fastapi.tiangolo.com/tutorial/' } },
    { learn: 'Validation and response models', read: { title: 'FastAPI tutorial', url: 'https://fastapi.tiangolo.com/tutorial/' } },
    { learn: 'Async calls and background tasks', read: { title: 'FastAPI tutorial', url: 'https://fastapi.tiangolo.com/tutorial/' } },
    { learn: 'Dependencies, login and tests' },
  ],
  easy: {
    title: 'Pincode lookup API',
    make: 'A FastAPI service that returns the post office and district for a pincode from a public list, with caching and docs.',
    done: 'Unknown pincodes return a clear error, and the docs page shows examples.',
  },
  harder: {
    title: 'Slow work without a slow API',
    make: 'Accept a long job, return an id at once, and let the caller ask for progress.',
    done: 'The first reply stays fast while a long job runs, and a restart does not lose the job.',
  },
  certificate: { none: 'None is needed.' },
  openSource: {
    name: 'fastapi/fastapi',
    url: 'https://github.com/fastapi/fastapi',
    start: 'Translations and docs are open to newcomers.',
  },
  line: 'Built [N] FastAPI endpoints for [what], with validation and docs, called by [who]',
  evidence: ['The API docs page and code.', 'Tests for bad input.'],
};
