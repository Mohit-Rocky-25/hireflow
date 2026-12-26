import type { SkillCard } from '../schema';

export const typescriptCard: SkillCard = {
  id: 'typescript',
  why: 'Teams use TypeScript so mistakes show up before users see them, and many Node.js and React posts now assume it.',
  proof: 'A project written in TypeScript, or a JavaScript one you moved over, with what the types caught.',
  learnFirst: ['javascript'],
  steps: [
    { learn: 'Types, interfaces and unions', read: { title: 'TypeScript Handbook', url: 'https://www.typescriptlang.org/docs/handbook/intro.html' } },
    { learn: 'Narrowing and generics', read: { title: 'TypeScript Handbook', url: 'https://www.typescriptlang.org/docs/handbook/intro.html' } },
    { learn: 'Strict mode and typing API data' },
  ],
  easy: {
    title: 'Move one project to TypeScript',
    make: 'Take your own JavaScript project, turn on strict mode and fix every error without using any.',
    done: 'The build passes in strict mode and the README lists the real bugs the types found.',
  },
  harder: {
    title: 'Typed API client',
    make: 'Describe an API with OpenAPI, generate its types, and make a wrong field a build error in the caller.',
    done: 'Changing a field in the description breaks the build in the right place.',
  },
  certificate: { none: 'None is worth paying for.' },
  openSource: {
    name: 'openapi-ts/openapi-typescript',
    url: 'https://github.com/openapi-ts/openapi-typescript',
    start: 'Read its good first issues, or improve an example in the docs.',
  },
  line: 'Moved [project] to TypeScript in strict mode and fixed [N] type errors that hid [what kind of bug]',
  evidence: ['The repository with strict mode on.', 'A list of bugs the types caught.'],
};
